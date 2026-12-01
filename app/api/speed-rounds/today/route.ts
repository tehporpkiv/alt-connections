export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { BoardStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toStartOfDay } from "@/lib/utils";

function dayNumber(date: Date): number {
  return Math.floor(date.getTime() / 86_400_000);
}

function pickDailyBoards<T>(items: T[], count: number, seed: number): T[] {
  if (items.length <= count) return items.slice(0, count);
  const start = ((seed * count) % items.length + items.length) % items.length;
  const selected: T[] = [];
  for (let i = 0; i < count; i += 1) {
    selected.push(items[(start + i) % items.length]);
  }
  return selected;
}

export async function GET() {
  const today = toStartOfDay(new Date());

  let set = await prisma.dailySet.findUnique({
    where: { playDate: today },
    include: {
      boards: {
        include: {
          board: {
            include: {
              groups: {
                orderBy: { groupIndex: "asc" }
              }
            }
          }
        },
        orderBy: { roundIndex: "asc" }
      }
    }
  });

  if (!set) {
    const fallbackCandidates = await prisma.speedBoard.findMany({
      where: { status: { in: [BoardStatus.approved, BoardStatus.scheduled, BoardStatus.published] } },
      include: { groups: { orderBy: { groupIndex: "asc" } } },
      orderBy: { createdAt: "asc" },
      take: 200
    });

    const fallbackBoards = pickDailyBoards(fallbackCandidates, 4, dayNumber(today));

    return NextResponse.json({
      playDate: today.toISOString(),
      rounds: fallbackBoards.map((board) => ({
        id: board.id,
        title: board.title,
        sourceWords: board.sourceWords,
        groups: board.groups.map((group) => ({
          label: group.label,
          words: group.words,
          hiddenColor: group.hiddenColor
        }))
      }))
    });
  }

  return NextResponse.json({
    playDate: set.playDate.toISOString(),
    rounds: set.boards.map((entry) => ({
      id: entry.board.id,
      title: entry.board.title,
      sourceWords: entry.board.sourceWords,
      groups: entry.board.groups.map((group) => ({
        label: group.label,
        words: group.words,
        hiddenColor: group.hiddenColor
      }))
    }))
  });
}
