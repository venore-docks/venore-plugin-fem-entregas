// Datas são dias (AAAA-MM-DD) no fuso de São Paulo. Puro: servidor e navegador.

const TIME_ZONE = "America/Sao_Paulo";
const DAY_PARTS = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** Hoje em São Paulo, como AAAA-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  return DAY_PARTS.format(now);
}

/** Um dia que existe no calendário, escrito AAAA-MM-DD. */
export function isIsoDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** AAAA-MM-DD → "03/12/2026"; "—" sem data. */
export function formatDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/** Dias corridos de `from` até `to` (negativo se `to` vem antes). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}
