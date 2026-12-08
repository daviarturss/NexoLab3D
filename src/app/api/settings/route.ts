import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clearAllBusinessData, seedDemoData } from "@/lib/seed-data";

const settingsSchema = z.object({
  companyName: z.string().min(1).max(120),
  kwhPrice: z.coerce.number().min(0),
  laborHourlyRate: z.coerce.number().min(0),
  defaultFailureRatePct: z.coerce.number().min(0).max(90),
  defaultTaxRatePct: z.coerce.number().min(0).max(80),
  defaultPaymentFeePct: z.coerce.number().min(0).max(50),
  defaultProfitMarginPct: z.coerce.number().min(0).max(90),
  slaConsumablePerMl: z.coerce.number().min(0),
  monthlyFixedOverhead: z.coerce.number().min(0),
});

export async function GET() {
  try {
    const settings = await prisma.businessSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    });
    return NextResponse.json(settings);
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar configurações." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await prisma.businessSettings.upsert({
      where: { id: "default" },
      update: parsed.data,
      create: { id: "default", ...parsed.data },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/settings error:", error);
    return NextResponse.json(
      { error: "Erro ao salvar configurações." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body?.action === "clear") {
      await clearAllBusinessData(prisma);
      return NextResponse.json({
        ok: true,
        message: "Todos os dados operacionais foram limpos com sucesso.",
      });
    }
    if (body?.action === "seed") {
      await clearAllBusinessData(prisma);
      const res = await seedDemoData(prisma);
      return NextResponse.json({ ok: true, message: res.message });
    }
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/settings error:", error);
    return NextResponse.json(
      { error: "Erro ao executar ação de banco de dados." },
      { status: 500 }
    );
  }
}
