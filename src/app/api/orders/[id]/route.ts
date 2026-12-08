import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const patchOrderSchema = z.object({
  status: z
    .enum([
      "ORCAMENTO",
      "APROVADO",
      "IMPRIMINDO",
      "POS_PROCESSAMENTO",
      "PRONTO",
      "ENTREGUE",
      "CANCELADO",
    ])
    .optional(),
  paymentStatus: z.enum(["PENDENTE", "PARCIAL", "PAGO"]).optional(),
  paymentMethod: z.string().optional(),
  paidAmount: z.coerce.number().min(0).optional(),
  notes: z.string().max(1000).optional().nullable(),
  action: z.enum(["DEDUCT_STOCK", "MARK_PAID"]).optional(),
});

const ACTIVE_PRODUCTION_STATUSES = [
  "APROVADO",
  "IMPRIMINDO",
  "POS_PROCESSAMENTO",
  "PRONTO",
  "ENTREGUE",
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true, transactions: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Pedido não encontrado." },
        { status: 404 }
      );
    }

    const { action, ...updates } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      async function performStockDeduction(reasonPrefix: string) {
        for (const item of existing!.items) {
          if (item.supplyId && item.materialAmount > 0) {
            const sup = await tx.supply.findUnique({
              where: { id: item.supplyId },
            });
            if (sup) {
              await tx.supply.update({
                where: { id: sup.id },
                data: {
                  currentStock: Math.max(
                    0,
                    Math.round((sup.currentStock - item.materialAmount) * 100) /
                      100
                  ),
                },
              });
              await tx.supplyMovement.create({
                data: {
                  supplyId: sup.id,
                  type: "OUT",
                  quantity: item.materialAmount,
                  unitCost: sup.unitCost,
                  totalCost:
                    Math.round(item.materialAmount * sup.unitCost * 100) / 100,
                  reason: `${reasonPrefix} Pedido #${existing!.orderNumber} — ${existing!.title}`,
                  orderId: existing!.id,
                },
              });
            }
          }
        }
      }

      async function performStockReturn() {
        for (const item of existing!.items) {
          if (item.supplyId && item.materialAmount > 0) {
            const sup = await tx.supply.findUnique({
              where: { id: item.supplyId },
            });
            if (sup) {
              await tx.supply.update({
                where: { id: sup.id },
                data: {
                  currentStock:
                    Math.round((sup.currentStock + item.materialAmount) * 100) /
                    100,
                },
              });
              await tx.supplyMovement.create({
                data: {
                  supplyId: sup.id,
                  type: "IN",
                  quantity: item.materialAmount,
                  unitCost: sup.unitCost,
                  totalCost:
                    Math.round(item.materialAmount * sup.unitCost * 100) / 100,
                  reason: `Estorno por cancelamento Pedido #${existing!.orderNumber}`,
                  orderId: existing!.id,
                },
              });
            }
          }
        }
      }

      if (action === "DEDUCT_STOCK") {
        if (existing.stockDeducted) {
          return existing;
        }
        await performStockDeduction("Baixa automática");
        return tx.order.update({
          where: { id },
          data: { stockDeducted: true },
          include: { customer: true, items: true, transactions: true },
        });
      }

      if (action === "MARK_PAID") {
        const paymentMethod =
          updates.paymentMethod || existing.paymentMethod || "PIX";
        const alreadyPaid = existing.transactions
          .filter((t) => t.type === "INCOME" && t.status === "PAID")
          .reduce((sum, t) => sum + t.amount, 0);

        const pendingTx = existing.transactions.filter(
          (t) => t.type === "INCOME" && t.status !== "PAID"
        );

        if (pendingTx.length > 0) {
          for (const t of pendingTx) {
            await tx.transaction.update({
              where: { id: t.id },
              data: {
                status: "PAID",
                paidAt: new Date(),
                paymentMethod,
              },
            });
          }
        } else {
          const remaining =
            Math.round((existing.totalSale - alreadyPaid) * 100) / 100;
          if (remaining > 0.01) {
            await tx.transaction.create({
              data: {
                type: "INCOME",
                description: `Recebimento Pedido #${existing.orderNumber} — ${existing.title}`,
                category: "VENDA_PEDIDO",
                amount: remaining,
                dueDate: new Date(),
                paidAt: new Date(),
                status: "PAID",
                paymentMethod,
                orderId: existing.id,
              },
            });
          }
        }

        let stockDeductedNow = existing.stockDeducted;
        if (!existing.stockDeducted) {
          await performStockDeduction("Baixa automática");
          stockDeductedNow = true;
        }

        return tx.order.update({
          where: { id },
          data: {
            paymentStatus: "PAGO",
            paymentMethod,
            paidAmount: existing.totalSale,
            stockDeducted: stockDeductedNow,
          },
          include: { customer: true, items: true, transactions: true },
        });
      }

      // Atualização normal de status: dispara baixa automática ao aprovar/produzir/entregar
      // e estorna caso cancele um pedido já baixado.
      let stockDeductedFlag: boolean | undefined;
      if (
        updates.status &&
        ACTIVE_PRODUCTION_STATUSES.includes(updates.status) &&
        !existing.stockDeducted
      ) {
        await performStockDeduction("Baixa automática");
        stockDeductedFlag = true;
      } else if (updates.status === "CANCELADO") {
        if (existing.stockDeducted) {
          await performStockReturn();
          stockDeductedFlag = false;
        }
        await tx.transaction.deleteMany({
          where: { orderId: id, status: { not: "PAID" } },
        });
      }

      return tx.order.update({
        where: { id },
        data: {
          ...updates,
          ...(stockDeductedFlag !== undefined
            ? { stockDeducted: stockDeductedFlag }
            : {}),
        },
        include: { customer: true, items: true, transactions: true },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/orders/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar pedido." },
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
    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Pedido não encontrado." },
        { status: 404 }
      );
    }

    let returnedGrams = 0;

    await prisma.$transaction(async (tx) => {
      // Se o pedido já havia descontado filamento do estoque, devolve automaticamente
      if (existing.stockDeducted) {
        for (const item of existing.items) {
          if (item.supplyId && item.materialAmount > 0) {
            const sup = await tx.supply.findUnique({
              where: { id: item.supplyId },
            });
            if (sup) {
              returnedGrams += item.materialAmount;
              await tx.supply.update({
                where: { id: sup.id },
                data: {
                  currentStock:
                    Math.round((sup.currentStock + item.materialAmount) * 100) /
                    100,
                },
              });
              await tx.supplyMovement.create({
                data: {
                  supplyId: sup.id,
                  type: "IN",
                  quantity: item.materialAmount,
                  unitCost: sup.unitCost,
                  totalCost:
                    Math.round(item.materialAmount * sup.unitCost * 100) / 100,
                  reason: `Estorno por exclusão Pedido #${existing.orderNumber} — ${existing.title}`,
                },
              });
            }
          }
        }
      }

      // Remove transações financeiras vinculadas a este pedido excluído
      await tx.transaction.deleteMany({
        where: { orderId: id },
      });

      await tx.order.delete({ where: { id } });
    });

    return NextResponse.json({
      ok: true,
      stockReturned: existing.stockDeducted && returnedGrams > 0,
      returnedGrams: Math.round(returnedGrams * 100) / 100,
    });
  } catch (error) {
    console.error("DELETE /api/orders/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao excluir pedido." },
      { status: 500 }
    );
  }
}
