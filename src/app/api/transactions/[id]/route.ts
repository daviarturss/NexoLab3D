import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  description: z.string().min(1).max(200).optional(),
  category: z.string().min(1).optional(),
  amount: z.coerce.number().positive().optional(),
  dueDate: z.string().optional(),
  paidAt: z.string().optional().nullable(),
  status: z.enum(["PENDING", "PAID", "OVERDUE"]).optional(),
  paymentMethod: z.string().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updateData: Record<string, unknown> = {};
    if (d.type !== undefined) updateData.type = d.type;
    if (d.description !== undefined) updateData.description = d.description;
    if (d.category !== undefined) updateData.category = d.category;
    if (d.amount !== undefined)
      updateData.amount = Math.round(d.amount * 100) / 100;
    if (d.dueDate !== undefined)
      updateData.dueDate = new Date(
        d.dueDate + (d.dueDate.length === 10 ? "T12:00:00" : "")
      );
    if (d.paymentMethod !== undefined)
      updateData.paymentMethod = d.paymentMethod;
    if (d.notes !== undefined) updateData.notes = d.notes;

    if (d.status !== undefined) {
      updateData.status = d.status;
      if (d.status === "PAID") {
        updateData.paidAt = d.paidAt
          ? new Date(d.paidAt + (d.paidAt.length === 10 ? "T12:00:00" : ""))
          : new Date();
      } else {
        updateData.paidAt = null;
      }
    }

    const updated = await prisma.transaction.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar lançamento." },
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
    await prisma.transaction.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover lançamento." },
      { status: 500 }
    );
  }
}
