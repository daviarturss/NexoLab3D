"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Package,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
  Trash2,
  Pencil,
  Archive,
  Check,
  Search,
  Minus,
  Layers,
} from "lucide-react";
import {
  PageHeader,
  StatCard,
  Badge,
  Modal,
  ToastBanner,
  NumberInput,
} from "@/components/UiPrimitives";
import {
  formatBRL,
  formatDateBR,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

interface SupplyMovement {
  id: string;
  type: string;
  quantity: number;
  totalCost: number | null;
  reason: string | null;
  createdAt: string;
}

interface SupplyItem {
  id: string;
  name: string;
  category: string;
  materialType: string | null;
  color: string | null;
  brand: string | null;
  unit: string;
  packageSize: number;
  currentStock: number;
  minStock: number;
  lastPackagePrice: number;
  unitCost: number;
  notes: string | null;
  movements: SupplyMovement[];
}

interface ItemFormState {
  name: string;
  category: "PART" | "PACKAGING" | "POST_PROCESSING";
  unit: "un" | "ml" | "pct" | "m" | "g";
  currentStock: number;
  packageSize: number;
  lastPackagePrice: number;
  minStock: number;
  brand: string;
  notes: string;
  registerExpense: boolean;
  paymentMethod: string;
}

const INSUMO_CATEGORIES = [
  { id: "PART", label: "Argolas, Correntes & Ferragens", short: "Ferragens" },
  { id: "PACKAGING", label: "Embalagens & Sacolas", short: "Embalagens" },
  { id: "POST_PROCESSING", label: "Acabamento & Verniz", short: "Acabamento" },
] as const;

const CATEGORY_MAP: Record<string, string> = {
  PART: "Argolas & Ferragens",
  PACKAGING: "Embalagens & Sacolas",
  POST_PROCESSING: "Acabamento & Verniz",
};

const QUICK_SUGGESTIONS: {
  name: string;
  category: "PART" | "PACKAGING" | "POST_PROCESSING";
  unit: "un" | "ml" | "pct" | "m";
}[] = [
  { name: "Argola de Chaveiro", category: "PART", unit: "un" },
  { name: "Corrente para Chaveiro", category: "PART", unit: "un" },
  { name: "Sacola Personalizada", category: "PACKAGING", unit: "un" },
  { name: "Saquinho Embalagem", category: "PACKAGING", unit: "un" },
  { name: "Caixa de Envio", category: "PACKAGING", unit: "un" },
  { name: "Verniz Spray / Acabamento", category: "POST_PROCESSING", unit: "ml" },
  { name: "Cola Instantânea", category: "POST_PROCESSING", unit: "un" },
];

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none";

function getEmptyForm(isExisting: boolean): ItemFormState {
  return {
    name: "",
    category: "PART",
    unit: "un",
    currentStock: 0,
    packageSize: 100,
    lastPackagePrice: 0,
    minStock: 20,
    brand: "",
    notes: "",
    registerExpense: !isExisting,
    paymentMethod: "PIX",
  };
}

export default function InsumosPage() {
  const [items, setItems] = useState<SupplyItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Modal Criar Item
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<ItemFormState>(() => getEmptyForm(true));
  const [savingCreate, setSavingCreate] = useState(false);

  // Modal Editar Item
  const [editingItem, setEditingItem] = useState<SupplyItem | null>(null);
  const [editForm, setEditForm] = useState<ItemFormState>(() =>
    getEmptyForm(true)
  );
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal Movimentação (Repor / Usar / Contagem Exata)
  const [movItem, setMovItem] = useState<SupplyItem | null>(null);
  const [movForm, setMovForm] = useState({
    type: "OUT" as "IN" | "OUT" | "ADJUSTMENT",
    quantity: 10,
    totalCost: 0,
    reason: "",
    registerExpense: false,
    paymentMethod: "PIX",
  });

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/supplies");
      if (res.ok) {
        const all: SupplyItem[] = await res.json();
        setItems(
          all.filter(
            (s) => s.category !== "FILAMENT" && s.category !== "RESIN"
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter === "LOW" && item.currentStock > item.minStock)
        return false;
      if (
        categoryFilter !== "ALL" &&
        categoryFilter !== "LOW" &&
        item.category !== categoryFilter
      )
        return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !(item.brand || "").toLowerCase().includes(q) &&
        !(item.notes || "").toLowerCase().includes(q)
      )
        return false;
      return true;
    });
  }, [items, categoryFilter, search]);

  const stats = useMemo(() => {
    const lowStock = items.filter((i) => i.currentStock <= i.minStock).length;
    const totalValue = items.reduce(
      (sum, i) => sum + i.currentStock * i.unitCost,
      0
    );
    const totalUnits = items
      .filter((i) => i.unit === "un")
      .reduce((sum, i) => sum + i.currentStock, 0);
    return {
      totalItems: items.length,
      lowStock,
      totalValue,
      totalUnits,
    };
  }, [items]);

  function openCreateModal(existingMode: boolean) {
    setForm(getEmptyForm(existingMode));
    setCreateOpen(true);
  }

  function openEditModal(item: SupplyItem) {
    setEditingItem(item);
    setEditForm({
      name: item.name,
      category:
        item.category === "PACKAGING" || item.category === "POST_PROCESSING"
          ? item.category
          : "PART",
      unit: (["un", "ml", "pct", "m", "g"].includes(item.unit)
        ? item.unit
        : "un") as ItemFormState["unit"],
      currentStock: item.currentStock,
      packageSize: item.packageSize || 1,
      lastPackagePrice: item.lastPackagePrice,
      minStock: item.minStock,
      brand: item.brand || "",
      notes: item.notes || "",
      registerExpense: false,
      paymentMethod: "PIX",
    });
  }

  function openMovementModal(
    item: SupplyItem,
    defaultType: "IN" | "OUT" | "ADJUSTMENT"
  ) {
    setMovItem(item);
    setMovForm({
      type: defaultType,
      quantity:
        defaultType === "ADJUSTMENT"
          ? item.currentStock
          : defaultType === "IN"
            ? item.packageSize || 50
            : 10,
      totalCost: defaultType === "IN" ? item.lastPackagePrice : 0,
      reason: "",
      registerExpense: defaultType === "IN",
      paymentMethod: "PIX",
    });
  }

  async function quickDelta(item: SupplyItem, delta: number) {
    if (adjustingId) return;
    if (delta < 0 && item.currentStock <= 0) return;

    setAdjustingId(item.id);
    try {
      const res = await fetch(`/api/supplies/${item.id}/movement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: delta > 0 ? "IN" : "OUT",
          quantity: Math.abs(delta),
          reason: delta > 0 ? "Ajuste rápido (+1)" : "Uso rápido (−1)",
          registerExpense: false,
        }),
      });
      if (res.ok) {
        const result = await res.json();
        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? {
                  ...x,
                  currentStock: result.supply.currentStock,
                  movements: [result.movement, ...x.movements.slice(0, 9)],
                }
              : x
          )
        );
      }
    } finally {
      setAdjustingId(null);
    }
  }

  async function saveNewItem(keepOpen: boolean) {
    if (!form.name.trim()) {
      setToast({ type: "error", message: "Informe o nome do item." });
      return;
    }
    setSavingCreate(true);
    try {
      const effectivePackageSize =
        form.packageSize > 0 ? form.packageSize : Math.max(1, form.currentStock || 1);
      const res = await fetch("/api/supplies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          category: form.category,
          brand: form.brand.trim() || null,
          unit: form.unit,
          packageSize: effectivePackageSize,
          currentStock: Number(form.currentStock) || 0,
          minStock: Number(form.minStock) || 0,
          lastPackagePrice: Number(form.lastPackagePrice) || 0,
          registerExpense: form.registerExpense,
          paymentMethod: form.paymentMethod,
          notes: form.notes.trim() || null,
        }),
      });
      if (res.ok) {
        const wasExisting = !form.registerExpense;
        setToast({
          type: "success",
          message: wasExisting
            ? `"${form.name.trim()}" adicionado ao seu estoque de insumos!`
            : `"${form.name.trim()}" cadastrado e lançado no Fluxo de Caixa!`,
        });
        loadItems();
        if (keepOpen) {
          setForm({
            ...getEmptyForm(wasExisting),
            category: form.category,
            unit: form.unit,
          });
        } else {
          setCreateOpen(false);
        }
      } else {
        setToast({ type: "error", message: "Verifique os dados do item." });
      }
    } finally {
      setSavingCreate(false);
    }
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    await saveNewItem(false);
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    setSavingEdit(true);
    try {
      const effectivePackageSize =
        editForm.packageSize > 0
          ? editForm.packageSize
          : Math.max(1, editForm.currentStock || 1);
      const res = await fetch(`/api/supplies/${editingItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name.trim(),
          category: editForm.category,
          brand: editForm.brand.trim() || null,
          unit: editForm.unit,
          packageSize: effectivePackageSize,
          currentStock: Number(editForm.currentStock) || 0,
          minStock: Number(editForm.minStock) || 0,
          lastPackagePrice: Number(editForm.lastPackagePrice) || 0,
          notes: editForm.notes.trim() || null,
        }),
      });
      if (res.ok) {
        setEditingItem(null);
        setToast({
          type: "success",
          message: `"${editForm.name.trim()}" atualizado com sucesso!`,
        });
        loadItems();
      } else {
        setToast({ type: "error", message: "Erro ao atualizar item." });
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleMovementSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!movItem) return;
    const res = await fetch(`/api/supplies/${movItem.id}/movement`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: movForm.type,
        quantity: Number(movForm.quantity),
        totalCost:
          movForm.type === "IN" ? Number(movForm.totalCost) : undefined,
        reason: movForm.reason || undefined,
        registerExpense: movForm.type === "IN" ? movForm.registerExpense : false,
        paymentMethod: movForm.paymentMethod,
      }),
    });
    if (res.ok) {
      setMovItem(null);
      setToast({
        type: "success",
        message: "Quantidade atualizada com sucesso!",
      });
      loadItems();
    } else {
      setToast({ type: "error", message: "Erro ao registrar movimentação." });
    }
  }

  async function handleDelete(item: SupplyItem) {
    if (!confirm(`Remover "${item.name}" do estoque de insumos?`)) return;
    const res = await fetch(`/api/supplies/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Item removido." });
      loadItems();
    }
  }

  const createUnitCost =
    form.packageSize > 0 ? form.lastPackagePrice / form.packageSize : 0;
  const editUnitCost =
    editForm.packageSize > 0
      ? editForm.lastPackagePrice / editForm.packageSize
      : 0;

  return (
    <div>
      <PageHeader
        title="Insumos & Acessórios"
        description="Controle virtual de argolas, correntes, verniz, embalagens, sacolas e demais itens fora filamentos."
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button
              type="button"
              onClick={() => openCreateModal(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-lime-400/40 bg-zinc-900 px-4 py-2 text-sm font-semibold text-lime-300 transition hover:bg-zinc-800 sm:w-auto"
            >
              <Archive className="h-4 w-4" />
              Cadastrar o que já tenho
            </button>
            <button
              type="button"
              onClick={() => openCreateModal(false)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold text-zinc-950 shadow-xs transition hover:bg-lime-300 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              Nova Compra de Insumo
            </button>
          </div>
        }
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Itens Cadastrados"
          value={`${stats.totalItems} ${stats.totalItems === 1 ? "item" : "itens"}`}
          subtext={
            stats.totalUnits > 0
              ? `${stats.totalUnits.toFixed(0)} unidades somadas em estoque`
              : "Argolas, embalagens, vernizes e acessórios"
          }
          icon={<Layers className="h-4 w-4" />}
          tone="positive"
        />
        <StatCard
          label="Alertas para Repor"
          value={`${stats.lowStock} ${stats.lowStock === 1 ? "item" : "itens"}`}
          subtext={
            stats.lowStock > 0
              ? "Abaixo da quantidade mínima"
              : "Todos os itens com bom saldo"
          }
          icon={<AlertTriangle className="h-4 w-4" />}
          tone={stats.lowStock > 0 ? "warning" : "positive"}
        />
        <StatCard
          label="Valor em Insumos"
          value={formatBRL(stats.totalValue)}
          subtext="Custo proporcional do estoque atual"
          icon={<Package className="h-4 w-4" />}
          tone="info"
        />
      </div>

      {/* Filters + Search */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "ALL", label: "Todos" },
            { id: "PART", label: "Argolas & Ferragens" },
            { id: "PACKAGING", label: "Embalagens & Sacolas" },
            { id: "POST_PROCESSING", label: "Acabamento & Verniz" },
            { id: "LOW", label: `Repor (${stats.lowStock})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                categoryFilter === f.id
                  ? "bg-lime-400 text-zinc-950"
                  : "border border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar argola, sacola, verniz..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Items Grid */}
      {loading ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center text-sm text-zinc-500">
          Carregando insumos...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-12 text-center">
          <Package className="mx-auto h-9 w-9 text-zinc-600" />
          <p className="mt-2 text-sm font-medium text-zinc-200">
            {search
              ? `Nenhum item encontrado para "${search}".`
              : "Nenhum insumo ou acessório cadastrado ainda."}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Cadastre suas argolas de chaveiro, correntes, vernizes, sacolas e
            embalagens para acompanhar a contagem online de qualquer lugar.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => openCreateModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-lime-400/40 bg-zinc-950 px-4 py-2 text-xs font-semibold text-lime-300 hover:bg-zinc-800"
            >
              <Archive className="h-3.5 w-3.5" />
              Cadastrar o que já tenho
            </button>
            <button
              type="button"
              onClick={() => openCreateModal(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-lime-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova Compra
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const isLow = item.currentStock <= item.minStock;
            const refMax = Math.max(
              item.packageSize || 1,
              item.minStock * 2 || 10,
              item.currentStock || 1
            );
            const fillPct = Math.min(100, (item.currentStock / refMax) * 100);
            const stockValue = item.currentStock * item.unitCost;

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border bg-zinc-900/90 p-5 transition ${
                  isLow
                    ? "border-amber-400/50 ring-1 ring-amber-400/20"
                    : "border-zinc-800"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="lime">
                          {CATEGORY_MAP[item.category] || "Acessório"}
                        </Badge>
                        {isLow && <Badge variant="amber">Repor</Badge>}
                      </div>
                      <h3 className="mt-2 truncate text-base font-bold text-white">
                        {item.name}
                      </h3>
                      {(item.brand || item.notes) && (
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {[item.brand, item.notes].filter(Boolean).join(" • ")}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-lime-400/15 hover:text-lime-300"
                        title="Editar item"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                        title="Remover item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Contagem atual + ajuste rápido -1 / +1 */}
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-zinc-950 p-3.5 ring-1 ring-zinc-800">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Disponível Agora
                      </p>
                      <p className="mt-0.5 text-2xl font-bold text-white tabular-nums">
                        {item.currentStock}{" "}
                        <span className="text-sm font-medium text-lime-400">
                          {item.unit}
                        </span>
                      </p>
                      <p className="text-[11px] text-zinc-500 tabular-nums">
                        Mínimo: {item.minStock} {item.unit}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={adjustingId === item.id || item.currentStock <= 0}
                        onClick={() => quickDelta(item, -1)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-200 transition hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-40"
                        title="Subtrair 1"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={adjustingId === item.id}
                        onClick={() => quickDelta(item, 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-lime-400/40 bg-lime-400/10 text-lime-300 transition hover:bg-lime-400 hover:text-zinc-950 disabled:opacity-40"
                        title="Somar 1"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Barra de nível */}
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isLow ? "bg-amber-400" : "bg-lime-400"
                      }`}
                      style={{ width: `${Math.max(4, fillPct)}%` }}
                    />
                  </div>

                  {item.unitCost > 0 && (
                    <div className="mt-3 flex items-center justify-between text-xs text-zinc-400 tabular-nums">
                      <span>
                        Custo: {formatBRL(item.unitCost)} / {item.unit}
                      </span>
                      <span className="font-semibold text-lime-400">
                        Total: {formatBRL(stockValue)}
                      </span>
                    </div>
                  )}

                  {item.movements.length > 0 && (
                    <p className="mt-2.5 truncate border-t border-zinc-800 pt-2 text-[11px] text-zinc-500">
                      Última:{" "}
                      {item.movements[0].type === "IN"
                        ? "+"
                        : item.movements[0].type === "ADJUSTMENT"
                          ? "="
                          : "−"}
                      {item.movements[0].quantity}
                      {item.unit} •{" "}
                      {item.movements[0].reason || item.movements[0].type} (
                      {formatDateBR(item.movements[0].createdAt)})
                    </p>
                  )}
                </div>

                <div className="mt-4 flex gap-2 border-t border-zinc-800 pt-3">
                  <button
                    type="button"
                    onClick={() => openMovementModal(item, "IN")}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-lime-400/15 px-3 py-2 text-xs font-semibold text-lime-300 ring-1 ring-lime-400/25 transition hover:bg-lime-400/25"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5" />
                    Repor
                  </button>
                  <button
                    type="button"
                    onClick={() => openMovementModal(item, "OUT")}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 ring-1 ring-zinc-700 transition hover:bg-zinc-700"
                  >
                    <ArrowDownCircle className="h-3.5 w-3.5" />
                    Dar Baixa
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Cadastrar Insumo / Acessório */}
      <Modal
        open={createOpen}
        title={
          form.registerExpense
            ? "Nova Compra de Insumo / Acessório"
            : "Cadastrar Insumo que Já Tenho"
        }
        onClose={() => setCreateOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, registerExpense: false })}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                !form.registerExpense
                  ? "bg-lime-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Já tenho (sem despesa)
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, registerExpense: true })}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                form.registerExpense
                  ? "bg-lime-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Compra nova (lançar no caixa)
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Nome do Item *
            </label>
            <input
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex: Argola de Chaveiro 25mm, Sacola Kraft, Verniz..."
              className={INPUT_CLASS}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_SUGGESTIONS.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      name: s.name,
                      category: s.category,
                      unit: s.unit,
                    })
                  }
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-400 hover:border-lime-400/40 hover:text-zinc-200"
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Categoria
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as ItemFormState["category"],
                  })
                }
                className={INPUT_CLASS}
              >
                {INSUMO_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Unidade de Medida
              </label>
              <select
                value={form.unit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    unit: e.target.value as ItemFormState["unit"],
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="un">Unidades (un)</option>
                <option value="ml">Mililitros (ml — verniz/cola)</option>
                <option value="pct">Pacotes (pct)</option>
                <option value="m">Metros (m — correntes/fitas)</option>
                <option value="g">Gramas (g)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Quantidade Atual ({form.unit}) *
              </label>
              <NumberInput
                min={0}
                integer={form.unit === "un" || form.unit === "pct"}
                value={form.currentStock}
                onChange={(v) => setForm({ ...form, currentStock: v })}
                placeholder="Ex: 100"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Alerta Mínimo ({form.unit})
              </label>
              <NumberInput
                min={0}
                integer={form.unit === "un" || form.unit === "pct"}
                value={form.minStock}
                onChange={(v) => setForm({ ...form, minStock: v })}
                placeholder="Ex: 20"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Qtd. do Pacote / Compra ({form.unit})
              </label>
              <NumberInput
                min={1}
                value={form.packageSize}
                onChange={(v) => setForm({ ...form, packageSize: v })}
                placeholder="Ex: 100"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Preço Pago no Pacote (R$ — opcional)
              </label>
              <NumberInput
                min={0}
                value={form.lastPackagePrice}
                onChange={(v) => setForm({ ...form, lastPackagePrice: v })}
                placeholder="Ex: 25,00"
                className={`${INPUT_CLASS} tabular-nums`}
              />
              {createUnitCost > 0 && (
                <p className="mt-1 text-[11px] text-lime-400 tabular-nums">
                  Custo: {formatBRL(createUnitCost)} / {form.unit}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Marca / Fornecedor (opcional)
              </label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="Ex: Shopee, Acrilex, Kalunga"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Local guardado / Obs. (opcional)
              </label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Ex: Gaveta 2, Caixa de chaveiros"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {form.registerExpense && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Forma de Pagamento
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
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={savingCreate}
              onClick={() => saveNewItem(true)}
              className="rounded-xl border border-lime-400/40 bg-zinc-800 px-3.5 py-2 text-sm font-semibold text-lime-300 hover:bg-zinc-700 disabled:opacity-50"
            >
              Salvar e cadastrar outro
            </button>
            <button
              type="submit"
              disabled={savingCreate}
              className="rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300 disabled:opacity-50"
            >
              {savingCreate ? "Salvando..." : "Salvar Item"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Editar Insumo */}
      <Modal
        open={Boolean(editingItem)}
        title={editingItem ? `Editar — ${editingItem.name}` : "Editar"}
        onClose={() => setEditingItem(null)}
        maxWidth="max-w-lg"
      >
        {editingItem && (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Nome do Item *
              </label>
              <input
                required
                type="text"
                value={editForm.name}
                onChange={(e) =>
                  setEditForm({ ...editForm, name: e.target.value })
                }
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Categoria
                </label>
                <select
                  value={editForm.category}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      category: e.target.value as ItemFormState["category"],
                    })
                  }
                  className={INPUT_CLASS}
                >
                  {INSUMO_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Unidade
                </label>
                <select
                  value={editForm.unit}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      unit: e.target.value as ItemFormState["unit"],
                    })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="un">Unidades (un)</option>
                  <option value="ml">Mililitros (ml)</option>
                  <option value="pct">Pacotes (pct)</option>
                  <option value="m">Metros (m)</option>
                  <option value="g">Gramas (g)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Quantidade Atual ({editForm.unit})
                </label>
                <NumberInput
                  min={0}
                  integer={editForm.unit === "un" || editForm.unit === "pct"}
                  value={editForm.currentStock}
                  onChange={(v) =>
                    setEditForm({ ...editForm, currentStock: v })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Alerta Mínimo ({editForm.unit})
                </label>
                <NumberInput
                  min={0}
                  integer={editForm.unit === "un" || editForm.unit === "pct"}
                  value={editForm.minStock}
                  onChange={(v) => setEditForm({ ...editForm, minStock: v })}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Qtd. do Pacote ({editForm.unit})
                </label>
                <NumberInput
                  min={1}
                  value={editForm.packageSize}
                  onChange={(v) => setEditForm({ ...editForm, packageSize: v })}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Preço do Pacote (R$)
                </label>
                <NumberInput
                  min={0}
                  value={editForm.lastPackagePrice}
                  onChange={(v) =>
                    setEditForm({ ...editForm, lastPackagePrice: v })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
                {editUnitCost > 0 && (
                  <p className="mt-1 text-[11px] text-lime-400 tabular-nums">
                    Custo: {formatBRL(editUnitCost)} / {editForm.unit}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Marca / Fornecedor
                </label>
                <input
                  type="text"
                  value={editForm.brand}
                  onChange={(e) =>
                    setEditForm({ ...editForm, brand: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Local guardado / Obs.
                </label>
                <input
                  type="text"
                  value={editForm.notes}
                  onChange={(e) =>
                    setEditForm({ ...editForm, notes: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {savingEdit ? "Salvando..." : "Salvar Alterações"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Movimentar Estoque (Repor / Dar Baixa / Contagem Exata) */}
      <Modal
        open={Boolean(movItem)}
        title={movItem ? `Movimentar — ${movItem.name}` : "Movimentar"}
        onClose={() => setMovItem(null)}
      >
        {movItem && (
          <form onSubmit={handleMovementSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "IN", label: "Repor (+)" },
                { id: "OUT", label: "Usar / Baixa (−)" },
                { id: "ADJUSTMENT", label: "Contagem Exata" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setMovForm({
                      ...movForm,
                      type: opt.id as "IN" | "OUT" | "ADJUSTMENT",
                      quantity:
                        opt.id === "ADJUSTMENT"
                          ? movItem.currentStock
                          : opt.id === "IN"
                            ? movItem.packageSize || 50
                            : 10,
                      registerExpense: opt.id === "IN",
                    })
                  }
                  className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    movForm.type === opt.id
                      ? "border-lime-400 bg-lime-400/15 text-lime-300"
                      : "border-zinc-700 text-zinc-400 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  {movForm.type === "ADJUSTMENT"
                    ? `Saldo exato (${movItem.unit})`
                    : `Quantidade (${movItem.unit})`}
                </label>
                <NumberInput
                  required
                  min={1}
                  integer={movItem.unit === "un" || movItem.unit === "pct"}
                  value={movForm.quantity}
                  onChange={(v) => setMovForm({ ...movForm, quantity: v })}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              {movForm.type === "IN" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Valor Pago (R$)
                  </label>
                  <NumberInput
                    min={0}
                    value={movForm.totalCost}
                    onChange={(v) => setMovForm({ ...movForm, totalCost: v })}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Motivo / Observação (opcional)
              </label>
              <input
                type="text"
                value={movForm.reason}
                onChange={(e) =>
                  setMovForm({ ...movForm, reason: e.target.value })
                }
                placeholder={
                  movForm.type === "OUT"
                    ? "Ex: Lote de 15 chaveiros entregues"
                    : movForm.type === "ADJUSTMENT"
                      ? "Ex: Conferência física do estoque"
                      : "Ex: Compra de 100 argolas novas"
                }
                className={INPUT_CLASS}
              />
            </div>

            {movForm.type === "IN" && movForm.totalCost > 0 && (
              <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={movForm.registerExpense}
                  onChange={(e) =>
                    setMovForm({
                      ...movForm,
                      registerExpense: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded accent-lime-400"
                />
                <span>
                  Lançar {formatBRL(movForm.totalCost)} como despesa no Fluxo de
                  Caixa
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMovItem(null)}
                className="rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300"
              >
                Confirmar
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
