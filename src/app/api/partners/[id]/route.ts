import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updatePartnerSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  role: z.string().max(120).optional().nullable(),
  sharePct: z.coerce.number().min(0.1).max(100).optional(),
  pixKey: z.string().max(160).optional().nullable(),
  active: z.boolean().optional(),
  notes: z.string().max(400).optional().nullable(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updatePartnerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.partner.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Sócio não encontrado." },
        { status: 404 }
      );
    }

    const nextActive = parsed.data.active ?? existing.active;
    const nextShare = parsed.data.sharePct ?? existing.sharePct;

    if (nextActive) {
      const others = await prisma.partner.findMany({
        where: { active: true, id: { not: id } },
        select: { sharePct: true },
      });
      const othersSum = others.reduce((s, p) => s + p.sharePct, 0);
      if (othersSum + nextShare > 100.001) {
        return NextResponse.json(
          {
            error: `A soma das participações ultrapassaria 100% (outros sócios: ${othersSum.toFixed(1)}%, disponível: ${(100 - othersSum).toFixed(1)}%).`,
          },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.partner.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/partners/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar sócio." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.partner.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/partners/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover sócio." },
      { status: 500 }
    );
  }
}
