"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Users, Phone, Mail, Trash2, FileText } from "lucide-react";
import {
  PageHeader,
  Modal,
  ToastBanner,
  Badge,
} from "@/components/UiPrimitives";
import { formatBRL } from "@/lib/format";

interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  document: string | null;
  notes: string | null;
  ordersCount: number;
  totalSpent: number;
  totalProfit: number;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none";

export default function ClientesPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    document: "",
    notes: "",
  });

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/customers");
      if (res.ok) setCustomers(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ name: "", phone: "", email: "", document: "", notes: "" });
      setToast({ type: "success", message: "Cliente cadastrado com sucesso!" });
      loadCustomers();
    } else {
      setToast({ type: "error", message: "Erro ao cadastrar cliente." });
    }
  }

  async function handleDelete(c: Customer) {
    if (!confirm(`Remover cliente "${c.name}"?`)) return;
    const res = await fetch(`/api/customers/${c.id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ type: "success", message: "Cliente removido." });
      loadCustomers();
    }
  }

  return (
    <div>
      <PageHeader
        title="Clientes"
        description="Cadastre clientes recorrentes e acompanhe faturamento e lucro gerado por cada conta."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold text-zinc-950 shadow-xs transition hover:bg-lime-300"
          >
            <Plus className="h-4 w-4" />
            Novo Cliente
          </button>
        }
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {loading ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center text-sm text-zinc-500">
          Carregando clientes...
        </div>
      ) : customers.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-12 text-center">
          <p className="text-sm font-medium text-zinc-300">
            Nenhum cliente cadastrado ainda.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Adicione seus clientes para vincular aos pedidos e acompanhar o histórico financeiro.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-lime-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Cadastrar Primeiro Cliente
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {customers.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-400/15 text-lime-400 ring-1 ring-lime-400/25">
                      <Users className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {c.name}
                      </h3>
                      <Badge variant="slate">{c.ordersCount} pedido(s)</Badge>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(c)}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-zinc-400">
                  {c.phone && (
                    <p className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-zinc-500" />
                      {c.phone}
                    </p>
                  )}
                  {c.email && (
                    <p className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-zinc-500" />
                      {c.email}
                    </p>
                  )}
                  {c.document && (
                    <p className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-zinc-500" />
                      CPF/CNPJ: {c.document}
                    </p>
                  )}
                  {c.notes && (
                    <p className="pt-1 italic text-zinc-500">{c.notes}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-zinc-950 p-3 text-xs ring-1 ring-zinc-800">
                <div>
                  <p className="text-zinc-500">Total Comprado</p>
                  <p className="font-bold text-white tabular-nums">
                    {formatBRL(c.totalSpent)}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Lucro Gerado</p>
                  <p className="font-bold text-lime-400 tabular-nums">
                    {formatBRL(c.totalProfit)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Cadastrar Novo Cliente"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Nome / Empresa *
            </label>
            <input
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                WhatsApp / Telefone
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="(11) 99999-9999"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                CPF / CNPJ
              </label>
              <input
                type="text"
                value={form.document}
                onChange={(e) => setForm({ ...form, document: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              E-mail
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Observações
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={INPUT_CLASS}
            />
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
              Salvar Cliente
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
