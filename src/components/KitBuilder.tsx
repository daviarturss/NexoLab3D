"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Send,
  Layers,
  Zap,
  Wrench,
  Clock,
  ShieldAlert,
  Sparkles,
  Package,
  UserPlus,
  X,
  Percent,
  CopyPlus,
} from "lucide-react";
import { Badge, Modal, NumberInput } from "@/components/UiPrimitives";
import {
  calculate3DPricing,
  PricingMode,
  TechnologyType,
} from "@/lib/pricing";
import { formatBRL, formatPct, toDateInputValue } from "@/lib/format";
import {
  getFilamentColorHex,
  getFilamentDisplayLabel,
} from "@/lib/filament-colors";

export interface KitPrinterOption {
  id: string;
  name: string;
  technology: TechnologyType;
  powerWatts: number;
  purchaseCost: number;
  lifespanHours: number;
  maintenancePerHour: number;
}

export interface KitSupplyOption {
  id: string;
  name: string;
  category: string;
  materialType: string | null;
  color: string | null;
  unit: string;
  currentStock: number;
  lastPackagePrice: number;
  unitCost: number;
}

export interface KitCustomerOption {
  id: string;
  name: string;
}

export interface KitSavedPartOption {
  id: string;
  name: string;
  technology: TechnologyType;
  printerId: string | null;
  supplyId: string | null;
  materialPerUnit: number;
  materialUnitCost: number;
  printHours: number;
  printMinutes: number;
  laborMinutes: number;
  extraCost: number;
  failureRatePct: number;
  taxRatePct: number;
  paymentFeePct: number;
  mode: PricingMode;
  targetMarginPct: number;
  fixedSalePrice: number;
  unitCost: number;
  unitSalePrice: number;
  unitProfit: number;
  supply?: {
    id: string;
    name: string;
    materialType: string | null;
    color: string | null;
    unit: string;
    currentStock: number;
    unitCost: number;
  } | null;
}

export interface KitSettingsOption {
  companyName: string;
  kwhPrice: number;
  laborHourlyRate: number;
  defaultFailureRatePct: number;
  defaultTaxRatePct: number;
  defaultPaymentFeePct: number;
  defaultProfitMarginPct: number;
  slaConsumablePerMl: number;
}

export interface KitItemDraft {
  uid: string;
  name: string;
  technology: TechnologyType;
  printerId: string;
  supplyId: string;
  quantity: number;
  materialPerUnit: number;
  filamentPricePerKg: number;
  printHours: number;
  printMinutes: number;
  laborMinutes: number;
  extraCost: number;
  powerWatts: number;
  printerPurchaseCost: number;
  printerLifespanHours: number;
  printerMaintenancePerHour: number;
  failureRatePct: number;
  taxRatePct: number;
  paymentFeePct: number;
  mode: PricingMode;
  targetMarginPct: number;
  fixedSalePrice: number;
  expanded: boolean;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none";

function round2(v: number) {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

export function createKitItemFromSavedPart(
  part: KitSavedPartOption,
  printers: KitPrinterOption[],
  supplies: KitSupplyOption[]
): KitItemDraft {
  const printer = printers.find((p) => p.id === part.printerId);
  const supply = supplies.find((s) => s.id === part.supplyId);
  return {
    uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: part.name,
    technology: part.technology,
    printerId: printer ? printer.id : "",
    supplyId: supply ? supply.id : "",
    quantity: 1,
    materialPerUnit: part.materialPerUnit,
    filamentPricePerKg: supply
      ? round2(supply.unitCost * 1000)
      : round2(part.materialUnitCost * 1000),
    printHours: part.printHours,
    printMinutes: part.printMinutes,
    laborMinutes: part.laborMinutes,
    extraCost: part.extraCost,
    powerWatts: printer ? printer.powerWatts : 180,
    printerPurchaseCost: printer ? printer.purchaseCost : 3500,
    printerLifespanHours: printer ? printer.lifespanHours : 4000,
    printerMaintenancePerHour: printer ? printer.maintenancePerHour : 0.6,
    failureRatePct: part.failureRatePct,
    taxRatePct: part.taxRatePct,
    paymentFeePct: part.paymentFeePct,
    mode: part.mode,
    targetMarginPct: part.targetMarginPct,
    fixedSalePrice: part.fixedSalePrice,
    expanded: false,
  };
}

export function createBlankKitItem(
  printers: KitPrinterOption[],
  supplies: KitSupplyOption[],
  settings: KitSettingsOption
): KitItemDraft {
  const firstFdm = printers.find((p) => p.technology === "FDM") || printers[0];
  const firstFil = supplies.find((s) => s.category === "FILAMENT") || supplies[0];
  return {
    uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: "",
    technology: firstFdm?.technology || "FDM",
    printerId: firstFdm?.id || "",
    supplyId: firstFil?.id || "",
    quantity: 1,
    materialPerUnit: 0,
    filamentPricePerKg: firstFil ? round2(firstFil.unitCost * 1000) : 120,
    printHours: 0,
    printMinutes: 0,
    laborMinutes: 0,
    extraCost: 0,
    powerWatts: firstFdm?.powerWatts ?? 180,
    printerPurchaseCost: firstFdm?.purchaseCost ?? 3500,
    printerLifespanHours: firstFdm?.lifespanHours ?? 4000,
    printerMaintenancePerHour: firstFdm?.maintenancePerHour ?? 0.6,
    failureRatePct: settings.defaultFailureRatePct,
    taxRatePct: settings.defaultTaxRatePct,
    paymentFeePct: settings.defaultPaymentFeePct,
    mode: "MARGIN",
    targetMarginPct: settings.defaultProfitMarginPct,
    fixedSalePrice: 0,
    expanded: true,
  };
}

export type KitPricingMode = "SUM" | "KIT_MARGIN" | "KIT_FIXED";

export function KitBuilder({
  kitTitle,
  setKitTitle,
  items,
  setItems,
  printers,
  supplies,
  customers,
  onCustomerCreated,
  savedParts,
  settings,
  onToast,
}: {
  kitTitle: string;
  setKitTitle: (v: string) => void;
  items: KitItemDraft[];
  setItems: React.Dispatch<React.SetStateAction<KitItemDraft[]>>;
  printers: KitPrinterOption[];
  supplies: KitSupplyOption[];
  customers: KitCustomerOption[];
  onCustomerCreated: (c: KitCustomerOption) => void;
  savedParts: KitSavedPartOption[];
  settings: KitSettingsOption;
  onToast: (t: { type: "success" | "error"; message: string }) => void;
}) {
  const router = useRouter();
  const [selectedPartToAdd, setSelectedPartToAdd] = useState("");
  const [kitPricingMode, setKitPricingMode] = useState<KitPricingMode>("SUM");
  const [kitTargetMarginPct, setKitTargetMarginPct] = useState<number>(
    settings.defaultProfitMarginPct || 45
  );
  const [kitFixedSalePrice, setKitFixedSalePrice] = useState<number>(0);
  const [pixDiscountPct, setPixDiscountPct] = useState<number>(10);
  const [copied, setCopied] = useState(false);

  // Order Modal state
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderCustomerId, setOrderCustomerId] = useState("");
  const [creatingCustomerInline, setCreatingCustomerInline] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [savingInlineCustomer, setSavingInlineCustomer] = useState(false);
  const [orderStatus, setOrderStatus] = useState("APROVADO");
  const [orderPaymentMethod, setOrderPaymentMethod] = useState("PIX");
  const [applyPixDiscountOnOrder, setApplyPixDiscountOnOrder] = useState(true);
  const [orderDueDate, setOrderDueDate] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [deductStockNow, setDeductStockNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    setOrderDueDate(toDateInputValue(d));
  }, []);

  // Recalcula cada item individualmente com o mesmo motor da calculadora
  const calculatedItems = useMemo(() => {
    return items.map((item) => {
      const printTimeHours =
        Math.max(0, Number(item.printHours) || 0) +
        Math.max(0, Number(item.printMinutes) || 0) / 60;
      const materialUnitCost =
        Math.max(0, Number(item.filamentPricePerKg) || 0) / 1000;

      const breakdown = calculate3DPricing({
        technology: item.technology,
        quantity: item.quantity,
        materialPerUnit: item.materialPerUnit,
        materialUnitCost,
        printTimeHours,
        laborMinutes: item.laborMinutes,
        powerWatts: item.powerWatts,
        kwhPrice: settings.kwhPrice,
        printerPurchaseCost: item.printerPurchaseCost,
        printerLifespanHours: item.printerLifespanHours,
        printerMaintenancePerHour: item.printerMaintenancePerHour,
        laborHourlyRate: settings.laborHourlyRate,
        slaConsumablePerMl: settings.slaConsumablePerMl,
        extraCost: item.extraCost,
        failureRatePct: item.failureRatePct,
        taxRatePct: item.taxRatePct,
        paymentFeePct: item.paymentFeePct,
        mode: item.mode,
        targetMarginPct: item.targetMarginPct,
        fixedSalePrice: item.fixedSalePrice,
      });

      const supply = supplies.find((s) => s.id === item.supplyId) || null;
      return { item, breakdown, printTimeHours, supply };
    });
  }, [items, settings, supplies]);

  // Totais consolidados do Kit + Precificação Livre (Soma / Margem / Valor Fixo) + PIX
  const kitTotals = useMemo(() => {
    const totalPieces = calculatedItems.reduce(
      (sum, x) => sum + Math.max(1, x.item.quantity),
      0
    );
    const totalPrintHours = round2(
      calculatedItems.reduce((sum, x) => sum + x.printTimeHours, 0)
    );
    const materialCost = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.materialCost, 0)
    );
    const energyCost = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.energyCost, 0)
    );
    const machineCost = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.machineCost, 0)
    );
    const laborCost = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.laborCost, 0)
    );
    const failureCost = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.failureCost, 0)
    );
    const extraCost = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.extraCost, 0)
    );
    const totalCost = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.totalCost, 0)
    );
    const sumItemsSalePrice = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.salePrice, 0)
    );
    const sumItemsFeesAndTaxes = round2(
      calculatedItems.reduce((sum, x) => sum + x.breakdown.feesAndTaxes, 0)
    );

    // Alíquotas médias efetivas de imposto e taxa de cartão do kit
    let effectiveTaxPct = settings.defaultTaxRatePct;
    let effectivePaymentFeePct = settings.defaultPaymentFeePct;
    if (calculatedItems.length > 0) {
      if (totalCost > 0) {
        effectiveTaxPct =
          calculatedItems.reduce(
            (sum, x) => sum + x.item.taxRatePct * x.breakdown.totalCost,
            0
          ) / totalCost;
        effectivePaymentFeePct =
          calculatedItems.reduce(
            (sum, x) => sum + x.item.paymentFeePct * x.breakdown.totalCost,
            0
          ) / totalCost;
      } else {
        effectiveTaxPct =
          calculatedItems.reduce((sum, x) => sum + x.item.taxRatePct, 0) /
          calculatedItems.length;
        effectivePaymentFeePct =
          calculatedItems.reduce((sum, x) => sum + x.item.paymentFeePct, 0) /
          calculatedItems.length;
      }
    }

    let normalSalePrice = sumItemsSalePrice;
    let normalFeesAndTaxes = sumItemsFeesAndTaxes;
    let marginExceedsLimit = false;

    if (kitPricingMode === "KIT_MARGIN") {
      const safeMargin = Math.max(0, Number(kitTargetMarginPct) || 0);
      const deductionRatio =
        (safeMargin + effectiveTaxPct + effectivePaymentFeePct) / 100;
      if (deductionRatio >= 0.95) {
        marginExceedsLimit = true;
      }
      const denom = Math.max(0.05, 1 - Math.min(deductionRatio, 0.95));
      normalSalePrice = round2(totalCost / denom);
      normalFeesAndTaxes = round2(
        normalSalePrice * ((effectiveTaxPct + effectivePaymentFeePct) / 100)
      );
    } else if (kitPricingMode === "KIT_FIXED") {
      normalSalePrice = round2(Math.max(0, Number(kitFixedSalePrice) || 0));
      normalFeesAndTaxes = round2(
        normalSalePrice * ((effectiveTaxPct + effectivePaymentFeePct) / 100)
      );
    }

    const normalNetProfit = round2(
      normalSalePrice - totalCost - normalFeesAndTaxes
    );
    const normalMarginPct =
      normalSalePrice > 0
        ? round2((normalNetProfit / normalSalePrice) * 100)
        : 0;
    const normalMarkupPct =
      totalCost > 0
        ? round2(((normalSalePrice - totalCost) / totalCost) * 100)
        : 0;

    // Desconto PIX à vista (sem taxa de cartão, mantendo impostos proporcionais)
    const safeDiscount = Math.max(0, Math.min(80, Number(pixDiscountPct) || 0));
    const discountFactor = 1 - safeDiscount / 100;
    const pixSalePrice = round2(normalSalePrice * discountFactor);
    const pixSavings = round2(normalSalePrice - pixSalePrice);

    // Imposto proporcional sobre o preço PIX (taxa de cartão = 0 no PIX)
    const pixTaxCost =
      kitPricingMode === "SUM"
        ? round2(
            calculatedItems.reduce(
              (sum, x) =>
                sum +
                x.breakdown.salePrice * discountFactor * (x.item.taxRatePct / 100),
              0
            )
          )
        : round2(pixSalePrice * (effectiveTaxPct / 100));
    const pixNetProfit = round2(pixSalePrice - totalCost - pixTaxCost);
    const pixMarginPct =
      pixSalePrice > 0 ? round2((pixNetProfit / pixSalePrice) * 100) : 0;

    const profitPerHourNormal =
      totalPrintHours > 0 ? round2(normalNetProfit / totalPrintHours) : 0;

    // Agrupamento de consumo por filamento/cor para validar estoque
    const supplyUsageMap = new Map<
      string,
      { supply: KitSupplyOption; needed: number }
    >();
    for (const entry of calculatedItems) {
      if (entry.supply && entry.breakdown.totalMaterial > 0) {
        const existing = supplyUsageMap.get(entry.supply.id);
        if (existing) {
          existing.needed = round2(
            existing.needed + entry.breakdown.totalMaterial
          );
        } else {
          supplyUsageMap.set(entry.supply.id, {
            supply: entry.supply,
            needed: entry.breakdown.totalMaterial,
          });
        }
      }
    }
    const supplyUsage = Array.from(supplyUsageMap.values());
    const stockAlerts = supplyUsage.filter(
      (u) => u.needed > u.supply.currentStock
    );

    return {
      totalPieces,
      totalPrintHours,
      materialCost,
      energyCost,
      machineCost,
      laborCost,
      failureCost,
      extraCost,
      totalCost,
      sumItemsSalePrice,
      effectiveTaxPct: round2(effectiveTaxPct),
      effectivePaymentFeePct: round2(effectivePaymentFeePct),
      marginExceedsLimit,
      normalSalePrice,
      normalFeesAndTaxes,
      normalNetProfit,
      normalMarginPct,
      normalMarkupPct,
      safeDiscount,
      pixSalePrice,
      pixSavings,
      pixTaxCost,
      pixNetProfit,
      pixMarginPct,
      profitPerHourNormal,
      supplyUsage,
      stockAlerts,
    };
  }, [
    calculatedItems,
    pixDiscountPct,
    kitPricingMode,
    kitTargetMarginPct,
    kitFixedSalePrice,
    settings.defaultTaxRatePct,
    settings.defaultPaymentFeePct,
  ]);

  function updateItem(uid: string, patch: Partial<KitItemDraft>) {
    setItems((prev) =>
      prev.map((it) => (it.uid === uid ? { ...it, ...patch } : it))
    );
  }

  function handleItemTechnologyChange(uid: string, nextTech: TechnologyType) {
    const matchingPrinter = printers.find((p) => p.technology === nextTech);
    const targetCat = nextTech === "SLA" ? "RESIN" : "FILAMENT";
    const matchingSupply = supplies.find((s) => s.category === targetCat);

    updateItem(uid, {
      technology: nextTech,
      printerId: matchingPrinter ? matchingPrinter.id : "",
      ...(matchingPrinter
        ? {
            powerWatts: matchingPrinter.powerWatts,
            printerPurchaseCost: matchingPrinter.purchaseCost,
            printerLifespanHours: matchingPrinter.lifespanHours,
            printerMaintenancePerHour: matchingPrinter.maintenancePerHour,
          }
        : {}),
      supplyId: matchingSupply ? matchingSupply.id : "",
      ...(matchingSupply
        ? { filamentPricePerKg: round2(matchingSupply.unitCost * 1000) }
        : {}),
    });
  }

  function handleItemPrinterSelect(uid: string, printerId: string) {
    const p = printers.find((x) => x.id === printerId);
    updateItem(uid, {
      printerId,
      ...(p
        ? {
            powerWatts: p.powerWatts,
            printerPurchaseCost: p.purchaseCost,
            printerLifespanHours: p.lifespanHours,
            printerMaintenancePerHour: p.maintenancePerHour,
          }
        : {}),
    });
  }

  function handleItemSupplySelect(uid: string, supplyId: string) {
    const s = supplies.find((x) => x.id === supplyId);
    updateItem(uid, {
      supplyId,
      ...(s ? { filamentPricePerKg: round2(s.unitCost * 1000) } : {}),
    });
  }

  function addSelectedSavedPart() {
    const part = savedParts.find((p) => p.id === selectedPartToAdd);
    if (!part) return;
    const draft = createKitItemFromSavedPart(part, printers, supplies);
    setItems((prev) => [...prev, draft]);
    setSelectedPartToAdd("");
    onToast({
      type: "success",
      message: `"${part.name}" adicionada ao kit!`,
    });
  }

  function addBlankPart() {
    setItems((prev) => [
      ...prev,
      createBlankKitItem(printers, supplies, settings),
    ]);
  }

  function duplicateItem(item: KitItemDraft) {
    setItems((prev) => [
      ...prev,
      {
        ...item,
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: item.name ? `${item.name} (cópia)` : "",
        expanded: true,
      },
    ]);
  }

  function removeItem(uid: string) {
    setItems((prev) => prev.filter((it) => it.uid !== uid));
  }

  function copyKitWhatsApp() {
    if (calculatedItems.length === 0) {
      onToast({
        type: "error",
        message: "Adicione ao menos uma peça ao kit antes de copiar.",
      });
      return;
    }

    const itemLines = calculatedItems.map(({ item, supply }) => {
      const label = item.name.trim() || "Peça 3D personalizada";
      const materialTag = supply
        ? ` — ${getFilamentDisplayLabel(supply)}`
        : item.technology === "SLA"
          ? " — Resina SLA"
          : "";
      return `• ${item.quantity}x ${label}${materialTag}`;
    });

    const lines = [
      `📦 *Orçamento — ${settings.companyName}*`,
      `🎁 *${kitTitle.trim() || "Kit Personalizado 3D"}*`,
      "",
      `*Peças inclusas no kit (${kitTotals.totalPieces} ${kitTotals.totalPieces === 1 ? "peça" : "peças"}):*`,
      ...itemLines,
      "",
      kitTotals.safeDiscount > 0
        ? `💳 *Valor total do kit:* ${formatBRL(kitTotals.normalSalePrice)}`
        : `💰 *Valor final do kit: ${formatBRL(kitTotals.normalSalePrice)}*`,
      ...(kitTotals.safeDiscount > 0
        ? [
            `⚡ *À vista no PIX (${formatPct(kitTotals.safeDiscount, 0)} de desconto): ${formatBRL(kitTotals.pixSalePrice)}*`,
          ]
        : []),
      "",
      "Validade do orçamento: 7 dias. Qualquer dúvida estou à disposição!",
    ];

    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  async function handleQuickCreateCustomer(): Promise<string | null> {
    if (!newCustomerName.trim()) {
      onToast({ type: "error", message: "Informe o nome do novo cliente." });
      return null;
    }
    setSavingInlineCustomer(true);
    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCustomerName.trim(),
          phone: newCustomerPhone.trim() || null,
          email: newCustomerEmail.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao cadastrar cliente.");
      }
      const created: KitCustomerOption = await res.json();
      onCustomerCreated(created);
      setOrderCustomerId(created.id);
      setNewCustomerName("");
      setNewCustomerPhone("");
      setNewCustomerEmail("");
      setCreatingCustomerInline(false);
      onToast({
        type: "success",
        message: `Cliente "${created.name}" cadastrado e selecionado!`,
      });
      return created.id;
    } catch (err) {
      onToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Erro ao cadastrar cliente.",
      });
      return null;
    } finally {
      setSavingInlineCustomer(false);
    }
  }

  async function handleCreateKitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (calculatedItems.length === 0) return;

    setSubmitting(true);
    try {
      let resolvedCustomerId = orderCustomerId || null;
      if (creatingCustomerInline && newCustomerName.trim()) {
        const createdId = await handleQuickCreateCustomer();
        if (!createdId) {
          setSubmitting(false);
          return;
        }
        resolvedCustomerId = createdId;
      }

      const usePixPrice =
        orderPaymentMethod === "PIX" &&
        applyPixDiscountOnOrder &&
        kitTotals.safeDiscount > 0;
      const targetOrderSale = usePixPrice
        ? kitTotals.pixSalePrice
        : kitTotals.normalSalePrice;

      // Pesos proporcionais para distribuir o valor final do kit sem diferença de centavos
      const rawWeights = calculatedItems.map(({ item, breakdown }) => {
        if (kitPricingMode === "SUM" && kitTotals.sumItemsSalePrice > 0) {
          return breakdown.salePrice;
        }
        if (kitTotals.totalCost > 0) {
          return breakdown.totalCost;
        }
        return Math.max(1, item.quantity);
      });
      const weightSum = rawWeights.reduce((acc, w) => acc + w, 0) || 1;
      let allocatedSale = 0;

      const orderItemsPayload = calculatedItems.map(
        ({ item, breakdown, printTimeHours }, idx) => {
          const isLast = idx === calculatedItems.length - 1;
          const itemSale = isLast
            ? round2(Math.max(0, targetOrderSale - allocatedSale))
            : round2(targetOrderSale * (rawWeights[idx] / weightSum));
          allocatedSale = round2(allocatedSale + itemSale);

          const itemFees = usePixPrice
            ? round2(itemSale * (item.taxRatePct / 100))
            : round2(
                itemSale * ((item.taxRatePct + item.paymentFeePct) / 100)
              );
          const itemProfit = round2(itemSale - breakdown.totalCost - itemFees);

          return {
            description: item.name.trim() || "Peça do Kit",
            technology: item.technology,
            printerId: item.printerId || null,
            supplyId: item.supplyId || null,
            quantity: Math.max(1, item.quantity),
            materialAmount: breakdown.totalMaterial,
            printTimeHours: round2(printTimeHours),
            laborMinutes: item.laborMinutes,
            materialCost: breakdown.materialCost,
            energyCost: breakdown.energyCost,
            machineCost: breakdown.machineCost,
            laborCost: breakdown.laborCost,
            extraCost: breakdown.extraCost,
            failureCost: breakdown.failureCost,
            totalCost: breakdown.totalCost,
            salePrice: itemSale,
            feesAndTaxes: itemFees,
            netProfit: itemProfit,
          };
        }
      );

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: resolvedCustomerId,
          title: kitTitle.trim() || "Kit Personalizado 3D",
          status: orderStatus,
          paymentStatus: "PENDENTE",
          paymentMethod: orderPaymentMethod,
          dueDate: orderDueDate || null,
          notes:
            [
              usePixPrice
                ? `Desconto PIX aplicado: ${kitTotals.safeDiscount}%`
                : "",
              orderNotes.trim(),
            ]
              .filter(Boolean)
              .join(" • ") || null,
          deductStockNow,
          registerTransactionNow: orderStatus !== "ORCAMENTO",
          items: orderItemsPayload,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao salvar pedido do kit.");
      }

      const created = await res.json();
      setOrderModalOpen(false);
      onToast({
        type: "success",
        message: `Pedido do Kit #${created.orderNumber} criado com sucesso! Redirecionando...`,
      });
      setTimeout(() => router.push("/pedidos"), 900);
    } catch (err) {
      onToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Erro ao salvar pedido do kit.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const costSlices = [
    { label: "Material / Resina", value: kitTotals.materialCost, color: "bg-lime-400" },
    { label: "Energia", value: kitTotals.energyCost, color: "bg-amber-400" },
    { label: "Máquina / Manut.", value: kitTotals.machineCost, color: "bg-zinc-400" },
    { label: "Mão de Obra", value: kitTotals.laborCost, color: "bg-lime-600" },
    { label: "Risco de Falha", value: kitTotals.failureCost, color: "bg-rose-400" },
    { label: "Extras", value: kitTotals.extraCost, color: "bg-zinc-600" },
  ];

  const finalOrderSalePreview =
    orderPaymentMethod === "PIX" &&
    applyPixDiscountOnOrder &&
    kitTotals.safeDiscount > 0
      ? kitTotals.pixSalePrice
      : kitTotals.normalSalePrice;

  const finalOrderProfitPreview =
    orderPaymentMethod === "PIX" &&
    applyPixDiscountOnOrder &&
    kitTotals.safeDiscount > 0
      ? kitTotals.pixNetProfit
      : kitTotals.normalNetProfit;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left column: Kit Info + Editable Pieces */}
      <div className="space-y-5 xl:col-span-7">
        {/* Nome do Kit + Adicionar Peças */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-lime-400">
            1. Dados do Kit e Adição de Peças
          </h2>

          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Nome do Kit
              </label>
              <input
                type="text"
                value={kitTitle}
                onChange={(e) => setKitTitle(e.target.value)}
                placeholder="Ex: Kit 10 Chaveiros Personalizados / Kit Presente 3D"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <select
                  value={selectedPartToAdd}
                  onChange={(e) => setSelectedPartToAdd(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">
                    {savedParts.length > 0
                      ? "Escolher peça já cadastrada no histórico..."
                      : "Nenhuma peça salva no histórico ainda"}
                  </option>
                  {savedParts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.materialPerUnit}
                      {p.technology === "SLA" ? "ml" : "g"} •{" "}
                      {formatBRL(p.unitSalePrice)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 sm:col-span-5">
                <button
                  type="button"
                  disabled={!selectedPartToAdd}
                  onClick={addSelectedSavedPart}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-lime-400 px-3 py-2 text-xs font-bold text-zinc-950 transition hover:bg-lime-300 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar
                </button>
                <button
                  type="button"
                  onClick={addBlankPart}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-lime-400/40 bg-zinc-950 px-3 py-2 text-xs font-semibold text-lime-300 transition hover:bg-zinc-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova Peça
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Lista de Peças do Kit (cada uma 100% editável) */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              2. Peças no Kit ({items.length}{" "}
              {items.length === 1 ? "modelo" : "modelos"} •{" "}
              {kitTotals.totalPieces} un)
            </h2>
          </div>

          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/60 p-10 text-center">
              <Package className="mx-auto h-9 w-9 text-zinc-600" />
              <p className="mt-2 text-sm font-medium text-zinc-300">
                Seu kit ainda não tem peças.
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Selecione uma peça já cadastrada no menu acima, clique em{" "}
                <strong className="text-lime-400">+ Nova Peça</strong> ou use o
                botão <strong>+ Adicionar ao Kit</strong> no Histórico de Peças
                abaixo.
              </p>
              <button
                type="button"
                onClick={addBlankPart}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-lime-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Primeira Peça
              </button>
            </div>
          ) : (
            calculatedItems.map(({ item, breakdown, supply }, index) => {
              const filteredPrinters = printers.filter(
                (p) => p.technology === item.technology
              );
              const targetCat =
                item.technology === "SLA" ? "RESIN" : "FILAMENT";
              const filteredSupplies = supplies.filter(
                (s) => s.category === targetCat
              );
              const unitLabel = item.technology === "SLA" ? "ml" : "g";
              const materialUnitCost =
                Math.max(0, Number(item.filamentPricePerKg) || 0) / 1000;
              const swatchHex = supply
                ? getFilamentColorHex(supply.color || supply.name)
                : "#71717a";

              return (
                <div
                  key={item.uid}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/90 transition hover:border-zinc-700"
                >
                  {/* Cabeçalho compacto da peça */}
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-lime-400">
                          #{index + 1}
                        </span>
                        <Badge variant="lime">{item.technology}</Badge>
                        {supply && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-300 ring-1 ring-zinc-800">
                            <span
                              className="h-2 w-2 rounded-full border border-zinc-600"
                              style={{ backgroundColor: swatchHex }}
                            />
                            {getFilamentDisplayLabel(supply)}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 truncate text-sm font-bold text-white">
                        {item.name.trim() || "Peça sem nome (clique em Editar)"}
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-400 tabular-nums">
                        {item.quantity}x • {breakdown.totalMaterial}
                        {unitLabel} • {item.printHours}h {item.printMinutes}m •
                        Custo {formatBRL(breakdown.totalCost)} •{" "}
                        <strong className="text-lime-400">
                          Subtotal {formatBRL(breakdown.salePrice)}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-zinc-500">Qtd:</span>
                        <NumberInput
                          min={1}
                          integer
                          value={item.quantity}
                          onChange={(v) =>
                            updateItem(item.uid, { quantity: Math.max(1, v || 1) })
                          }
                          placeholder="1"
                          className="w-16 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-center text-xs font-bold text-white tabular-nums focus:border-lime-400 focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updateItem(item.uid, { expanded: !item.expanded })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-lime-400/50 hover:text-lime-300"
                      >
                        {item.expanded ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" />
                            Recolher
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" />
                            Editar
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => duplicateItem(item)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                        title="Duplicar peça no kit"
                      >
                        <CopyPlus className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => removeItem(item.uid)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                        title="Remover peça do kit"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Layout editável completo (igual à Calculadora 3D) */}
                  {item.expanded && (
                    <div className="space-y-4 border-t border-zinc-800 bg-zinc-950/60 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-lime-400">
                          Parâmetros Editáveis da Peça
                        </span>
                        <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              handleItemTechnologyChange(item.uid, "FDM")
                            }
                            className={`rounded-md px-3 py-1 font-bold transition ${
                              item.technology === "FDM"
                                ? "bg-lime-400 text-zinc-950"
                                : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            FDM
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleItemTechnologyChange(item.uid, "SLA")
                            }
                            className={`rounded-md px-3 py-1 font-bold transition ${
                              item.technology === "SLA"
                                ? "bg-lime-400 text-zinc-950"
                                : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            SLA
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Nome da Peça
                          </label>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              updateItem(item.uid, { name: e.target.value })
                            }
                            placeholder="Ex: Chaveiro Logo Personalizado"
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Impressora ({item.technology})
                          </label>
                          <select
                            value={item.printerId}
                            onChange={(e) =>
                              handleItemPrinterSelect(item.uid, e.target.value)
                            }
                            className={INPUT_CLASS}
                          >
                            <option value="">Personalizada (manual)</option>
                            {filteredPrinters.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.powerWatts}W)
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            {item.technology === "SLA"
                              ? "Resina em Estoque"
                              : "Filamento / Cor em Estoque"}
                          </label>
                          <select
                            value={item.supplyId}
                            onChange={(e) =>
                              handleItemSupplySelect(item.uid, e.target.value)
                            }
                            className={INPUT_CLASS}
                          >
                            <option value="">Custo manual</option>
                            {filteredSupplies.map((s) => (
                              <option key={s.id} value={s.id}>
                                {getFilamentDisplayLabel(s)} (
                                {formatBRL(s.unitCost * 1000)}/
                                {item.technology === "SLA" ? "L" : "kg"} • saldo{" "}
                                {s.currentStock}
                                {s.unit})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Quantidade desta Peça
                          </label>
                          <NumberInput
                            min={1}
                            integer
                            value={item.quantity}
                            onChange={(v) =>
                              updateItem(item.uid, {
                                quantity: Math.max(1, v || 1),
                              })
                            }
                            placeholder="1"
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            {item.technology === "SLA"
                              ? "Volume por peça (ml)"
                              : "Peso por peça (gramas)"}
                          </label>
                          <NumberInput
                            min={0}
                            value={item.materialPerUnit}
                            onChange={(v) =>
                              updateItem(item.uid, { materialPerUnit: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            {item.technology === "SLA"
                              ? "Custo da Resina (R$ / 1 L)"
                              : "Custo do Filamento (R$ / 1 kg)"}
                          </label>
                          <NumberInput
                            min={0}
                            value={item.filamentPricePerKg}
                            onChange={(v) =>
                              updateItem(item.uid, { filamentPricePerKg: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                            Cálculo interno: R${" "}
                            {materialUnitCost.toFixed(3).replace(".", ",")} /{" "}
                            {unitLabel}
                          </p>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Custos Extras (argola, embalagem, verniz — R$)
                          </label>
                          <NumberInput
                            min={0}
                            value={item.extraCost}
                            onChange={(v) =>
                              updateItem(item.uid, { extraCost: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Impressão (Horas totais)
                          </label>
                          <NumberInput
                            min={0}
                            integer
                            value={item.printHours}
                            onChange={(v) =>
                              updateItem(item.uid, { printHours: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Impressão (Minutos)
                          </label>
                          <NumberInput
                            min={0}
                            max={59}
                            integer
                            value={item.printMinutes}
                            onChange={(v) =>
                              updateItem(item.uid, { printMinutes: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Mão de Obra (min)
                          </label>
                          <NumberInput
                            min={0}
                            integer
                            value={item.laborMinutes}
                            onChange={(v) =>
                              updateItem(item.uid, { laborMinutes: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Falha / Perda (%)
                          </label>
                          <NumberInput
                            min={0}
                            max={80}
                            value={item.failureRatePct}
                            onChange={(v) =>
                              updateItem(item.uid, { failureRatePct: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Impostos (%)
                          </label>
                          <NumberInput
                            min={0}
                            max={60}
                            value={item.taxRatePct}
                            onChange={(v) =>
                              updateItem(item.uid, { taxRatePct: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-300">
                            Taxa Cartão (%)
                          </label>
                          <NumberInput
                            min={0}
                            max={40}
                            value={item.paymentFeePct}
                            onChange={(v) =>
                              updateItem(item.uid, { paymentFeePct: v })
                            }
                            className={`${INPUT_CLASS} tabular-nums`}
                          />
                        </div>
                      </div>

                      {/* Modo de precificação da peça */}
                      <div className="border-t border-zinc-800 pt-3">
                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Precificação desta Peça
                          </span>
                          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                updateItem(item.uid, { mode: "MARGIN" })
                              }
                              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                                item.mode === "MARGIN"
                                  ? "bg-lime-400 text-zinc-950"
                                  : "text-zinc-400 hover:text-white"
                              }`}
                            >
                              Margem (%)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateItem(item.uid, {
                                  fixedSalePrice: Math.round(
                                    breakdown.salePrice
                                  ),
                                  mode: "FIXED_PRICE",
                                })
                              }
                              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                                item.mode === "FIXED_PRICE"
                                  ? "bg-lime-400 text-zinc-950"
                                  : "text-zinc-400 hover:text-white"
                              }`}
                            >
                              Preço Fixo
                            </button>
                          </div>
                        </div>

                        {item.mode === "MARGIN" ? (
                          <div>
                            <div className="mb-1 flex items-center justify-between text-xs">
                              <span className="text-zinc-400">
                                Margem líquida desejada
                              </span>
                              <span className="font-bold text-lime-400 tabular-nums">
                                {formatPct(item.targetMarginPct)}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={5}
                              max={75}
                              step={1}
                              value={item.targetMarginPct}
                              onChange={(e) =>
                                updateItem(item.uid, {
                                  targetMarginPct: Number(e.target.value),
                                })
                              }
                              className="w-full accent-lime-400"
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="mb-1 block text-xs font-medium text-zinc-300">
                              Preço Total desta Peça no Kit (R$)
                            </label>
                            <NumberInput
                              min={0}
                              value={item.fixedSalePrice}
                              onChange={(v) =>
                                updateItem(item.uid, { fixedSalePrice: v })
                              }
                              className="w-full rounded-xl border border-lime-400/50 bg-zinc-950 px-3.5 py-2 text-sm font-bold text-lime-400 tabular-nums focus:border-lime-400 focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right column: Consolidated Kit Result + PIX Discount */}
      <div className="space-y-5 xl:col-span-5">
        <div className="sticky top-6 rounded-2xl border border-lime-400/30 bg-black p-6 text-white shadow-xl shadow-black/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-lime-400">
              Resultado do Kit
            </span>
            <Badge variant="lime">
              {items.length} {items.length === 1 ? "item" : "itens"} •{" "}
              {kitTotals.totalPieces} un
            </Badge>
          </div>

          {/* Controle de Precificação Final do Kit (Soma / Margem / Valor Livre) */}
          <div className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Precificação do Kit
              </span>
              {kitPricingMode !== "SUM" && kitTotals.sumItemsSalePrice > 0 && (
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  Soma base: {formatBRL(kitTotals.sumItemsSalePrice)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setKitPricingMode("SUM")}
                className={`rounded-lg px-2 py-1.5 font-bold transition ${
                  kitPricingMode === "SUM"
                    ? "bg-lime-400 text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Soma Peças
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    kitPricingMode !== "KIT_MARGIN" &&
                    kitTotals.normalMarginPct > 0 &&
                    kitTotals.normalMarginPct < 85
                  ) {
                    setKitTargetMarginPct(Math.round(kitTotals.normalMarginPct));
                  }
                  setKitPricingMode("KIT_MARGIN");
                }}
                className={`rounded-lg px-2 py-1.5 font-bold transition ${
                  kitPricingMode === "KIT_MARGIN"
                    ? "bg-lime-400 text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Margem (%)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (kitPricingMode !== "KIT_FIXED") {
                    setKitFixedSalePrice(kitTotals.normalSalePrice);
                  }
                  setKitPricingMode("KIT_FIXED");
                }}
                className={`rounded-lg px-2 py-1.5 font-bold transition ${
                  kitPricingMode === "KIT_FIXED"
                    ? "bg-lime-400 text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Valor Livre
              </button>
            </div>

            {kitPricingMode === "KIT_MARGIN" && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-zinc-400">
                    Margem líquida do kit (%)
                  </span>
                  <div className="w-24">
                    <NumberInput
                      min={0}
                      max={85}
                      value={kitTargetMarginPct}
                      onChange={setKitTargetMarginPct}
                      placeholder="45"
                      className="w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-1 text-right text-xs font-bold text-lime-400 tabular-nums focus:border-lime-400 focus:outline-none"
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={1}
                  value={Math.min(80, Math.max(0, kitTargetMarginPct))}
                  onChange={(e) => setKitTargetMarginPct(Number(e.target.value))}
                  className="w-full accent-lime-400"
                />
                {kitTotals.marginExceedsLimit && (
                  <p className="rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-[11px] text-rose-200">
                    A soma de margem + impostos + taxas está próxima de 100%.
                    Reduza a margem para um cálculo realista.
                  </p>
                )}
              </div>
            )}

            {kitPricingMode === "KIT_FIXED" && (
              <div className="mt-3">
                <label className="mb-1 block text-xs text-zinc-400">
                  Valor Final do Kit para o Cliente (R$)
                </label>
                <NumberInput
                  min={0}
                  value={kitFixedSalePrice}
                  onChange={setKitFixedSalePrice}
                  placeholder="0"
                  className="w-full rounded-xl border border-lime-400/50 bg-black px-3.5 py-2 text-lg font-bold text-lime-400 tabular-nums focus:border-lime-400 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Valor definido livremente — já aplica no lucro, no PIX e no
                  orçamento do WhatsApp.
                </p>
              </div>
            )}
          </div>

          {/* Preço Normal vs Preço PIX */}
          <div className="mt-4 flex flex-col gap-3 border-b border-zinc-800 pb-5 sm:flex-row sm:items-baseline sm:justify-between">
            <div>
              <p className="text-xs text-zinc-400">
                {kitPricingMode === "KIT_FIXED"
                  ? "Valor Final Definido"
                  : kitPricingMode === "KIT_MARGIN"
                    ? "Valor do Kit (por Margem)"
                    : "Valor Total do Kit"}
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-white tabular-nums sm:text-4xl">
                {formatBRL(kitTotals.normalSalePrice)}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-zinc-400">Lucro (Normal)</p>
              <p
                className={`mt-1 text-lg font-bold tabular-nums ${
                  kitTotals.normalNetProfit >= 0
                    ? "text-lime-400"
                    : "text-rose-400"
                }`}
              >
                {formatBRL(kitTotals.normalNetProfit)}
              </p>
              <p className="text-xs text-zinc-400 tabular-nums">
                Margem {formatPct(kitTotals.normalMarginPct)} • Markup{" "}
                {formatPct(kitTotals.normalMarkupPct, 0)}
              </p>
            </div>
          </div>

          {/* Desconto à vista no PIX */}
          <div className="mt-4 rounded-2xl border border-lime-400/30 bg-zinc-950 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-lime-400">
                <Percent className="h-3.5 w-3.5" />
                Desconto à Vista no PIX
              </span>
              <div className="flex items-center gap-1">
                {[0, 5, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setPixDiscountPct(pct)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      pixDiscountPct === pct
                        ? "bg-lime-400 text-zinc-950"
                        : "bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="w-24 shrink-0">
                <NumberInput
                  min={0}
                  max={80}
                  value={pixDiscountPct}
                  onChange={setPixDiscountPct}
                  placeholder="0"
                  className="w-full rounded-xl border border-zinc-700 bg-black px-3 py-1.5 text-sm font-bold text-lime-400 tabular-nums focus:border-lime-400 focus:outline-none"
                />
              </div>
              <div className="min-w-0 flex-1 text-right">
                <p className="text-[11px] text-zinc-400">
                  Final no PIX{" "}
                  {kitTotals.pixSavings > 0 &&
                    `(−${formatBRL(kitTotals.pixSavings)})`}
                </p>
                <p className="text-2xl font-bold text-lime-400 tabular-nums">
                  {formatBRL(kitTotals.pixSalePrice)}
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-zinc-800 pt-2 text-xs">
              <span className="text-zinc-400">
                Lucro líquido no PIX (sem taxa de cartão)
              </span>
              <span
                className={`font-bold tabular-nums ${
                  kitTotals.pixNetProfit >= 0
                    ? "text-lime-400"
                    : "text-rose-400"
                }`}
              >
                {formatBRL(kitTotals.pixNetProfit)} (
                {formatPct(kitTotals.pixMarginPct)})
              </span>
            </div>
          </div>

          {/* Alertas de estoque por cor */}
          {kitTotals.stockAlerts.length > 0 && (
            <div className="mt-4 space-y-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
              <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                Estoque insuficiente para este kit:
              </p>
              {kitTotals.stockAlerts.map((a) => (
                <p key={a.supply.id} className="tabular-nums">
                  • {getFilamentDisplayLabel(a.supply)}: precisa de{" "}
                  <strong>
                    {a.needed}
                    {a.supply.unit}
                  </strong>{" "}
                  (disponível: {a.supply.currentStock}
                  {a.supply.unit})
                </p>
              ))}
            </div>
          )}

          {/* Stacked Cost Bar */}
          {kitTotals.totalCost > 0 && (
            <div className="mt-4">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                {costSlices.map((slice) => {
                  const pct = (slice.value / kitTotals.totalCost) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={slice.label}
                      className={slice.color}
                      style={{ width: `${pct}%` }}
                      title={`${slice.label}: ${formatBRL(slice.value)}`}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Breakdown de custos consolidado */}
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex items-center justify-between text-zinc-300">
              <span className="flex items-center gap-2">
                <Layers className="h-3.5 w-3.5 text-lime-400" />
                Material Total
              </span>
              <span className="font-medium tabular-nums">
                {formatBRL(kitTotals.materialCost)}
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-300">
              <span className="flex items-center gap-2">
                <Zap className="h-3.5 w-3.5 text-amber-400" />
                Energia ({kitTotals.totalPrintHours.toFixed(1)}h totais)
              </span>
              <span className="font-medium tabular-nums">
                {formatBRL(kitTotals.energyCost)}
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-300">
              <span className="flex items-center gap-2">
                <Wrench className="h-3.5 w-3.5 text-zinc-400" />
                Depreciação + Manutenção
              </span>
              <span className="font-medium tabular-nums">
                {formatBRL(kitTotals.machineCost)}
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-300">
              <span className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-lime-500" />
                Mão de Obra
              </span>
              <span className="font-medium tabular-nums">
                {formatBRL(kitTotals.laborCost)}
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-300">
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                Reserva de Falha
              </span>
              <span className="font-medium tabular-nums">
                {formatBRL(kitTotals.failureCost)}
              </span>
            </div>
            {kitTotals.extraCost > 0 && (
              <div className="flex items-center justify-between text-zinc-300">
                <span className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
                  Custos Extras (argolas, embalagens...)
                </span>
                <span className="font-medium tabular-nums">
                  {formatBRL(kitTotals.extraCost)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-zinc-800 pt-2.5 font-semibold text-white">
              <span>Custo Total do Kit</span>
              <span className="tabular-nums">
                {formatBRL(kitTotals.totalCost)}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>
                Impostos ({kitTotals.effectiveTaxPct}%) + Taxa Pagto (
                {kitTotals.effectivePaymentFeePct}%)
              </span>
              <span className="tabular-nums">
                {formatBRL(kitTotals.normalFeesAndTaxes)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-zinc-900 px-3.5 py-2.5 text-xs ring-1 ring-zinc-800">
              <span className="text-zinc-400">Lucro por hora de máquina</span>
              <span className="font-bold text-lime-400 tabular-nums">
                {formatBRL(kitTotals.profitPerHourNormal)} / hora
              </span>
            </div>
          </div>

          {/* Ações */}
          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => setOrderModalOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-lime-300 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              Salvar Kit como Pedido
            </button>

            <button
              type="button"
              disabled={items.length === 0}
              onClick={copyKitWhatsApp}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-lime-400/40 hover:bg-zinc-800 disabled:opacity-40"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-lime-400" />
                  Orçamento do Kit Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar Orçamento do Kit para WhatsApp
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Salvar Kit como Pedido */}
      <Modal
        open={orderModalOpen}
        title="Salvar Kit como Pedido / Orçamento"
        onClose={() => setOrderModalOpen(false)}
      >
        <form onSubmit={handleCreateKitOrder} className="space-y-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 text-xs text-zinc-400">
            <p className="font-semibold text-white">
              {kitTitle.trim() || "Kit Personalizado 3D"} ({items.length}{" "}
              {items.length === 1 ? "item" : "itens"} • {kitTotals.totalPieces}{" "}
              un)
            </p>
            <p className="mt-1 tabular-nums">
              Venda:{" "}
              <strong className="text-zinc-100">
                {formatBRL(finalOrderSalePreview)}
              </strong>{" "}
              • Custo:{" "}
              <strong className="text-zinc-100">
                {formatBRL(kitTotals.totalCost)}
              </strong>{" "}
              • Lucro:{" "}
              <strong className="text-lime-400">
                {formatBRL(finalOrderProfitPreview)}
              </strong>
            </p>
          </div>

          {/* Cliente com criação inline */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="block text-xs font-medium text-zinc-300">
                Cliente
              </label>
              <button
                type="button"
                onClick={() => {
                  setCreatingCustomerInline((v) => !v);
                  setNewCustomerName("");
                  setNewCustomerPhone("");
                  setNewCustomerEmail("");
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-lime-400 transition hover:bg-lime-400/10"
              >
                {creatingCustomerInline ? (
                  <>
                    <X className="h-3 w-3" />
                    Usar cliente cadastrado
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3 w-3" />
                    + Novo cliente
                  </>
                )}
              </button>
            </div>

            {creatingCustomerInline ? (
              <div className="space-y-2.5 rounded-xl border border-lime-400/35 bg-zinc-950 p-3">
                <p className="text-[11px] font-semibold text-lime-400">
                  Cadastrar novo cliente agora
                </p>
                <input
                  type="text"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="Nome do cliente / empresa *"
                  className={INPUT_CLASS}
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={newCustomerPhone}
                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                    placeholder="WhatsApp / Telefone (opcional)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="email"
                    value={newCustomerEmail}
                    onChange={(e) => setNewCustomerEmail(e.target.value)}
                    placeholder="E-mail (opcional)"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-zinc-500">
                    Será salvo na lista de clientes automaticamente.
                  </span>
                  <button
                    type="button"
                    disabled={savingInlineCustomer || !newCustomerName.trim()}
                    onClick={() => handleQuickCreateCustomer()}
                    className="shrink-0 rounded-lg bg-lime-400 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-lime-300 disabled:opacity-40"
                  >
                    {savingInlineCustomer ? "Salvando..." : "Salvar Cliente"}
                  </button>
                </div>
              </div>
            ) : (
              <select
                value={orderCustomerId}
                onChange={(e) => setOrderCustomerId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Cliente avulso (sem cadastro)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Status Inicial
              </label>
              <select
                value={orderStatus}
                onChange={(e) => {
                  const next = e.target.value;
                  setOrderStatus(next);
                  setDeductStockNow(next !== "ORCAMENTO");
                }}
                className={INPUT_CLASS}
              >
                <option value="ORCAMENTO">Orçamento (não baixa estoque)</option>
                <option value="APROVADO">Aprovado (baixa estoque)</option>
                <option value="IMPRIMINDO">Imprimindo (baixa estoque)</option>
                <option value="ENTREGUE">
                  Finalizado / Entregue (baixa estoque)
                </option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Forma de Pagamento
              </label>
              <select
                value={orderPaymentMethod}
                onChange={(e) => setOrderPaymentMethod(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="PIX">PIX</option>
                <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                <option value="CARTAO_DEBITO">Cartão de Débito</option>
                <option value="TRANSFERENCIA">Transferência</option>
                <option value="DINHEIRO">Dinheiro</option>
              </select>
            </div>
          </div>

          {orderPaymentMethod === "PIX" && kitTotals.safeDiscount > 0 && (
            <label className="flex items-center gap-2.5 rounded-xl border border-lime-400/30 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={applyPixDiscountOnOrder}
                onChange={(e) => setApplyPixDiscountOnOrder(e.target.checked)}
                className="h-4 w-4 rounded accent-lime-400"
              />
              <span>
                Aplicar desconto de{" "}
                <strong className="text-lime-400">
                  {formatPct(kitTotals.safeDiscount, 0)} no PIX
                </strong>{" "}
                (valor final: <strong>{formatBRL(kitTotals.pixSalePrice)}</strong>)
              </span>
            </label>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Prazo de Entrega
            </label>
            <input
              type="date"
              value={orderDueDate}
              onChange={(e) => setOrderDueDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          {kitTotals.supplyUsage.length > 0 && (
            <label className="flex items-start gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={deductStockNow}
                onChange={(e) => setDeductStockNow(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-lime-400"
              />
              <span>
                Descontar automaticamente os filamentos do kit:{" "}
                <strong className="text-lime-400">
                  {kitTotals.supplyUsage
                    .map(
                      (u) =>
                        `${u.needed}${u.supply.unit} de ${getFilamentDisplayLabel(u.supply)}`
                    )
                    .join(" + ")}
                </strong>
              </span>
            </label>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Observações
            </label>
            <textarea
              rows={2}
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Detalhes do kit, embalagem, cores especiais..."
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setOrderModalOpen(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-lime-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-lime-300 disabled:opacity-50"
            >
              {submitting ? "Salvando..." : "Confirmar Pedido do Kit"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
