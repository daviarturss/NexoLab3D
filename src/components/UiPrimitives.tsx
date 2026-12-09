"use client";

import React, { useEffect, useState } from "react";
import { X, CheckCircle2, AlertCircle } from "lucide-react";

function formatNumberForInput(value: number): string {
  if (!Number.isFinite(value) || value === 0) return "";
  return String(value).replace(".", ",");
}

export function NumberInput({
  value,
  onChange,
  min,
  max,
  integer = false,
  placeholder = "0",
  className = "",
  required = false,
  disabled = false,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
  placeholder?: string;
  className?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const [text, setText] = useState<string>(() => formatNumberForInput(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(formatNumberForInput(value));
    }
  }, [value, focused]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    let raw = e.target.value;

    if (integer) {
      raw = raw.replace(/\D/g, "");
    } else {
      raw = raw.replace(/[^0-9.,]/g, "");
      const firstSepIdx = raw.search(/[.,]/);
      if (firstSepIdx !== -1) {
        const before = raw.slice(0, firstSepIdx);
        const sep = raw[firstSepIdx];
        const after = raw.slice(firstSepIdx + 1).replace(/[.,]/g, "");
        raw = `${before}${sep}${after}`;
      }
    }

    // Remove zeros à esquerda antes de outro dígito (ex: "0250" -> "250", "030" -> "30"),
    // mas mantém "0,5" ou "0.5" intactos.
    raw = raw.replace(/^0+(?=\d)/, "");

    setText(raw);

    if (raw === "" || raw === "," || raw === ".") {
      onChange(0);
      return;
    }

    const parsed = Number(raw.replace(",", "."));
    if (Number.isFinite(parsed)) {
      onChange(parsed);
    }
  }

  function handleBlur() {
    setFocused(false);
    const trimmed = text.trim();
    if (trimmed === "" || trimmed === "," || trimmed === ".") {
      const fallback = min !== undefined && min > 0 ? min : 0;
      onChange(fallback);
      setText(formatNumberForInput(fallback));
      return;
    }

    let num = Number(trimmed.replace(",", "."));
    if (!Number.isFinite(num)) {
      num = min !== undefined && min > 0 ? min : 0;
    }
    if (integer) {
      num = Math.round(num);
    }
    if (min !== undefined && num < min) num = min;
    if (max !== undefined && num > max) num = max;

    onChange(num);
    setText(formatNumberForInput(num));
  }

  return (
    <input
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      value={text}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      onChange={handleChange}
      className={className}
    />
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3.5 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:gap-2.5">
          {actions}
        </div>
      )}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: "neutral" | "positive" | "negative" | "warning" | "info";
}) {
  const toneStyles: Record<string, string> = {
    neutral: "bg-zinc-800 text-zinc-300",
    positive: "bg-lime-400/15 text-lime-400 ring-1 ring-lime-400/20",
    negative: "bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/20",
    warning: "bg-amber-400/15 text-amber-400 ring-1 ring-amber-400/20",
    info: "bg-zinc-800 text-lime-400 ring-1 ring-zinc-700",
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4 shadow-xs transition hover:border-zinc-700 sm:p-5">
      <div className="flex items-start justify-between gap-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 sm:text-xs">
          {label}
        </p>
        {icon && (
          <div className={`shrink-0 rounded-xl p-2 ${toneStyles[tone]}`}>
            {icon}
          </div>
        )}
      </div>
      <p className="mt-2.5 break-words text-xl font-bold tracking-tight text-white tabular-nums sm:mt-3 sm:text-2xl">
        {value}
      </p>
      {subtext && <p className="mt-1.5 text-xs text-zinc-400">{subtext}</p>}
    </div>
  );
}

export function Badge({
  children,
  variant = "slate",
}: {
  children: React.ReactNode;
  variant?: "slate" | "emerald" | "rose" | "amber" | "indigo" | "cyan" | "lime";
}) {
  const styles: Record<string, string> = {
    slate: "bg-zinc-800 text-zinc-300 ring-zinc-700",
    emerald: "bg-lime-400/15 text-lime-300 ring-lime-400/30",
    lime: "bg-lime-400/15 text-lime-300 ring-lime-400/30",
    rose: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
    amber: "bg-amber-400/15 text-amber-300 ring-amber-400/30",
    indigo: "bg-zinc-800 text-zinc-200 ring-zinc-600",
    cyan: "bg-lime-400/10 text-lime-400 ring-lime-400/25",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-2 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
      />
      <div
        className={`relative z-10 max-h-[92dvh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-zinc-100 shadow-2xl sm:p-6`}
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-zinc-800 pb-3.5 sm:mb-5 sm:pb-4">
          <h2 className="text-base font-semibold text-white sm:text-lg">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ToastBanner({
  toast,
  onClose,
}: {
  toast: { type: "success" | "error"; message: string } | null;
  onClose: () => void;
}) {
  if (!toast) return null;

  return (
    <div
      className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
        toast.type === "success"
          ? "border-lime-400/30 bg-lime-400/10 text-lime-300"
          : "border-rose-500/30 bg-rose-500/10 text-rose-300"
      }`}
    >
      <div className="flex items-center gap-2.5">
        {toast.type === "success" ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        ) : (
          <AlertCircle className="h-4 w-4 shrink-0" />
        )}
        <span>{toast.message}</span>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="rounded p-0.5 opacity-70 hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
