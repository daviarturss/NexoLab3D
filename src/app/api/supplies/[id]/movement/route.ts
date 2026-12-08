import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const movementSchema = z.object({
  type: z.enum(["IN", "OUT", "LOSS", "ADJUSTMENT"]),
  quantity: z.coerce.number().positive("Quantidade deve ser maior que zero"),
  totalCost: z.coerce.number().min(0).optional(),
  reason: z.string().max(240).optional(),
  registerExpense: z.boolean().optional().default(false),
  paymentMethod: z.string().optional().default("PIX"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = movementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supply = await prisma.supply.findUnique({ where: { id } });
    if (!supply) {
      return NextResponse.json(
        { error: "Insumo não encontrado." },
        { status: 404 }
      );
    }

    const { type, quantity, totalCost, reason, registerExpense, paymentMethod } =
      parsed.data;

    let newStock = supply.currentStock;
    if (type === "IN") {
      newStock = supply.currentStock + quantity;
    } else if (type === "OUT" || type === "LOSS") {
      newStock = Math.max(0, supply.currentStock - quantity);
    } else if (type === "ADJUSTMENT") {
      newStock = quantity;
    }

    const effectiveUnitCost =
      type === "IN" && totalCost && totalCost > 0
        ? Math.round((totalCost / quantity) * 10000) / 10000
        : supply.unitCost;

    const effectiveTotalCost =
      totalCost !== undefined
        ? Math.round(totalCost * 100) / 100
        : Math.round(quantity * effectiveUnitCost * 100) / 100;

    const result = await prisma.$transaction(async (tx) => {
      const updatedSupply = await tx.supply.update({
        where: { id },
        data: {
          currentStock: Math.round(newStock * 100) / 100,
          ...(type === "IN" && totalCost && totalCost > 0
            ? {
                unitCost: effectiveUnitCost,
                lastPackagePrice:
                  Math.round(effectiveUnitCost * supply.packageSize * 100) /
                  100,
              }
            : {}),
        },
      });

      const movement = await tx.supplyMovement.create({
        data: {
          supplyId: id,
          type,
          quantity,
          unitCost: effectiveUnitCost,
          totalCost: effectiveTotalCost,
          reason:
            reason ||
            (type === "IN"
              ? "Reposição de estoque"
              : type === "LOSS"
                ? "Perda / falha de impressão"
                : type === "OUT"
                  ? "Consumo manual"
                  : "Ajuste de inventário"),
        },
      });

      if (type === "IN" && registerExpense && effectiveTotalCost > 0) {
        await tx.transaction.create({
          data: {
            type: "EXPENSE",
            description: `Reposição de insumo: ${supply.name} (+${quantity}${supply.unit})`,
            category:
              supply.category === "PACKAGING" ? "EMBALAGEM" : "INSUMOS",
            amount: effectiveTotalCost,
            dueDate: new Date(),
            paidAt: new Date(),
            status: "PAID",
            paymentMethod,
            supplyId: id,
          },
        });
      }

      return { supply: updatedSupply, movement };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("POST /api/supplies/[id]/movement error:", error);
    return NextResponse.json(
      { error: "Erro ao registrar movimentação." },
      { status: 500 }
    );
  }
}
