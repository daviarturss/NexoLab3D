import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const orderItemSchema = z.object({
  description: z.string().min(1),
  technology: z.enum(["FDM", "SLA"]).default("FDM"),
  printerId: z.string().optional().nullable(),
  supplyId: z.string().optional().nullable(),
  quantity: z.coerce.number().int().min(1).default(1),
  materialAmount: z.coerce.number().min(0).default(0),
  printTimeHours: z.coerce.number().min(0).default(0),
  laborMinutes: z.coerce.number().min(0).default(0),
  materialCost: z.coerce.number().min(0).default(0),
  energyCost: z.coerce.number().min(0).default(0),
  machineCost: z.coerce.number().min(0).default(0),
  laborCost: z.coerce.number().min(0).default(0),
  extraCost: z.coerce.number().min(0).default(0),
  failureCost: z.coerce.number().min(0).default(0),
  totalCost: z.coerce.number().min(0).default(0),
  salePrice: z.coerce.number().min(0).default(0),
  feesAndTaxes: z.coerce.number().min(0).default(0),
  netProfit: z.coerce.number().default(0),
});

const createOrderSchema = z.object({
  customerId: z.string().optional().nullable(),
  title: z.string().min(1, "Título do pedido é obrigatório").max(160),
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
    .default("ORCAMENTO"),
  paymentStatus: z.enum(["PENDENTE", "PARCIAL", "PAGO"]).default("PENDENTE"),
  paymentMethod: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  paidAmount: z.coerce.number().min(0).optional().default(0),
  notes: z.string().max(1000).optional().nullable(),
  deductStockNow: z.boolean().optional(),
  registerTransactionNow: z.boolean().optional().default(false),
  items: z.array(orderItemSchema).min(1, "Adicione ao menos 1 item ao pedido"),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const paymentStatus = searchParams.get("paymentStatus");

  try {

    const orders = await prisma.order.findMany({
      where: {
        ...(status && status !== "ALL" ? { status } : {}),
        ...(paymentStatus && paymentStatus !== "ALL" ? { paymentStatus } : {}),
      },
      include: {
        customer: true,
        items: {
          include: {
            printer: { select: { id: true, name: true, technology: true } },
            supply: {
              select: { id: true, name: true, unit: true, currentStock: true },
            },
          },
        },
        transactions: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json(
      { error: "Erro ao listar pedidos." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const totalCost =
      Math.round(
        data.items.reduce((sum, i) => sum + i.totalCost, 0) * 100
      ) / 100;
    const totalSale =
      Math.round(
        data.items.reduce((sum, i) => sum + i.salePrice, 0) * 100
      ) / 100;
    const feesAndTaxes =
      Math.round(
        data.items.reduce((sum, i) => sum + i.feesAndTaxes, 0) * 100
      ) / 100;
    const netProfit =
      Math.round((totalSale - totalCost - feesAndTaxes) * 100) / 100;
    const marginPct =
      totalSale > 0 ? Math.round((netProfit / totalSale) * 1000) / 10 : 0;

    const paidAmount =
      data.paymentStatus === "PAGO"
        ? totalSale
        : data.paymentStatus === "PARCIAL"
          ? Math.min(totalSale, data.paidAmount || 0)
          : 0;

    const shouldDeductStock =
      data.deductStockNow ??
      !["ORCAMENTO", "CANCELADO"].includes(data.status);

    const order = await prisma.$transaction(async (tx) => {
      const lastOrder = await tx.order.findFirst({
        orderBy: { orderNumber: "desc" },
        select: { orderNumber: true },
      });
      const nextNumber = (lastOrder?.orderNumber ?? 1000) + 1;

      const created = await tx.order.create({
        data: {
          orderNumber: nextNumber,
          customerId: data.customerId || null,
          title: data.title,
          status: data.status,
          paymentStatus: data.paymentStatus,
          paymentMethod: data.paymentMethod || "PIX",
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          paidAmount,
          totalCost,
          totalSale,
          feesAndTaxes,
          netProfit,
          marginPct,
          stockDeducted: shouldDeductStock,
          notes: data.notes || null,
          items: {
            create: data.items.map((item) => ({
              description: item.description,
              technology: item.technology,
              printerId: item.printerId || null,
              supplyId: item.supplyId || null,
              quantity: item.quantity,
              materialAmount: item.materialAmount,
              printTimeHours: item.printTimeHours,
              laborMinutes: item.laborMinutes,
              materialCost: item.materialCost,
              energyCost: item.energyCost,
              machineCost: item.machineCost,
              laborCost: item.laborCost,
              extraCost: item.extraCost,
              failureCost: item.failureCost,
              totalCost: item.totalCost,
              salePrice: item.salePrice,
              feesAndTaxes: item.feesAndTaxes,
              netProfit: item.netProfit,
            })),
          },
        },
        include: {
          customer: true,
          items: true,
        },
      });

      if (shouldDeductStock) {
        for (const item of data.items) {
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
                  reason: `Consumo Pedido #${nextNumber} — ${data.title}`,
                  orderId: created.id,
                },
              });
            }
          }
        }
      }

      if (data.registerTransactionNow && totalSale > 0) {
        if (data.paymentStatus === "PAGO") {
          await tx.transaction.create({
            data: {
              type: "INCOME",
              description: `Pedido #${nextNumber} — ${data.title}`,
              category: "VENDA_PEDIDO",
              amount: totalSale,
              dueDate: new Date(),
              paidAt: new Date(),
              status: "PAID",
              paymentMethod: data.paymentMethod || "PIX",
              orderId: created.id,
            },
          });
        } else if (data.paymentStatus === "PARCIAL" && paidAmount > 0) {
          await tx.transaction.create({
            data: {
              type: "INCOME",
              description: `Sinal Pedido #${nextNumber} — ${data.title}`,
              category: "VENDA_PEDIDO",
              amount: paidAmount,
              dueDate: new Date(),
              paidAt: new Date(),
              status: "PAID",
              paymentMethod: data.paymentMethod || "PIX",
              orderId: created.id,
            },
          });
          const remaining = Math.round((totalSale - paidAmount) * 100) / 100;
          if (remaining > 0) {
            await tx.transaction.create({
              data: {
                type: "INCOME",
                description: `Saldo Pedido #${nextNumber} — ${data.title}`,
                category: "VENDA_PEDIDO",
                amount: remaining,
                dueDate: data.dueDate ? new Date(data.dueDate) : new Date(),
                status: "PENDING",
                paymentMethod: data.paymentMethod || "PIX",
                orderId: created.id,
              },
            });
          }
        } else if (data.status !== "ORCAMENTO" && data.status !== "CANCELADO") {
          await tx.transaction.create({
            data: {
              type: "INCOME",
              description: `Pedido #${nextNumber} — ${data.title}`,
              category: "VENDA_PEDIDO",
              amount: totalSale,
              dueDate: data.dueDate ? new Date(data.dueDate) : new Date(),
              status: "PENDING",
              paymentMethod: data.paymentMethod || "PIX",
              orderId: created.id,
            },
          });
        }
      }

      return created;
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json(
      { error: "Erro ao criar pedido." },
      { status: 500 }
    );
  }
}
