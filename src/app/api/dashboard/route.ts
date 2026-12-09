import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TRANSACTION_CATEGORY_LABELS } from "@/lib/format";

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const MONTH_NAMES = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") || "all"; // "30d" | "90d" | "month" | "all"

  try {

    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );

    // Atualiza vencidas automaticamente
    await prisma.transaction.updateMany({
      where: {
        status: "PENDING",
        dueDate: { lt: todayStart },
      },
      data: { status: "OVERDUE" },
    });

    let startDate: Date | null = null;
    if (period === "month") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === "30d") {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (period === "90d") {
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    }

    const [settings, allTransactions, allOrders, supplies, printersCount] =
      await Promise.all([
        prisma.businessSettings.upsert({
          where: { id: "default" },
          update: {},
          create: { id: "default" },
        }),
        prisma.transaction.findMany({
          orderBy: { dueDate: "desc" },
        }),
        prisma.order.findMany({
          include: {
            customer: { select: { name: true } },
            items: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.supply.findMany({
          where: { active: true },
          orderBy: [{ materialType: "asc" }, { color: "asc" }, { name: "asc" }],
        }),
        prisma.printer.count({ where: { active: true } }),
      ]);

    const periodTransactions = startDate
      ? allTransactions.filter((t) => new Date(t.dueDate) >= startDate!)
      : allTransactions;

    const periodOrders = (
      startDate
        ? allOrders.filter((o) => new Date(o.createdAt) >= startDate!)
        : allOrders
    ).filter((o) => o.status !== "CANCELADO" && o.status !== "ORCAMENTO");

    // Fluxo realizado no período
    const revenuePaid = round2(
      periodTransactions
        .filter((t) => t.type === "INCOME" && t.status === "PAID")
        .reduce((s, t) => s + t.amount, 0)
    );
    const expensePaid = round2(
      periodTransactions
        .filter((t) => t.type === "EXPENSE" && t.status === "PAID")
        .reduce((s, t) => s + t.amount, 0)
    );
    const netCashflow = round2(revenuePaid - expensePaid);

    // Contas em aberto (global)
    const receivablePending = round2(
      allTransactions
        .filter((t) => t.type === "INCOME" && t.status !== "PAID")
        .reduce((s, t) => s + t.amount, 0)
    );
    const payablePending = round2(
      allTransactions
        .filter((t) => t.type === "EXPENSE" && t.status !== "PAID")
        .reduce((s, t) => s + t.amount, 0)
    );
    const projectedBalance = round2(
      netCashflow + receivablePending - payablePending
    );

    const overdueTransactions = allTransactions.filter(
      (t) => t.status === "OVERDUE"
    );

    // Margem e pedidos no período
    const ordersRevenue = round2(
      periodOrders.reduce((s, o) => s + o.totalSale, 0)
    );
    const ordersDirectCost = round2(
      periodOrders.reduce((s, o) => s + o.totalCost, 0)
    );
    const ordersTaxesAndFees = round2(
      periodOrders.reduce((s, o) => s + o.feesAndTaxes, 0)
    );
    const ordersNetProfit = round2(
      periodOrders.reduce((s, o) => s + o.netProfit, 0)
    );
    const avgMarginPct =
      ordersRevenue > 0 ? round2((ordersNetProfit / ordersRevenue) * 100) : 0;

    // Série mensal (últimos 6 meses)
    const monthlySeries: {
      month: string;
      receita: number;
      despesa: number;
      lucro: number;
    }[] = [];

    for (let i = 5; i >= 0; i--) {
      const ref = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = ref.getFullYear();
      const m = ref.getMonth();
      const label = `${MONTH_NAMES[m]}/${String(y).slice(2)}`;

      const monthTxs = allTransactions.filter((t) => {
        const d = new Date(t.paidAt || t.dueDate);
        return (
          t.status === "PAID" && d.getFullYear() === y && d.getMonth() === m
        );
      });

      const rec = round2(
        monthTxs
          .filter((t) => t.type === "INCOME")
          .reduce((s, t) => s + t.amount, 0)
      );
      const desp = round2(
        monthTxs
          .filter((t) => t.type === "EXPENSE")
          .reduce((s, t) => s + t.amount, 0)
      );

      monthlySeries.push({
        month: label,
        receita: rec,
        despesa: desp,
        lucro: round2(rec - desp),
      });
    }

    // Despesas por categoria no período
    const categoryMap = new Map<string, number>();
    for (const t of periodTransactions.filter((x) => x.type === "EXPENSE")) {
      const prev = categoryMap.get(t.category) || 0;
      categoryMap.set(t.category, prev + t.amount);
    }
    const expensesByCategory = Array.from(categoryMap.entries())
      .map(([category, value]) => ({
        category,
        label: TRANSACTION_CATEGORY_LABELS[category] || category,
        value: round2(value),
      }))
      .sort((a, b) => b.value - a.value);

    // DRE Gerencial Simplificado (baseado nos pedidos e despesas do período)
    const nonSupplyOperatingExpenses = round2(
      periodTransactions
        .filter(
          (t) =>
            t.type === "EXPENSE" &&
            t.status === "PAID" &&
            !["INSUMOS", "EMBALAGEM", "IMPOSTOS"].includes(t.category)
        )
        .reduce((s, t) => s + t.amount, 0)
    );

    const contributionMargin = round2(
      ordersRevenue - ordersTaxesAndFees - ordersDirectCost
    );
    const dre = {
      grossRevenue: ordersRevenue,
      taxesAndFees: ordersTaxesAndFees,
      directProductionCost: ordersDirectCost,
      contributionMargin,
      operatingExpenses: nonSupplyOperatingExpenses,
      netResult: round2(contributionMargin - nonSupplyOperatingExpenses),
    };

    // Receita por tecnologia (FDM vs SLA)
    let fdmRevenue = 0;
    let slaRevenue = 0;
    let totalPrintHours = 0;
    for (const o of periodOrders) {
      for (const item of o.items) {
        totalPrintHours += item.printTimeHours;
        if (item.technology === "SLA") slaRevenue += item.salePrice;
        else fdmRevenue += item.salePrice;
      }
    }

    // Alertas
    const lowStockSupplies = supplies.filter(
      (s) => s.currentStock <= s.minStock
    );
    const activeOrdersCount = allOrders.filter((o) =>
      ["APROVADO", "IMPRIMINDO", "POS_PROCESSAMENTO", "PRONTO"].includes(
        o.status
      )
    ).length;

    const upcomingTransactions = allTransactions
      .filter((t) => t.status !== "PAID")
      .sort(
        (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      )
      .slice(0, 6);

    const recentOrders = allOrders.slice(0, 6).map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      title: o.title,
      customerName: o.customer?.name || "Cliente avulso",
      status: o.status,
      paymentStatus: o.paymentStatus,
      totalSale: o.totalSale,
      netProfit: o.netProfit,
      marginPct: o.marginPct,
      createdAt: o.createdAt,
    }));

    return NextResponse.json({
      companyName: settings.companyName,
      period,
      kpis: {
        revenuePaid,
        expensePaid,
        netCashflow,
        projectedBalance,
        receivablePending,
        payablePending,
        ordersRevenue,
        ordersNetProfit,
        avgMarginPct,
        activeOrdersCount,
        printersCount,
        totalPrintHours: round2(totalPrintHours),
        fdmRevenue: round2(fdmRevenue),
        slaRevenue: round2(slaRevenue),
      },
      monthlySeries,
      expensesByCategory,
      dre,
      alerts: {
        lowStockCount: lowStockSupplies.length,
        lowStockSupplies: lowStockSupplies.slice(0, 5),
        overdueCount: overdueTransactions.length,
        overdueTransactions: overdueTransactions.slice(0, 5),
      },
      filaments: supplies
        .filter((s) => s.category === "FILAMENT")
        .map((s) => ({
          id: s.id,
          name: s.name,
          materialType: s.materialType,
          color: s.color,
          brand: s.brand,
          currentStock: s.currentStock,
          packageSize: s.packageSize,
          minStock: s.minStock,
          unit: s.unit,
          unitCost: s.unitCost,
        })),
      recentOrders,
      upcomingTransactions,
    });
  } catch (error) {
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar dashboard financeiro." },
      { status: 500 }
    );
  }
}
