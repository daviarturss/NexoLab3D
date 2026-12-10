"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Check,
  Send,
  Layers,
  Zap,
  Wrench,
  Clock,
  ShieldAlert,
  Sparkles,
  Bookmark,
  History,
  Search,
  Trash2,
  ArrowUpRight,
  RotateCcw,
  UserPlus,
  X,
  Package,
  Plus,
} from "lucide-react";
import {
  PageHeader,
  Modal,
  ToastBanner,
  Badge,
  NumberInput,
} from "@/components/UiPrimitives";
import {
  KitBuilder,
  KitItemDraft,
  createKitItemFromSavedPart,
} from "@/components/KitBuilder";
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

interface PrinterItem {
  id: string;
  name: string;
  technology: TechnologyType;
  powerWatts: number;
  purchaseCost: number;
  lifespanHours: number;
  maintenancePerHour: number;
}

interface SupplyItem {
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

interface CustomerItem {
  id: string;
  name: string;
}

interface SavedPartItem {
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
  notes: string | null;
  updatedAt: string;
  printer?: { id: string; name: string; technology: string } | null;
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

interface SettingsData {
  companyName: string;
  kwhPrice: number;
  laborHourlyRate: number;
  defaultFailureRatePct: number;
  defaultTaxRatePct: number;
  defaultPaymentFeePct: number;
  defaultProfitMarginPct: number;
  slaConsumablePerMl: number;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none";

export default function CalculadoraPage() {
  const router = useRouter();
  const [printers, setPrinters] = useState<PrinterItem[]>([]);
  const [supplies, setSupplies] = useState<SupplyItem[]>([]);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [savedParts, setSavedParts] = useState<SavedPartItem[]>([]);
  const [partSearch, setPartSearch] = useState("");
  const [loadedPartId, setLoadedPartId] = useState<string | null>(null);
  const [savingPart, setSavingPart] = useState(false);

  // Modo Calculadora: Peça Única ou Montar Kit
  const [calculatorTab, setCalculatorTab] = useState<"SINGLE" | "KIT">("SINGLE");
  const [kitTitle, setKitTitle] = useState("");
  const [kitItems, setKitItems] = useState<KitItemDraft[]>([]);

  const [settings, setSettings] = useState<SettingsData>({
    companyName: "NexoLab3D",
    kwhPrice: 0.95,
    laborHourlyRate: 35,
    defaultFailureRatePct: 10,
    defaultTaxRatePct: 6,
    defaultPaymentFeePct: 3.5,
    defaultProfitMarginPct: 45,
    slaConsumablePerMl: 0.05,
  });

  // Form states
  const [pieceTitle, setPieceTitle] = useState("");
  const [technology, setTechnology] = useState<TechnologyType>("FDM");
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>("");
  const [selectedSupplyId, setSelectedSupplyId] = useState<string>("");

  const [quantity, setQuantity] = useState(1);
  const [materialPerUnit, setMaterialPerUnit] = useState(0);
  const [filamentPricePerKg, setFilamentPricePerKg] = useState(120);
  const [printHours, setPrintHours] = useState(0);
  const [printMinutes, setPrintMinutes] = useState(0);
  const [laborMinutes, setLaborMinutes] = useState(0);
  const [extraCost, setExtraCost] = useState(0);

  const materialUnitCost = useMemo(
    () => Math.max(0, Number(filamentPricePerKg) || 0) / 1000,
    [filamentPricePerKg]
  );

  // Machine & financial overrides
  const [powerWatts, setPowerWatts] = useState(180);
  const [printerPurchaseCost, setPrinterPurchaseCost] = useState(3500);
  const [printerLifespanHours, setPrinterLifespanHours] = useState(4000);
  const [printerMaintenancePerHour, setPrinterMaintenancePerHour] =
    useState(0.6);
  const [failureRatePct, setFailureRatePct] = useState(10);
  const [taxRatePct, setTaxRatePct] = useState(6);
  const [paymentFeePct, setPaymentFeePct] = useState(3.5);
  const [mode, setMode] = useState<PricingMode>("MARGIN");
  const [targetMarginPct, setTargetMarginPct] = useState(45);
  const [fixedSalePrice, setFixedSalePrice] = useState(120);

  // Order creation modal
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderCustomerId, setOrderCustomerId] = useState("");
  const [creatingCustomerInline, setCreatingCustomerInline] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [savingInlineCustomer, setSavingInlineCustomer] = useState(false);
  const [orderStatus, setOrderStatus] = useState("APROVADO");
  const [orderPaymentMethod, setOrderPaymentMethod] = useState("PIX");
  const [orderDueDate, setOrderDueDate] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [deductStockNow, setDeductStockNow] = useState(true);
  const [alsoSavePartToHistory, setAlsoSavePartToHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    setOrderDueDate(toDateInputValue(d));
  }, []);

  const loadSavedParts = useCallback(async () => {
    try {
      const res = await fetch("/api/parts");
      if (res.ok) setSavedParts(await res.json());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    async function load() {
      const [sRes, pRes, supRes, cRes, partsRes] = await Promise.all([
        fetch("/api/settings"),
        fetch("/api/printers"),
        fetch("/api/supplies"),
        fetch("/api/customers"),
        fetch("/api/parts"),
      ]);

      if (sRes.ok) {
        const s: SettingsData = await sRes.json();
        setSettings(s);
        setFailureRatePct(s.defaultFailureRatePct);
        setTaxRatePct(s.defaultTaxRatePct);
        setPaymentFeePct(s.defaultPaymentFeePct);
        setTargetMarginPct(s.defaultProfitMarginPct);
      }
      if (pRes.ok) {
        const p: PrinterItem[] = await pRes.json();
        setPrinters(p);
        const firstFdm = p.find((x) => x.technology === "FDM") || p[0];
        if (firstFdm) {
          setSelectedPrinterId(firstFdm.id);
          setTechnology(firstFdm.technology);
          setPowerWatts(firstFdm.powerWatts);
          setPrinterPurchaseCost(firstFdm.purchaseCost);
          setPrinterLifespanHours(firstFdm.lifespanHours);
          setPrinterMaintenancePerHour(firstFdm.maintenancePerHour);
        }
      }
      if (supRes.ok) {
        const sups: SupplyItem[] = await supRes.json();
        setSupplies(sups);
        const firstFil = sups.find((x) => x.category === "FILAMENT") || sups[0];
        if (firstFil) {
          setSelectedSupplyId(firstFil.id);
          setFilamentPricePerKg(
            Math.round(firstFil.unitCost * 1000 * 100) / 100
          );
        }
      }
      if (cRes.ok) {
        setCustomers(await cRes.json());
      }
      if (partsRes.ok) {
        setSavedParts(await partsRes.json());
      }
    }
    load();
  }, []);

  const filteredPrinters = useMemo(
    () => printers.filter((p) => p.technology === technology),
    [printers, technology]
  );

  const filteredSupplies = useMemo(() => {
    const targetCat = technology === "SLA" ? "RESIN" : "FILAMENT";
    return supplies.filter((s) => s.category === targetCat);
  }, [supplies, technology]);

  const filteredSavedParts = useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    if (!q) return savedParts;
    return savedParts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.supply?.name || "").toLowerCase().includes(q) ||
        (p.supply?.color || "").toLowerCase().includes(q) ||
        (p.supply?.materialType || "").toLowerCase().includes(q)
    );
  }, [savedParts, partSearch]);

  function handleTechnologyChange(nextTech: TechnologyType) {
    setTechnology(nextTech);
    const matchingPrinter = printers.find((p) => p.technology === nextTech);
    if (matchingPrinter) {
      setSelectedPrinterId(matchingPrinter.id);
      setPowerWatts(matchingPrinter.powerWatts);
      setPrinterPurchaseCost(matchingPrinter.purchaseCost);
      setPrinterLifespanHours(matchingPrinter.lifespanHours);
      setPrinterMaintenancePerHour(matchingPrinter.maintenancePerHour);
    } else {
      setSelectedPrinterId("");
    }

    const targetCat = nextTech === "SLA" ? "RESIN" : "FILAMENT";
    const matchingSupply = supplies.find((s) => s.category === targetCat);
    if (matchingSupply) {
      setSelectedSupplyId(matchingSupply.id);
      setFilamentPricePerKg(
        Math.round(matchingSupply.unitCost * 1000 * 100) / 100
      );
    } else {
      setSelectedSupplyId("");
    }
  }

  function handlePrinterSelect(id: string) {
    setSelectedPrinterId(id);
    const p = printers.find((x) => x.id === id);
    if (p) {
      setPowerWatts(p.powerWatts);
      setPrinterPurchaseCost(p.purchaseCost);
      setPrinterLifespanHours(p.lifespanHours);
      setPrinterMaintenancePerHour(p.maintenancePerHour);
    }
  }

  function handleSupplySelect(id: string) {
    setSelectedSupplyId(id);
    const s = supplies.find((x) => x.id === id);
    if (s) {
      setFilamentPricePerKg(Math.round(s.unitCost * 1000 * 100) / 100);
    }
  }

  const totalPrintTimeHours = useMemo(
    () =>
      Math.max(0, Number(printHours) || 0) +
      Math.max(0, Number(printMinutes) || 0) / 60,
    [printHours, printMinutes]
  );

  const breakdown = useMemo(
    () =>
      calculate3DPricing({
        technology,
        quantity,
        materialPerUnit,
        materialUnitCost,
        printTimeHours: totalPrintTimeHours,
        laborMinutes,
        powerWatts,
        kwhPrice: settings.kwhPrice,
        printerPurchaseCost,
        printerLifespanHours,
        printerMaintenancePerHour,
        laborHourlyRate: settings.laborHourlyRate,
        slaConsumablePerMl: settings.slaConsumablePerMl,
        extraCost,
        failureRatePct,
        taxRatePct,
        paymentFeePct,
        mode,
        targetMarginPct,
        fixedSalePrice,
      }),
    [
      technology,
      quantity,
      materialPerUnit,
      materialUnitCost,
      totalPrintTimeHours,
      laborMinutes,
      powerWatts,
      settings.kwhPrice,
      settings.laborHourlyRate,
      settings.slaConsumablePerMl,
      printerPurchaseCost,
      printerLifespanHours,
      printerMaintenancePerHour,
      extraCost,
      failureRatePct,
      taxRatePct,
      paymentFeePct,
      mode,
      targetMarginPct,
      fixedSalePrice,
    ]
  );

  const unitLabel = technology === "SLA" ? "ml" : "g";

  const selectedSupply = supplies.find((s) => s.id === selectedSupplyId);
  const stockInsufficient =
    selectedSupply && breakdown.totalMaterial > selectedSupply.currentStock;

  function buildPartPayload() {
    const qty = Math.max(1, quantity);
    return {
      name: pieceTitle.trim() || "Peça 3D",
      technology,
      printerId: selectedPrinterId || null,
      supplyId: selectedSupplyId || null,
      materialPerUnit: Number(materialPerUnit) || 0,
      materialUnitCost: Number(materialUnitCost) || 0,
      printHours: Math.max(0, Math.floor(Number(printHours) || 0)),
      printMinutes: Math.max(0, Math.min(59, Math.floor(Number(printMinutes) || 0))),
      laborMinutes: Number(laborMinutes) || 0,
      extraCost: Number(extraCost) || 0,
      failureRatePct: Number(failureRatePct) || 0,
      taxRatePct: Number(taxRatePct) || 0,
      paymentFeePct: Number(paymentFeePct) || 0,
      mode,
      targetMarginPct: Number(targetMarginPct) || 0,
      fixedSalePrice: Number(fixedSalePrice) || 0,
      unitCost: breakdown.unitCost,
      unitSalePrice: breakdown.unitSalePrice,
      unitProfit: Math.round((breakdown.netProfit / qty) * 100) / 100,
    };
  }

  async function handleSavePartToHistory(asNew = false) {
    if (!pieceTitle.trim()) {
      setToast({ type: "error", message: "Informe um nome para a peça." });
      return;
    }
    setSavingPart(true);
    try {
      const payload = buildPartPayload();
      const shouldUpdate = !asNew && Boolean(loadedPartId);
      const url = shouldUpdate ? `/api/parts/${loadedPartId}` : "/api/parts";
      const method = shouldUpdate ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("Erro ao salvar peça no histórico.");
      }

      const saved: SavedPartItem = await res.json();
      setLoadedPartId(saved.id);
      await loadSavedParts();
      setToast({
        type: "success",
        message: shouldUpdate
          ? `Peça "${saved.name}" atualizada no histórico!`
          : `Peça "${saved.name}" salva no histórico — pronta para reutilizar em futuros pedidos!`,
      });
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Erro ao salvar peça.",
      });
    } finally {
      setSavingPart(false);
    }
  }

  function loadPartIntoCalculator(part: SavedPartItem) {
    setCalculatorTab("SINGLE");
    setLoadedPartId(part.id);
    setPieceTitle(part.name);
    setTechnology(part.technology);
    setQuantity(1);
    setMaterialPerUnit(part.materialPerUnit);
    setPrintHours(part.printHours);
    setPrintMinutes(part.printMinutes);
    setLaborMinutes(part.laborMinutes);
    setExtraCost(part.extraCost);
    setFailureRatePct(part.failureRatePct);
    setTaxRatePct(part.taxRatePct);
    setPaymentFeePct(part.paymentFeePct);
    setMode(part.mode);
    setTargetMarginPct(part.targetMarginPct);
    setFixedSalePrice(part.fixedSalePrice);

    const printer = printers.find((p) => p.id === part.printerId);
    if (printer) {
      setSelectedPrinterId(printer.id);
      setPowerWatts(printer.powerWatts);
      setPrinterPurchaseCost(printer.purchaseCost);
      setPrinterLifespanHours(printer.lifespanHours);
      setPrinterMaintenancePerHour(printer.maintenancePerHour);
    } else {
      setSelectedPrinterId("");
    }

    const supply = supplies.find((s) => s.id === part.supplyId);
    if (supply) {
      setSelectedSupplyId(supply.id);
      setFilamentPricePerKg(Math.round(supply.unitCost * 1000 * 100) / 100);
    } else {
      setSelectedSupplyId("");
      setFilamentPricePerKg(
        Math.round(part.materialUnitCost * 1000 * 100) / 100
      );
    }

    setToast({
      type: "success",
      message: `Peça "${part.name}" carregada na calculadora! Ajuste a quantidade ou salve como pedido.`,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function addSavedPartToKit(part: SavedPartItem) {
    const draft = createKitItemFromSavedPart(part, printers, supplies);
    setKitItems((prev) => [...prev, draft]);
    setCalculatorTab("KIT");
    setToast({
      type: "success",
      message: `"${part.name}" adicionada ao kit!`,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function addCurrentPieceToKit() {
    const draft: KitItemDraft = {
      uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: pieceTitle.trim() || `Peça ${kitItems.length + 1}`,
      technology,
      printerId: selectedPrinterId,
      supplyId: selectedSupplyId,
      quantity: Math.max(1, Number(quantity) || 1),
      materialPerUnit,
      filamentPricePerKg,
      printHours,
      printMinutes,
      laborMinutes,
      extraCost,
      powerWatts,
      printerPurchaseCost,
      printerLifespanHours,
      printerMaintenancePerHour,
      failureRatePct,
      taxRatePct,
      paymentFeePct,
      mode,
      targetMarginPct,
      fixedSalePrice,
      expanded: false,
    };
    setKitItems((prev) => [...prev, draft]);
    setCalculatorTab("KIT");
    setToast({
      type: "success",
      message: `"${draft.name}" enviada para o Kit! Adicione mais peças ou ajuste o desconto no PIX.`,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteSavedPart(part: SavedPartItem) {
    if (!confirm(`Remover "${part.name}" do histórico de peças?`)) return;
    const res = await fetch(`/api/parts/${part.id}`, { method: "DELETE" });
    if (res.ok) {
      if (loadedPartId === part.id) setLoadedPartId(null);
      setToast({ type: "success", message: "Peça removida do histórico." });
      loadSavedParts();
    }
  }

  function copyWhatsAppQuote() {
    const text = [
      `📦 *Orçamento — ${settings.companyName}*`,
      `• Peça: ${pieceTitle}`,
      `• Tecnologia: Impressão 3D ${technology === "SLA" ? "Resina (SLA)" : "Filamento (FDM)"}`,
      `• Quantidade: ${quantity} un`,
      `• Valor unitário: ${formatBRL(breakdown.unitSalePrice)}`,
      `• *Total: ${formatBRL(breakdown.salePrice)}*`,
      "",
      "Validade do orçamento: 7 dias. Qualquer dúvida estou à disposição!",
    ].join("\n");

    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  async function handleQuickCreateCustomer(): Promise<string | null> {
    if (!newCustomerName.trim()) {
      setToast({ type: "error", message: "Informe o nome do novo cliente." });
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
      const created: CustomerItem = await res.json();
      setCustomers((prev) => [created, ...prev]);
      setOrderCustomerId(created.id);
      setNewCustomerName("");
      setNewCustomerPhone("");
      setNewCustomerEmail("");
      setCreatingCustomerInline(false);
      setToast({
        type: "success",
        message: `Cliente "${created.name}" cadastrado e selecionado!`,
      });
      return created.id;
    } catch (err) {
      setToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Erro ao cadastrar cliente.",
      });
      return null;
    } finally {
      setSavingInlineCustomer(false);
    }
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      let resolvedCustomerId = orderCustomerId || null;

      // Se o usuário preencheu um cliente novo no formulário inline e clicou direto em Confirmar Pedido, já cria e vincula automaticamente
      if (creatingCustomerInline && newCustomerName.trim()) {
        const createdId = await handleQuickCreateCustomer();
        if (!createdId) {
          setSubmitting(false);
          return;
        }
        resolvedCustomerId = createdId;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: resolvedCustomerId,
          title: pieceTitle || "Pedido 3D",
          status: orderStatus,
          paymentStatus: "PENDENTE",
          paymentMethod: orderPaymentMethod,
          dueDate: orderDueDate || null,
          notes: orderNotes || null,
          deductStockNow,
          registerTransactionNow: orderStatus !== "ORCAMENTO",
          items: [
            {
              description: pieceTitle || "Peça 3D",
              technology,
              printerId: selectedPrinterId || null,
              supplyId: selectedSupplyId || null,
              quantity,
              materialAmount: breakdown.totalMaterial,
              printTimeHours: Math.round(totalPrintTimeHours * 100) / 100,
              laborMinutes,
              materialCost: breakdown.materialCost,
              energyCost: breakdown.energyCost,
              machineCost: breakdown.machineCost,
              laborCost: breakdown.laborCost,
              extraCost: breakdown.extraCost,
              failureCost: breakdown.failureCost,
              totalCost: breakdown.totalCost,
              salePrice: breakdown.salePrice,
              feesAndTaxes: breakdown.feesAndTaxes,
              netProfit: breakdown.netProfit,
            },
          ],
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao salvar pedido.");
      }

      // Também salva/atualiza a peça no histórico para reutilizar em futuras vendas
      if (alsoSavePartToHistory) {
        const existingByName = savedParts.find(
          (p) =>
            p.id === loadedPartId ||
            p.name.trim().toLowerCase() === pieceTitle.trim().toLowerCase()
        );
        const payload = buildPartPayload();
        if (existingByName) {
          await fetch(`/api/parts/${existingByName.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        } else {
          await fetch("/api/parts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        }
      }

      const created = await res.json();
      setOrderModalOpen(false);
      setToast({
        type: "success",
        message: `Pedido #${created.orderNumber} criado com sucesso! Redirecionando...`,
      });
      setTimeout(() => router.push("/pedidos"), 900);
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Erro ao criar pedido.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const costSlices = [
    { label: "Material / Resina", value: breakdown.materialCost, color: "bg-lime-400" },
    { label: "Energia", value: breakdown.energyCost, color: "bg-amber-400" },
    { label: "Máquina / Manut.", value: breakdown.machineCost, color: "bg-zinc-400" },
    { label: "Mão de Obra", value: breakdown.laborCost, color: "bg-lime-600" },
    { label: "Risco de Falha", value: breakdown.failureCost, color: "bg-rose-400" },
    { label: "Extras", value: breakdown.extraCost, color: "bg-zinc-600" },
  ];

  const loadedPart = savedParts.find((p) => p.id === loadedPartId);

  return (
    <div>
      <PageHeader
        title="Calculadora de Precificação 3D"
        description="Simule custos reais de peças individuais ou monte kits personalizados com desconto à vista no PIX."
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
            <a
              href="#historico-pecas"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-lime-400/50 hover:text-lime-300 sm:flex-none sm:px-3.5"
            >
              <History className="h-3.5 w-3.5 text-lime-400" />
              Peças Salvas ({savedParts.length})
            </a>
            {calculatorTab === "SINGLE" && (
              <div className="grid flex-1 grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-900 p-1 sm:inline-flex sm:flex-none">
                <button
                  type="button"
                  onClick={() => handleTechnologyChange("FDM")}
                  className={`rounded-lg px-2.5 py-1.5 text-center text-xs font-bold transition sm:px-4 ${
                    technology === "FDM"
                      ? "bg-lime-400 text-zinc-950 shadow-xs"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  FDM
                </button>
                <button
                  type="button"
                  onClick={() => handleTechnologyChange("SLA")}
                  className={`rounded-lg px-2.5 py-1.5 text-center text-xs font-bold transition sm:px-4 ${
                    technology === "SLA"
                      ? "bg-lime-400 text-zinc-950 shadow-xs"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  SLA
                </button>
              </div>
            )}
          </div>
        }
      />

      {/* Seletor de Modo: Peça Única x Montar Kit */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid w-full grid-cols-2 gap-1.5 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setCalculatorTab("SINGLE")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              calculatorTab === "SINGLE"
                ? "bg-lime-400 text-zinc-950 shadow-sm"
                : "text-zinc-300 hover:bg-zinc-800/80 hover:text-white"
            }`}
          >
            <Layers className="h-4 w-4" />
            Peça Única
          </button>
          <button
            type="button"
            onClick={() => setCalculatorTab("KIT")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              calculatorTab === "KIT"
                ? "bg-lime-400 text-zinc-950 shadow-sm"
                : "text-zinc-300 hover:bg-zinc-800/80 hover:text-white"
            }`}
          >
            <Package className="h-4 w-4" />
            Montar Kit
            {kitItems.length > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                  calculatorTab === "KIT"
                    ? "bg-zinc-950/20 text-zinc-950"
                    : "bg-lime-400/20 text-lime-300"
                }`}
              >
                {kitItems.reduce(
                  (acc, item) => acc + Math.max(1, Number(item.quantity) || 1),
                  0
                )}
              </span>
            )}
          </button>
        </div>

        <p className="px-2 text-xs text-zinc-400">
          {calculatorTab === "SINGLE"
            ? "Precifique uma peça ou lote igual e salve no histórico."
            : "Combine várias peças (chaveiros, brindes ou pedidos mistos) em um valor único com desconto no PIX."}
        </p>
      </div>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {calculatorTab === "KIT" ? (
        <KitBuilder
          kitTitle={kitTitle}
          setKitTitle={setKitTitle}
          items={kitItems}
          setItems={setKitItems}
          printers={printers}
          supplies={supplies}
          customers={customers}
          onCustomerCreated={(created) =>
            setCustomers((prev) => [created, ...prev])
          }
          savedParts={savedParts}
          settings={settings}
          onToast={(t) => setToast(t)}
        />
      ) : (
        <>
          {loadedPart && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-2.5 text-xs text-lime-200">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-lime-400" />
            <span>
              Peça do histórico carregada:{" "}
              <strong className="text-white">{loadedPart.name}</strong> — você
              pode alterar quantidade/cor e gerar um novo pedido ou atualizar o
              cadastro dela.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoadedPartId(null);
              setPieceTitle("");
              setQuantity(1);
              setMaterialPerUnit(0);
              setPrintHours(0);
              setPrintMinutes(0);
              setLaborMinutes(0);
              setExtraCost(0);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-zinc-300 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Nova peça limpa
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left column: Inputs */}
        <div className="space-y-5 xl:col-span-7">
          {/* Dados da peça e equipamento */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-lime-400">
              1. Peça, Impressora e Filamento
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Nome da Peça / Projeto
                </label>
                <input
                  type="text"
                  value={pieceTitle}
                  onChange={(e) => setPieceTitle(e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="Ex: Chaveiro Personalizado Logo"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Impressora ({technology})
                </label>
                <select
                  value={selectedPrinterId}
                  onChange={(e) => handlePrinterSelect(e.target.value)}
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
                  {technology === "SLA"
                    ? "Resina em Estoque"
                    : "Filamento / Cor em Estoque"}
                </label>
                <select
                  value={selectedSupplyId}
                  onChange={(e) => handleSupplySelect(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Custo manual</option>
                  {filteredSupplies.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getFilamentDisplayLabel(s)} (
                      {formatBRL(s.unitCost * 1000)}/
                      {technology === "SLA" ? "L" : "kg"} • saldo{" "}
                      {s.currentStock}
                      {s.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Quantidade de Peças
                </label>
                <NumberInput
                  min={1}
                  integer
                  value={quantity}
                  onChange={(v) => setQuantity(Math.max(1, v || 1))}
                  placeholder="1"
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  {technology === "SLA"
                    ? "Volume por peça (ml)"
                    : "Peso por peça (gramas)"}
                </label>
                <NumberInput
                  min={0}
                  value={materialPerUnit}
                  onChange={setMaterialPerUnit}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  {technology === "SLA"
                    ? "Custo da Resina (R$ / 1 L)"
                    : "Custo do Filamento (R$ / 1 kg)"}
                </label>
                <NumberInput
                  min={0}
                  value={filamentPricePerKg}
                  onChange={setFilamentPricePerKg}
                  className={`${INPUT_CLASS} tabular-nums`}
                  placeholder="Ex: 129,00"
                />
                <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                  Cálculo interno: R${" "}
                  {materialUnitCost.toFixed(3).replace(".", ",")} / {unitLabel}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Custos Extras (argola, embalagem, ímãs, pintura — R$)
                </label>
                <NumberInput
                  min={0}
                  value={extraCost}
                  onChange={setExtraCost}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            {stockInsufficient && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-xs font-medium text-amber-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Atenção: o consumo total ({breakdown.totalMaterial}
                  {unitLabel}) excede o saldo atual de{" "}
                  {getFilamentDisplayLabel(selectedSupply)} (
                  {selectedSupply.currentStock}
                  {unitLabel}).
                </span>
              </div>
            )}
          </div>

          {/* Tempos e parâmetros */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-lime-400">
              2. Tempo de Impressão, Mão de Obra e Taxas
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Impressão (Horas totais)
                </label>
                <NumberInput
                  min={0}
                  integer
                  value={printHours}
                  onChange={setPrintHours}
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
                  value={printMinutes}
                  onChange={setPrintMinutes}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Mão de Obra / Acabamento (min)
                </label>
                <NumberInput
                  min={0}
                  integer
                  value={laborMinutes}
                  onChange={setLaborMinutes}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Margem de Falha / Perda (%)
                </label>
                <NumberInput
                  min={0}
                  max={80}
                  value={failureRatePct}
                  onChange={setFailureRatePct}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Impostos sobre Venda (%)
                </label>
                <NumberInput
                  min={0}
                  max={60}
                  value={taxRatePct}
                  onChange={setTaxRatePct}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Taxa Pagamento / Cartão (%)
                </label>
                <NumberInput
                  min={0}
                  max={40}
                  value={paymentFeePct}
                  onChange={setPaymentFeePct}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div className="mt-5 border-t border-zinc-800 pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Modo de Precificação
                </span>
                <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMode("MARGIN")}
                    className={`rounded-md px-3 py-1 font-semibold transition ${
                      mode === "MARGIN"
                        ? "bg-lime-400 text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    Definir Margem (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFixedSalePrice(Math.round(breakdown.salePrice));
                      setMode("FIXED_PRICE");
                    }}
                    className={`rounded-md px-3 py-1 font-semibold transition ${
                      mode === "FIXED_PRICE"
                        ? "bg-lime-400 text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    Definir Preço Final (Reverso)
                  </button>
                </div>
              </div>

              {mode === "MARGIN" ? (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-300">
                      Margem de Lucro Líquida Desejada
                    </span>
                    <span className="font-bold text-lime-400 tabular-nums">
                      {formatPct(targetMarginPct)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={75}
                    step={1}
                    value={targetMarginPct}
                    onChange={(e) => setTargetMarginPct(Number(e.target.value))}
                    className="w-full accent-lime-400"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
                    <span>5%</span>
                    <span>30%</span>
                    <span>50%</span>
                    <span>75%</span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Preço Total de Venda que deseja cobrar (R$)
                  </label>
                  <NumberInput
                    min={0}
                    value={fixedSalePrice}
                    onChange={setFixedSalePrice}
                    className="w-full rounded-xl border border-lime-400/50 bg-zinc-950 px-3.5 py-2.5 text-base font-bold text-lime-400 tabular-nums focus:border-lime-400 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right column: Result Card */}
        <div className="space-y-5 xl:col-span-5">
          <div className="sticky top-6 rounded-2xl border border-lime-400/30 bg-black p-6 text-white shadow-xl shadow-black/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-lime-400">
                Resultado da Precificação
              </span>
              <Badge variant="lime">
                {technology} • {quantity} un
              </Badge>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-b border-zinc-800 pb-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <div>
                <p className="text-xs text-zinc-400">Preço Sugerido Total</p>
                <p className="mt-1 text-3xl font-bold tracking-tight text-white tabular-nums sm:text-4xl">
                  {formatBRL(breakdown.salePrice)}
                </p>
                {quantity > 1 && (
                  <p className="mt-1 text-xs text-zinc-400 tabular-nums">
                    {formatBRL(breakdown.unitSalePrice)} por unidade
                  </p>
                )}
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-zinc-400">Lucro Líquido</p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    breakdown.netProfit >= 0 ? "text-lime-400" : "text-rose-400"
                  }`}
                >
                  {formatBRL(breakdown.netProfit)}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400 tabular-nums">
                  Margem {formatPct(breakdown.marginPct)} • Markup{" "}
                  {formatPct(breakdown.markupPct, 0)}
                </p>
              </div>
            </div>

            {breakdown.marginExceedsLimit && (
              <p className="mt-3 rounded-lg bg-rose-500/20 px-3 py-2 text-xs text-rose-200">
                A soma de margem + impostos + taxas está muito alta (próxima de
                100%). Reduza os percentuais para um cálculo realista.
              </p>
            )}

            {/* Stacked bar */}
            {breakdown.totalCost > 0 && (
              <div className="mt-4">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  {costSlices.map((slice) => {
                    const pct = (slice.value / breakdown.totalCost) * 100;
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

            {/* Breakdown table */}
            <div className="mt-5 space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-zinc-300">
                <span className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-lime-400" />
                  Material ({breakdown.totalMaterial}
                  {unitLabel}
                  {technology === "SLA" ? " + IPA/cura" : ""})
                </span>
                <span className="tabular-nums font-medium">
                  {formatBRL(breakdown.materialCost)}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-300">
                <span className="flex items-center gap-2">
                  <Zap className="h-3.5 w-3.5 text-amber-400" />
                  Energia ({powerWatts}W × {totalPrintTimeHours.toFixed(1)}h)
                </span>
                <span className="tabular-nums font-medium">
                  {formatBRL(breakdown.energyCost)}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-300">
                <span className="flex items-center gap-2">
                  <Wrench className="h-3.5 w-3.5 text-zinc-400" />
                  Depreciação + Manutenção
                </span>
                <span className="tabular-nums font-medium">
                  {formatBRL(breakdown.machineCost)}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-300">
                <span className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-lime-500" />
                  Mão de Obra ({laborMinutes} min)
                </span>
                <span className="tabular-nums font-medium">
                  {formatBRL(breakdown.laborCost)}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-300">
                <span className="flex items-center gap-2">
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                  Reserva de Falha ({failureRatePct}%)
                </span>
                <span className="tabular-nums font-medium">
                  {formatBRL(breakdown.failureCost)}
                </span>
              </div>
              {breakdown.extraCost > 0 && (
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
                    Custos Extras
                  </span>
                  <span className="tabular-nums font-medium">
                    {formatBRL(breakdown.extraCost)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-zinc-800 pt-2.5 font-semibold text-white">
                <span>Custo Total de Produção</span>
                <span className="tabular-nums">
                  {formatBRL(breakdown.totalCost)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  Impostos ({taxRatePct}%) + Taxa Pagto ({paymentFeePct}%)
                </span>
                <span className="tabular-nums">
                  {formatBRL(breakdown.feesAndTaxes)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-zinc-900 px-3.5 py-2.5 text-xs ring-1 ring-zinc-800">
                <span className="text-zinc-400">Lucro por hora de máquina</span>
                <span className="font-bold text-lime-400 tabular-nums">
                  {formatBRL(breakdown.profitPerPrintHour)} / hora
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => setOrderModalOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-lime-300"
              >
                <Send className="h-4 w-4" />
                Salvar como Pedido
              </button>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={savingPart}
                  onClick={() => handleSavePartToHistory(false)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-lime-400/40 bg-zinc-900 px-3.5 py-2.5 text-xs font-semibold text-lime-300 transition hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {savingPart
                    ? "Salvando..."
                    : loadedPartId
                      ? "Atualizar Peça Salva"
                      : "Salvar Peça no Histórico"}
                </button>

                <button
                  type="button"
                  onClick={copyWhatsAppQuote}
                  className="flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-lime-400/40 hover:bg-zinc-800"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-lime-400" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar WhatsApp
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={addCurrentPieceToKit}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/90 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-lime-400/50 hover:text-lime-300"
              >
                <Package className="h-3.5 w-3.5 text-lime-400" />
                + Adicionar esta Peça ao Kit
              </button>

              {loadedPartId && (
                <button
                  type="button"
                  disabled={savingPart}
                  onClick={() => handleSavePartToHistory(true)}
                  className="w-full text-center text-xs font-medium text-zinc-400 hover:text-lime-300"
                >
                  + Salvar como uma nova peça separada no histórico
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
        </>
      )}

      {/* Histórico de Peças Salvas */}
      <section
        id="historico-pecas"
        className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6"
      >
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <History className="h-5 w-5 text-lime-400" />
              Histórico de Peças Salvas
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Peças cadastradas aqui ficam prontas para você reutilizar em 1
              clique sempre que tiver uma nova venda igual (ex: chaveiros,
              suportes, brindes).
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={partSearch}
              onChange={(e) => setPartSearch(e.target.value)}
              placeholder="Buscar peça (ex: chaveiro)..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder-zinc-500 focus:border-lime-400 focus:outline-none"
            />
          </div>
        </div>

        {filteredSavedParts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 py-10 text-center">
            <p className="text-sm font-medium text-zinc-300">
              {partSearch
                ? `Nenhuma peça encontrada para "${partSearch}".`
                : "Nenhuma peça salva no histórico ainda."}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Preencha os dados da peça acima e clique em{" "}
              <strong className="text-lime-400">
                Salvar Peça no Histórico
              </strong>{" "}
              (ou salve um pedido) para deixá-la pronta para futuras vendas.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredSavedParts.map((part) => {
              const isLoaded = loadedPartId === part.id;
              const swatchHex = part.supply
                ? getFilamentColorHex(part.supply.color || part.supply.name)
                : "#71717a";

              return (
                <div
                  key={part.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-zinc-950 p-4 transition ${
                    isLoaded
                      ? "border-lime-400 ring-1 ring-lime-400/30"
                      : "border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="lime">{part.technology}</Badge>
                          {isLoaded && <Badge variant="slate">Carregada</Badge>}
                        </div>
                        <h3 className="mt-1.5 truncate text-base font-bold text-white">
                          {part.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteSavedPart(part)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                        title="Remover peça do histórico"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      {part.supply ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-2 py-1 text-zinc-200 ring-1 ring-zinc-800">
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-zinc-600"
                            style={{ backgroundColor: swatchHex }}
                          />
                          {getFilamentDisplayLabel(part.supply)}
                        </span>
                      ) : (
                        <span className="rounded-lg bg-zinc-900 px-2 py-1 text-zinc-400">
                          Material manual
                        </span>
                      )}
                      <span>
                        {part.materialPerUnit}
                        {part.technology === "SLA" ? "ml" : "g"}/un
                      </span>
                      <span>•</span>
                      <span>
                        {part.printHours}h {part.printMinutes}m
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-zinc-900/90 p-2.5 text-xs">
                      <div>
                        <p className="text-[10px] text-zinc-500">Custo Unit.</p>
                        <p className="font-semibold text-zinc-300 tabular-nums">
                          {formatBRL(part.unitCost)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-zinc-500">Preço Unit.</p>
                        <p className="font-bold text-white tabular-nums">
                          {formatBRL(part.unitSalePrice)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-zinc-500">Lucro Unit.</p>
                        <p className="font-bold text-lime-400 tabular-nums">
                          {formatBRL(part.unitProfit)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => loadPartIntoCalculator(part)}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-lime-400/15 px-3 py-2 text-xs font-bold text-lime-300 ring-1 ring-lime-400/25 transition hover:bg-lime-400 hover:text-zinc-950"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      Usar na Calculadora
                    </button>
                    <button
                      type="button"
                      onClick={() => addSavedPartToKit(part)}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:border-lime-400/50 hover:bg-zinc-800 hover:text-lime-300"
                    >
                      <Plus className="h-3.5 w-3.5 text-lime-400" />
                      Adicionar ao Kit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal: Converter em Pedido */}
      <Modal
        open={orderModalOpen}
        title="Transformar Cálculo em Pedido / Orçamento"
        onClose={() => setOrderModalOpen(false)}
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 text-xs text-zinc-400">
            <p className="font-semibold text-white">{pieceTitle}</p>
            <p className="mt-1 tabular-nums">
              Venda:{" "}
              <strong className="text-zinc-100">
                {formatBRL(breakdown.salePrice)}
              </strong>{" "}
              • Custo:{" "}
              <strong className="text-zinc-100">
                {formatBRL(breakdown.totalCost)}
              </strong>{" "}
              • Lucro:{" "}
              <strong className="text-lime-400">
                {formatBRL(breakdown.netProfit)} ({formatPct(breakdown.marginPct)})
              </strong>
            </p>
          </div>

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
                    Será salvo na sua lista de clientes automaticamente.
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

          {selectedSupplyId && (
            <label className="flex items-center gap-2.5 rounded-xl border border-lime-400/30 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={deductStockNow}
                onChange={(e) => setDeductStockNow(e.target.checked)}
                className="h-4 w-4 rounded accent-lime-400"
              />
              <span>
                Descontar automaticamente{" "}
                <strong className="text-lime-400">
                  {breakdown.totalMaterial}
                  {unitLabel}
                </strong>{" "}
                de{" "}
                <strong>
                  {selectedSupply
                    ? getFilamentDisplayLabel(selectedSupply)
                    : ""}
                </strong>{" "}
                (restará{" "}
                <strong className="text-white tabular-nums">
                  {Math.max(
                    0,
                    (selectedSupply?.currentStock || 0) -
                      breakdown.totalMaterial
                  )}
                  {unitLabel}
                </strong>
                )
              </span>
            </label>
          )}

          <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={alsoSavePartToHistory}
              onChange={(e) => setAlsoSavePartToHistory(e.target.checked)}
              className="h-4 w-4 rounded accent-lime-400"
            />
            <span>
              Salvar esta peça no <strong>Histórico de Peças</strong> para
              reutilizar em futuras vendas
            </span>
          </label>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Observações
            </label>
            <textarea
              rows={2}
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Cor, altura de camada, acabamento especial..."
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
              {submitting ? "Salvando..." : "Confirmar Pedido"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
