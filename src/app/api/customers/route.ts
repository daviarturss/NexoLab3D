import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const customerSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(120),
  phone: z.string().max(40).optional().nullable(),
  email: z.string().max(120).optional().nullable(),
  document: z.string().max(40).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export async function GET() {
  try {
    const customers = await prisma.customer.findMany({
      include: {
        orders: {
          select: {
            id: true,
            orderNumber: true,
            title: true,
            status: true,
            paymentStatus: true,
            totalSale: true,
            netProfit: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const enriched = customers.map((c) => {
      const validOrders = c.orders.filter((o) => o.status !== "CANCELADO");
      const totalSpent = validOrders.reduce((acc, o) => acc + o.totalSale, 0);
      const totalProfit = validOrders.reduce((acc, o) => acc + o.netProfit, 0);
      return {
        ...c,
        ordersCount: validOrders.length,
        totalSpent: Math.round(totalSpent * 100) / 100,
        totalProfit: Math.round(totalProfit * 100) / 100,
      };
    });

    return NextResponse.json(enriched);
  } catch (error) {
    console.error("GET /api/customers error:", error);
    return NextResponse.json(
      { error: "Erro ao listar clientes." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const customer = await prisma.customer.create({
      data: parsed.data,
    });
    return NextResponse.json(customer, { status: 201 });
  } catch (error) {
    console.error("POST /api/customers error:", error);
    return NextResponse.json(
      { error: "Erro ao cadastrar cliente." },
      { status: 500 }
    );
  }
}
