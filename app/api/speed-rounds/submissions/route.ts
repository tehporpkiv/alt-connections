export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET() {
  const gate = await requireAdmin();
  if (gate) return gate;

  const submissions = await prisma.speedSubmission.findMany({
    where: { status: "submission" },
    orderBy: { createdAt: "desc" },
    take: 100
  });

  return NextResponse.json({ submissions });
}
