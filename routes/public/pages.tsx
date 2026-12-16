import Link from "next/link";
import { Button, cn } from "@venore/plugin-sdk/ui";
import type { DeliveryView, Labels, PanelData, PanelFilter, PanelScope, PanelSummary } from "../../contracts/types";
import { getPanelHandler } from "../../features/get-panel/handler";
import { EvidenceBars, TicketLine } from "../views/evidence";
import { NO_ACCESS, Problem, enter } from "./gate";
import { isEditing } from "../../shared/edit-mode";
import { formatDay } from "../../shared/dates";
import { HOME, SURVEYS, panelHref, resultsHref, surveyHref } from "../../shared/links";
import { getSiteOrigin } from "../../shared/origin";
import { FILTERS, SCOPES, isAccepted, matchesFilter, matchesScope, needsAttention, parseFilter, parseScope, qualityWord, summarize, timingText } from "../../shared/rules/delivery";
import { isTicketOpen } from "../../shared/rules/ticket";
import { formatScore, plural } from "../../shared/rules/text";
import { DeliveryDialog } from "../ui/delivery-dialog";
import { CopyLinkButton } from "../ui/copy-link-button";
import { EditModeSwitch } from "../ui/edit-mode-switch";
import { ExpandToggle, ExpandableRow } from "../ui/expandable-row";
import { ImportDialog } from "../ui/import-dialog";
import { CheckBadge, Frame, Notice, ScoreSparkline, SectionTitle, StatusBadge, TallyDetail, TicketList } from "../views/shared";

// Telas dentro da casca do portal. Rota pública de plugin não tem login automático: cada página confere a sessão.
// O painel e a lista de pesquisas pedem permissão; o link da pesquisa abre para qualquer pessoa logada.

// ---- painel

type SummaryCell = { label: string; value: string; hint: string; alert?: boolean; href?: string };

function Summary({ summary, labels, scope }: { summary: PanelSummary; labels: Labels; scope: PanelScope }) {
  const share = (count: number) => (summary.applicable > 0 ? `${Math.round((count / summary.applicable) * 100)}% do previsto` : "Nada cadastrado");
  const cells: SummaryCell[] = [
    { label: `${labels.vendor} diz que entregou`, value: `${summary.claimed} de ${summary.applicable}`, hint: share(summary.claimed) },
    {
      label: `${labels.client} confirmou`,
      value: `${summary.accepted} de ${summary.applicable}`,
      hint: summary.toValidate > 0 ? `${summary.toValidate} a validar` : share(summary.accepted),
      href: panelHref(summary.toValidate > 0 ? "to_validate" : "accepted", scope),
    },
    {
      label: "Divergências",
      value: String(summary.divergent),
      hint: `${labels.vendor} diz entregue, ${labels.client} contesta`,
      alert: summary.divergent > 0,
      href: summary.divergent > 0 ? panelHref("divergent", scope) : undefined,
    },
    {
      label: "Atrasadas",
      value: String(summary.overdue),
      hint: summary.deliveredLate > 0 ? `e ${plural(summary.deliveredLate, "confirmada", "confirmadas")} com atraso` : `Fora do prazo e sem confirmação ${labels.client}`,
      alert: summary.overdue > 0,
      href: summary.overdue > 0 ? panelHref("overdue", scope) : undefined,
    },
    {
      label: "Qualidade",
      value: summary.average === null ? "—" : `${formatScore(summary.average)} de 10`,
      hint: summary.average === null ? "Nenhum recurso avaliado" : `${qualityWord(summary.average)} · ${summary.rated} de ${summary.applicable} avaliados`,
    },
  ];
  return (
    <dl className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-lg border bg-card lg:grid-cols-5 lg:divide-y-0">
      {cells.map((cell) => {
        const body = (
          <>
            <dt className="text-xs text-muted-foreground">{cell.label}</dt>
            <dd className={cn("text-xl font-semibold tracking-tight tabular-nums", cell.alert ? "text-destructive" : "text-foreground")}>{cell.value}</dd>
            <dd className="text-xs text-muted-foreground">{cell.hint}</dd>
          </>
        );
        return cell.href ? (
          <Link key={cell.label} href={cell.href} className="block space-y-1 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted focus-visible:outline-none">
            {body}
          </Link>
        ) : (
          <div key={cell.label} className="space-y-1 px-4 py-3">
            {body}
          </div>
        );
      })}
    </dl>
  );
}

function filterLabel(filter: PanelFilter, labels: Labels): string {
  switch (filter) {
    case "divergent":
      return "Divergências";
    case "to_validate":
      return "A validar";
    case "accepted":
      return `Confirmadas ${labels.client}`;
    case "in_progress":
      return "Em andamento";
    case "overdue":
      return "Atrasadas";
    case "unrated":
      return "Sem avaliação";
    default:
      return "Todas";
  }
}

const SCOPE_LABEL: Record<PanelScope, string> = { all: "Tudo", contract: "Em contrato", extra: "Fora do contrato" };

/** Abas de situação (contam dentro do recorte escolhido) e, ao lado, o recorte pelo contrato (conta dentro da aba). */
function PanelNav({ filter, scope, all, labels }: { filter: PanelFilter; scope: PanelScope; all: DeliveryView[]; labels: Labels }) {
  const inScope = all.filter((delivery) => matchesScope(delivery, scope));
  const inFilter = all.filter((delivery) => matchesFilter(delivery, filter));
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b">
      <nav aria-label="Filtrar recursos" className="flex min-w-0 gap-5 overflow-x-auto">
        {FILTERS.map((current) => {
          const count = inScope.filter((delivery) => matchesFilter(delivery, current)).length;
          const active = current === filter;
          // Contador só chama atenção no que pede ação de quem olha (divergência); o resto é volume.
          const pending = current === "divergent" && count > 0;
          return (
            <Link
              key={current}
              href={panelHref(current, scope)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "pb-2 text-sm whitespace-nowrap",
                active ? "font-medium text-foreground shadow-[inset_0_-2px_0_var(--color-primary)]" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {filterLabel(current, labels)} <span className={cn("text-xs tabular-nums", pending ? "text-warning" : "text-muted-foreground")}>{count}</span>
            </Link>
          );
        })}
      </nav>
      <nav aria-label="Recorte pelo contrato" className="flex shrink-0 items-center gap-3 pb-2 text-xs">
        {SCOPES.map((current) => (
          <Link
            key={current}
            href={panelHref(filter, current)}
            aria-current={current === scope ? "page" : undefined}
            className={current === scope ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"}
          >
            {SCOPE_LABEL[current]} <span className="text-muted-foreground tabular-nums">{inFilter.filter((delivery) => matchesScope(delivery, current)).length}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

// Colunas da lista: entrega, situação do fornecedor, situação da instituição, pesquisa e (editando) o botão.
const COLUMNS = "sm:grid sm:grid-cols-[minmax(0,1fr)_8.5rem_9.5rem_8rem] sm:gap-4";
const COLUMNS_EDITING = "sm:grid sm:grid-cols-[minmax(0,1fr)_8.5rem_9.5rem_8rem_3.5rem] sm:gap-4";

function CellLabel({ children }: { children: React.ReactNode }) {
  return <span className="mb-1 block text-xs text-muted-foreground sm:sr-only">{children}</span>;
}

function OwnSurveyLink({ delivery, origin }: { delivery: DeliveryView; origin: string }) {
  const own = delivery.ownSurvey;
  if (!own) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {own.open ? (
        <CopyLinkButton url={`${origin}${surveyHref(own.token)}`} label={`Pesquisa de ${delivery.title}`} />
      ) : (
        <span className="text-xs text-muted-foreground">Pesquisa encerrada</span>
      )}
      <Link href={resultsHref(own.token)} className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">
        Resultado
      </Link>
    </div>
  );
}

/** Coluna da pesquisa: só a média e o mini-gráfico. O totalizador completo abre em "Detalhes". */
function TallyCell({ delivery, origin }: { delivery: DeliveryView; origin: string }) {
  const { tally } = delivery;
  if (!tally) {
    return (
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">{delivery.ownSurvey ? "Ninguém respondeu" : isAccepted(delivery.check) ? "Sem avaliação" : "—"}</p>
        <OwnSurveyLink delivery={delivery} origin={origin} />
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <div className="flex items-end justify-between gap-2">
        <p className="text-sm font-medium text-foreground tabular-nums">
          {tally.average === null ? "Sem nota" : formatScore(tally.average)}
          {tally.average !== null && <span className="text-xs font-normal text-muted-foreground"> · {qualityWord(tally.average)}</span>}
        </p>
        {tally.scores > 0 && <ScoreSparkline distribution={tally.distribution} />}
      </div>
      <OwnSurveyLink delivery={delivery} origin={origin} />
    </div>
  );
}

function checkedLineOf(delivery: DeliveryView): string {
  return [delivery.checkedBy ? `por ${delivery.checkedBy}` : null, delivery.checkedOn ? `em ${formatDay(delivery.checkedOn)}` : null].filter(Boolean).join(" ");
}

function hasDetail(delivery: DeliveryView): boolean {
  return Boolean(delivery.description || delivery.notes || delivery.checkNote || checkedLineOf(delivery) || delivery.tickets.length > 0 || delivery.tally);
}

/** O que fica recolhido na linha: para que serve, observação inteira, a validação, os protocolos e a pesquisa. */
function DeliveryDetail({ delivery, labels }: { delivery: DeliveryView; labels: Labels }) {
  const checkedLine = checkedLineOf(delivery);
  const open = delivery.tickets.filter((ticket) => isTicketOpen(ticket.status)).length;
  return (
    <div className="space-y-5">
      {delivery.description && (
        <section className="space-y-1">
          <h3 className="text-sm font-semibold text-foreground">Para que serve</h3>
          <p className="max-w-prose text-sm break-words whitespace-pre-line text-muted-foreground">{delivery.description}</p>
        </section>
      )}
      {(delivery.notes || delivery.checkNote || checkedLine) && (
        <div className="grid gap-5 md:grid-cols-2">
          {delivery.notes && (
            <section className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">Observação</h3>
              <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{delivery.notes}</p>
            </section>
          )}
          {(delivery.checkNote || checkedLine) && (
            <section className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">Validação {labels.client}</h3>
              {delivery.checkNote && <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{delivery.checkNote}</p>}
              {checkedLine && <p className="text-xs text-muted-foreground">{checkedLine}</p>}
            </section>
          )}
        </div>
      )}
      {delivery.tickets.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">
            {labels.ticket}s{" "}
            <span className="text-xs font-normal text-muted-foreground tabular-nums">
              · {delivery.tickets.length}
              {open > 0 ? ` · ${open} em aberto` : " · todos encerrados"}
            </span>
          </h3>
          <TicketList tickets={delivery.tickets} label={labels.ticket} />
        </section>
      )}
      {delivery.tally && delivery.tally.evidence.responses > delivery.tally.evidence.unknown && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">O que dizem as pesquisas</h3>
          <EvidenceBars evidence={delivery.tally.evidence} />
          <TicketLine evidence={delivery.tally.evidence} labels={labels} />
        </section>
      )}
      {delivery.tally && <TallyDetail tally={delivery.tally} />}
    </div>
  );
}

function DeliveryRow({ delivery, editing, data, origin }: { delivery: DeliveryView; editing: boolean; data: PanelData; origin: string }) {
  const { labels } = data;
  const timing = timingText(delivery.timing);
  const due = delivery.dueDate ? `Prazo ${formatDay(delivery.dueDate)}` : null;
  const open = delivery.tickets.filter((ticket) => isTicketOpen(ticket.status)).length;
  const ticketWord = labels.ticket.toLowerCase();
  const expandable = hasDetail(delivery);
  const main = (
    <div className={cn("space-y-3 px-4 py-3 sm:space-y-0", editing ? COLUMNS_EDITING : COLUMNS)}>
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-medium break-words text-foreground" title={delivery.description ?? undefined}>
          {delivery.title}
        </p>
        {/* Título + uma linha de metadados (contrato, prazo/atraso). O resto abre em "Detalhes". */}
        <p className="text-xs text-muted-foreground">
          {delivery.inContract ? (delivery.contractRef ?? "Prevista em contrato") : "Fora do contrato"}
          {timing && (
            <>
              {" · "}
              <span className={needsAttention(delivery.timing) ? "font-medium text-destructive" : undefined}>{timing}</span>
            </>
          )}
          {due && ` · ${due}`}
        </p>
        {expandable && (
          // Uma linha só: quantos protocolos, o começo da observação e "Detalhes".
          <p className="flex min-w-0 items-center gap-x-1.5 text-xs text-muted-foreground">
            {delivery.tickets.length > 0 && (
              <span className="shrink-0 tabular-nums">
                {delivery.tickets.length} {delivery.tickets.length === 1 ? ticketWord : `${ticketWord}s`}
                {open > 0 && <span className="font-medium text-foreground"> · {open} em aberto</span>}
                {delivery.notes ? " ·" : ""}
              </span>
            )}
            {delivery.notes && <span className="min-w-0 truncate">{delivery.notes}</span>}
            <span className="shrink-0 ps-1">
              <ExpandToggle label="Detalhes" openLabel="Fechar" />
            </span>
          </p>
        )}
      </div>
      <div>
        <CellLabel>Situação {labels.vendor}</CellLabel>
        <StatusBadge status={delivery.status} />
        {delivery.deliveredOn && <p className="mt-1 text-xs text-muted-foreground">em {formatDay(delivery.deliveredOn)}</p>}
      </div>
      <div>
        <CellLabel>Situação {labels.client}</CellLabel>
        <CheckBadge check={delivery.check} />
        {delivery.divergent && <p className="mt-1 text-xs font-medium text-destructive">Divergente</p>}
      </div>
      <div>
        <CellLabel>Pesquisa</CellLabel>
        <TallyCell delivery={delivery} origin={origin} />
      </div>
      {editing && (
        <div className="sm:text-right">
          <DeliveryDialog delivery={delivery} groupNames={data.groupNames} labels={labels} />
        </div>
      )}
    </div>
  );
  return <li>{expandable ? <ExpandableRow main={main} detail={<DeliveryDetail delivery={delivery} labels={labels} />} /> : main}</li>;
}

function ListHead({ labels, editing }: { labels: Labels; editing: boolean }) {
  return (
    <div aria-hidden className={cn("hidden border-b bg-muted/50 px-4 py-2 text-xs text-muted-foreground", editing ? COLUMNS_EDITING : COLUMNS)}>
      <span>Recurso</span>
      <span>{labels.vendor}</span>
      <span>{labels.client}</span>
      <span>Pesquisa</span>
      {editing && <span />}
    </div>
  );
}

export async function HomePage({ searchParams }: { searchParams: Promise<{ filtro?: string; escopo?: string }> }) {
  const access = await enter(HOME);
  const { capabilities } = access;
  if (!capabilities.view) {
    return (
      <Frame title="Entregas">
        <Problem message={NO_ACCESS} />
      </Frame>
    );
  }
  // Quem só consulta nunca edita; quem gerencia edita só com o switch ligado (padrão: visualização).
  const editing = await isEditing(capabilities.manage);
  const params = await searchParams;
  const filter = parseFilter(params.filtro);
  const scope = parseScope(params.escopo);
  const result = await getPanelHandler();
  const data = result.success ? result.data : null;
  const all = data ? data.groups.flatMap((group) => group.deliveries) : [];
  const scoped = all.filter((delivery) => matchesScope(delivery, scope));
  const summary = data && scope !== "all" ? summarize(scoped) : data?.summary;
  const groups = data
    ? data.groups.map((group) => ({ ...group, shown: group.deliveries.filter((delivery) => matchesScope(delivery, scope) && matchesFilter(delivery, filter)) })).filter((group) => group.shown.length > 0)
    : [];
  const labels = data?.labels;
  const origin = await getSiteOrigin();

  return (
    <Frame
      title="Entregas"
      subtitle="Compare o que o fornecedor diz que entregou com o que foi confirmado no uso, e acompanhe prazos e qualidade."
      actions={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {capabilities.manage && <EditModeSwitch on={editing} />}
          {editing && data && <ImportDialog />}
          <Button variant="outline" asChild>
            <Link href={SURVEYS}>Pesquisas de recursos</Link>
          </Button>
          {editing && data && <DeliveryDialog groupNames={data.groupNames} labels={data.labels} />}
        </div>
      }
    >
      {!result.success && <Problem message={result.error.message} />}
      {data && all.length === 0 && (
        <Problem message={editing ? "Nenhuma entrega cadastrada. Use “Importar lista” para trazer todas de uma vez, ou “Nova entrega” para cadastrar uma a uma." : capabilities.manage ? "Nenhuma entrega cadastrada. Ligue o modo de edição para importar a lista." : "Nenhuma entrega cadastrada ainda."} />
      )}
      {data && labels && summary && all.length > 0 && (
        <>
          <Summary summary={summary} labels={labels} scope={scope} />
          {summary.divergent > 0 && filter !== "divergent" && (
            <Notice tone="warning">
              {summary.divergent === 1
                ? `Um recurso está como “Entregue” na situação ${labels.vendor} e contestado na situação ${labels.client}.`
                : `${summary.divergent} recursos estão como “Entregue” na situação ${labels.vendor} e contestados na situação ${labels.client}.`}{" "}
              <Link href={panelHref("divergent", scope)} className="font-medium underline underline-offset-2">
                Ver as divergências
              </Link>
            </Notice>
          )}
          <PanelNav filter={filter} scope={scope} all={all} labels={labels} />
          {groups.length === 0 && <Problem message="Nenhum recurso neste filtro." />}
          {groups.map((group) => {
            const applicable = group.deliveries.filter((delivery) => delivery.status !== "not_applicable" && matchesScope(delivery, scope));
            const claimed = applicable.filter((delivery) => delivery.status === "delivered").length;
            const accepted = applicable.filter((delivery) => isAccepted(delivery.check)).length;
            return (
              <section key={group.name} className="space-y-3">
                <SectionTitle aside={`${labels.vendor}: ${claimed} de ${applicable.length} entregues · ${labels.client}: ${accepted} de ${applicable.length} confirmadas`}>{group.name}</SectionTitle>
                <div className="overflow-hidden rounded-lg border bg-card">
                  <ListHead labels={labels} editing={editing} />
                  <ul className="divide-y">
                    {group.shown.map((delivery) => (
                      <DeliveryRow key={delivery.id} delivery={delivery} editing={editing} data={data} origin={origin} />
                    ))}
                  </ul>
                </div>
              </section>
            );
          })}
        </>
      )}
    </Frame>
  );
}

// ---- pesquisas
