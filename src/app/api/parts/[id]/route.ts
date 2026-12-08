import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updatePartSchema = z.object({
  name: z.string().min(1).max(160).optional(),
  technology: z.enum(["FDM", "SLA"]).optional(),
  printerId: z.string().optional().nullable(),
  supplyId: z.string().optional().nullable(),
  materialPerUnit: z.coerce.number().min(0).optional(),
  materialUnitCost: z.coerce.number().min(0).optional(),
  printHours: z.coerce.number().int().min(0).optional(),
  printMinutes: z.coerce.number().int().min(0).max(59).optional(),
  laborMinutes: z.coerce.number().min(0).optional(),
  extraCost: z.coerce.number().min(0).optional(),
  failureRatePct: z.coerce.number().min(0).max(90).optional(),
  taxRatePct: z.coerce.number().min(0).max(80).optional(),
  paymentFeePct: z.coerce.number().min(0).max(50).optional(),
  mode: z.enum(["MARGIN", "FIXED_PRICE"]).optional(),
  targetMarginPct: z.coerce.number().min(0).max(95).optional(),
  fixedSalePrice: z.coerce.number().min(0).optional(),
  unitCost: z.coerce.number().min(0).optional(),
  unitSalePrice: z.coerce.number().min(0).optional(),
  unitProfit: z.coerce.number().optional(),
  notes: z.string().max(500).optional().nullable(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updatePartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await prisma.savedPart.update({
      where: { id },
      data: parsed.data,
      include: {
        printer: { select: { id: true, name: true, technology: true } },
        supply: {
          select: {
            id: true,
            name: true,
            materialType: true,
            color: true,
            unit: true,
            currentStock: true,
            unitCost: true,
          },
        },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/parts/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar peça." },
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
    await prisma.savedPart.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/parts/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover peça." },
      { status: 500 }
    );
  }
}
