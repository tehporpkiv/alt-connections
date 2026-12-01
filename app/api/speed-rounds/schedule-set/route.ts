export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { BoardStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { schedulePayloadSchema } from "@/lib/validation/schemas";
import { requireAdminWithCsrf } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const gate = await requireAdminWithCsrf(request);
  if (gate) return gate;

  try {
    const json = await request.json();
    const payload = schedulePayloadSchema.parse(json);
    const date = new Date(`${payload.playDate}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) {
      return NextResponse.json({ ok: false, error: "Invalid playDate" }, { status: 400 });
    }

    const id = await prisma.$transaction(async (tx) => {
      const set = await tx.dailySet.upsert({
        where: { playDate: date },
        update: {},
        create: { playDate: date }
      });

      await tx.dailySetBoard.deleteMany({ where: { dailySetId: set.id } });

      for (let roundIndex = 0; roundIndex < payload.boardIds.length; roundIndex += 1) {
        await tx.dailySetBoard.create({
          data: { dailySetId: set.id, boardId: payload.boardIds[roundIndex], roundIndex }
        });
        await tx.speedBoard.update({
          where: { id: payload.boardIds[roundIndex] },
          data: { status: BoardStatus.scheduled }
        });
      }

      return set.id;
    });

    return NextResponse.json({ ok: true, id });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid schedule payload" }, { status: 400 });
  }
}
