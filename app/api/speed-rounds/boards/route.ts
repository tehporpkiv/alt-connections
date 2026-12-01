export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { BoardStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

const VALID_STATUSES: ReadonlySet<string> = new Set(Object.values(BoardStatus));

export async function GET(request: Request) {
  const gate = await requireAdmin();
  if (gate) return gate;

  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status");
  const status = rawStatus && VALID_STATUSES.has(rawStatus) ? (rawStatus as BoardStatus) : null;

  const boards = await prisma.speedBoard.findMany({
    where: status ? { status } : undefined,
    include: { groups: { orderBy: { groupIndex: "asc" } } },
    orderBy: { updatedAt: "desc" },
    take: 200
  });

  return NextResponse.json({ boards });
}
