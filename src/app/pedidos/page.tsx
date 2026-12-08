"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calculator,
  CheckCircle2,
  PackageMinus,
  Copy,
  Check,
  Trash2,
  ClipboardList,
  DollarSign,
  TrendingUp,
  Clock,
} from "lucide-react";
import {
  PageHeader,
  StatCard,
  Badge,
  ToastBanner,
} from "@/components/UiPrimitives";
import {
  formatBRL,
  formatPct,
  formatDateBR,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

interface OrderItem {
  id: string;
  description: string;
  technology: string;
  quantity: number;
  materialAmount: number;
  printTimeHours: number;
  totalCost: number;
  salePrice: number;
  netProfit: number;
  printer?: { name: string; technology: string } | null;
  supply?: { name: string; unit: string } | null;
}

interface Order {
  id: string;
  orderNumber: number;
  title: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  dueDate: string | null;
  paidAmount: number;
  totalCost: number;
  totalSale: number;
  feesAndTaxes: number;
  netProfit: number;
  marginPct: number;
  stockDeducted: boolean;
  notes: string | null;
  createdAt: string;
  customer?: { id: string; name: string; phone: string | null } | null;
  items: OrderItem[];
}

const STATUS_LIST = [
  "ORCAMENTO",
  "APROVADO",
  "IMPRIMINDO",
  "POS_PROCESSAMENTO",
  "PRONTO",
  "ENTREGUE",
  "CANCELADO",
];

export default function PedidosPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/orders");
      if (res.ok) setOrders(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (paymentFilter !== "ALL" && o.paymentStatus !== paymentFilter)
        return false;
      return true;
    });
  }, [orders, statusFilter, paymentFilter]);

  const stats = useMemo(() => {
    const active = orders.filter(
      (o) => o.status !== "CANCELADO" && o.status !== "ORCAMENTO"
    );
    const totalSales = active.reduce((s, o) => s + o.totalSale, 0);
    const totalProfit = active.reduce((s, o) => s + o.netProfit, 0);
    const avgMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;
    const inProduction = orders.filter((o) =>
      ["APROVADO", "IMPRIMINDO", "POS_PROCESSAMENTO", "PRONTO"].includes(
        o.status
      )
    ).length;
    return { totalSales, totalProfit, avgMargin, inProduction };
  }, [orders]);

  async function updateStatus(orderId: string, status: string) {
    const prevOrder = orders.find((o) => o.id === orderId);
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const updated = await res.json();
      const autoDeducted = !prevOrder?.stockDeducted && updated.stockDeducted;
      const autoReturned = prevOrder?.stockDeducted && !updated.stockDeducted;
      setToast({
        type: "success",
        message: autoDeducted
          ? `Status atualizado para ${ORDER_STATUS_LABELS[status]} e gramatura do filamento descontada do estoque automaticamente!`
          : autoReturned
            ? `Pedido cancelado e gramatura devolvida ao estoque de filamentos!`
            : `Status atualizado para ${ORDER_STATUS_LABELS[status]}.`,
      });
      loadOrders();
    }
  }

  async function deductStock(order: Order) {
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DEDUCT_STOCK" }),
    });
    if (res.ok) {
      setToast({
        type: "success",
        message: `Estoque baixado automaticamente para o Pedido #${order.orderNumber}!`,
      });
      loadOrders();
    } else {
      setToast({ type: "error", message: "Erro ao dar baixa no estoque." });
    }
  }

  async function markPaid(order: Order) {
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "MARK_PAID",
        paymentMethod: order.paymentMethod || "PIX",
      }),
    });
    if (res.ok) {
      setToast({
        type: "success",
        message: `Pagamento do Pedido #${order.orderNumber} confirmado e lançado no Fluxo de Caixa!`,
      });
      loadOrders();
    } else {
      setToast({ type: "error", message: "Erro ao registrar pagamento." });
    }
  }

  async function deleteOrder(order: Order) {
    const confirmMsg = order.stockDeducted
      ? `Excluir o Pedido #${order.orderNumber} (${order.title})?\n\nA gramatura de filamento descontada será devolvida automaticamente ao estoque.`
      : `Excluir o Pedido #${order.orderNumber} (${order.title})?`;
    if (!confirm(confirmMsg)) return;
    const res = await fetch(`/api/orders/${order.id}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setToast({
        type: "success",
        message: data.stockReturned
          ? `Pedido #${order.orderNumber} removido e ${data.returnedGrams}g devolvidos automaticamente ao estoque de filamentos!`
          : "Pedido removido.",
      });
      loadOrders();
    }
  }

  function copyWhatsApp(order: Order) {
    const lines = [
      `📦 *Pedido #${order.orderNumber} — ${order.title}*`,
      order.customer ? `👤 Cliente: ${order.customer.name}` : "",
      `📌 Status: ${ORDER_STATUS_LABELS[order.status] || order.status}`,
      order.dueDate ? `📅 Prazo: ${formatDateBR(order.dueDate)}` : "",
      `💰 Valor total: *${formatBRL(order.totalSale)}*`,
      `💳 Pagamento: ${PAYMENT_STATUS_LABELS[order.paymentStatus]} (${PAYMENT_METHOD_LABELS[order.paymentMethod || "PIX"] || "PIX"})`,
    ].filter(Boolean);
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  }

  return (
    <div>
      <PageHeader
        title="Pedidos & Lucro por Venda"
        description="Acompanhe produção, dê baixa automática no estoque e confirme recebimentos no caixa."
        actions={
          <Link
            href="/calculadora"
            className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold text-zinc-950 shadow-xs transition hover:bg-lime-300"
          >
            <Calculator className="h-4 w-4" />
            Novo Orçamento / Pedido
          </Link>
        }
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Vendas Aprovadas"
          value={formatBRL(stats.totalSales)}
          subtext={`${orders.length} pedidos/orçamentos no total`}
          icon={<DollarSign className="h-4 w-4" />}
          tone="info"
        />
        <StatCard
          label="Lucro Líquido (Pedidos)"
          value={formatBRL(stats.totalProfit)}
          subtext={`Margem média ${formatPct(stats.avgMargin)}`}
          icon={<TrendingUp className="h-4 w-4" />}
          tone="positive"
        />
        <StatCard
          label="Em Produção"
          value={`${stats.inProduction} pedidos`}
          subtext="Aprovados, imprimindo ou prontos"
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          label="Orçamentos Abertos"
          value={`${orders.filter((o) => o.status === "ORCAMENTO").length}`}
          subtext="Aguardando aprovação do cliente"
          icon={<ClipboardList className="h-4 w-4" />}
          tone="neutral"
        />
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-400 sm:justify-start">
          <span>Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-lime-400 focus:outline-none sm:flex-none"
          >
            <option value="ALL">Todos</option>
            {STATUS_LIST.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-400 sm:justify-start">
          <span>Pagamento:</span>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-lime-400 focus:outline-none sm:flex-none"
          >
            <option value="ALL">Todos</option>
            <option value="PENDENTE">Pendente</option>
            <option value="PARCIAL">Parcial</option>
            <option value="PAGO">Pago</option>
          </select>
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center text-sm text-zinc-500">
          Carregando pedidos...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-12 text-center">
          <p className="text-sm font-medium text-zinc-300">
            Nenhum pedido cadastrado ainda.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Use a Calculadora 3D para precificar suas peças e salvar seu primeiro orçamento ou pedido.
          </p>
          <Link
            href="/calculadora"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-lime-300"
          >
            <Calculator className="h-3.5 w-3.5" />
            Abrir Calculadora 3D
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 transition hover:border-zinc-700"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-lime-400">
                      #{order.orderNumber}
                    </span>
                    <h3 className="text-base font-semibold text-white">
                      {order.title}
                    </h3>
                    <Badge
                      variant={
                        order.paymentStatus === "PAGO"
                          ? "emerald"
                          : order.paymentStatus === "PARCIAL"
                            ? "amber"
                            : "rose"
                      }
                    >
                      {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                    </Badge>
                    {order.stockDeducted && (
                      <Badge variant="lime">Estoque baixado</Badge>
                    )}
                  </div>

                  <p className="text-xs text-zinc-400">
                    Cliente:{" "}
                    <strong className="text-zinc-200">
                      {order.customer?.name || "Cliente avulso"}
                    </strong>{" "}
                    • Criado em {formatDateBR(order.createdAt)}
                    {order.dueDate ? ` • Prazo: ${formatDateBR(order.dueDate)}` : ""}
                  </p>

                  {/* Items summary */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {order.items.map((item) => (
                      <span
                        key={item.id}
                        className="rounded-lg bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300 ring-1 ring-zinc-800"
                      >
                        <strong className="text-lime-400">{item.quantity}x</strong>{" "}
                        {item.technology}
                        {item.printer ? ` (${item.printer.name})` : ""}
                        {item.supply
                          ? ` • ${item.materialAmount}${item.supply.unit} ${item.supply.name}`
                          : ""}
                        {item.printTimeHours > 0
                          ? ` • ${item.printTimeHours}h`
                          : ""}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Financials + Status Control */}
                <div className="flex w-full flex-col items-start gap-3 lg:w-auto lg:items-end">
                  <div className="grid w-full grid-cols-3 gap-2 rounded-xl bg-zinc-950 p-3 text-left ring-1 ring-zinc-800 lg:flex lg:w-auto lg:flex-wrap lg:gap-5 lg:bg-transparent lg:p-0 lg:text-right lg:ring-0">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500 sm:text-[11px]">
                        Custo Total
                      </p>
                      <p className="text-xs font-semibold text-zinc-400 tabular-nums sm:text-sm">
                        {formatBRL(order.totalCost)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500 sm:text-[11px]">
                        Venda
                      </p>
                      <p className="text-sm font-bold text-white tabular-nums sm:text-base">
                        {formatBRL(order.totalSale)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500 sm:text-[11px]">
                        Lucro Líquido
                      </p>
                      <p
                        className={`text-sm font-bold tabular-nums sm:text-base ${
                          order.netProfit >= 0
                            ? "text-lime-400"
                            : "text-rose-400"
                        }`}
                      >
                        {formatBRL(order.netProfit)}{" "}
                        <span className="block text-[11px] font-medium text-zinc-400 sm:inline sm:text-xs">
                          ({formatPct(order.marginPct)})
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Action bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={order.status}
                      onChange={(e) => updateStatus(order.id, e.target.value)}
                      className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-lime-400 focus:outline-none"
                    >
                      {STATUS_LIST.map((s) => (
                        <option key={s} value={s}>
                          {ORDER_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>

                    {!order.stockDeducted &&
                      order.items.some((i) => i.supply) && (
                        <button
                          type="button"
                          onClick={() => deductStock(order)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-lime-300 ring-1 ring-lime-400/25 transition hover:bg-zinc-700"
                        >
                          <PackageMinus className="h-3.5 w-3.5" />
                          Baixar Estoque
                        </button>
                      )}

                    {order.paymentStatus !== "PAGO" &&
                      order.status !== "CANCELADO" && (
                        <button
                          type="button"
                          onClick={() => markPaid(order)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-lime-400/15 px-3 py-1.5 text-xs font-semibold text-lime-300 ring-1 ring-lime-400/30 transition hover:bg-lime-400/25"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Marcar Pago
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => copyWhatsApp(order)}
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-lime-400/40 hover:text-white"
                      title="Copiar resumo para WhatsApp"
                    >
                      {copiedId === order.id ? (
                        <Check className="h-3.5 w-3.5 text-lime-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      WhatsApp
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteOrder(order)}
                      className="rounded-xl p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                      title="Excluir pedido"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
