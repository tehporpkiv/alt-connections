export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { BoardStatus, HiddenColor } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { boardPayloadSchema } from "@/lib/validation/schemas";
import { requireAdminWithCsrf } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const gate = await requireAdminWithCsrf(request);
  if (gate) return gate;

  const { submissionId } = (await request.json().catch(() => ({}))) as { submissionId?: string };
  if (!submissionId || typeof submissionId !== "string" || submissionId.length > 64) {
    return NextResponse.json({ ok: false, error: "submissionId required" }, { status: 400 });
  }

  const submission = await prisma.speedSubmission.findUnique({ where: { id: submissionId } });
  if (!submission) {
    return NextResponse.json({ ok: false, error: "submission not found" }, { status: 404 });
  }

  const parsed = boardPayloadSchema.safeParse({
    sourceWords: submission.sourceWords,
    groups: submission.groups,
    difficulty: "medium",
    authorName: submission.authorName,
    notes: submission.notes ?? undefined,
    status: "draft"
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Submission fails board validation" }, { status: 422 });
  }
  const payload = parsed.data;

  const created = await prisma.speedBoard.create({
    data: {
      title: `Draft from submission ${submission.id.slice(0, 6)}`,
      sourceWords: payload.sourceWords,
      difficulty: payload.difficulty,
      status: BoardStatus.draft,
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

  return NextResponse.json({ ok: true, id: created.id });
}
