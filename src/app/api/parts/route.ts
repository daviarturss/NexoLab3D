import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const savedPartSchema = z.object({
  name: z.string().min(1, "Nome da peça é obrigatório").max(160),
  technology: z.enum(["FDM", "SLA"]).default("FDM"),
  printerId: z.string().optional().nullable(),
  supplyId: z.string().optional().nullable(),
  materialPerUnit: z.coerce.number().min(0).default(0),
  materialUnitCost: z.coerce.number().min(0).default(0.12),
  printHours: z.coerce.number().int().min(0).default(0),
  printMinutes: z.coerce.number().int().min(0).max(59).default(0),
  laborMinutes: z.coerce.number().min(0).default(0),
  extraCost: z.coerce.number().min(0).default(0),
  failureRatePct: z.coerce.number().min(0).max(90).default(10),
  taxRatePct: z.coerce.number().min(0).max(80).default(6),
  paymentFeePct: z.coerce.number().min(0).max(50).default(3.5),
  mode: z.enum(["MARGIN", "FIXED_PRICE"]).default("MARGIN"),
  targetMarginPct: z.coerce.number().min(0).max(95).default(45),
  fixedSalePrice: z.coerce.number().min(0).default(0),
  unitCost: z.coerce.number().min(0).default(0),
  unitSalePrice: z.coerce.number().min(0).default(0),
  unitProfit: z.coerce.number().default(0),
  notes: z.string().max(500).optional().nullable(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();

  try {
    const parts = await prisma.savedPart.findMany({
      where: q
        ? {
            name: {
              contains: q,
              mode: "insensitive",
            },
          }
        : undefined,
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
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(parts);
  } catch (error) {
    console.error("GET /api/parts error:", error);
    return NextResponse.json(
      { error: "Erro ao listar peças salvas." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = savedPartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const part = await prisma.savedPart.create({
      data: {
        ...d,
        printerId: d.printerId || null,
        supplyId: d.supplyId || null,
        notes: d.notes || null,
      },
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

    return NextResponse.json(part, { status: 201 });
  } catch (error) {
    console.error("POST /api/parts error:", error);
    return NextResponse.json(
      { error: "Erro ao salvar peça no histórico." },
      { status: 500 }
    );
  }
}
