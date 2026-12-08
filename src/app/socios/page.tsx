"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  PieChart as PieChartIcon,
  Building2,
  Wallet,
  Pencil,
  Trash2,
  CheckCircle2,
  Copy,
  Check,
  RotateCcw,
  Users,
  BookmarkCheck,
  ArrowRight,
  Calculator,
  AlertTriangle,
  ShieldCheck,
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
  formatPct,
  toDateInputValue,
} from "@/lib/format";

interface Partner {
  id: string;
  name: string;
  role: string | null;
  sharePct: number;
  pixKey: string | null;
  active: boolean;
  notes: string | null;
  totalPaid: number;
  totalPending: number;
}

interface PartnerPayout {
  id: string;
  partnerId: string | null;
  partnerName: string;
  sharePct: number;
  installmentNumber: number;
  totalInstallments: number;
  amount: number;
  dueDate: string;
  status: "PENDING" | "PAID";
  paidAt: string | null;
}

interface ProfitDistribution {
  id: string;
  title: string;
  totalAmount: number;
  partnersTotalPct: number;
  partnersAmount: number;
  companyPct: number;
  companyAmount: number;
  installments: number;
  referenceDate: string;
  notes: string | null;
  createdAt: string;
  payouts: PartnerPayout[];
}

interface PartnersResponse {
  partners: Partner[];
  distributions: ProfitDistribution[];
  summary: {
    cashBalance: number;
    projectedBalance: number;
    totalPartnersPct: number;
    companyReservePct: number;
    totalCompanyReservedHistory: number;
    totalDistributedHistory: number;
  };
}

const SLICE_COLORS = [
  "bg-lime-400",
  "bg-lime-600",
  "bg-emerald-500",
  "bg-teal-400",
  "bg-zinc-400",
];

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none";

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function SociosPage() {
  const [data, setData] = useState<PartnersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [copiedPixId, setCopiedPixId] = useState<string | null>(null);

  // Modal Registrar Fechamento / Saque Proporcional
  const [distModalOpen, setDistModalOpen] = useState(false);
  const [distTitle, setDistTitle] = useState("");
  const [distDate, setDistDate] = useState("");
  const [distNotes, setDistNotes] = useState("");
  const [distBaseAmount, setDistBaseAmount] = useState<number>(0);
  const [deductFromCashFlow, setDeductFromCashFlow] = useState(false);
  const [savingDist, setSavingDist] = useState(false);

  // Simulador de Saque Proporcional por Sócio
  const [withdrawPartnerId, setWithdrawPartnerId] = useState<string>("");
  const [withdrawDesiredAmount, setWithdrawDesiredAmount] = useState<number>(100);

  // Modal Criar / Editar Sócio
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [partnerForm, setPartnerForm] = useState({
    name: "",
    role: "",
    sharePct: 15,
    pixKey: "",
    notes: "",
  });
  const [savingPartner, setSavingPartner] = useState(false);

  useEffect(() => {
    setDistDate(toDateInputValue(new Date()));
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/partners");
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activePartners = useMemo(
    () => (data?.partners || []).filter((p) => p.active),
    [data]
  );

  useEffect(() => {
    if (
      activePartners.length > 0 &&
      !activePartners.some((p) => p.id === withdrawPartnerId)
    ) {
      setWithdrawPartnerId(activePartners[0].id);
    }
  }, [activePartners, withdrawPartnerId]);

  const cashBalance = data?.summary.cashBalance ?? 0;
  const projectedBalance = data?.summary.projectedBalance ?? 0;
  const totalPartnersPct = data?.summary.totalPartnersPct ?? 0;
  const companyReservePct = data?.summary.companyReservePct ?? 100;

  // Divisão automática ligada diretamente ao saldo real em caixa
  const liveSplit = useMemo(() => {
    const distributable = Math.max(0, cashBalance);
    const partnerShares = activePartners.map((p) => ({
      partner: p,
      amount: round2(distributable * (p.sharePct / 100)),
    }));
    const partnersTotal = round2(
      partnerShares.reduce((s, x) => s + x.amount, 0)
    );
    const companyAmount = round2(Math.max(0, distributable - partnersTotal));

    return {
      distributable,
      partnerShares,
      partnersTotal,
      companyAmount,
    };
  }, [cashBalance, activePartners]);

  // Simulação de saque proporcional: se Sócio X quer sacar R$ Y, todos sacam proporcionalmente
  const withdrawalSim = useMemo(() => {
    const selected = activePartners.find((p) => p.id === withdrawPartnerId);
    const desired = Math.max(0, Number(withdrawDesiredAmount) || 0);
    if (!selected || selected.sharePct <= 0 || desired <= 0) {
      return null;
    }

    const rawBaseCash = desired / (selected.sharePct / 100);
    const baseCashRequired = round2(rawBaseCash);
    const shares = activePartners.map((p) => ({
      partner: p,
      isRequester: p.id === selected.id,
      amount:
        p.id === selected.id
          ? round2(desired)
          : round2(rawBaseCash * (p.sharePct / 100)),
    }));

    const totalOutFromCash = round2(
      shares.reduce((sum, item) => sum + item.amount, 0)
    );
    const companyReserveSlice = round2(
      Math.max(0, baseCashRequired - totalOutFromCash)
    );
    const remainingCashAfter = round2(cashBalance - totalOutFromCash);

    const status: "OK" | "USES_RESERVE" | "INSUFFICIENT" =
      cashBalance >= baseCashRequired
        ? "OK"
        : cashBalance >= totalOutFromCash
          ? "USES_RESERVE"
          : "INSUFFICIENT";

    return {
      selected,
      desired,
      baseCashRequired,
      shares,
      totalOutFromCash,
      companyReserveSlice,
      remainingCashAfter,
      status,
    };
  }, [activePartners, withdrawPartnerId, withdrawDesiredAmount, cashBalance]);

  function openNewPartnerModal() {
    setEditingPartner(null);
    const remaining = Math.max(0, round2(100 - totalPartnersPct));
    setPartnerForm({
      name: "",
      role: "",
      sharePct: remaining > 0 ? Math.min(15, remaining) : 0,
      pixKey: "",
      notes: "",
    });
    setPartnerModalOpen(true);
  }

  function openEditPartnerModal(p: Partner) {
    setEditingPartner(p);
    setPartnerForm({
      name: p.name,
      role: p.role || "",
      sharePct: p.sharePct,
      pixKey: p.pixKey || "",
      notes: p.notes || "",
    });
    setPartnerModalOpen(true);
  }

  async function handlePartnerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingPartner(true);
    try {
      const url = editingPartner
        ? `/api/partners/${editingPartner.id}`
        : "/api/partners";
      const method = editingPartner ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: partnerForm.name,
          role: partnerForm.role || null,
          sharePct: Number(partnerForm.sharePct),
          pixKey: partnerForm.pixKey || null,
          notes: partnerForm.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({
          type: "error",
          message: json.error || "Erro ao salvar sócio.",
        });
        return;
      }

      setPartnerModalOpen(false);
      setToast({
        type: "success",
        message: editingPartner
          ? `Sócio "${partnerForm.name}" atualizado!`
          : `Sócio "${partnerForm.name}" (${formatPct(partnerForm.sharePct)}) cadastrado!`,
      });
      loadData();
    } finally {
      setSavingPartner(false);
    }
  }

  async function handleDeletePartner(p: Partner) {
    if (!confirm(`Remover o sócio "${p.name}"?`)) return;
    const res = await fetch(`/api/partners/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: `Sócio "${p.name}" removido.` });
      loadData();
    }
  }

  function openRegisterClosing() {
    if (activePartners.length === 0) {
      setToast({
        type: "error",
        message: "Cadastre ao menos um sócio antes de registrar o fechamento.",
      });
      return;
    }
    if (liveSplit.distributable <= 0) {
      setToast({
        type: "error",
        message:
          "O saldo realizado em caixa precisa ser maior que R$ 0,00 para registrar um fechamento.",
      });
      return;
    }
    const now = new Date();
    const monthLabel = now.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
    });
    setDistTitle(
      `Fechamento do Caixa — ${monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}`
    );
    setDistBaseAmount(liveSplit.distributable);
    setDeductFromCashFlow(false);
    setDistNotes("");
    setDistModalOpen(true);
  }

  function openRegisterProportionalWithdrawal() {
    if (!withdrawalSim) return;
    setDistTitle(
      `Saque Proporcional (Ref. ${withdrawalSim.selected.name}: ${formatBRL(withdrawalSim.desired)})`
    );
    setDistBaseAmount(withdrawalSim.baseCashRequired);
    setDeductFromCashFlow(false);
    setDistNotes(
      `Saque proporcional disparado por ${withdrawalSim.selected.name} (${formatPct(withdrawalSim.selected.sharePct)} = ${formatBRL(withdrawalSim.desired)}). Total retirado pelos sócios: ${formatBRL(withdrawalSim.totalOutFromCash)}.`
    );
    setDistModalOpen(true);
  }

  async function handleDistributionSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingDist(true);
    try {
      const res = await fetch("/api/distributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: distTitle,
          totalAmount: distBaseAmount,
          installments: 1,
          referenceDate: distDate || undefined,
          notes: distNotes || null,
          deductFromCashFlow,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({
          type: "error",
          message: json.error || "Erro ao registrar fechamento.",
        });
        return;
      }

      setDistModalOpen(false);
      setToast({
        type: "success",
        message: deductFromCashFlow
          ? `Saque proporcional registrado e descontado do Fluxo de Caixa!`
          : `Fechamento registrado com sucesso no histórico de sócios!`,
      });
      loadData();
    } finally {
      setSavingDist(false);
    }
  }

  async function togglePayoutStatus(payout: PartnerPayout) {
    const nextStatus = payout.status === "PAID" ? "PENDING" : "PAID";
    const res = await fetch(`/api/payouts/${payout.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setToast({
        type: "success",
        message:
          nextStatus === "PAID"
            ? `Repasse de ${formatBRL(payout.amount)} para ${payout.partnerName} marcado como pago!`
            : `Repasse de ${payout.partnerName} reaberto como pendente.`,
      });
      loadData();
    }
  }

  async function deleteDistribution(dist: ProfitDistribution) {
    if (!confirm(`Excluir o fechamento "${dist.title}"?`)) return;
    const res = await fetch(`/api/distributions/${dist.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setToast({ type: "success", message: "Fechamento removido do histórico." });
      loadData();
    }
  }

  function copyPix(p: Partner) {
    if (!p.pixKey) return;
    navigator.clipboard.writeText(p.pixKey).then(() => {
      setCopiedPixId(p.id);
      setTimeout(() => setCopiedPixId(null), 2000);
    });
  }

  const maxAllowedShare = editingPartner
    ? round2(100 - (totalPartnersPct - editingPartner.sharePct))
    : round2(100 - totalPartnersPct);

  return (
    <div>
      <PageHeader
        title="Sócios & Divisão do Caixa"
        description="Divisão automática ligada diretamente ao saldo real em caixa — separada do Dashboard principal."
        actions={
          <button
            type="button"
            onClick={openNewPartnerModal}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold text-zinc-950 shadow-xs transition hover:bg-lime-300 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Adicionar Sócio
          </button>
        }
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Top KPIs ligados ao caixa real */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Valor Atual em Caixa"
          value={formatBRL(cashBalance)}
          subtext={
            projectedBalance !== cashBalance
              ? `Previsto (com pendentes): ${formatBRL(projectedBalance)}`
              : "Base automática para a divisão dos sócios"
          }
          icon={<Wallet className="h-4 w-4" />}
          tone={cashBalance >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label={`Parte dos Sócios (${formatPct(totalPartnersPct)})`}
          value={formatBRL(liveSplit.partnersTotal)}
          subtext={`${activePartners.length} sócio(s) ativo(s)`}
          icon={<PieChartIcon className="h-4 w-4" />}
          tone="positive"
        />
        <StatCard
          label={`Fica no Caixa (${formatPct(companyReservePct)})`}
          value={formatBRL(liveSplit.companyAmount)}
          subtext="Reserva automática da NexoLab3D"
          icon={<Building2 className="h-4 w-4" />}
          tone="info"
        />
      </div>

      {/* Barra Visual + Resumo da Divisão do Caixa Atual */}
      <div className="mb-6 rounded-2xl border border-lime-400/25 bg-black p-5 shadow-lg">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              Divisão Automática do Caixa Atual ({formatBRL(liveSplit.distributable)})
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Os valores abaixo atualizam sozinhos conforme entram receitas e saem despesas no{" "}
              <Link
                href="/financeiro"
                className="font-semibold text-lime-400 hover:underline"
              >
                Fluxo de Caixa
              </Link>
              .
            </p>
          </div>
          {activePartners.length > 0 && liveSplit.distributable > 0 && (
            <button
              type="button"
              onClick={openRegisterClosing}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-lime-300 sm:w-auto"
            >
              <BookmarkCheck className="h-4 w-4" />
              Registrar Fechamento deste Caixa
            </button>
          )}
        </div>

        {/* Barra proporcional 0-100% */}
        <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-zinc-800">
          {activePartners.map((p, idx) => (
            <div
              key={p.id}
              className={SLICE_COLORS[idx % SLICE_COLORS.length]}
              style={{ width: `${Math.min(100, p.sharePct)}%` }}
              title={`${p.name}: ${formatPct(p.sharePct)}`}
            />
          ))}
          {companyReservePct > 0 && (
            <div
              className="bg-zinc-600"
              style={{ width: `${companyReservePct}%` }}
              title={`Caixa da Empresa: ${formatPct(companyReservePct)}`}
            />
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-3 text-xs">
          {activePartners.map((p, idx) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1.5 text-zinc-300"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${SLICE_COLORS[idx % SLICE_COLORS.length]}`}
              />
              {p.name}:{" "}
              <strong className="text-white">{formatPct(p.sharePct)}</strong>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
            Caixa da Empresa:{" "}
            <strong className="text-lime-400">
              {formatPct(companyReservePct)}
            </strong>
          </span>
        </div>

        {cashBalance <= 0 && activePartners.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/90 px-4 py-3 text-xs text-zinc-400">
            <span>
              {cashBalance < 0
                ? `Seu saldo realizado em caixa está negativo (${formatBRL(cashBalance)}). Assim que ficar positivo, a fração de cada sócio será exibida aqui.`
                : "Seu saldo realizado em caixa está em R$ 0,00. Assim que registrar entradas pagas no Fluxo de Caixa, a parte de cada sócio aparecerá automaticamente."}
            </span>
            <Link
              href="/financeiro"
              className="inline-flex items-center gap-1 font-semibold text-lime-400 hover:underline"
            >
              Ir para Fluxo de Caixa <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>

      {/* Cards Individuais: Cada Sócio + Reserva da Empresa */}
      <div className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">
            Fração de Cada Sócio &amp; Caixa da Empresa
          </h2>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center text-sm text-zinc-500">
            Carregando divisão de sócios...
          </div>
        ) : activePartners.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-10 text-center">
            <Users className="mx-auto h-8 w-8 text-zinc-600" />
            <p className="mt-2 text-sm font-medium text-zinc-200">
              Nenhum sócio cadastrado ainda.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Cadastre os sócios com suas porcentagens (ex: 50%, 15% e 15%) — os{" "}
              <strong className="text-zinc-300">20% restantes</strong> ficam
              automaticamente reservados para o caixa da empresa.
            </p>
            <button
              type="button"
              onClick={openNewPartnerModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-lime-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Cadastrar Primeiro Sócio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {liveSplit.partnerShares.map(({ partner: p, amount }, idx) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-3 w-3 shrink-0 rounded-full ${SLICE_COLORS[idx % SLICE_COLORS.length]}`}
                        />
                        <h3 className="truncate text-base font-bold text-white">
                          {p.name}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {p.role || "Sócio"} •{" "}
                        <strong className="text-zinc-200">
                          {formatPct(p.sharePct)}
                        </strong>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditPartnerModal(p)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-lime-400/15 hover:text-lime-300"
                        title="Editar sócio"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePartner(p)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                        title="Remover sócio"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Valor automático do caixa atual */}
                  <div className="mt-4 rounded-xl bg-zinc-950 p-3.5 ring-1 ring-zinc-800">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                      Parte no Caixa Atual ({formatPct(p.sharePct)})
                    </p>
                    <p className="mt-1 text-2xl font-bold text-lime-400 tabular-nums">
                      {formatBRL(amount)}
                    </p>
                  </div>

                  {p.pixKey && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-400 ring-1 ring-zinc-800/80">
                      <span className="truncate">PIX: {p.pixKey}</span>
                      <button
                        type="button"
                        onClick={() => copyPix(p)}
                        className="shrink-0 text-lime-400 hover:text-lime-300"
                        title="Copiar chave PIX"
                      >
                        {copiedPixId === p.id ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {(p.totalPaid > 0 || p.totalPending > 0) && (
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-800 pt-3 text-xs">
                    <div>
                      <p className="text-[11px] text-zinc-500">Já Recebido</p>
                      <p className="font-bold text-lime-400 tabular-nums">
                        {formatBRL(p.totalPaid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-500">Pendente</p>
                      <p className="font-bold text-amber-300 tabular-nums">
                        {formatBRL(p.totalPending)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Card Fixo da Reserva da Empresa */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-700 bg-zinc-950 p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0 rounded-full bg-zinc-500" />
                    <h3 className="text-base font-bold text-white">
                      Caixa da Empresa
                    </h3>
                  </div>
                  <Badge variant="slate">Reserva</Badge>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  NexoLab3D •{" "}
                  <strong className="text-lime-400">
                    {formatPct(companyReservePct)}
                  </strong>{" "}
                  restante automático
                </p>

                <div className="mt-4 rounded-xl bg-zinc-900 p-3.5 ring-1 ring-zinc-800">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                    Fica na Empresa Agora
                  </p>
                  <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                    {formatBRL(liveSplit.companyAmount)}
                  </p>
                </div>
              </div>

              <p className="mt-3 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
                Valor mantido para insumos, manutenção, energia e reinvestimento.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Simulação de Saque Proporcional por Sócio */}
      {activePartners.length > 0 && (
        <section className="mb-6 rounded-2xl border border-lime-400/30 bg-zinc-900/90 p-5">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-lime-400">
                <Calculator className="h-3.5 w-3.5" />
                Simulação de Saque Proporcional
              </span>
              <h2 className="mt-0.5 text-base font-bold text-white">
                Quanto sai do caixa se um sócio quiser sacar um valor?
              </h2>
              <p className="text-xs text-zinc-400">
                Se um sócio sacar sua fração, todos os demais sócios também sacam
                proporcionalmente para manter o equilíbrio das porcentagens.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Inputs do saque desejado */}
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4 lg:col-span-5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Qual sócio quer fazer o saque?
                </label>
                <div className="flex flex-wrap gap-2">
                  {activePartners.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setWithdrawPartnerId(p.id)}
                      className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        withdrawPartnerId === p.id
                          ? "bg-lime-400 text-zinc-950"
                          : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                      }`}
                    >
                      {p.name} ({formatPct(p.sharePct)})
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Valor que {withdrawalSim?.selected.name || "o sócio"} deseja
                  sacar (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={withdrawDesiredAmount}
                  onChange={(e) =>
                    setWithdrawDesiredAmount(Number(e.target.value))
                  }
                  className="w-full rounded-xl border border-lime-400/40 bg-black px-3.5 py-2.5 text-lg font-bold text-lime-400 tabular-nums focus:border-lime-400 focus:outline-none"
                  placeholder="Ex: 100"
                />
              </div>

              {withdrawalSim && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                    withdrawalSim.status === "OK"
                      ? "border-lime-400/30 bg-lime-400/10 text-lime-200"
                      : withdrawalSim.status === "USES_RESERVE"
                        ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
                        : "border-rose-500/30 bg-rose-500/10 text-rose-200"
                  }`}
                >
                  {withdrawalSim.status === "OK" ? (
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  )}
                  <div>
                    {withdrawalSim.status === "OK" ? (
                      <p>
                        <strong>Saque viável!</strong> O caixa atual (
                        {formatBRL(cashBalance)}) cobre integralmente este saque
                        e ainda preserva a reserva de{" "}
                        <strong>{formatPct(companyReservePct)}</strong> da
                        empresa.
                      </p>
                    ) : withdrawalSim.status === "USES_RESERVE" ? (
                      <p>
                        <strong>Atenção:</strong> o caixa atual cobre o saque de{" "}
                        {formatBRL(withdrawalSim.totalOutFromCash)}, mas utiliza
                        parte da reserva de{" "}
                        <strong>{formatPct(companyReservePct)}</strong> da
                        empresa (base ideal em caixa:{" "}
                        {formatBRL(withdrawalSim.baseCashRequired)}).
                      </p>
                    ) : (
                      <p>
                        <strong>Saldo insuficiente no caixa atual:</strong> para
                        esse saque sairiam{" "}
                        <strong>
                          {formatBRL(withdrawalSim.totalOutFromCash)}
                        </strong>{" "}
                        (faltam{" "}
                        <strong>
                          {formatBRL(
                            round2(withdrawalSim.totalOutFromCash - cashBalance)
                          )}
                        </strong>{" "}
                        no caixa realizado).
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Resultado proporcional de todos os sócios */}
            <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-black p-4 lg:col-span-7">
              {withdrawalSim ? (
                <>
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                      <span className="text-xs font-semibold text-zinc-400">
                        Para{" "}
                        <strong className="text-white">
                          {withdrawalSim.selected.name}
                        </strong>{" "}
                        ({formatPct(withdrawalSim.selected.sharePct)}) sacar{" "}
                        <strong className="text-lime-400">
                          {formatBRL(withdrawalSim.desired)}
                        </strong>
                        :
                      </span>
                      <span className="text-[11px] text-zinc-500 tabular-nums">
                        Base 100% equivalente:{" "}
                        {formatBRL(withdrawalSim.baseCashRequired)}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {withdrawalSim.shares.map((s) => (
                        <div
                          key={s.partner.id}
                          className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm ${
                            s.isRequester
                              ? "border border-lime-400/35 bg-lime-400/10"
                              : "bg-zinc-900/90 ring-1 ring-zinc-800"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-white">
                              {s.partner.name}
                            </span>
                            <span className="ml-2 text-xs text-zinc-400">
                              ({formatPct(s.partner.sharePct)})
                            </span>
                            {s.isRequester && (
                              <span className="ml-2 rounded-full bg-lime-400 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                                Solicitante
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 whitespace-nowrap font-bold text-lime-400 tabular-nums">
                            {formatBRL(s.amount)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-zinc-800 pt-3.5 sm:grid-cols-3">
                      <div className="rounded-xl bg-zinc-900 p-3">
                        <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                          Total que Sai do Caixa ({formatPct(totalPartnersPct)})
                        </p>
                        <p className="mt-1 text-lg font-bold text-rose-400 tabular-nums">
                          − {formatBRL(withdrawalSim.totalOutFromCash)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-zinc-900 p-3">
                        <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                          Reserva da Empresa ({formatPct(companyReservePct)})
                        </p>
                        <p className="mt-1 text-lg font-bold text-white tabular-nums">
                          {formatBRL(withdrawalSim.companyReserveSlice)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-zinc-900 p-3">
                        <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                          Saldo no Caixa Após Saque
                        </p>
                        <p
                          className={`mt-1 text-lg font-bold tabular-nums ${
                            withdrawalSim.remainingCashAfter >= 0
                              ? "text-lime-400"
                              : "text-rose-400"
                          }`}
                        >
                          {formatBRL(withdrawalSim.remainingCashAfter)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={openRegisterProportionalWithdrawal}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-lime-300 sm:w-auto"
                    >
                      <BookmarkCheck className="h-4 w-4" />
                      Registrar este Saque Proporcional
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex h-full items-center justify-center py-8 text-xs text-zinc-500">
                  Informe um valor maior que R$ 0,00 para simular o saque
                  proporcional.
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Histórico de Fechamentos Registrados */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-white">
            Histórico de Fechamentos &amp; Repasses
          </h2>
          <p className="text-xs text-zinc-400">
            Quando você fechar um período, registre o fechamento do caixa acima
            para controlar quem já recebeu sua parte.
          </p>
        </div>

        {!data || data.distributions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-sm text-zinc-500">
            Nenhum fechamento registrado ainda.
          </div>
        ) : (
          <div className="space-y-4">
            {data.distributions.map((dist) => {
              const paidCount = dist.payouts.filter(
                (p) => p.status === "PAID"
              ).length;
              const allPaid =
                dist.payouts.length > 0 && paidCount === dist.payouts.length;

              return (
                <div
                  key={dist.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 sm:p-5"
                >
                  <div className="flex flex-col gap-3 border-b border-zinc-800 pb-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-white">
                          {dist.title}
                        </h3>
                        <Badge variant={allPaid ? "emerald" : "amber"}>
                          {allPaid
                            ? "Tudo Pago"
                            : `${paidCount}/${dist.payouts.length} pagos`}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">
                        Ref. {formatDateBR(dist.referenceDate)} • Caixa dividido:{" "}
                        <strong className="text-white">
                          {formatBRL(dist.totalAmount)}
                        </strong>{" "}
                        • Sócios ({formatPct(dist.partnersTotalPct)}):{" "}
                        <strong className="text-lime-400">
                          {formatBRL(dist.partnersAmount)}
                        </strong>{" "}
                        • Caixa Empresa ({formatPct(dist.companyPct)}):{" "}
                        <strong className="text-zinc-200">
                          {formatBRL(dist.companyAmount)}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteDistribution(dist)}
                      className="self-end rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400 sm:self-start"
                      title="Excluir fechamento"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                    {dist.payouts.map((po) => (
                      <div
                        key={po.id}
                        className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 ${
                          po.status === "PAID"
                            ? "border-lime-400/25 bg-lime-400/5"
                            : "border-zinc-800 bg-zinc-900/70"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {po.partnerName}{" "}
                            <span className="text-xs font-normal text-zinc-400">
                              ({formatPct(po.sharePct)})
                            </span>
                          </p>
                          <p className="mt-1 text-sm font-bold text-lime-400 tabular-nums">
                            {formatBRL(po.amount)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => togglePayoutStatus(po)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                            po.status === "PAID"
                              ? "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-white"
                              : "bg-lime-400 text-zinc-950 hover:bg-lime-300"
                          }`}
                        >
                          {po.status === "PAID" ? (
                            <>
                              <RotateCcw className="h-3.5 w-3.5" />
                              Pago
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Pagar
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal: Cadastrar / Editar Sócio */}
      <Modal
        open={partnerModalOpen}
        title={
          editingPartner
            ? `Editar Sócio — ${editingPartner.name}`
            : "Cadastrar Sócio"
        }
        onClose={() => setPartnerModalOpen(false)}
      >
        <form onSubmit={handlePartnerSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Nome do Sócio *
            </label>
            <input
              required
              type="text"
              value={partnerForm.name}
              onChange={(e) =>
                setPartnerForm({ ...partnerForm, name: e.target.value })
              }
              placeholder="Ex: Davi, João, Maria..."
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Percentual de Participação (%) *
              </label>
              <input
                required
                type="number"
                min={0.1}
                max={maxAllowedShare}
                step="any"
                value={partnerForm.sharePct}
                onChange={(e) =>
                  setPartnerForm({
                    ...partnerForm,
                    sharePct: Number(e.target.value),
                  })
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <p className="mt-1 text-[11px] text-lime-400">
                Disponível para alocar: até {formatPct(maxAllowedShare)}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Função / Cargo (opcional)
              </label>
              <input
                type="text"
                value={partnerForm.role}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, role: e.target.value })
                }
                placeholder="Ex: Produção 3D, Vendas..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Chave PIX para Repasse (opcional)
            </label>
            <input
              type="text"
              value={partnerForm.pixKey}
              onChange={(e) =>
                setPartnerForm({ ...partnerForm, pixKey: e.target.value })
              }
              placeholder="CPF, e-mail, celular ou chave aleatória"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPartnerModalOpen(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingPartner}
              className="rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300 disabled:opacity-50"
            >
              {savingPartner ? "Salvando..." : "Salvar Sócio"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Registrar Fechamento / Saque Proporcional */}
      <Modal
        open={distModalOpen}
        title="Confirmar Registro de Fechamento / Saque"
        onClose={() => setDistModalOpen(false)}
      >
        <form onSubmit={handleDistributionSubmit} className="space-y-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 text-xs text-zinc-400">
            <p className="font-semibold text-white">
              Base 100% da divisão: {formatBRL(distBaseAmount)}
            </p>
            <p className="mt-1">
              Total para sócios ({formatPct(totalPartnersPct)}):{" "}
              <strong className="text-lime-400">
                {formatBRL(round2(distBaseAmount * (totalPartnersPct / 100)))}
              </strong>{" "}
              • Reserva na empresa ({formatPct(companyReservePct)}):{" "}
              <strong className="text-white">
                {formatBRL(round2(distBaseAmount * (companyReservePct / 100)))}
              </strong>
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Descrição *
            </label>
            <input
              required
              type="text"
              value={distTitle}
              onChange={(e) => setDistTitle(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Data de Referência
            </label>
            <input
              type="date"
              value={distDate}
              onChange={(e) => setDistDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={deductFromCashFlow}
              onChange={(e) => setDeductFromCashFlow(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-lime-400"
            />
            <span>
              Também descontar{" "}
              <strong className="text-rose-400">
                {formatBRL(round2(distBaseAmount * (totalPartnersPct / 100)))}
              </strong>{" "}
              do saldo no Fluxo de Caixa (como Retirada / Pró-labore)
            </span>
          </label>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Observações (opcional)
            </label>
            <textarea
              rows={2}
              value={distNotes}
              onChange={(e) => setDistNotes(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Ex: Saque proporcional ou fechamento mensal..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDistModalOpen(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingDist}
              className="rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300 disabled:opacity-50"
            >
              {savingDist ? "Registrando..." : "Confirmar Registro"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
