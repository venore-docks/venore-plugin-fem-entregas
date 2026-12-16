import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { cn } from "@venore/plugin-sdk/ui";
import type { CheckStatus, DeliveryStatus, Quality, SurveyTally, TicketStatus, TicketView } from "../../contracts/types";
import { resultsHref } from "../../shared/links";
import { CHECK_LABEL, STATUS_LABEL, qualityWord } from "../../shared/rules/delivery";
import { TICKET_LABEL, isTicketOpen, sortTickets } from "../../shared/rules/ticket";
import { formatScore, plural } from "../../shared/rules/text";

// Peças de tela comuns (servidor). Seguem a regra de design do core: lista num cartão só com divisórias, selo neutro
// com bolinha, cor forte só para o que pede ação.

export const LIST_CLASS = "divide-y overflow-hidden rounded-lg border bg-card";
export const ROW_CLASS = "flex min-h-14 items-center gap-3 px-4 py-3";
export const ROW_LINK_CLASS = `group ${ROW_CLASS} transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none`;
export const EMPTY_CLASS = "rounded-lg border border-dashed p-4 text-sm text-muted-foreground";
const BADGE_CLASS = "inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs whitespace-nowrap text-foreground";

type Tone = "success" | "warning" | "danger" | "muted";

const DOT: Record<Tone, string> = { success: "bg-success", warning: "bg-warning", danger: "bg-destructive", muted: "bg-muted-foreground/50" };

// Cor de cada situação: só a bolinha. Verde = feito; amarelo = pede olhar; vermelho = contestado; o resto é neutro.
const STATUS_TONE: Record<DeliveryStatus, Tone> = { delivered: "success", in_progress: "muted", not_started: "muted", not_reported: "warning", not_applicable: "muted" };
const CHECK_TONE: Record<CheckStatus, Tone> = { confirmed: "success", with_issues: "warning", not_delivered: "danger", not_found: "danger", waiting: "muted", unvalidated: "muted" };
const TICKET_TONE: Record<TicketStatus, Tone> = { open: "warning", in_progress: "warning", waiting: "warning", resolved: "success", cancelled: "muted" };

function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={BADGE_CLASS}>
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOT[tone])} />
      {children}
    </span>
  );
}

/** Situação do fornecedor (o que ele diz). `prefix` = de quem é a situação, quando a coluna não diz. */
export function StatusBadge({ status, prefix }: { status: DeliveryStatus; prefix?: string }) {
  return (
    <Badge tone={STATUS_TONE[status]}>
      {prefix && `${prefix}: `}
      {STATUS_LABEL[status]}
    </Badge>
  );
}

/** Situação da instituição (o que ela confirmou). */
export function CheckBadge({ check, prefix }: { check: CheckStatus; prefix?: string }) {
  return (
    <Badge tone={CHECK_TONE[check]}>
      {prefix && `${prefix}: `}
      {CHECK_LABEL[check]}
    </Badge>
  );
}

/**
 * Os protocolos da entrega no sistema do fornecedor, com link quando há endereço configurado. O que pede
 * acompanhamento vem primeiro e mostra a situação por extenso; o encerrado fica só com o número e a bolinha (a
 * situação vai para leitor de tela e para o `title`), para uma entrega com muitos protocolos não virar uma coluna.
 */
export function TicketList({ tickets, label }: { tickets: TicketView[]; label: string }) {
  if (tickets.length === 0) return null;
  return (
    <ul aria-label={`${label}s`} className="flex flex-wrap gap-1.5">
      {sortTickets(tickets).map((ticket) => {
        const open = isTicketOpen(ticket.status);
        const content = (
          <>
            <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOT[TICKET_TONE[ticket.status]])} />
            <span className="tabular-nums">{ticket.number}</span>
            {open ? <span className="text-muted-foreground">· {TICKET_LABEL[ticket.status]}</span> : <span className="sr-only">{TICKET_LABEL[ticket.status]}</span>}
          </>
        );
        return (
          <li key={ticket.number} title={`${label} ${ticket.number} · ${TICKET_LABEL[ticket.status]}`}>
            {ticket.url ? (
              <a href={ticket.url} target="_blank" rel="noopener noreferrer" className={cn(BADGE_CLASS, "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}>
                {content}
                <ExternalLink aria-hidden className="size-3 text-muted-foreground" />
                <span className="sr-only">(abre em outra aba)</span>
              </a>
            ) : (
              <span className={BADGE_CLASS}>{content}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Mini-gráfico das notas de 1 a 10 (barra mais alta = nota mais dada). Decorativo: os números estão ao lado. */
export function ScoreSparkline({ distribution }: { distribution: number[] }) {
  const top = Math.max(1, ...distribution);
  return (
    <span aria-hidden className="flex h-7 items-end gap-0.5">
      {distribution.map((count, index) => (
        <span key={index} className={cn("w-1.5 rounded-t-sm", count === 0 ? "bg-border" : "bg-muted-foreground/60")} style={{ height: count === 0 ? 2 : `${Math.max(12, (count / top) * 100)}%` }} />
      ))}
    </span>
  );
}

/** O detalhe do totalizador: notas de 10 a 1, o resultado de cada pesquisa e os textos (sem nome). */
export function TallyDetail({ tally }: { tally: SurveyTally }) {
  const top = Math.max(1, ...tally.distribution);
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1fr_1.3fr]">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Notas ({tally.scores})</h3>
        {tally.scores === 0 ? (
          <p className="text-sm text-muted-foreground">Só textos, sem nota.</p>
        ) : (
          <ul className="space-y-1">
            {[...tally.distribution].reverse().map((count, index) => {
              const score = tally.distribution.length - index;
              return (
                <li key={score} className="grid grid-cols-[1.5rem_1fr_1.5rem] items-center gap-2 text-xs text-muted-foreground tabular-nums">
                  <span>{score}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-muted-foreground/70" style={{ width: `${(count / top) * 100}%` }} />
                  </span>
                  <span className="text-right">{count}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Por pesquisa</h3>
        <ul className="divide-y overflow-hidden rounded-md border bg-card">
          {tally.bySurvey.map((survey) => (
            <li key={survey.token}>
              <Link href={resultsHref(survey.token)} className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm hover:bg-muted">
                <span className="min-w-0 truncate text-foreground">{survey.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {survey.average === null ? "sem nota" : formatScore(survey.average)} · {plural(survey.scores, "nota", "notas")} · {plural(survey.texts, "texto", "textos")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Textos ({tally.texts})</h3>
        {tally.comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguém escreveu sobre este recurso.</p>
        ) : (
          <ul className="max-h-80 space-y-2 overflow-y-auto border-l-2 pl-3 text-sm text-muted-foreground">
            {tally.comments.map((comment, index) => (
              <li key={index} className="break-words whitespace-pre-line">
                {comment}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Selo neutro com bolinha, para a situação de uma pesquisa. */
export function DotBadge({ tone, children }: { tone: "success" | "warning" | "muted"; children: React.ReactNode }) {
  return <Badge tone={tone}>{children}</Badge>;
}

/** A nota de um recurso: "4,2 · Boa" e quantas respostas. Sem nota, diz que falta avaliar. */
export function QualityText({ quality }: { quality: Quality }) {
  if (!quality) return <span className="text-xs text-muted-foreground">Sem avaliação</span>;
  return (
    <span className="text-right text-xs text-muted-foreground">
      <span className="block text-sm font-medium text-foreground tabular-nums">
        {formatScore(quality.average)} <span className="font-normal text-muted-foreground">de 10 · {qualityWord(quality.average)}</span>
      </span>
      {plural(quality.responses, "nota", "notas")}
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
