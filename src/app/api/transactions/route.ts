import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const transactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  description: z.string().min(1, "Descrição é obrigatória").max(200),
  category: z.string().min(1),
  amount: z.coerce.number().positive("Valor deve ser maior que zero"),
  dueDate: z.string().min(1),
  paidAt: z.string().optional().nullable(),
  status: z.enum(["PENDING", "PAID", "OVERDUE"]).default("PENDING"),
  paymentMethod: z.string().optional().nullable(),
  orderId: z.string().optional().nullable(),
  supplyId: z.string().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const status = searchParams.get("status");
  const month = searchParams.get("month"); // formato YYYY-MM

  try {

    let dateFilter: { gte?: Date; lt?: Date } | undefined;
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      dateFilter = {
        gte: new Date(y, m - 1, 1),
        lt: new Date(y, m, 1),
      };
    }

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // Atualiza automaticamente pendentes vencidas para OVERDUE
    await prisma.transaction.updateMany({
      where: {
        status: "PENDING",
        dueDate: { lt: now },
      },
      data: { status: "OVERDUE" },
    });

    const transactions = await prisma.transaction.findMany({
      where: {
        ...(type && type !== "ALL" ? { type } : {}),
        ...(status && status !== "ALL" ? { status } : {}),
        ...(dateFilter ? { dueDate: dateFilter } : {}),
      },
      include: {
        order: { select: { id: true, orderNumber: true, title: true } },
        supply: { select: { id: true, name: true } },
      },
      orderBy: [{ dueDate: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json(transactions);
  } catch (error) {
    console.error("GET /api/transactions error:", error);
    return NextResponse.json(
      { error: "Erro ao listar lançamentos financeiros." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = transactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const dueDate = new Date(d.dueDate + (d.dueDate.length === 10 ? "T12:00:00" : ""));
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let effectiveStatus = d.status;
    if (effectiveStatus === "PENDING" && dueDate < today) {
      effectiveStatus = "OVERDUE";
    }

    const created = await prisma.transaction.create({
      data: {
        type: d.type,
        description: d.description,
        category: d.category,
        amount: Math.round(d.amount * 100) / 100,
        dueDate,
        paidAt:
          effectiveStatus === "PAID"
            ? d.paidAt
              ? new Date(d.paidAt + (d.paidAt.length === 10 ? "T12:00:00" : ""))
              : new Date()
            : null,
        status: effectiveStatus,
        paymentMethod: d.paymentMethod || "PIX",
        orderId: d.orderId || null,
        supplyId: d.supplyId || null,
        notes: d.notes || null,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/transactions error:", error);
    return NextResponse.json(
      { error: "Erro ao criar lançamento financeiro." },
      { status: 500 }
    );
  }
}
