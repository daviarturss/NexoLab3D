import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const payoutPatchSchema = z.object({
  status: z.enum(["PENDING", "PAID"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = payoutPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status inválido." },
        { status: 400 }
      );
    }

    const updated = await prisma.partnerPayout.update({
      where: { id },
      data: {
        status: parsed.data.status,
        paidAt: parsed.data.status === "PAID" ? new Date() : null,
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/payouts/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar repasse." },
      { status: 500 }
    );
  }
}
