import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const distributionSchema = z.object({
  title: z.string().min(1, "Informe uma descrição para a divisão").max(160),
  totalAmount: z.coerce.number().positive("Valor base deve ser maior que zero"),
  installments: z.coerce.number().int().min(1).max(24).default(1),
  referenceDate: z.string().optional(),
  notes: z.string().max(500).optional().nullable(),
  deductFromCashFlow: z.boolean().optional().default(false),
});

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = distributionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const partners = await prisma.partner.findMany({
      where: { active: true },
      orderBy: [{ sharePct: "desc" }, { createdAt: "asc" }],
    });

    if (partners.length === 0) {
      return NextResponse.json(
        { error: "Cadastre ao menos um sócio antes de registrar uma divisão." },
        { status: 400 }
      );
    }

    const totalPartnersPct = round2(
      partners.reduce((s, p) => s + p.sharePct, 0)
    );
    if (totalPartnersPct > 100.001) {
      return NextResponse.json(
        { error: "A soma dos percentuais dos sócios excede 100%." },
        { status: 400 }
      );
    }

    const companyPct = round2(Math.max(0, 100 - totalPartnersPct));
    const totalAmount = round2(parsed.data.totalAmount);
    const partnersAmount = round2(totalAmount * (totalPartnersPct / 100));
    const companyAmount = round2(totalAmount - partnersAmount);
    const installments = parsed.data.installments;

    const baseDate = parsed.data.referenceDate
      ? new Date(
          parsed.data.referenceDate +
            (parsed.data.referenceDate.length === 10 ? "T12:00:00" : "")
        )
      : new Date();

    const payoutsData: {
      partnerId: string;
      partnerName: string;
      sharePct: number;
      installmentNumber: number;
      totalInstallments: number;
      amount: number;
      dueDate: Date;
      status: string;
    }[] = [];

    for (const p of partners) {
      const partnerTotal = round2(totalAmount * (p.sharePct / 100));
      const baseInstallment = Math.floor((partnerTotal / installments) * 100) / 100;
      const remainder = round2(partnerTotal - baseInstallment * installments);

      for (let i = 1; i <= installments; i++) {
        const due = new Date(baseDate);
        due.setMonth(due.getMonth() + (i - 1));
        const amount = i === installments ? round2(baseInstallment + remainder) : baseInstallment;

        payoutsData.push({
          partnerId: p.id,
          partnerName: p.name,
          sharePct: p.sharePct,
          installmentNumber: i,
          totalInstallments: installments,
          amount,
          dueDate: due,
          status: "PENDING",
        });
      }
    }

    const created = await prisma.$transaction(async (tx) => {
      const dist = await tx.profitDistribution.create({
        data: {
          title: parsed.data.title,
          totalAmount,
          partnersTotalPct: totalPartnersPct,
          partnersAmount,
          companyPct,
          companyAmount,
          installments,
          referenceDate: baseDate,
          notes: parsed.data.notes || null,
          payouts: {
            create: payoutsData,
          },
        },
        include: {
          payouts: {
            orderBy: [{ partnerName: "asc" }, { installmentNumber: "asc" }],
          },
        },
      });

      if (parsed.data.deductFromCashFlow && partnersAmount > 0) {
        await tx.transaction.create({
          data: {
            type: "EXPENSE",
            description: `Retirada de Sócios — ${parsed.data.title}`,
            category: "PRO_LABORE",
            amount: partnersAmount,
            dueDate: baseDate,
            paidAt: baseDate,
            status: "PAID",
            paymentMethod: "PIX",
            notes: `Saque proporcional dos sócios (${totalPartnersPct}% de base ${totalAmount.toFixed(2)})`,
          },
        });
      }

      return dist;
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/distributions error:", error);
    return NextResponse.json(
      { error: "Erro ao registrar divisão de sócios." },
      { status: 500 }
    );
  }
}
