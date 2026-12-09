export const FILAMENT_COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: "Branco", hex: "#f4f4f5" },
  { name: "Preto", hex: "#18181b" },
  { name: "Cinza", hex: "#71717a" },
  { name: "Verde Limão", hex: "#8ec449" },
  { name: "Vermelho", hex: "#ef4444" },
  { name: "Azul", hex: "#3b82f6" },
  { name: "Amarelo", hex: "#facc15" },
  { name: "Laranja", hex: "#f97316" },
  { name: "Roxo", hex: "#a855f7" },
  { name: "Rosa", hex: "#ec4899" },
];

export function getFilamentColorHex(colorName: string | null | undefined): string {
  if (!colorName) return "#a3e635";
  const lower = colorName.toLowerCase();
  if (lower.includes("branc") || lower.includes("marfim") || lower.includes("gelo"))
    return "#f4f4f5";
  if (lower.includes("pret") || lower.includes("carbon") || lower.includes("onix"))
    return "#18181b";
  if (lower.includes("cinz") || lower.includes("grafit") || lower.includes("prat"))
    return "#71717a";
  if (lower.includes("lim")) return "#a3e635";
  if (lower.includes("verd")) return "#22c55e";
  if (lower.includes("vermelh") || lower.includes("vinh")) return "#ef4444";
  if (lower.includes("azul") || lower.includes("cian")) return "#3b82f6";
  if (lower.includes("amarel") || lower.includes("dourad") || lower.includes("our"))
    return "#facc15";
  if (lower.includes("laranj") || lower.includes("cob")) return "#f97316";
  if (lower.includes("rox") || lower.includes("lilas") || lower.includes("violet"))
    return "#a855f7";
  if (lower.includes("ros") || lower.includes("magent")) return "#ec4899";
  if (lower.includes("marrom") || lower.includes("madeir") || lower.includes("bege"))
    return "#92400e";
  return "#a3e635";
}

export function formatFilamentWeight(grams: number): {
  primary: string;
  secondary: string;
} {
  const safe = Math.max(0, Math.round(grams));
  if (safe >= 1000) {
    const kg = (safe / 1000).toFixed(2).replace(".", ",");
    const gFormatted = new Intl.NumberFormat("pt-BR").format(safe);
    return {
      primary: `${kg} kg`,
      secondary: `${gFormatted} g`,
    };
  }
  return {
    primary: `${safe} g`,
    secondary: `${(safe / 1000).toFixed(2).replace(".", ",")} kg`,
  };
}

export function getFilamentDisplayLabel(item: {
  materialType?: string | null;
  color?: string | null;
  name: string;
}): string {
  const mat = (item.materialType || "").trim();
  const col = (item.color || "").trim();
  if (mat && col) return `${mat} ${col}`;
  return item.name;
}
