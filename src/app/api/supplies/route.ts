import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const supplySchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(120),
  category: z.enum([
    "FILAMENT",
    "RESIN",
    "FINISHED_PRODUCT",
    "PACKAGING",
    "POST_PROCESSING",
    "PART",
  ]),
  materialType: z.string().max(60).optional().nullable(),
  color: z.string().max(60).optional().nullable(),
  brand: z.string().max(60).optional().nullable(),
  unit: z.enum(["g", "ml", "un", "pct", "m"]).default("g"),
  packageSize: z.coerce.number().positive(),
  currentStock: z.coerce.number().min(0),
  minStock: z.coerce.number().min(0),
  lastPackagePrice: z.coerce.number().min(0),
  notes: z.string().max(500).optional().nullable(),
  registerExpense: z.boolean().optional().default(false),
  paymentMethod: z.string().optional().default("PIX"),
});

export async function GET() {
  try {
    const supplies = await prisma.supply.findMany({
      include: {
        movements: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
      orderBy: [{ active: "desc" }, { category: "asc" }, { name: "asc" }],
    });
    return NextResponse.json(supplies);
  } catch (error) {
    console.error("GET /api/supplies error:", error);
    return NextResponse.json(
      { error: "Erro ao listar insumos." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = supplySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { registerExpense, paymentMethod, ...data } = parsed.data;
    const unitCost =
      data.packageSize > 0
        ? Math.round((data.lastPackagePrice / data.packageSize) * 10000) / 10000
        : 0;

    const supply = await prisma.$transaction(async (tx) => {
      const created = await tx.supply.create({
        data: {
          ...data,
          unitCost,
        },
      });

      if (data.currentStock > 0) {
        const totalCost =
          Math.round(data.currentStock * unitCost * 100) / 100;
        await tx.supplyMovement.create({
          data: {
            supplyId: created.id,
            type: "IN",
            quantity: data.currentStock,
            unitCost,
            totalCost,
            reason: "Estoque inicial cadastrado",
          },
        });

        if (registerExpense && totalCost > 0) {
          await tx.transaction.create({
            data: {
              type: "EXPENSE",
              description: `Compra inicial de insumo: ${created.name}`,
              category:
                created.category === "PACKAGING" ? "EMBALAGEM" : "INSUMOS",
              amount: totalCost,
              dueDate: new Date(),
              paidAt: new Date(),
              status: "PAID",
              paymentMethod,
              supplyId: created.id,
            },
          });
        }
      }

      return created;
    });

    return NextResponse.json(supply, { status: 201 });
  } catch (error) {
    console.error("POST /api/supplies error:", error);
    return NextResponse.json(
      { error: "Erro ao cadastrar insumo." },
      { status: 500 }
    );
  }
}
