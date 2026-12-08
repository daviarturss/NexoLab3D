import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const printerSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(120),
  technology: z.enum(["FDM", "SLA"]),
  model: z.string().max(120).optional().nullable(),
  powerWatts: z.coerce.number().min(0),
  purchaseCost: z.coerce.number().min(0),
  lifespanHours: z.coerce.number().min(1),
  maintenancePerHour: z.coerce.number().min(0),
  active: z.boolean().optional().default(true),
  notes: z.string().max(500).optional().nullable(),
});

export async function GET() {
  try {
    const printers = await prisma.printer.findMany({
      orderBy: [{ active: "desc" }, { createdAt: "asc" }],
    });
    return NextResponse.json(printers);
  } catch (error) {
    console.error("GET /api/printers error:", error);
    return NextResponse.json(
      { error: "Erro ao listar impressoras." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = printerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const printer = await prisma.printer.create({
      data: parsed.data,
    });
    return NextResponse.json(printer, { status: 201 });
  } catch (error) {
    console.error("POST /api/printers error:", error);
    return NextResponse.json(
      { error: "Erro ao cadastrar impressora." },
      { status: 500 }
    );
  }
}
