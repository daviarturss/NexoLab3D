import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.profitDistribution.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/distributions/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover divisão." },
      { status: 500 }
    );
  }
}
