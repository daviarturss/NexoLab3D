"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Calculator,
  ClipboardList,
  Users,
  Boxes,
  Package,
  Wallet,
  PieChart,
  Settings,
  Box,
  Menu,
  X,
  Plus,
  LogOut,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calculadora", label: "Calculadora 3D", icon: Calculator },
  { href: "/pedidos", label: "Pedidos", icon: ClipboardList },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/estoque", label: "Filamentos", icon: Boxes },
  { href: "/insumos", label: "Insumos & Acessórios", icon: Package },
  { href: "/financeiro", label: "Fluxo de Caixa", icon: Wallet },
  { href: "/socios", label: "Sócios & Divisão", icon: PieChart },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [companyName, setCompanyName] = useState("NexoLab3D");
  const [loggedUser, setLoggedUser] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (isLoginPage) return;
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.companyName) setCompanyName(data.companyName);
      })
      .catch(() => {});

    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.username) setLoggedUser(data.username);
        if (typeof data?.authRequired === "boolean")
          setAuthRequired(data.authRequired);
      })
      .catch(() => {});
  }, [pathname, isLoginPage]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setLoggedUser(null);
    setMobileOpen(false);
    router.replace("/login");
    router.refresh();
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  const SidebarContent = (
    <div className="flex h-full flex-col border-r border-zinc-800/90 bg-black text-zinc-200">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-800/80 px-5 py-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime-400 text-black shadow-lg shadow-lime-400/20">
            <Box className="h-5 w-5 stroke-[2.3]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-white">
              {companyName}
            </p>
            <p className="text-[11px] font-semibold tracking-wide text-lime-400">
              Gestão Financeira 3D
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white lg:hidden"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4">
        <Link
          href="/calculadora"
          onClick={() => setMobileOpen(false)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-3.5 py-2.5 text-sm font-bold text-zinc-950 shadow-sm shadow-lime-400/15 transition hover:bg-lime-300"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Novo Orçamento 3D
        </Link>
      </div>

      <nav className="mt-4 flex-1 space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-zinc-900 text-white ring-1 ring-lime-400/35"
                  : "text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-100"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-lime-400" : "text-zinc-500"
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-zinc-800/80 p-4">
        <div className="rounded-xl bg-zinc-900/90 p-3 text-xs text-zinc-400 ring-1 ring-zinc-800">
          {loggedUser ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                  Conectado como
                </p>
                <p className="truncate font-semibold text-zinc-100">
                  {loggedUser}
                </p>
              </div>
              {authRequired && (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 transition hover:border-rose-500/40 hover:text-rose-300"
                  title="Sair do sistema"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sair
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="font-semibold text-zinc-200">
                FDM &amp; SLA Sob Demanda
              </p>
              <p className="mt-1 leading-relaxed text-zinc-500">
                Gestão Integrada • NexoLab3D
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {SidebarContent}
      </aside>

      {/* Mobile Top Bar */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-800 bg-black/95 px-3 backdrop-blur-xs lg:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lime-400 text-black">
            <Box className="h-4 w-4 stroke-[2.3]" />
          </div>
          <span className="truncate text-sm font-bold text-white">
            {companyName}
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href="/calculadora"
            className="inline-flex items-center gap-1 rounded-lg bg-lime-400 px-2.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-lime-300"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Orçamento
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg p-2 text-zinc-300 hover:bg-zinc-900 hover:text-white"
            aria-label="Abrir menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw]">{SidebarContent}</div>
        </div>
      )}

      {/* Main content */}
      <main className="min-w-0 flex-1 overflow-x-hidden pt-14 lg:pl-64 lg:pt-0">
        <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
