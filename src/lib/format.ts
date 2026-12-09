export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatPct(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(decimals).replace(".", ",")}%`;
}

export function formatNumber(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatDateBR(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(d);
}

export function toDateInputValue(date: string | Date | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  ORCAMENTO: "Orçamento",
  APROVADO: "Aprovado",
  IMPRIMINDO: "Imprimindo",
  POS_PROCESSAMENTO: "Pós-processamento",
  PRONTO: "Pronto",
  ENTREGUE: "Entregue",
  CANCELADO: "Cancelado",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDENTE: "Pendente",
  PARCIAL: "Parcial",
  PAGO: "Pago",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  PIX: "PIX",
  CARTAO_CREDITO: "Cartão de Crédito",
  CARTAO_DEBITO: "Cartão de Débito",
  DINHEIRO: "Dinheiro",
  BOLETO: "Boleto",
  TRANSFERENCIA: "Transferência",
};

export const TRANSACTION_CATEGORY_LABELS: Record<string, string> = {
  VENDA_PEDIDO: "Venda de Pedido 3D",
  INSUMOS: "Filamentos e Resinas",
  ENERGIA: "Energia Elétrica",
  MANUTENCAO: "Manutenção e Peças",
  EMBALAGEM: "Embalagens",
  IMPOSTOS: "Impostos / DAS",
  SOFTWARE_MODELOS: "Softwares e Arquivos STL",
  PRO_LABORE: "Pró-labore / Retirada",
  FRETE: "Frete / Entregas",
  EQUIPAMENTO: "Equipamentos / Impressoras",
  OUTROS: "Outros",
};

export const SUPPLY_CATEGORY_LABELS: Record<string, string> = {
  FILAMENT: "Filamento (FDM)",
  RESIN: "Resina (SLA)",
  FINISHED_PRODUCT: "Produto Pronto (3D)",
  PART: "Argolas, Correntes & Ferragens",
  PACKAGING: "Embalagens & Sacolas",
  POST_PROCESSING: "Acabamento & Verniz",
};
