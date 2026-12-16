import { cn } from "@venore/plugin-sdk/ui";
import type { Labels, ResourceEvidence, ResultAlert } from "../../contracts/types";
import { qualityWord } from "../../shared/rules/delivery";
import { ALTERNATIVE_LABEL, REASON_LABEL, isResourceReason } from "../../shared/rules/survey";
import { formatScore, plural } from "../../shared/rules/text";
import { ScoreSparkline } from "./shared";

// O que as respostas dizem de um recurso (servidor): barras de disponível / atende / uso, motivos, alternativas, nota,
// a linha do protocolo e os textos sem nome. Usado no resultado de cada pesquisa e nos detalhes do painel.

type Part = { label: string; count: number; tone: "ok" | "mid" | "bad" | "na" };
const PART_CLASS: Record<Part["tone"], string> = { ok: "bg-success", mid: "bg-warning", bad: "bg-destructive", na: "bg-muted-foreground/35" };

function responded(count: number): string {
  return count === 1 ? "1 respondeu" : `${count} responderam`;
}

/** Barra empilhada. Mostra quantos responderam para 1 resposta não parecer 100%. */
function Stack({ title, parts, aside }: { title: string; parts: Part[]; aside?: string }) {
  const total = parts.reduce((sum, part) => sum + part.count, 0);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-medium text-foreground">{title}</span>
        <span className="text-xs text-muted-foreground">{aside ?? responded(total)}</span>
      </div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={total === 0 ? `${title}: ninguém chegou a esta pergunta` : `${title}: ${parts.map((part) => `${part.label} ${part.count}`).join(", ")}`}>
        {total > 0 && parts.map((part) => (part.count > 0 ? <span key={part.label} className={PART_CLASS[part.tone]} style={{ width: `${(part.count / total) * 100}%` }} /> : null))}
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        {total === 0 ? (
          "Ninguém chegou a esta pergunta"
        ) : (
          parts.map((part) => (
            <span key={part.label} className="inline-flex items-center gap-1 tabular-nums">
              <span aria-hidden className={cn("size-2 rounded-sm", PART_CLASS[part.tone])} />
              {part.label} {part.count}
            </span>
          ))
        )}
      </p>
    </div>
  );
}

export function EvidenceBars({ evidence }: { evidence: ResourceEvidence }) {
  const answered = evidence.responses - evidence.unknown;
  const { available, fits, usage } = evidence;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Stack
        title="Disponível para uso"
        aside={`${responded(available.yes + available.no + available.unsure)}${evidence.unknown > 0 ? ` · ${evidence.unknown} não ${evidence.unknown === 1 ? "conhece" : "conhecem"}` : ""}`}
        parts={[
          { label: "Sim", count: available.yes, tone: "ok" },
          { label: "Não", count: available.no, tone: "bad" },
          { label: "Não sei", count: available.unsure, tone: "na" },
        ]}
      />
      <Stack
        title="Atende à finalidade"
        parts={[
          { label: "Sim", count: fits.yes, tone: "ok" },
          { label: "Em parte", count: fits.partial, tone: "mid" },
          { label: "Não", count: fits.no, tone: "bad" },
        ]}
      />
      <Stack
        title="Uso hoje"
        parts={[
          { label: "Usa", count: usage.yes, tone: "ok" },
          { label: "Pretende", count: usage.planned, tone: "mid" },
          { label: "Não pretende", count: usage.no, tone: "bad" },
        ]}
      />
      {answered === 0 && evidence.responses > 0 && <p className="text-xs text-muted-foreground md:col-span-3">Só respostas antigas (nota e texto) ou de quem não conhece o recurso.</p>}
    </div>
  );
}

function Ranked({ rows, empty }: { rows: { label: string; count: number; tag?: string }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-xs text-muted-foreground">{empty}</p>;
  const top = Math.max(...rows.map((row) => row.count));
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.label} className="space-y-1">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 text-foreground">
              {row.label}
              {row.tag && <span className="ms-1.5 rounded-full border px-1.5 py-px text-[10px] text-muted-foreground">{row.tag}</span>}
            </span>
            <span className="font-medium text-foreground tabular-nums">{row.count}</span>
          </div>
          <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-muted-foreground/60" style={{ width: `${(row.count / top) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Others({ texts }: { texts: string[] }) {
  if (texts.length === 0) return null;
  return (
    <ul className="space-y-0.5 border-l-2 pl-2 text-xs text-muted-foreground">
      {texts.map((text, index) => (
        <li key={index} className="break-words">
          “{text}”
        </li>
      ))}
    </ul>
  );
}

export function EvidenceColumns({ evidence }: { evidence: ResourceEvidence }) {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <section className="space-y-2">
        <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Por que não usam</h4>
        <Ranked rows={evidence.reasons.map((reason) => ({ label: REASON_LABEL[reason.code], count: reason.count, tag: isResourceReason(reason.code) ? "recurso" : "implantação" }))} empty="Nenhum motivo apontado." />
        <Others texts={evidence.reasonOthers} />
      </section>
      <section className="space-y-2">
        <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Como fazem sem ele</h4>
        <Ranked rows={evidence.alternatives.map((alternative) => ({ label: ALTERNATIVE_LABEL[alternative.code], count: alternative.count }))} empty="Ninguém precisou de alternativa." />
        <Others texts={evidence.alternativeOthers} />
      </section>
      <section className="space-y-2">
        <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Nota de quem usa</h4>
        {evidence.average === null ? (
          <p className="text-xs text-muted-foreground">Ninguém deu nota ainda.</p>
        ) : (
          <div className="flex items-end justify-between gap-3">
            <p className="text-2xl font-semibold text-foreground tabular-nums">
              {formatScore(evidence.average)}
              <span className="ms-1 text-sm font-normal text-muted-foreground">
                de 10 · {qualityWord(evidence.average)} · {plural(evidence.scores, "nota", "notas")}
              </span>
            </p>
            <ScoreSparkline distribution={evidence.distribution} />
          </div>
        )}
      </section>
    </div>
  );
}

/** Entre quem apontou problema no recurso: quantos dizem que já há protocolo no sistema do fornecedor, e os números citados. */
export function TicketLine({ evidence, labels }: { evidence: ResourceEvidence; labels: Labels }) {
  const { yes, no, unsure, numbers } = evidence.ticket;
  const total = yes + no + unsure;
  if (total === 0 && numbers.length === 0) return null;
  const ticketWord = labels.ticket.toLowerCase();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-muted/50 px-3 py-2 text-sm">
      <span className="font-medium text-foreground">
        {labels.ticket} no {labels.vendor}
      </span>
      <span className="text-muted-foreground">
        {total} {total === 1 ? "apontou" : "apontaram"} problema: {yes} {yes === 1 ? "diz" : "dizem"} que já foi aberto, {no} que não
        {unsure > 0 ? `, ${unsure} não ${unsure === 1 ? "sabe" : "sabem"}` : ""}
      </span>
      {no > yes && (
        <span className="inline-flex items-center gap-1.5 text-foreground">
          <span aria-hidden className="size-1.5 rounded-full bg-warning" />
          a maioria diz que não há {ticketWord}: sem registro no {labels.vendor}, a cobrança fica sem base
        </span>
      )}
      {numbers.length > 0 && (
        <span className="flex flex-wrap gap-1.5" aria-label={`Números de ${ticketWord} citados`}>
          {numbers.map((number) => (
            <span key={number} title={`Já incluído nos ${ticketWord}s do recurso`} className="rounded-full border bg-background px-2 py-px text-xs text-foreground tabular-nums">
              {number}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

export function Comments({ comments }: { comments: string[] }) {
  if (comments.length === 0) return <p className="text-xs text-muted-foreground">Ninguém deixou comentário.</p>;
  return (
    <details className="group">
      <summary className="cursor-pointer text-sm text-muted-foreground select-none hover:text-foreground">
        {plural(comments.length, "comentário", "comentários")} <span className="text-xs">(sem o nome de quem escreveu)</span>
      </summary>
      <ul className="mt-2 max-h-96 space-y-2 overflow-y-auto">
        {comments.map((comment, index) => (
          <li key={index} className="rounded-md border-l-2 bg-muted/30 py-1.5 pl-3 text-sm break-words whitespace-pre-line text-foreground">
            “{comment}”
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Os avisos de um recurso: vermelho só para a divergência com o fornecedor; o resto pede olhar. */
export function Alerts({ alerts, labels }: { alerts: ResultAlert[]; labels: Labels }) {
  if (alerts.length === 0) return null;
  return (
    <ul className="space-y-1.5">
      {alerts.map((alert) => (
        <li
          key={alert.kind}
          className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-sm text-foreground", alert.kind === "divergent" ? "border-destructive/40 bg-destructive/5" : "border-warning-border bg-warning-soft")}
        >
          <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", alert.kind === "divergent" ? "bg-destructive" : "bg-warning")} />
          <span>{alertText(alert, labels)}</span>
        </li>
      ))}
    </ul>
  );
}

function alertText(alert: ResultAlert, labels: Labels): React.ReactNode {
  switch (alert.kind) {
    case "divergent":
      return (
        <>
          <b>Divergência:</b> o {labels.vendor} marcou como entregue, mas {alert.no} de {alert.answered} {alert.answered === 1 ? "pessoa diz" : "pessoas dizem"} que o recurso não está disponível.
        </>
      );
    case "partial":
      return (
        <>
          <b>Em parte:</b> {alert.notFully} de {alert.answered} {alert.notFully === 1 ? "diz" : "dizem"} que atende só em parte ou não atende.
        </>
      );
    case "unknown":
      return (
        <>
          <b>Pouco conhecido:</b> {alert.unknown} de {alert.responses} marcaram que não conhecem. Antes de cobrar o fornecedor, vale divulgar e treinar.
        </>
      );
  }
}
