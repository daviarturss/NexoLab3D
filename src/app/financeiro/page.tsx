"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  TrendingUp,
  TrendingDown,
  Wallet,
  CalendarClock,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import {
  PageHeader,
  StatCard,
  Badge,
  Modal,
  ToastBanner,
} from "@/components/UiPrimitives";
import {
  formatBRL,
  formatDateBR,
  toDateInputValue,
  TRANSACTION_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

interface Transaction {
  id: string;
  type: "INCOME" | "EXPENSE";
  description: string;
  category: string;
  amount: number;
  dueDate: string;
  paidAt: string | null;
  status: "PENDING" | "PAID" | "OVERDUE";
  paymentMethod: string | null;
  notes: string | null;
  order?: { orderNumber: number; title: string } | null;
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "emerald" | "amber" | "rose" }
> = {
  PAID: { label: "Pago / Recebido", variant: "emerald" },
  PENDING: { label: "Pendente", variant: "amber" },
  OVERDUE: { label: "Vencido", variant: "rose" },
};

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none";

export default function FinanceiroPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [monthFilter, setMonthFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [form, setForm] = useState({
    type: "EXPENSE" as "INCOME" | "EXPENSE",
    description: "",
    category: "INSUMOS",
    amount: 0,
    dueDate: "",
    status: "PAID" as "PAID" | "PENDING",
    paymentMethod: "PIX",
    notes: "",
  });

  useEffect(() => {
    setForm((prev) =>
      prev.dueDate ? prev : { ...prev, dueDate: toDateInputValue(new Date()) }
    );
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (monthFilter) qs.set("month", monthFilter);
      if (typeFilter !== "ALL") qs.set("type", typeFilter);
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      const res = await fetch(`/api/transactions?${qs.toString()}`);
      if (res.ok) setTransactions(await res.json());
    } finally {
      setLoading(false);
    }
  }, [monthFilter, typeFilter, statusFilter]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const summary = useMemo(() => {
    const incomePaid = transactions
      .filter((t) => t.type === "INCOME" && t.status === "PAID")
      .reduce((s, t) => s + t.amount, 0);
    const expensePaid = transactions
      .filter((t) => t.type === "EXPENSE" && t.status === "PAID")
      .reduce((s, t) => s + t.amount, 0);
    const incomePending = transactions
      .filter((t) => t.type === "INCOME" && t.status !== "PAID")
      .reduce((s, t) => s + t.amount, 0);
    const expensePending = transactions
      .filter((t) => t.type === "EXPENSE" && t.status !== "PAID")
      .reduce((s, t) => s + t.amount, 0);

    return {
      incomePaid,
      expensePaid,
      realizedBalance: incomePaid - expensePaid,
      projectedBalance:
        incomePaid + incomePending - (expensePaid + expensePending),
      incomePending,
      expensePending,
    };
  }, [transactions]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({
        type: "EXPENSE",
        description: "",
        category: "INSUMOS",
        amount: 0,
        dueDate: toDateInputValue(new Date()),
        status: "PAID",
        paymentMethod: "PIX",
        notes: "",
      });
      setToast({
        type: "success",
        message: "Lançamento salvo no fluxo de caixa!",
      });
      loadTransactions();
    } else {
      setToast({ type: "error", message: "Verifique os dados do lançamento." });
    }
  }

  async function markAsPaid(tx: Transaction) {
    const res = await fetch(`/api/transactions/${tx.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "PAID" }),
    });
    if (res.ok) {
      setToast({ type: "success", message: "Lançamento quitado com sucesso!" });
      loadTransactions();
    }
  }

  async function deleteTx(tx: Transaction) {
    if (!confirm(`Excluir lançamento "${tx.description}"?`)) return;
    const res = await fetch(`/api/transactions/${tx.id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Lançamento removido." });
      loadTransactions();
    }
  }

  return (
    <div>
      <PageHeader
        title="Fluxo de Caixa"
        description="Controle receitas, despesas, contas a pagar e contas a receber da NexoLab3D."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold text-zinc-950 shadow-xs transition hover:bg-lime-300"
          >
            <Plus className="h-4 w-4" />
            Novo Lançamento
          </button>
        }
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Entradas Realizadas"
          value={formatBRL(summary.incomePaid)}
          subtext={`A receber: ${formatBRL(summary.incomePending)}`}
          icon={<TrendingUp className="h-4 w-4" />}
          tone="positive"
        />
        <StatCard
          label="Saídas Pagas"
          value={formatBRL(summary.expensePaid)}
          subtext={`A pagar: ${formatBRL(summary.expensePending)}`}
          icon={<TrendingDown className="h-4 w-4" />}
          tone="negative"
        />
        <StatCard
          label="Saldo Realizado"
          value={formatBRL(summary.realizedBalance)}
          subtext="Diferença efetiva em caixa"
          icon={<Wallet className="h-4 w-4" />}
          tone={summary.realizedBalance >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Saldo Previsto (Projeção)"
          value={formatBRL(summary.projectedBalance)}
          subtext="Considerando contas a pagar e receber"
          icon={<CalendarClock className="h-4 w-4" />}
          tone={summary.projectedBalance >= 0 ? "info" : "warning"}
        />
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-400 sm:justify-start">
          <span>Mês:</span>
          <div className="flex flex-1 items-center gap-2 sm:flex-none">
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-lime-400 focus:outline-none sm:flex-none"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter("")}
                className="text-xs font-semibold text-lime-400 hover:underline"
              >
                Limpar
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-400 sm:justify-start">
          <span>Tipo:</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-lime-400 focus:outline-none sm:flex-none"
          >
            <option value="ALL">Todos</option>
            <option value="INCOME">Receitas (Entradas)</option>
            <option value="EXPENSE">Despesas (Saídas)</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-400 sm:justify-start">
          <span>Situação:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-lime-400 focus:outline-none sm:flex-none"
          >
            <option value="ALL">Todas</option>
            <option value="PAID">Pago / Recebido</option>
            <option value="PENDING">Pendente</option>
            <option value="OVERDUE">Vencido</option>
          </select>
        </div>
      </div>

      {/* Mobile Cards for Transactions */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-500">
            Carregando lançamentos...
          </div>
        ) : transactions.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-8 text-center text-sm text-zinc-400">
            Nenhum lançamento financeiro cadastrado ainda. Clique em{" "}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="font-semibold text-lime-400 hover:underline"
            >
              Novo Lançamento
            </button>{" "}
            para registrar sua primeira entrada ou despesa.
          </div>
        ) : (
          transactions.map((tx) => {
            const st = STATUS_BADGE[tx.status] || {
              label: tx.status,
              variant: "amber" as const,
            };
            return (
              <div
                key={tx.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{tx.description}</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {TRANSACTION_CATEGORY_LABELS[tx.category] || tx.category} •{" "}
                      {formatDateBR(tx.dueDate)}
                    </p>
                  </div>
                  <Badge variant={st.variant}>{st.label}</Badge>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-3">
                  <span
                    className={`text-lg font-bold tabular-nums ${
                      tx.type === "INCOME" ? "text-lime-400" : "text-rose-400"
                    }`}
                  >
                    {tx.type === "INCOME" ? "+" : "−"} {formatBRL(tx.amount)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {tx.status !== "PAID" && (
                      <button
                        type="button"
                        onClick={() => markAsPaid(tx)}
                        className="inline-flex items-center gap-1 rounded-lg bg-lime-400/15 px-3 py-1.5 text-xs font-semibold text-lime-300 ring-1 ring-lime-400/25"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteTx(tx)}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                      title="Excluir"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Transactions Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 bg-zinc-950/60 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3">Descrição</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Vencimento</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-5 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-zinc-500"
                  >
                    Carregando lançamentos...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-sm text-zinc-400"
                  >
                    Nenhum lançamento financeiro cadastrado ainda. Clique em{" "}
                    <button
                      type="button"
                      onClick={() => setModalOpen(true)}
                      className="font-semibold text-lime-400 hover:underline"
                    >
                      Novo Lançamento
                    </button>{" "}
                    para registrar sua primeira entrada ou despesa.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => {
                  const st = STATUS_BADGE[tx.status] || {
                    label: tx.status,
                    variant: "amber" as const,
                  };
                  return (
                    <tr key={tx.id} className="hover:bg-zinc-800/40">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-white">
                          {tx.description}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod || "PIX"] ||
                            tx.paymentMethod ||
                            "PIX"}
                          {tx.paidAt
                            ? ` • quitado em ${formatDateBR(tx.paidAt)}`
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-400">
                        {TRANSACTION_CATEGORY_LABELS[tx.category] || tx.category}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-400 tabular-nums">
                        {formatDateBR(tx.dueDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums ${
                          tx.type === "INCOME"
                            ? "text-lime-400"
                            : "text-rose-400"
                        }`}
                      >
                        {tx.type === "INCOME" ? "+" : "−"}{" "}
                        {formatBRL(tx.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {tx.status !== "PAID" && (
                            <button
                              type="button"
                              onClick={() => markAsPaid(tx)}
                              className="inline-flex items-center gap-1 rounded-lg bg-lime-400/15 px-2.5 py-1 text-xs font-semibold text-lime-300 ring-1 ring-lime-400/25 hover:bg-lime-400/25"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Quitar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteTx(tx)}
                            className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                            title="Excluir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Novo Lançamento */}
      <Modal
        open={modalOpen}
        title="Novo Lançamento Financeiro"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  type: "INCOME",
                  category: "VENDA_PEDIDO",
                })
              }
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                form.type === "INCOME"
                  ? "border-lime-400 bg-lime-400/15 text-lime-300"
                  : "border-zinc-700 text-zinc-400 hover:text-white"
              }`}
            >
              + Receita (Entrada)
            </button>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  type: "EXPENSE",
                  category: "INSUMOS",
                })
              }
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                form.type === "EXPENSE"
                  ? "border-rose-500 bg-rose-500/15 text-rose-300"
                  : "border-zinc-700 text-zinc-400 hover:text-white"
              }`}
            >
              − Despesa (Saída)
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Descrição *
            </label>
            <input
              required
              type="text"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Ex: Conta de luz da oficina / Venda peça avulsa"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Categoria
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={INPUT_CLASS}
              >
                {Object.entries(TRANSACTION_CATEGORY_LABELS).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Valor (R$) *
              </label>
              <input
                required
                type="number"
                min={0.01}
                step="0.01"
                value={form.amount || ""}
                onChange={(e) =>
                  setForm({ ...form, amount: Number(e.target.value) })
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Vencimento
              </label>
              <input
                required
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Situação
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as "PAID" | "PENDING",
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="PAID">Já Pago / Recebido</option>
                <option value="PENDING">Pendente (A vencer)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Forma
              </label>
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value })
                }
                className={INPUT_CLASS}
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300"
            >
              Salvar Lançamento
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
