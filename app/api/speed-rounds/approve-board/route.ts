export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { BoardStatus, HiddenColor } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { boardPayloadSchema } from "@/lib/validation/schemas";
import { requireAdminWithCsrf } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const gate = await requireAdminWithCsrf(request);
  if (gate) return gate;

  const { boardId, submissionId } = (await request.json().catch(() => ({}))) as {
    boardId?: string;
    submissionId?: string;
  };
  if (!boardId && !submissionId) {
    return NextResponse.json({ ok: false, error: "boardId or submissionId required" }, { status: 400 });
  }

  if (submissionId) {
    if (typeof submissionId !== "string" || submissionId.length > 64) {
      return NextResponse.json({ ok: false, error: "Invalid submissionId" }, { status: 400 });
    }
    const submission = await prisma.speedSubmission.findUnique({ where: { id: submissionId } });
    if (!submission) {
      return NextResponse.json({ ok: false, error: "submission not found" }, { status: 404 });
    }

    const candidate = {
      sourceWords: submission.sourceWords,
      groups: submission.groups,
      difficulty: "medium" as const,
      authorName: submission.authorName,
      notes: submission.notes ?? undefined,
      status: "approved" as const
    };
    const parsed = boardPayloadSchema.safeParse(candidate);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Submission fails board validation" }, { status: 422 });
    }
    const payload = parsed.data;

    try {
      await prisma.$transaction(async (tx) => {
        await tx.speedBoard.create({
          data: {
            title: `Approved from submission ${submission.id.slice(0, 6)}`,
            sourceWords: payload.sourceWords,
            difficulty: payload.difficulty,
            status: BoardStatus.approved,
            authorName: payload.authorName,
            notes: payload.notes,
            groups: {
              create: payload.groups.map((group, index) => ({
                groupIndex: index,
                label: group.label,
                words: group.words,
                hiddenColor: (group.hiddenColor ?? ["yellow", "green", "blue", "purple"][index]) as HiddenColor
              }))
            }
          }
        });
        await tx.speedSubmission.update({
          where: { id: submissionId },
          data: { status: BoardStatus.approved }
        });
      });
    } catch {
      return NextResponse.json({ ok: false, error: "Approve failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  }

  if (typeof boardId !== "string" || boardId.length > 64) {
    return NextResponse.json({ ok: false, error: "Invalid boardId" }, { status: 400 });
  }
  await prisma.speedBoard.update({ where: { id: boardId }, data: { status: BoardStatus.approved } });
  return NextResponse.json({ ok: true });
}
