"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Package,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
  Trash2,
  Palette,
  Pencil,
  Archive,
  Check,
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
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";
import {
  FILAMENT_COLOR_SWATCHES,
  formatFilamentWeight,
  getFilamentColorHex,
  getFilamentDisplayLabel,
} from "@/lib/filament-colors";

interface SupplyMovement {
  id: string;
  type: string;
  quantity: number;
  totalCost: number | null;
  reason: string | null;
  createdAt: string;
}

interface Filament {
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

interface FilamentFormState {
  materialType: string;
  color: string;
  brand: string;
  currentStock: number;
  packageSize: number;
  lastPackagePrice: number;
  minStock: number;
  registerExpense: boolean;
  paymentMethod: string;
  notes: string;
}

const MATERIALS = ["PLA", "PETG", "ABS", "TPU", "ASA"];

function buildFilamentName(material: string, color: string, brand: string): string {
  const base = `${material.trim()} ${color.trim()}`.trim();
  return brand.trim() ? `${base} (${brand.trim()})` : base;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none";

function getEmptyForm(isExistingStock: boolean): FilamentFormState {
  return {
    materialType: "PLA",
    color: "",
    brand: "",
    currentStock: 1000,
    packageSize: 1000,
    lastPackagePrice: 120,
    minStock: 250,
    registerExpense: !isExistingStock,
    paymentMethod: "PIX",
    notes: "",
  };
}

export default function EstoquePage() {
  const [filaments, setFilaments] = useState<Filament[]>([]);
  const [materialFilter, setMaterialFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Modal Cadastrar Filamento
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<FilamentFormState>(() => getEmptyForm(true));
  const [savingCreate, setSavingCreate] = useState(false);

  // Modal Editar Filamento
  const [editingItem, setEditingItem] = useState<Filament | null>(null);
  const [editForm, setEditForm] = useState<FilamentFormState>(() =>
    getEmptyForm(true)
  );
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal Movimentação (Repor / Perda / Balança)
  const [movItem, setMovItem] = useState<Filament | null>(null);
  const [movForm, setMovForm] = useState({
    type: "IN" as "IN" | "OUT" | "LOSS" | "ADJUSTMENT",
    quantity: 1000,
    totalCost: 120,
    reason: "",
    registerExpense: true,
    paymentMethod: "PIX",
  });

  const loadFilaments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/supplies");
      if (res.ok) setFilaments(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFilaments();
  }, [loadFilaments]);

  const filtered = useMemo(() => {
    if (materialFilter === "ALL") return filaments;
    if (materialFilter === "LOW")
      return filaments.filter((f) => f.currentStock <= f.minStock);
    if (materialFilter === "OTHERS")
      return filaments.filter(
        (f) =>
          (f.materialType || "").toUpperCase() !== "PLA" &&
          (f.materialType || "").toUpperCase() !== "PETG"
      );
    return filaments.filter(
      (f) => (f.materialType || "").toUpperCase() === materialFilter
    );
  }, [filaments, materialFilter]);

  const stats = useMemo(() => {
    const plaColors = filaments.filter(
      (f) => (f.materialType || "").toUpperCase() === "PLA"
    ).length;
    const petgColors = filaments.filter(
      (f) => (f.materialType || "").toUpperCase() === "PETG"
    ).length;
    const totalValue = filaments.reduce(
      (s, f) => s + f.currentStock * f.unitCost,
      0
    );
    const lowStock = filaments.filter((f) => f.currentStock <= f.minStock).length;
    return {
      totalColors: filaments.length,
      plaColors,
      petgColors,
      totalValue,
      lowStock,
    };
  }, [filaments]);

  function openCreateModal(existingStockMode: boolean) {
    setForm(getEmptyForm(existingStockMode));
    setCreateOpen(true);
  }

  function openEditModal(item: Filament) {
    setEditingItem(item);
    setEditForm({
      materialType: item.materialType || "PLA",
      color: item.color || item.name,
      brand: item.brand || "",
      currentStock: item.currentStock,
      packageSize: item.packageSize || 1000,
      lastPackagePrice: item.lastPackagePrice,
      minStock: item.minStock,
      registerExpense: false,
      paymentMethod: "PIX",
      notes: item.notes || "",
    });
  }

  function openMovementModal(
    item: Filament,
    defaultType: "IN" | "LOSS" | "ADJUSTMENT"
  ) {
    setMovItem(item);
    setMovForm({
      type: defaultType,
      quantity:
        defaultType === "IN"
          ? 1000
          : defaultType === "ADJUSTMENT"
            ? item.currentStock
            : 50,
      totalCost: defaultType === "IN" ? item.lastPackagePrice : 0,
      reason: "",
      registerExpense: defaultType === "IN",
      paymentMethod: "PIX",
    });
  }

  async function saveNewFilament(keepOpenAfterSave: boolean) {
    if (!form.color.trim()) {
      setToast({ type: "error", message: "Informe a cor do filamento." });
      return;
    }
    setSavingCreate(true);
    try {
      const generatedName = buildFilamentName(
        form.materialType,
        form.color,
        form.brand
      );
      const res = await fetch("/api/supplies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: generatedName,
          category: "FILAMENT",
          materialType: form.materialType,
          color: form.color.trim(),
          brand: form.brand.trim() || null,
          unit: "g",
          packageSize: form.packageSize || 1000,
          currentStock: Number(form.currentStock),
          minStock: Number(form.minStock),
          lastPackagePrice: Number(form.lastPackagePrice),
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
            ? `${generatedName} (${form.currentStock}g) adicionado ao seu estoque!`
            : `${generatedName} (${form.currentStock}g) cadastrado e lançado no Fluxo de Caixa!`,
        });
        loadFilaments();
        if (keepOpenAfterSave) {
          setForm({
            ...getEmptyForm(wasExisting),
            materialType: form.materialType,
            brand: form.brand,
            lastPackagePrice: form.lastPackagePrice,
          });
        } else {
          setCreateOpen(false);
        }
      } else {
        setToast({ type: "error", message: "Verifique os dados do filamento." });
      }
    } finally {
      setSavingCreate(false);
    }
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    await saveNewFilament(false);
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    setSavingEdit(true);
    try {
      const generatedName = buildFilamentName(
        editForm.materialType,
        editForm.color,
        editForm.brand
      );
      const res = await fetch(`/api/supplies/${editingItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: generatedName,
          category: "FILAMENT",
          materialType: editForm.materialType,
          color: editForm.color.trim(),
          brand: editForm.brand.trim() || null,
          unit: "g",
          packageSize: Number(editForm.packageSize) || 1000,
          currentStock: Number(editForm.currentStock),
          minStock: Number(editForm.minStock),
          lastPackagePrice: Number(editForm.lastPackagePrice),
          notes: editForm.notes.trim() || null,
        }),
      });
      if (res.ok) {
        setEditingItem(null);
        setToast({
          type: "success",
          message: `Filamento "${generatedName}" atualizado!`,
        });
        loadFilaments();
      } else {
        setToast({ type: "error", message: "Erro ao atualizar filamento." });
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
        message: "Saldo de filamento atualizado!",
      });
      loadFilaments();
    } else {
      setToast({
        type: "error",
        message: "Erro ao registrar movimentação.",
      });
    }
  }

  async function handleDelete(item: Filament) {
    if (!confirm(`Remover o filamento "${item.name}" do estoque?`)) return;
    const res = await fetch(`/api/supplies/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Filamento removido." });
      loadFilaments();
    }
  }

  const createCostPerGram =
    (form.packageSize || 1000) > 0
      ? form.lastPackagePrice / (form.packageSize || 1000)
      : 0;
  const editCostPerGram =
    (editForm.packageSize || 1000) > 0
      ? editForm.lastPackagePrice / (editForm.packageSize || 1000)
      : 0;

  return (
    <div>
      <PageHeader
        title="Estoque de Filamentos"
        description="Controle simples de PLA e PETG por cor e gramatura. Cada pedido aprovado ou finalizado desconta as gramas automaticamente."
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
              Nova Compra de Filamento
            </button>
          </div>
        }
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Stats — sem soma genérica de peso, focado em cores cadastradas, alertas e valor */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Cores Cadastradas"
          value={`${stats.totalColors} ${stats.totalColors === 1 ? "cor" : "cores"}`}
          subtext={`${stats.plaColors} PLA • ${stats.petgColors} PETG`}
          icon={<Palette className="h-4 w-4" />}
          tone="positive"
        />
        <StatCard
          label="Cores para Repor"
          value={`${stats.lowStock} ${stats.lowStock === 1 ? "cor" : "cores"}`}
          subtext={
            stats.lowStock > 0
              ? "Abaixo do limite mínimo definido"
              : "Todas as cores com bom saldo"
          }
          icon={<AlertTriangle className="h-4 w-4" />}
          tone={stats.lowStock > 0 ? "warning" : "positive"}
        />
        <StatCard
          label="Valor em Estoque"
          value={formatBRL(stats.totalValue)}
          subtext="Soma do valor proporcional das cores em estoque"
          icon={<Package className="h-4 w-4" />}
          tone="info"
        />
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { id: "ALL", label: "Todos" },
          { id: "PLA", label: "PLA" },
          { id: "PETG", label: "PETG" },
          { id: "OTHERS", label: "Outros Materiais" },
          { id: "LOW", label: `Repor (${stats.lowStock})` },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setMaterialFilter(f.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              materialFilter === f.id
                ? "bg-lime-400 text-zinc-950"
                : "border border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-white"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Filaments Grid */}
      {loading ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center text-sm text-zinc-500">
          Carregando filamentos...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-12 text-center">
          <p className="text-sm font-medium text-zinc-200">
            Nenhum filamento cadastrado ainda.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Cadastre seus rolos de PLA ou PETG com a cor, gramatura e preço pago para o desconto automático nos pedidos.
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
              Nova Compra de Filamento
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const isLow = item.currentStock <= item.minStock;
            const fillPct = Math.min(
              100,
              (item.currentStock / Math.max(1000, item.packageSize || 1000)) *
                100
            );
            const stockValue = item.currentStock * item.unitCost;
            const swatchHex = getFilamentColorHex(item.color || item.name);
            const displayLabel = getFilamentDisplayLabel(item);
            const weight = formatFilamentWeight(item.currentStock);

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
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className="mt-0.5 h-9 w-9 shrink-0 rounded-full border-2 border-zinc-600 shadow-inner"
                        style={{ backgroundColor: swatchHex }}
                        title={displayLabel}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="lime">
                            {item.materialType || "PLA"}
                          </Badge>
                          {isLow && <Badge variant="amber">Repor</Badge>}
                        </div>
                        <h3 className="mt-1.5 truncate text-base font-bold text-white">
                          {displayLabel}
                        </h3>
                        <p className="text-xs text-zinc-400">
                          {item.brand || "Sem marca"} • Bobina{" "}
                          {formatBRL(item.lastPackagePrice)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-lime-400/15 hover:text-lime-300"
                        title="Editar filamento"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                        title="Remover filamento"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Gramatura restante em destaque */}
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <div>
                        <span className="text-2xl font-bold text-white tabular-nums">
                          {weight.primary}
                        </span>
                        <span className="ml-2 text-xs text-zinc-500 tabular-nums">
                          ({weight.secondary})
                        </span>
                      </div>
                      <span className="text-xs text-zinc-500 tabular-nums">
                        Mín: {item.minStock}g
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isLow ? "bg-amber-400" : "bg-lime-400"
                        }`}
                        style={{ width: `${Math.max(4, fillPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-zinc-950 p-3 text-xs ring-1 ring-zinc-800">
                    <div>
                      <p className="text-zinc-500">Custo por grama</p>
                      <p className="font-semibold text-zinc-100 tabular-nums">
                        {formatBRL(item.unitCost)} / g
                      </p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Valor restante</p>
                      <p className="font-semibold text-lime-400 tabular-nums">
                        {formatBRL(stockValue)}
                      </p>
                    </div>
                  </div>

                  {item.movements.length > 0 && (
                    <div className="mt-3 border-t border-zinc-800 pt-2.5">
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Último uso / movimentação
                      </p>
                      <p className="truncate text-xs text-zinc-400">
                        {item.movements[0].type === "IN"
                          ? "+"
                          : item.movements[0].type === "ADJUSTMENT"
                            ? "="
                            : "−"}
                        {item.movements[0].quantity}g •{" "}
                        {item.movements[0].reason || item.movements[0].type} (
                        {formatDateBR(item.movements[0].createdAt)})
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex gap-2 border-t border-zinc-800 pt-3">
                  <button
                    type="button"
                    onClick={() => openMovementModal(item, "IN")}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-lime-400/15 px-3 py-2 text-xs font-semibold text-lime-300 ring-1 ring-lime-400/25 transition hover:bg-lime-400/25"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5" />
                    Repor Bobina
                  </button>
                  <button
                    type="button"
                    onClick={() => openMovementModal(item, "LOSS")}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/25 transition hover:bg-rose-500/25"
                  >
                    <ArrowDownCircle className="h-3.5 w-3.5" />
                    Perda / Falha
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Cadastrar Filamento */}
      <Modal
        open={createOpen}
        title={
          form.registerExpense
            ? "Nova Compra de Filamento"
            : "Cadastrar Filamento que Já Tenho"
        }
        onClose={() => setCreateOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {/* Origem: já tenho vs compra nova */}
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

          {/* Material */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Tipo de Filamento *
            </label>
            <div className="flex flex-wrap gap-2">
              {MATERIALS.map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => setForm({ ...form, materialType: mat })}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    form.materialType === mat
                      ? "bg-lime-400 text-zinc-950"
                      : "border border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500"
                  }`}
                >
                  {mat}
                </button>
              ))}
            </div>
          </div>

          {/* Cor */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Cor do Filamento *
            </label>
            <input
              required
              type="text"
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              placeholder="Ex: Branco, Preto Fosco, Verde Limão..."
              className={INPUT_CLASS}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {FILAMENT_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.name}
                  type="button"
                  onClick={() => setForm({ ...form, color: sw.name })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 hover:border-lime-400/50"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-zinc-600"
                    style={{ backgroundColor: sw.hex }}
                  />
                  {sw.name}
                </button>
              ))}
            </div>
          </div>

          {/* Gramatura + Preço Pago */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Gramatura Atual (g) *
              </label>
              <input
                required
                type="number"
                min={0}
                step="1"
                value={form.currentStock}
                onChange={(e) =>
                  setForm({ ...form, currentStock: Number(e.target.value) })
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                1 kg = 1000 g (ou peso restante do rolo)
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Preço Pago (bobina 1kg — R$) *
              </label>
              <input
                required
                type="number"
                min={0}
                step="0.01"
                value={form.lastPackagePrice}
                onChange={(e) =>
                  setForm({ ...form, lastPackagePrice: Number(e.target.value) })
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <p className="mt-1 text-[11px] text-lime-400 tabular-nums">
                Custo: {formatBRL(createCostPerGram)} / grama
              </p>
            </div>
          </div>

          {/* Marca + Mínimo */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Marca (opcional)
              </label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="Ex: 3D Lab, Voolt3D, Bambu"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Alerta Estoque Mínimo (g)
              </label>
              <input
                type="number"
                min={0}
                value={form.minStock}
                onChange={(e) =>
                  setForm({ ...form, minStock: Number(e.target.value) })
                }
                className={`${INPUT_CLASS} tabular-nums`}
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
              onClick={() => saveNewFilament(true)}
              className="rounded-xl border border-lime-400/40 bg-zinc-800 px-3.5 py-2 text-sm font-semibold text-lime-300 hover:bg-zinc-700 disabled:opacity-50"
            >
              Salvar e cadastrar outro
            </button>
            <button
              type="submit"
              disabled={savingCreate}
              className="rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300 disabled:opacity-50"
            >
              {savingCreate ? "Salvando..." : "Salvar Filamento"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Editar Filamento */}
      <Modal
        open={Boolean(editingItem)}
        title={
          editingItem ? `Editar Filamento — ${editingItem.name}` : "Editar"
        }
        onClose={() => setEditingItem(null)}
        maxWidth="max-w-lg"
      >
        {editingItem && (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Tipo de Filamento
              </label>
              <div className="flex flex-wrap gap-2">
                {MATERIALS.map((mat) => (
                  <button
                    key={mat}
                    type="button"
                    onClick={() =>
                      setEditForm({ ...editForm, materialType: mat })
                    }
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      editForm.materialType === mat
                        ? "bg-lime-400 text-zinc-950"
                        : "border border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500"
                    }`}
                  >
                    {mat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Cor *
              </label>
              <input
                required
                type="text"
                value={editForm.color}
                onChange={(e) =>
                  setEditForm({ ...editForm, color: e.target.value })
                }
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Gramatura Atual (g)
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  step="1"
                  value={editForm.currentStock}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      currentStock: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Preço Pago (bobina 1kg — R$)
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  value={editForm.lastPackagePrice}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      lastPackagePrice: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
                <p className="mt-1 text-[11px] text-lime-400 tabular-nums">
                  Custo: {formatBRL(editCostPerGram)} / grama
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Marca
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
                  Alerta Mínimo (g)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editForm.minStock}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      minStock: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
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

      {/* Modal: Movimentação */}
      <Modal
        open={Boolean(movItem)}
        title={movItem ? `Movimentar — ${movItem.name}` : "Movimentar"}
        onClose={() => setMovItem(null)}
      >
        {movItem && (
          <form onSubmit={handleMovementSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "IN", label: "Repor (+g)" },
                { id: "LOSS", label: "Falha / Perda (-g)" },
                { id: "ADJUSTMENT", label: "Pesagem Exata" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setMovForm({
                      ...movForm,
                      type: opt.id as "IN" | "LOSS" | "ADJUSTMENT",
                      quantity:
                        opt.id === "ADJUSTMENT"
                          ? movItem.currentStock
                          : opt.id === "IN"
                            ? 1000
                            : 50,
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  {movForm.type === "ADJUSTMENT"
                    ? "Peso atual exato (g)"
                    : "Gramatura (g)"}
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  step="1"
                  value={movForm.quantity}
                  onChange={(e) =>
                    setMovForm({ ...movForm, quantity: Number(e.target.value) })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              {movForm.type === "IN" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Valor Pago (R$)
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    value={movForm.totalCost}
                    onChange={(e) =>
                      setMovForm({
                        ...movForm,
                        totalCost: Number(e.target.value),
                      })
                    }
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Motivo / Observação
              </label>
              <input
                type="text"
                value={movForm.reason}
                onChange={(e) =>
                  setMovForm({ ...movForm, reason: e.target.value })
                }
                placeholder={
                  movForm.type === "LOSS"
                    ? "Ex: Impressão descolou da mesa"
                    : movForm.type === "ADJUSTMENT"
                      ? "Ex: Conferência na balança"
                      : "Ex: Compra de 1 bobina nova"
                }
                className={INPUT_CLASS}
              />
            </div>

            {movForm.type === "IN" && (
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
