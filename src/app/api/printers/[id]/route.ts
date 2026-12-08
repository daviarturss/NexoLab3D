import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const printerUpdateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  technology: z.enum(["FDM", "SLA"]).optional(),
  model: z.string().max(120).optional().nullable(),
  powerWatts: z.coerce.number().min(0).optional(),
  purchaseCost: z.coerce.number().min(0).optional(),
  lifespanHours: z.coerce.number().min(1).optional(),
  maintenancePerHour: z.coerce.number().min(0).optional(),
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
    const parsed = printerUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const updated = await prisma.printer.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/printers/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar impressora." },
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
    await prisma.printer.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/printers/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover impressora." },
      { status: 500 }
    );
  }
}
