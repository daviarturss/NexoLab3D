"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  CalendarClock,
  TrendingDown,
  Wallet,
  Percent,
  AlertTriangle,
  Clock,
  Layers,
  ArrowRight,
  Calculator,
  Printer,
  RefreshCw,
  Boxes,
  Settings,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { PageHeader, StatCard, Badge } from "@/components/UiPrimitives";
import {
  formatBRL,
  formatPct,
  formatDateBR,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";
import {
  formatFilamentWeight,
  getFilamentColorHex,
  getFilamentDisplayLabel,
} from "@/lib/filament-colors";

interface DashboardData {
  companyName: string;
  period: string;
  kpis: {
    revenuePaid: number;
    expensePaid: number;
    netCashflow: number;
    projectedBalance: number;
    receivablePending: number;
    payablePending: number;
    ordersRevenue: number;
    ordersNetProfit: number;
    avgMarginPct: number;
    activeOrdersCount: number;
    printersCount: number;
    totalPrintHours: number;
    fdmRevenue: number;
    slaRevenue: number;
  };
  monthlySeries: {
    month: string;
    receita: number;
    despesa: number;
    lucro: number;
  }[];
  expensesByCategory: {
    category: string;
    label: string;
    value: number;
  }[];
  dre: {
    grossRevenue: number;
    taxesAndFees: number;
    directProductionCost: number;
    contributionMargin: number;
    operatingExpenses: number;
    netResult: number;
  };
  alerts: {
    lowStockCount: number;
    lowStockSupplies: {
      id: string;
      name: string;
      currentStock: number;
      minStock: number;
      unit: string;
    }[];
    overdueCount: number;
    overdueTransactions: {
      id: string;
      description: string;
      amount: number;
      dueDate: string;
      type: string;
    }[];
  };
  filaments: {
    id: string;
    name: string;
    materialType: string | null;
    color: string | null;
    brand: string | null;
    currentStock: number;
    packageSize: number;
    minStock: number;
    unit: string;
    unitCost: number;
  }[];
  recentOrders: {
    id: string;
    orderNumber: number;
    title: string;
    customerName: string;
    status: string;
    paymentStatus: string;
    totalSale: number;
    netProfit: number;
    marginPct: number;
    createdAt: string;
  }[];
  upcomingTransactions: {
    id: string;
    type: string;
    description: string;
    amount: number;
    dueDate: string;
    status: string;
  }[];
}

const PIE_COLORS = [
  "#8ec449",
  "#608d2a",
  "#d4d4d8",
  "#71717a",
  "#a5d365",
  "#52525b",
  "#4d7c0f",
];

const PERIOD_OPTIONS = [
  { id: "month", label: "Mês atual" },
  { id: "30d", label: "30 dias" },
  { id: "90d", label: "90 dias" },
  { id: "all", label: "Tudo" },
];

export default function DashboardPage() {
  const [period, setPeriod] = useState("all");
  const [filamentFilter, setFilamentFilter] = useState("ALL");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async (selectedPeriod: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?period=${selectedPeriod}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(period);
  }, [period, loadData]);

  const isBrandNew =
    data &&
    data.recentOrders.length === 0 &&
    data.kpis.printersCount === 0 &&
    data.filaments.length === 0 &&
    data.kpis.revenuePaid === 0 &&
    data.kpis.expensePaid === 0;

  return (
    <div>
      <PageHeader
        title="Dashboard Financeiro"
        description="Visão executiva do caixa, rentabilidade dos pedidos 3D, DRE e alertas operacionais da NexoLab3D."
        actions={
          <>
            <div className="grid w-full grid-cols-4 rounded-xl border border-zinc-800 bg-zinc-900 p-1 sm:inline-flex sm:w-auto">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`rounded-lg px-2 py-1.5 text-center text-xs font-semibold transition sm:px-3 ${
                    period === opt.id
                      ? "bg-lime-400 text-zinc-950 shadow-xs"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Link
              href="/calculadora"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold text-zinc-950 shadow-xs transition hover:bg-lime-300 sm:w-auto"
            >
              <Calculator className="h-4 w-4" />
              Precificar Peça
            </Link>
          </>
        }
      />

      {loading && !data ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900">
          <RefreshCw className="h-6 w-6 animate-spin text-lime-400" />
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Quick start banner when DB is freshly zeroed */}
          {isBrandNew && (
            <div className="rounded-2xl border border-lime-400/30 bg-gradient-to-br from-zinc-900 via-zinc-900 to-lime-950/30 p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <span className="inline-flex items-center rounded-full bg-lime-400/15 px-2.5 py-0.5 text-xs font-semibold text-lime-400 ring-1 ring-lime-400/30">
                    Pronto para começar
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-white">
                    Bem-vindo ao painel da {data.companyName}!
                  </h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    Seu sistema está zerado e pronto para receber os dados reais da sua operação. Comece pelos 3 passos abaixo:
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Link
                    href="/configuracoes"
                    className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition hover:border-lime-400/50 hover:text-lime-300"
                  >
                    <Settings className="h-3.5 w-3.5 text-lime-400" />
                    1. Cadastrar Impressoras
                  </Link>
                  <Link
                    href="/estoque"
                    className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition hover:border-lime-400/50 hover:text-lime-300"
                  >
                    <Boxes className="h-3.5 w-3.5 text-lime-400" />
                    2. Adicionar Filamentos/Resinas
                  </Link>
                  <Link
                    href="/calculadora"
                    className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-lime-300"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    3. Criar Primeiro Orçamento
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Primary KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Saldo atual (caixa)"
              value={formatBRL(data.kpis.netCashflow)}
              subtext={`Lucro dos pedidos: ${formatBRL(data.kpis.ordersNetProfit)}`}
              icon={<Wallet className="h-4 w-4" />}
              tone={data.kpis.netCashflow >= 0 ? "positive" : "negative"}
            />
            <StatCard
              label="Projeção (Saldo Previsto)"
              value={formatBRL(data.kpis.projectedBalance)}
              subtext={
                data.kpis.payablePending > 0
                  ? `A receber: +${formatBRL(data.kpis.receivablePending)} • A pagar: −${formatBRL(data.kpis.payablePending)}`
                  : `A receber: +${formatBRL(data.kpis.receivablePending)}`
              }
              icon={<CalendarClock className="h-4 w-4" />}
              tone={data.kpis.projectedBalance >= 0 ? "positive" : "warning"}
            />
            <StatCard
              label="Despesas Pagas"
              value={formatBRL(data.kpis.expensePaid)}
              subtext={`A pagar: ${formatBRL(data.kpis.payablePending)}`}
              icon={<TrendingDown className="h-4 w-4" />}
              tone="negative"
            />
            <StatCard
              label="Margem Média (Pedidos)"
              value={formatPct(data.kpis.avgMarginPct)}
              subtext={`Vendas 3D: ${formatBRL(data.kpis.ordersRevenue)}`}
              icon={<Percent className="h-4 w-4" />}
              tone="info"
            />
          </div>

          {/* Operational Strip */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/90 px-5 py-4">
              <div>
                <p className="text-xs font-medium text-zinc-400">
                  Pedidos em Produção
                </p>
                <p className="mt-1 text-xl font-bold text-white tabular-nums">
                  {data.kpis.activeOrdersCount} ativos
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Printer className="h-4 w-4 text-lime-400" />
                <span>{data.kpis.printersCount} impressoras</span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/90 px-5 py-4">
              <div>
                <p className="text-xs font-medium text-zinc-400">
                  Horas de Impressão (Período)
                </p>
                <p className="mt-1 text-xl font-bold text-white tabular-nums">
                  {data.kpis.totalPrintHours.toFixed(1).replace(".", ",")} h
                </p>
              </div>
              <div className="rounded-xl bg-zinc-800 p-2 text-lime-400">
                <Clock className="h-4 w-4" />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/90 px-5 py-4">
              <div>
                <p className="text-xs font-medium text-zinc-400">
                  Mix de Receita (FDM × SLA)
                </p>
                <div className="mt-1 flex items-center gap-3 text-sm font-semibold tabular-nums">
                  <span className="text-lime-400">
                    FDM {formatBRL(data.kpis.fdmRevenue)}
                  </span>
                  <span className="text-zinc-700">|</span>
                  <span className="text-zinc-200">
                    SLA {formatBRL(data.kpis.slaRevenue)}
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-zinc-800 p-2 text-lime-400">
                <Layers className="h-4 w-4" />
              </div>
            </div>
          </div>

          {/* Estoque de Filamentos Separado por Cor */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Estoque de Filamentos por Cor
                </h2>
                <p className="text-xs text-zinc-400">
                  Saldo individual de cada cor e material — atualizado automaticamente a cada pedido.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {data.filaments.length > 0 && (
                  <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                    {[
                      { id: "ALL", label: "Todas as cores" },
                      { id: "PLA", label: "PLA" },
                      { id: "PETG", label: "PETG" },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilamentFilter(tab.id)}
                        className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                          filamentFilter === tab.id
                            ? "bg-lime-400 text-zinc-950"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}
                <Link
                  href="/estoque"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-lime-400 hover:underline"
                >
                  Gerenciar cores <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {data.filaments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-800 py-6 text-center text-sm text-zinc-500">
                Nenhuma cor de filamento cadastrada ainda.{" "}
                <Link
                  href="/estoque"
                  className="font-semibold text-lime-400 hover:underline"
                >
                  Cadastrar minhas cores de PLA / PETG
                </Link>
              </div>
            ) : (
              (() => {
                const visibleFilaments =
                  filamentFilter === "ALL"
                    ? data.filaments
                    : data.filaments.filter(
                        (f) =>
                          (f.materialType || "").toUpperCase() === filamentFilter
                      );
                if (visibleFilaments.length === 0) {
                  return (
                    <div className="rounded-xl border border-dashed border-zinc-800 py-6 text-center text-xs text-zinc-500">
                      Nenhuma cor de {filamentFilter} cadastrada.
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {visibleFilaments.map((f) => {
                      const isLow = f.currentStock <= f.minStock;
                      const pct = Math.min(
                        100,
                        (f.currentStock /
                          Math.max(1000, f.packageSize || 1000)) *
                          100
                      );
                      const swatchHex = getFilamentColorHex(f.color || f.name);
                      const label = getFilamentDisplayLabel(f);
                      const weight = formatFilamentWeight(f.currentStock);

                      return (
                        <div
                          key={f.id}
                          className={`rounded-xl border bg-zinc-950 p-4 ${
                            isLow ? "border-amber-400/50" : "border-zinc-800"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="h-7 w-7 shrink-0 rounded-full border-2 border-zinc-600 shadow-inner"
                                style={{ backgroundColor: swatchHex }}
                                title={label}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-white">
                                  {label}
                                </p>
                                {f.brand && (
                                  <p className="truncate text-[11px] text-zinc-500">
                                    {f.brand}
                                  </p>
                                )}
                              </div>
                            </div>
                            {isLow && <Badge variant="amber">Repor</Badge>}
                          </div>

                          <div className="mt-3 flex items-baseline justify-between">
                            <span className="text-xl font-bold text-lime-400 tabular-nums">
                              {weight.primary}
                            </span>
                            <span className="text-xs text-zinc-500 tabular-nums">
                              {weight.secondary}
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className={`h-full rounded-full ${
                                isLow ? "bg-amber-400" : "bg-lime-400"
                              }`}
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>

          {/* Alerts Row */}
          {(data.alerts.lowStockCount > 0 || data.alerts.overdueCount > 0) && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {data.alerts.lowStockCount > 0 && (
                <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold text-amber-300">
                      <AlertTriangle className="h-4 w-4 text-amber-400" />
                      <span>
                        {data.alerts.lowStockCount} insumo(s) abaixo do estoque mínimo
                      </span>
                    </div>
                    <Link
                      href="/estoque"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:underline"
                    >
                      Repor estoque <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {data.alerts.lowStockSupplies.map((s) => (
                      <span
                        key={s.id}
                        className="rounded-lg bg-zinc-900/90 px-2.5 py-1 text-xs font-medium text-amber-200 ring-1 ring-amber-400/30"
                      >
                        {s.name}:{" "}
                        <strong className="tabular-nums">
                          {s.currentStock}
                          {s.unit}
                        </strong>{" "}
                        (mín. {s.minStock}
                        {s.unit})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {data.alerts.overdueCount > 0 && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold text-rose-300">
                      <AlertTriangle className="h-4 w-4 text-rose-400" />
                      <span>
                        {data.alerts.overdueCount} conta(s) vencida(s) no fluxo de caixa
                      </span>
                    </div>
                    <Link
                      href="/financeiro"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-300 hover:underline"
                    >
                      Regularizar <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {data.alerts.overdueTransactions.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-lg bg-zinc-900/90 px-3 py-1.5 text-xs text-rose-200 ring-1 ring-rose-500/30"
                      >
                        <span className="truncate pr-2 font-medium">
                          {t.description}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {formatBRL(t.amount)} • venc. {formatDateBR(t.dueDate)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Evolução Mensal (Últimos 6 meses)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Comparativo entre entradas realizadas, despesas pagas e saldo líquido.
                  </p>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.monthlySeries}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fill: "#a1a1aa" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: "#a1a1aa" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `R$${v}`}
                    />
                    <Tooltip
                      formatter={(value) => formatBRL(Number(value))}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #3f3f46",
                        backgroundColor: "#18181b",
                        color: "#f4f4f5",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px", color: "#d4d4d8" }} />
                    <Bar
                      dataKey="receita"
                      name="Receitas"
                      fill="#8ec449"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="despesa"
                      name="Despesas"
                      fill="#f43f5e"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="lucro"
                      name="Saldo"
                      fill="#71717a"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
              <h2 className="text-base font-semibold text-white">
                Despesas por Categoria
              </h2>
              <p className="mb-4 text-xs text-zinc-400">
                Distribuição de gastos no período selecionado.
              </p>
              {data.expensesByCategory.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-zinc-500">
                  Sem despesas registradas no período.
                </div>
              ) : (
                <div className="h-76 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.expensesByCategory}
                        dataKey="value"
                        nameKey="label"
                        cx="50%"
                        cy="42%"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={3}
                        stroke="#18181b"
                      >
                        {data.expensesByCategory.map((_, idx) => (
                          <Cell
                            key={idx}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => formatBRL(Number(value))}
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #3f3f46",
                          backgroundColor: "#18181b",
                          color: "#f4f4f5",
                          fontSize: "12px",
                        }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: "11px" }}
                        layout="horizontal"
                        verticalAlign="bottom"
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* DRE + Recent Orders */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
            {/* DRE Gerencial */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    DRE Gerencial Simplificado
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Resultado econômico dos pedidos aprovados/entregues no período.
                  </p>
                </div>
              </div>
              <div className="divide-y divide-zinc-800 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="font-medium text-zinc-300">
                    (+) Receita Bruta de Pedidos
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-semibold text-white tabular-nums">
                    {formatBRL(data.dre.grossRevenue)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5 text-rose-400">
                  <span>(−) Impostos e Taxas de Pagamento</span>
                  <span className="shrink-0 whitespace-nowrap tabular-nums">
                    − {formatBRL(data.dre.taxesAndFees)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5 text-rose-400">
                  <span>(−) Custos Diretos 3D (Material, Energia, Máquina)</span>
                  <span className="shrink-0 whitespace-nowrap tabular-nums">
                    − {formatBRL(data.dre.directProductionCost)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg bg-zinc-800/70 px-2.5 py-2.5 font-semibold">
                  <span className="text-zinc-200">
                    (=) Margem de Contribuição
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-lime-400 tabular-nums">
                    {formatBRL(data.dre.contributionMargin)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5 text-rose-400">
                  <span>(−) Despesas Operacionais (Energia, Manut., Fixos)</span>
                  <span className="shrink-0 whitespace-nowrap tabular-nums">
                    − {formatBRL(data.dre.operatingExpenses)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-3 text-sm font-bold sm:text-base">
                  <span className="text-white">(=) Resultado Líquido</span>
                  <span
                    className={`shrink-0 whitespace-nowrap tabular-nums ${
                      data.dre.netResult >= 0
                        ? "text-lime-400"
                        : "text-rose-400"
                    }`}
                  >
                    {formatBRL(data.dre.netResult)}
                  </span>
                </div>
              </div>
            </div>

            {/* Recent Orders */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 xl:col-span-3">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Pedidos Recentes &amp; Rentabilidade
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Acompanhe receita, lucro líquido e margem por pedido.
                  </p>
                </div>
                <Link
                  href="/pedidos"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-lime-400 hover:underline"
                >
                  Ver todos <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {/* Mobile Cards for Recent Orders */}
              <div className="space-y-3 sm:hidden">
                {data.recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          #{order.orderNumber} {order.title}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {order.customerName} •{" "}
                          {PAYMENT_STATUS_LABELS[order.paymentStatus] ||
                            order.paymentStatus}
                        </p>
                      </div>
                      <Badge
                        variant={
                          order.status === "ENTREGUE"
                            ? "emerald"
                            : order.status === "IMPRIMINDO"
                              ? "lime"
                              : order.status === "ORCAMENTO"
                                ? "amber"
                                : order.status === "CANCELADO"
                                  ? "rose"
                                  : "slate"
                        }
                      >
                        {ORDER_STATUS_LABELS[order.status] || order.status}
                      </Badge>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-zinc-800/80 pt-2 text-xs tabular-nums">
                      <span className="text-zinc-400">
                        Venda:{" "}
                        <strong className="text-zinc-100">
                          {formatBRL(order.totalSale)}
                        </strong>
                      </span>
                      <span className="font-semibold text-lime-400">
                        Lucro {formatBRL(order.netProfit)} (
                        {formatPct(order.marginPct)})
                      </span>
                    </div>
                  </div>
                ))}
                {data.recentOrders.length === 0 && (
                  <p className="py-8 text-center text-sm text-zinc-500">
                    Nenhum pedido cadastrado ainda. Use a{" "}
                    <Link
                      href="/calculadora"
                      className="font-semibold text-lime-400 hover:underline"
                    >
                      Calculadora 3D
                    </Link>{" "}
                    para criar o primeiro!
                  </p>
                )}
              </div>

              {/* Desktop Table for Recent Orders */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      <th className="pb-2.5 pr-3">Pedido</th>
                      <th className="pb-2.5 pr-3">Status</th>
                      <th className="pb-2.5 pr-3 text-right">Venda</th>
                      <th className="pb-2.5 text-right">Lucro (Margem)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {data.recentOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-zinc-800/40">
                        <td className="py-3 pr-3">
                          <p className="font-medium text-white">
                            #{order.orderNumber} {order.title}
                          </p>
                          <p className="text-xs text-zinc-400">
                            {order.customerName} •{" "}
                            {PAYMENT_STATUS_LABELS[order.paymentStatus] ||
                              order.paymentStatus}
                          </p>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3">
                          <Badge
                            variant={
                              order.status === "ENTREGUE"
                                ? "emerald"
                                : order.status === "IMPRIMINDO"
                                  ? "lime"
                                  : order.status === "ORCAMENTO"
                                    ? "amber"
                                    : order.status === "CANCELADO"
                                      ? "rose"
                                      : "slate"
                            }
                          >
                            {ORDER_STATUS_LABELS[order.status] || order.status}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 text-right font-medium text-zinc-100 tabular-nums">
                          {formatBRL(order.totalSale)}
                        </td>
                        <td className="whitespace-nowrap py-3 text-right tabular-nums">
                          <span className="font-semibold text-lime-400">
                            {formatBRL(order.netProfit)}
                          </span>
                          <span className="ml-1.5 text-xs text-zinc-400">
                            ({formatPct(order.marginPct)})
                          </span>
                        </td>
                      </tr>
                    ))}
                    {data.recentOrders.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-10 text-center text-sm text-zinc-500"
                        >
                          Nenhum pedido cadastrado ainda. Use a{" "}
                          <Link
                            href="/calculadora"
                            className="font-semibold text-lime-400 hover:underline"
                          >
                            Calculadora 3D
                          </Link>{" "}
                          para criar o primeiro!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
