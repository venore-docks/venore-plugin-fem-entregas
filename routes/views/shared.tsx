import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@venore/plugin-sdk/ui";
import type { DeliveryStatus, Quality } from "../../contracts/types";
import { STATUS_LABEL, qualityWord } from "../../shared/rules/delivery";
import { formatScore, plural } from "../../shared/rules/text";

// Peças de tela comuns (servidor). Seguem a regra de design do core: lista num cartão só com divisórias, selo neutro
// com bolinha, cor forte só para o que pede ação.

export const LIST_CLASS = "divide-y overflow-hidden rounded-lg border bg-card";
export const ROW_CLASS = "flex min-h-14 items-center gap-3 px-4 py-3";
export const ROW_LINK_CLASS = `group ${ROW_CLASS} transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none`;
export const EMPTY_CLASS = "rounded-lg border border-dashed p-4 text-sm text-muted-foreground";
const BADGE_CLASS = "inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs whitespace-nowrap text-foreground";

// Cor de cada situação: só a bolinha. O que falta (não entregue, a confirmar) chama atenção; o resto é neutro.
const STATUS_DOT: Record<DeliveryStatus, string> = {
  delivered: "bg-success",
  in_progress: "bg-muted-foreground/50",
  not_delivered: "bg-destructive",
  unconfirmed: "bg-warning",
  not_applicable: "bg-muted-foreground/50",
};

export function StatusBadge({ status }: { status: DeliveryStatus }) {
  return (
    <span className={BADGE_CLASS}>
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT[status])} />
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Selo neutro com bolinha, para a situação de uma pesquisa. */
export function DotBadge({ tone, children }: { tone: "success" | "warning" | "muted"; children: React.ReactNode }) {
  return (
    <span className={BADGE_CLASS}>
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", tone === "success" ? "bg-success" : tone === "warning" ? "bg-warning" : "bg-muted-foreground/50")} />
      {children}
    </span>
  );
}

/** A nota de uma entrega: "4,2 · Boa" e quantas respostas. Sem nota, diz que falta avaliar. */
export function QualityText({ quality }: { quality: Quality }) {
  if (!quality) return <span className="text-xs text-muted-foreground">Sem avaliação</span>;
  return (
    <span className="text-right text-xs text-muted-foreground">
      <span className="block text-sm font-medium text-foreground tabular-nums">
        {formatScore(quality.average)} <span className="font-normal text-muted-foreground">de 5 · {qualityWord(quality.average)}</span>
      </span>
      {plural(quality.responses, "resposta", "respostas")}
    </span>
  );
}

/** Aviso. "warning" só para o que pede ação de quem está olhando; o resto é neutro. */
export function Notice({ tone = "neutral", children }: { tone?: "neutral" | "warning"; children: React.ReactNode }) {
  return <div className={cn("rounded-lg border p-4 text-sm text-foreground", tone === "warning" ? "border-warning-border bg-warning-soft" : "bg-card")}>{children}</div>;
}

/** Moldura de toda tela do plugin dentro da casca do portal: "voltar", título e a ação da página. */
export function Frame({
  title,
  subtitle,
  back,
  actions,
  width = "wide",
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
  width?: "wide" | "medium";
  children: React.ReactNode;
}) {
  return (
    <div className={cn("w-full space-y-6 pt-2 pb-8", width === "wide" ? "max-w-5xl" : "max-w-3xl")}>
      <header className="space-y-4">
        {back && (
          <Link href={back.href} className="-my-1.5 inline-flex items-center gap-1.5 py-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4 rtl:rotate-180" />
            {back.label}
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight break-words text-foreground">{title}</h1>
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {actions}
        </div>
      </header>
      {children}
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold tracking-tight text-foreground">{children}</h2>
      {aside && <span className="text-xs text-muted-foreground">{aside}</span>}
    </div>
  );
}
