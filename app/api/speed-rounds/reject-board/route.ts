export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { BoardStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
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
    await prisma.speedSubmission.update({ where: { id: submissionId }, data: { status: BoardStatus.rejected } });
    return NextResponse.json({ ok: true });
  }

  if (typeof boardId !== "string" || boardId.length > 64) {
    return NextResponse.json({ ok: false, error: "Invalid boardId" }, { status: 400 });
  }
  await prisma.speedBoard.update({ where: { id: boardId }, data: { status: BoardStatus.rejected } });
  return NextResponse.json({ ok: true });
}
