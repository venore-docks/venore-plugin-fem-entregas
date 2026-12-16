// Limpeza de texto que vem do navegador. Puro.

export function normalizeEmail(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** Uma linha: sem quebras, espaços repetidos viram um, cortado em `max`. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

/** Texto livre: mantém as quebras de linha. Sem `max`, não corta nada. */
export function cleanLongText(value: unknown, max?: number): string {
  if (typeof value !== "string") return "";
  const text = value.replace(/\r\n?/g, "\n").trim();
  return max === undefined ? text : text.slice(0, max);
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** 4.25 → "4,3". */
export function formatScore(value: number): string {
  return value.toFixed(1).replace(".", ",");
}
