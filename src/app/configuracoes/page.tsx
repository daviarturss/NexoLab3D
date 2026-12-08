"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Save,
  Plus,
  Printer as PrinterIcon,
  Trash2,
  Database,
  RotateCcw,
} from "lucide-react";
import {
  PageHeader,
  Badge,
  Modal,
  ToastBanner,
} from "@/components/UiPrimitives";
import { formatBRL } from "@/lib/format";

interface Settings {
  companyName: string;
  kwhPrice: number;
  laborHourlyRate: number;
  defaultFailureRatePct: number;
  defaultTaxRatePct: number;
  defaultPaymentFeePct: number;
  defaultProfitMarginPct: number;
  slaConsumablePerMl: number;
  monthlyFixedOverhead: number;
}

interface Printer {
  id: string;
  name: string;
  technology: "FDM" | "SLA";
  model: string | null;
  powerWatts: number;
  purchaseCost: number;
  lifespanHours: number;
  maintenancePerHour: number;
  notes: string | null;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none";

export default function ConfiguracoesPage() {
  const [settings, setSettings] = useState<Settings>({
    companyName: "NexoLab3D",
    kwhPrice: 0.95,
    laborHourlyRate: 35,
    defaultFailureRatePct: 10,
    defaultTaxRatePct: 6,
    defaultPaymentFeePct: 3.5,
    defaultProfitMarginPct: 45,
    slaConsumablePerMl: 0.05,
    monthlyFixedOverhead: 650,
  });
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [saving, setSaving] = useState(false);
  const [printerModal, setPrinterModal] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [printerForm, setPrinterForm] = useState({
    name: "",
    technology: "FDM" as "FDM" | "SLA",
    model: "",
    powerWatts: 180,
    purchaseCost: 3500,
    lifespanHours: 4000,
    maintenancePerHour: 0.6,
    notes: "",
  });

  const loadAll = useCallback(async () => {
    const [sRes, pRes] = await Promise.all([
      fetch("/api/settings"),
      fetch("/api/printers"),
    ]);
    if (sRes.ok) setSettings(await sRes.json());
    if (pRes.ok) setPrinters(await pRes.json());
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setToast({
          type: "success",
          message: "Parâmetros financeiros da empresa atualizados!",
        });
      } else {
        setToast({ type: "error", message: "Erro ao salvar configurações." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function addPrinter(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/printers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(printerForm),
    });
    if (res.ok) {
      setPrinterModal(false);
      setPrinterForm({
        name: "",
        technology: "FDM",
        model: "",
        powerWatts: 180,
        purchaseCost: 3500,
        lifespanHours: 4000,
        maintenancePerHour: 0.6,
        notes: "",
      });
      setToast({ type: "success", message: "Impressora adicionada ao parque!" });
      loadAll();
    }
  }

  async function removePrinter(p: Printer) {
    if (!confirm(`Remover a impressora "${p.name}"?`)) return;
    const res = await fetch(`/api/printers/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Impressora removida." });
      loadAll();
    }
  }

  async function handleDatabaseAction(action: "seed" | "clear") {
    const msg =
      action === "clear"
        ? "Tem certeza que deseja APAGAR todos os pedidos, clientes, insumos, impressoras e lançamentos para começar do zero?"
        : "Isso carregará dados fictícios de exemplo no banco. Continuar?";
    if (!confirm(msg)) return;

    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const data = await res.json();
      setToast({ type: "success", message: data.message });
      loadAll();
    }
  }

  return (
    <div>
      <PageHeader
        title="Configurações & Parque de Impressoras"
        description="Ajuste tarifas, margens padrão e cadastre suas impressoras FDM e SLA da NexoLab3D."
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Parâmetros financeiros */}
        <form
          onSubmit={saveSettings}
          className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 xl:col-span-5"
        >
          <h2 className="mb-4 text-base font-semibold text-white">
            Parâmetros da Empresa
          </h2>

          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Nome da Empresa
              </label>
              <input
                type="text"
                value={settings.companyName}
                onChange={(e) =>
                  setSettings({ ...settings, companyName: e.target.value })
                }
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Tarifa Energia (R$/kWh)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={settings.kwhPrice}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      kwhPrice: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Mão de Obra (R$/hora)
                </label>
                <input
                  type="number"
                  step="1"
                  value={settings.laborHourlyRate}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      laborHourlyRate: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Taxa de Falha Padrão (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.defaultFailureRatePct}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultFailureRatePct: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Imposto Padrão (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.defaultTaxRatePct}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultTaxRatePct: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Taxa Pagamento Padrão (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.defaultPaymentFeePct}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultPaymentFeePct: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Margem Líquida Padrão (%)
                </label>
                <input
                  type="number"
                  step="1"
                  value={settings.defaultProfitMarginPct}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultProfitMarginPct: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Consumível SLA (R$/ml)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={settings.slaConsumablePerMl}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      slaConsumablePerMl: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Custo Fixo Mensal (R$)
                </label>
                <input
                  type="number"
                  step="10"
                  value={settings.monthlyFixedOverhead}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      monthlyFixedOverhead: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-lime-300 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "Salvando..." : "Salvar Configurações"}
            </button>
          </div>
        </form>

        {/* Parque de Impressoras + Banco de Dados */}
        <div className="space-y-6 xl:col-span-7">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Parque de Impressoras 3D
                </h2>
                <p className="text-xs text-zinc-400">
                  Usadas automaticamente na Calculadora para energia, depreciação
                  e manutenção/hora.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrinterModal(true)}
                className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-lime-400 px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-lime-300 sm:w-auto"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Impressora
              </button>
            </div>

            <div className="space-y-3">
              {printers.map((p) => {
                const depHour =
                  p.lifespanHours > 0 ? p.purchaseCost / p.lifespanHours : 0;
                const hourTotal = depHour + p.maintenancePerHour;

                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-lime-400">
                        <PrinterIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-white">
                            {p.name}
                          </h3>
                          <Badge variant="lime">{p.technology}</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {p.powerWatts}W • Valor {formatBRL(p.purchaseCost)} •
                          Vida útil {p.lifespanHours}h
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-right">
                        <p className="text-[11px] text-zinc-500">
                          Custo máquina/h
                        </p>
                        <p className="text-sm font-bold text-lime-400 tabular-nums">
                          {formatBRL(hourTotal)}/h
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePrinter(p)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {printers.length === 0 && (
                <div className="rounded-xl border border-dashed border-zinc-800 py-8 text-center">
                  <p className="text-sm text-zinc-400">
                    Nenhuma impressora cadastrada ainda.
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Cadastre suas máquinas FDM e SLA para o cálculo automático de energia e depreciação.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Gestão de dados locais */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Database className="h-4 w-4 text-lime-400" />
              Gerenciamento dos Dados Locais (SQLite)
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Você pode zerar todos os lançamentos a qualquer momento ou carregar
              exemplos caso queira testar gráficos e relatórios.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => handleDatabaseAction("clear")}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpar Tudo e Começar do Zero
              </button>
              <button
                type="button"
                onClick={() => handleDatabaseAction("seed")}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Carregar Dados de Exemplo
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Nova Impressora */}
      <Modal
        open={printerModal}
        title="Cadastrar Impressora 3D"
        onClose={() => setPrinterModal(false)}
      >
        <form onSubmit={addPrinter} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Nome da Impressora *
              </label>
              <input
                required
                type="text"
                value={printerForm.name}
                onChange={(e) =>
                  setPrinterForm({ ...printerForm, name: e.target.value })
                }
                placeholder="Ex: Bambu Lab P1S"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Tecnologia
              </label>
              <select
                value={printerForm.technology}
                onChange={(e) =>
                  setPrinterForm({
                    ...printerForm,
                    technology: e.target.value as "FDM" | "SLA",
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="FDM">FDM</option>
                <option value="SLA">SLA</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Potência Média (Watts)
              </label>
              <input
                type="number"
                value={printerForm.powerWatts}
                onChange={(e) =>
                  setPrinterForm({
                    ...printerForm,
                    powerWatts: Number(e.target.value),
                  })
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Valor de Compra (R$)
              </label>
              <input
                type="number"
                value={printerForm.purchaseCost}
                onChange={(e) =>
                  setPrinterForm({
                    ...printerForm,
                    purchaseCost: Number(e.target.value),
                  })
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Vida Útil Estimada (horas)
              </label>
              <input
                type="number"
                min={100}
                value={printerForm.lifespanHours}
                onChange={(e) =>
                  setPrinterForm({
                    ...printerForm,
                    lifespanHours: Number(e.target.value),
                  })
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Manutenção / Hora (R$)
              </label>
              <input
                type="number"
                step="0.05"
                value={printerForm.maintenancePerHour}
                onChange={(e) =>
                  setPrinterForm({
                    ...printerForm,
                    maintenancePerHour: Number(e.target.value),
                  })
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPrinterModal(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300"
            >
              Adicionar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
