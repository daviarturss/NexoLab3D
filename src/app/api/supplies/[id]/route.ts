import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const supplyUpdateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  category: z
    .enum([
      "FILAMENT",
      "RESIN",
      "FINISHED_PRODUCT",
      "PACKAGING",
      "POST_PROCESSING",
      "PART",
    ])
    .optional(),
  materialType: z.string().max(60).optional().nullable(),
  color: z.string().max(60).optional().nullable(),
  brand: z.string().max(60).optional().nullable(),
  unit: z.enum(["g", "ml", "un", "pct", "m"]).optional(),
  packageSize: z.coerce.number().positive().optional(),
  currentStock: z.coerce.number().min(0).optional(),
  minStock: z.coerce.number().min(0).optional(),
  lastPackagePrice: z.coerce.number().min(0).optional(),
  active: z.boolean().optional(),
  notes: z.string().max(500).optional().nullable(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = supplyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.supply.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Insumo não encontrado." },
        { status: 404 }
      );
    }

    const packageSize = parsed.data.packageSize ?? existing.packageSize;
    const lastPackagePrice =
      parsed.data.lastPackagePrice ?? existing.lastPackagePrice;
    const unitCost =
      packageSize > 0
        ? Math.round((lastPackagePrice / packageSize) * 10000) / 10000
        : existing.unitCost;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.supply.update({
        where: { id },
        data: {
          ...parsed.data,
          unitCost,
        },
      });

      if (
        parsed.data.currentStock !== undefined &&
        parsed.data.currentStock !== existing.currentStock
      ) {
        await tx.supplyMovement.create({
          data: {
            supplyId: id,
            type: "ADJUSTMENT",
            quantity: parsed.data.currentStock,
            unitCost,
            totalCost:
              Math.round(parsed.data.currentStock * unitCost * 100) / 100,
            reason: `Ajuste manual na edição (${existing.currentStock}${saved.unit} → ${parsed.data.currentStock}${saved.unit})`,
          },
        });
      }

      return saved;
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/supplies/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar insumo." },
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
    await prisma.supply.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/supplies/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover insumo." },
      { status: 500 }
    );
  }
}
