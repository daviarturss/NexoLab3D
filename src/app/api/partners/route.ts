import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const partnerSchema = z.object({
  name: z.string().min(1, "Nome do sócio é obrigatório").max(120),
  role: z.string().max(120).optional().nullable(),
  sharePct: z.coerce
    .number()
    .min(0.1, "Percentual deve ser maior que 0%")
    .max(100, "Percentual máximo é 100%"),
  pixKey: z.string().max(160).optional().nullable(),
  active: z.boolean().optional().default(true),
  notes: z.string().max(400).optional().nullable(),
});

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export async function GET() {
  try {
    const [partners, distributions, allTransactions] = await Promise.all([
      prisma.partner.findMany({
        include: {
          payouts: {
            select: {
              id: true,
              amount: true,
              status: true,
            },
          },
        },
        orderBy: [{ sharePct: "desc" }, { createdAt: "asc" }],
      }),
      prisma.profitDistribution.findMany({
        include: {
          payouts: {
            orderBy: [{ partnerName: "asc" }, { installmentNumber: "asc" }],
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.transaction.findMany({
        select: { type: true, amount: true, status: true },
      }),
    ]);

    const cashBalance = round2(
      allTransactions
        .filter((t) => t.status === "PAID")
        .reduce((acc, t) => acc + (t.type === "INCOME" ? t.amount : -t.amount), 0)
    );
    const projectedBalance = round2(
      allTransactions.reduce(
        (acc, t) => acc + (t.type === "INCOME" ? t.amount : -t.amount),
        0
      )
    );

    const enrichedPartners = partners.map((p) => {
      const totalPaid = round2(
        p.payouts
          .filter((x) => x.status === "PAID")
          .reduce((s, x) => s + x.amount, 0)
      );
      const totalPending = round2(
        p.payouts
          .filter((x) => x.status !== "PAID")
          .reduce((s, x) => s + x.amount, 0)
      );
      return {
        id: p.id,
        name: p.name,
        role: p.role,
        sharePct: p.sharePct,
        pixKey: p.pixKey,
        active: p.active,
        notes: p.notes,
        totalPaid,
        totalPending,
      };
    });

    const totalPartnersPct = round2(
      enrichedPartners
        .filter((p) => p.active)
        .reduce((s, p) => s + p.sharePct, 0)
    );
    const companyReservePct = round2(Math.max(0, 100 - totalPartnersPct));

    const totalCompanyReservedHistory = round2(
      distributions.reduce((s, d) => s + d.companyAmount, 0)
    );
    const totalDistributedHistory = round2(
      distributions.reduce((s, d) => s + d.partnersAmount, 0)
    );

    return NextResponse.json({
      partners: enrichedPartners,
      distributions,
      summary: {
        cashBalance,
        projectedBalance,
        totalPartnersPct,
        companyReservePct,
        totalCompanyReservedHistory,
        totalDistributedHistory,
      },
    });
  } catch (error) {
    console.error("GET /api/partners error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar divisão de sócios." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = partnerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const activePartners = await prisma.partner.findMany({
      where: { active: true },
      select: { sharePct: true },
    });
    const currentSum = activePartners.reduce((s, p) => s + p.sharePct, 0);
    if (parsed.data.active && currentSum + parsed.data.sharePct > 100.001) {
      return NextResponse.json(
        {
          error: `A soma das participações ultrapassaria 100% (atual: ${currentSum.toFixed(1)}%, disponível: ${(100 - currentSum).toFixed(1)}%).`,
        },
        { status: 400 }
      );
    }

    const partner = await prisma.partner.create({
      data: {
        name: parsed.data.name,
        role: parsed.data.role || null,
        sharePct: round2(parsed.data.sharePct),
        pixKey: parsed.data.pixKey || null,
        active: parsed.data.active,
        notes: parsed.data.notes || null,
      },
    });

    return NextResponse.json(partner, { status: 201 });
  } catch (error) {
    console.error("POST /api/partners error:", error);
    return NextResponse.json(
      { error: "Erro ao cadastrar sócio." },
      { status: 500 }
    );
  }
}
