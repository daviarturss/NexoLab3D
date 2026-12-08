export type TechnologyType = "FDM" | "SLA";
export type PricingMode = "MARGIN" | "FIXED_PRICE";

export interface PricingInput {
  technology: TechnologyType;
  quantity: number;
  materialPerUnit: number; // g (FDM) ou ml (SLA)
  materialUnitCost: number; // R$/g ou R$/ml
  printTimeHours: number; // tempo total de impressão em horas
  laborMinutes: number; // preparo + fatiamento + limpeza + acabamento
  powerWatts: number;
  kwhPrice: number;
  printerPurchaseCost: number;
  printerLifespanHours: number;
  printerMaintenancePerHour: number;
  laborHourlyRate: number;
  slaConsumablePerMl: number; // álcool IPA, luvas, cura UV
  extraCost: number; // embalagem, ímãs, pintura, STL, frete
  failureRatePct: number;
  taxRatePct: number;
  paymentFeePct: number;
  mode: PricingMode;
  targetMarginPct: number;
  fixedSalePrice: number;
}

export interface PricingBreakdown {
  totalMaterial: number;
  materialCost: number;
  slaConsumableCost: number;
  energyCost: number;
  depreciationPerHour: number;
  machineCost: number;
  laborCost: number;
  directProductionCost: number;
  failureCost: number;
  extraCost: number;
  totalCost: number;
  salePrice: number;
  taxCost: number;
  paymentFeeCost: number;
  feesAndTaxes: number;
  netProfit: number;
  marginPct: number;
  markupPct: number;
  unitCost: number;
  unitSalePrice: number;
  profitPerPrintHour: number;
  marginExceedsLimit: boolean;
}

function round2(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

export function calculate3DPricing(input: PricingInput): PricingBreakdown {
  const qty = Math.max(1, Math.floor(Number(input.quantity) || 1));
  const materialPerUnit = Math.max(0, Number(input.materialPerUnit) || 0);
  const materialUnitCost = Math.max(0, Number(input.materialUnitCost) || 0);
  const printTimeHours = Math.max(0, Number(input.printTimeHours) || 0);
  const laborMinutes = Math.max(0, Number(input.laborMinutes) || 0);
  const powerWatts = Math.max(0, Number(input.powerWatts) || 0);
  const kwhPrice = Math.max(0, Number(input.kwhPrice) || 0);
  const printerPurchaseCost = Math.max(0, Number(input.printerPurchaseCost) || 0);
  const printerLifespanHours = Math.max(0, Number(input.printerLifespanHours) || 0);
  const printerMaintenancePerHour = Math.max(
    0,
    Number(input.printerMaintenancePerHour) || 0
  );
  const laborHourlyRate = Math.max(0, Number(input.laborHourlyRate) || 0);
  const slaConsumablePerMl = Math.max(0, Number(input.slaConsumablePerMl) || 0);
  const extraCost = Math.max(0, Number(input.extraCost) || 0);
  const failureRatePct = Math.max(0, Number(input.failureRatePct) || 0);
  const taxRatePct = Math.max(0, Number(input.taxRatePct) || 0);
  const paymentFeePct = Math.max(0, Number(input.paymentFeePct) || 0);
  const targetMarginPct = Math.max(0, Number(input.targetMarginPct) || 0);
  const fixedSalePrice = Math.max(0, Number(input.fixedSalePrice) || 0);

  const totalMaterial = materialPerUnit * qty;
  const rawMaterialCost = totalMaterial * materialUnitCost;
  const slaConsumableCost =
    input.technology === "SLA" ? totalMaterial * slaConsumablePerMl : 0;
  const materialCost = rawMaterialCost + slaConsumableCost;

  const energyCost = (powerWatts / 1000) * printTimeHours * kwhPrice;
  const depreciationPerHour =
    printerLifespanHours > 0 ? printerPurchaseCost / printerLifespanHours : 0;
  const machineCost =
    printTimeHours * (depreciationPerHour + printerMaintenancePerHour);
  const laborCost = (laborMinutes / 60) * laborHourlyRate;

  const directProductionCost =
    materialCost + energyCost + machineCost + laborCost;
  const failureCost = directProductionCost * (failureRatePct / 100);
  const totalCost = directProductionCost + failureCost + extraCost;

  let salePrice = 0;
  let marginExceedsLimit = false;

  if (input.mode === "FIXED_PRICE") {
    salePrice = fixedSalePrice;
  } else {
    const combinedPct = taxRatePct + paymentFeePct + targetMarginPct;
    const divisor = 1 - combinedPct / 100;
    if (divisor <= 0.05) {
      marginExceedsLimit = true;
      salePrice = totalCost / 0.05;
    } else {
      salePrice = totalCost / divisor;
    }
  }

  const taxCost = salePrice * (taxRatePct / 100);
  const paymentFeeCost = salePrice * (paymentFeePct / 100);
  const feesAndTaxes = taxCost + paymentFeeCost;
  const netProfit = salePrice - totalCost - feesAndTaxes;
  const marginPct = salePrice > 0 ? (netProfit / salePrice) * 100 : 0;
  const markupPct = totalCost > 0 ? ((salePrice - totalCost) / totalCost) * 100 : 0;
  const unitCost = totalCost / qty;
  const unitSalePrice = salePrice / qty;
  const profitPerPrintHour = printTimeHours > 0 ? netProfit / printTimeHours : 0;

  return {
    totalMaterial: round2(totalMaterial),
    materialCost: round2(materialCost),
    slaConsumableCost: round2(slaConsumableCost),
    energyCost: round2(energyCost),
    depreciationPerHour: round2(depreciationPerHour),
    machineCost: round2(machineCost),
    laborCost: round2(laborCost),
    directProductionCost: round2(directProductionCost),
    failureCost: round2(failureCost),
    extraCost: round2(extraCost),
    totalCost: round2(totalCost),
    salePrice: round2(salePrice),
    taxCost: round2(taxCost),
    paymentFeeCost: round2(paymentFeeCost),
    feesAndTaxes: round2(feesAndTaxes),
    netProfit: round2(netProfit),
    marginPct: round2(marginPct),
    markupPct: round2(markupPct),
    unitCost: round2(unitCost),
    unitSalePrice: round2(unitSalePrice),
    profitPerPrintHour: round2(profitPerPrintHour),
    marginExceedsLimit,
  };
}
