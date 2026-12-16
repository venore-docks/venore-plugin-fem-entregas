import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { Button } from "@venore/plugin-sdk/ui";
import type { SurveyResultItem, SurveyResults, SurveySummary } from "../../contracts/types";
import { getSurveyFormHandler } from "../../features/answer-survey/handler";
import { getSurveyResultsHandler } from "../../features/get-survey-results/handler";
import { listSurveysHandler } from "../../features/manage-surveys/handler";
import { formatDay, todayIso } from "../../shared/dates";
import { isEditing } from "../../shared/edit-mode";
import { HOME, SURVEYS, resultsHref, surveyHref } from "../../shared/links";
import { getSiteOrigin } from "../../shared/origin";
import { withinDeadline } from "../../shared/rules/survey";
import { formatScore, plural } from "../../shared/rules/text";
import { CopyLink } from "../ui/copy-link";
import { CopyLinkButton } from "../ui/copy-link-button";
import { EditModeSwitch } from "../ui/edit-mode-switch";
import { NewSurveyDialog } from "../ui/new-survey-dialog";
import { SurveyControls } from "../ui/survey-controls";
import { SurveyFormView } from "../ui/survey-form";
import { Alerts, Comments, EvidenceBars, EvidenceColumns, TicketLine } from "../views/evidence";
import { CheckBadge, DotBadge, Frame, Notice, ROW_LINK_CLASS, SectionTitle, StatusBadge } from "../views/shared";
import { NO_ACCESS, Problem, enter } from "./gate";

// As telas da pesquisa de recursos: a lista (quem gerencia monta as pesquisas), o link para responder (qualquer pessoa
// logada) e o resultado por recurso.

/** Aberta, com o prazo vencido ou encerrada à mão. */
function surveyState(survey: { open: boolean; dueDate: string | null }): { label: string; tone: "success" | "warning" | "muted" } {
  if (!survey.open) return { label: "Encerrada", tone: "muted" };
  if (!withinDeadline(survey.dueDate, todayIso())) return { label: "Prazo encerrado", tone: "muted" };
  return { label: "Aberta", tone: "success" };
}

function respondedText(count: number): string {
  return count === 0 ? "ninguém respondeu ainda" : plural(count, "pessoa respondeu", "pessoas responderam");
}

export async function SurveysPage() {
  const access = await enter(SURVEYS);
  const { capabilities } = access;
  const back = { href: HOME, label: "Entregas" };
  if (!capabilities.view) {
    return (
      <Frame title="Pesquisas de recursos" back={back}>
        <Problem message={NO_ACCESS} />
      </Frame>
    );
  }
  const editing = await isEditing(capabilities.manage);
  const result = await listSurveysHandler();
  const data = result.success ? result.data : null;
  const area = data ? data.surveys.filter((survey) => !survey.own) : [];
  const own = data ? data.surveys.filter((survey) => survey.own) : [];
  const investigated = new Set(area.flatMap((survey) => survey.itemTitles)).size;
  const origin = await getSiteOrigin();

  return (
    <Frame
      title="Pesquisas de recursos"
      subtitle="Monte uma pesquisa para cada grupo de pessoas que usa um conjunto de recursos. O mesmo recurso pode estar em várias pesquisas; o painel soma todas. Só responde quem entra com a conta do portal."
      back={back}
      actions={
        capabilities.manage && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <EditModeSwitch on={editing} />
            {editing && data && <NewSurveyDialog data={data} />}
          </div>
        )
      }
    >
      {!result.success && <Problem message={result.error.message} />}
      {data && data.surveys.length === 0 && (
        <Problem
          message={
            data.candidates.length === 0
              ? "Nenhuma pesquisa ainda. Cadastre os recursos no painel primeiro."
              : capabilities.manage
                ? "Nenhuma pesquisa ainda. Ligue o modo de edição e use “Nova pesquisa”."
                : "Nenhuma pesquisa ainda."
          }
        />
      )}
      {area.length > 0 && (
        <section className="space-y-3">
          <SectionTitle aside={`${plural(area.length, "pesquisa", "pesquisas")} · ${plural(investigated, "recurso investigado", "recursos investigados")}`}>Por grupo de pessoas</SectionTitle>
          <div className="grid gap-4 md:grid-cols-2">
            {area.map((survey) => (
              <SurveyCard key={survey.id} survey={survey} url={`${origin}${surveyHref(survey.token)}`} />
            ))}
          </div>
        </section>
      )}
      {own.length > 0 && (
        <details className="group rounded-lg border bg-card">
          <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm text-foreground select-none">
            <span>
              <span className="font-medium">Pesquisas automáticas de cada recurso</span>{" "}
              <span className="text-muted-foreground">(criadas quando a instituição confirma) · {own.length}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
          </summary>
          <ul className="divide-y border-t">
            {own.map((survey) => {
              const state = surveyState(survey);
              return (
                <li key={survey.id}>
                  <Link href={resultsHref(survey.token)} className={ROW_LINK_CLASS}>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block truncate text-sm font-medium text-foreground">{survey.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {respondedText(survey.respondents)} · criada em {formatDay(todayIso(new Date(survey.createdAt)))}
                      </span>
                    </span>
                    {survey.published && <DotBadge tone="success">Resultado publicado</DotBadge>}
                    <DotBadge tone={state.tone}>{state.label}</DotBadge>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </Frame>
  );
}

const CHIPS_SHOWN = 6;

function SurveyCard({ survey, url }: { survey: SurveySummary; url: string }) {
  const state = surveyState(survey);
  const extra = survey.itemTitles.length - CHIPS_SHOWN;
  return (
    <article className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-base font-semibold break-words text-foreground">
            <Link href={resultsHref(survey.token)} className="hover:underline hover:underline-offset-2">
              {survey.title}
            </Link>
          </h3>
          {survey.audience && <p className="text-xs text-muted-foreground">{survey.audience}</p>}
        </div>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <DotBadge tone={state.tone}>{state.label}</DotBadge>
          {survey.published && <DotBadge tone="success">Resultado publicado</DotBadge>}
        </span>
      </header>
      <ul className="flex flex-wrap gap-1.5" aria-label="Recursos da pesquisa">
        {survey.itemTitles.slice(0, CHIPS_SHOWN).map((title, index) => (
          <li key={`${title}-${index}`} className="max-w-full truncate rounded-full bg-muted px-2.5 py-0.5 text-xs text-foreground">
            {title}
          </li>
        ))}
        {extra > 0 && <li className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">+{extra}</li>}
      </ul>
      <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
        <span>{respondedText(survey.respondents)}</span>
        <span>{survey.dueDate ? `até ${formatDay(survey.dueDate)}` : "sem prazo"}</span>
      </p>
      <footer className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
        <Link href={resultsHref(survey.token)} className="text-sm font-medium text-foreground hover:underline hover:underline-offset-2">
          Ver resultado →
        </Link>
        {state.tone === "success" && <CopyLinkButton url={url} label={survey.title} />}
      </footer>
    </article>
  );
}

/** O link que vai para quem responde. Abre para qualquer pessoa logada. */
export async function SurveyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const access = await enter(surveyHref(token));
  const result = await getSurveyFormHandler(token);
  if (!result.success) notFound();
  const form = result.data;
  const seesResults = form.published || access.capabilities.view;

  return (
    <Frame
      title={form.title}
      subtitle={<>Você responde como {access.viewer.name}. Se outras pessoas da sua área usam esses recursos, repasse o link: cada uma responde com a própria conta.</>}
      width="wide"
      back={access.capabilities.view ? { href: SURVEYS, label: "Pesquisas" } : undefined}
      actions={
        seesResults && (
          <Button variant="outline" asChild>
            <Link href={resultsHref(form.token)}>Ver resultado</Link>
          </Button>
        )
      }
    >
      {form.items.length === 0 ? (
        <Problem message="Esta pesquisa não tem recursos para avaliar." />
      ) : form.open ? (
        <SurveyFormView form={form} />
      ) : (
        <Notice>
          {form.closedReason}
          {form.answered ? " Suas respostas foram registradas." : ""}
        </Notice>
      )}
    </Frame>
  );
}

// ---- resultado

type Kpi = { label: string; value: string; hint: string; alert?: boolean };

function kpisOf(data: SurveyResults): Kpi[] {
  const withAvailability = data.items.filter((item) => item.evidence.available.yes + item.evidence.available.no + item.evidence.available.unsure > 0);
  const majorityYes = withAvailability.filter((item) => {
    const { yes, no, unsure } = item.evidence.available;
    return yes * 2 > yes + no + unsure;
  }).length;
  const divergent = data.items.filter((item) => item.alerts.some((alert) => alert.kind === "divergent")).length;
  const scores = data.items.reduce((sum, item) => sum + item.evidence.scores, 0);
  const total = data.items.reduce((sum, item) => sum + (item.evidence.average ?? 0) * item.evidence.scores, 0);
  return [
    { label: "Responderam", value: String(data.respondents), hint: data.respondents === 1 ? "pessoa" : "pessoas" },
    {
      label: "Disponível segundo quem usa",
      value: withAvailability.length === 0 ? "—" : `${majorityYes} de ${withAvailability.length}`,
      hint: withAvailability.length === 0 ? "ninguém respondeu ainda" : "recursos com maioria “Sim”",
    },
    { label: `Divergência com o ${data.labels.vendor}`, value: String(divergent), hint: "diz entregue, quem usa diz que não", alert: divergent > 0 },
    { label: "Nota média", value: scores === 0 ? "—" : formatScore(Math.round((total / scores) * 10) / 10), hint: scores === 0 ? "ninguém deu nota ainda" : `de quem usa · ${plural(scores, "nota", "notas")}` },
  ];
}

export async function SurveyResultsPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const access = await enter(resultsHref(token));
  const { capabilities } = access;
  const result = await getSurveyResultsHandler(token);
  if (!result.success) {
    if (result.error.code !== "NOT_PUBLISHED") notFound();
    return (
      <Frame title="Resultado da pesquisa" width="medium" back={{ href: surveyHref(token), label: "Pesquisa" }}>
        <Problem message={result.error.message} />
      </Frame>
    );
  }
  const data = result.data;
  const editing = await isEditing(capabilities.manage);
  const url = `${await getSiteOrigin()}${surveyHref(data.token)}`;
  const state = surveyState(data);
  const deadline = data.dueDate ? (state.label === "Aberta" ? `Aberta até ${formatDay(data.dueDate)}` : `Prazo até ${formatDay(data.dueDate)}`) : null;

  return (
    <Frame
      title={data.title}
      subtitle={[data.audience, deadline, respondedText(data.respondents)].filter(Boolean).join(" · ")}
      back={capabilities.view ? { href: SURVEYS, label: "Pesquisas" } : { href: surveyHref(data.token), label: "Pesquisa" }}
      actions={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {capabilities.manage && <EditModeSwitch on={editing} />}
          {data.published && <DotBadge tone="success">Resultado publicado</DotBadge>}
          <DotBadge tone={state.tone}>{state.label}</DotBadge>
        </div>
      }
    >
      {capabilities.view && (
        <section className="space-y-3">
          <SectionTitle>Link para responder</SectionTitle>
          <p className="text-sm text-muted-foreground">Envie a quem vai responder. A pessoa responde sozinha ou repassa para a equipe; quem abrir precisa entrar com a conta do portal.</p>
          <CopyLink url={url} />
          {editing && <SurveyControls surveyId={data.id} open={data.open} published={data.published} own={data.own} />}
        </section>
      )}

      <dl className="grid grid-cols-2 overflow-hidden rounded-lg border bg-card md:grid-cols-4">
        {kpisOf(data).map((kpi) => (
          <div key={kpi.label} className="space-y-0.5 border-b border-r p-4 last:border-r-0 md:border-b-0 [&:nth-child(2)]:border-r-0 md:[&:nth-child(2)]:border-r">
            <dt className="text-xs text-muted-foreground">{kpi.label}</dt>
            <dd className={kpi.alert ? "text-2xl font-semibold text-destructive tabular-nums" : "text-2xl font-semibold text-foreground tabular-nums"}>{kpi.value}</dd>
            <dd className="text-xs text-muted-foreground">{kpi.hint}</dd>
          </div>
        ))}
      </dl>

      <section className="space-y-3">
        <SectionTitle aside="Ao lado do que o fornecedor e a instituição registraram">Por recurso</SectionTitle>
        <div className="space-y-4">
          {data.items.map((item) => (
            <ResourceResult key={item.deliveryId} item={item} labels={data.labels} />
          ))}
        </div>
      </section>
    </Frame>
  );
}

function ResourceResult({ item, labels }: { item: SurveyResultItem; labels: SurveyResults["labels"] }) {
  const { evidence } = item;
  return (
    <article className="space-y-4 rounded-lg border bg-card p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-muted-foreground">{item.groupName}</p>
          <h3 className="text-base font-semibold break-words text-foreground">{item.title}</h3>
          {item.description && <p className="max-w-prose text-sm break-words text-muted-foreground">{item.description}</p>}
        </div>
        <span className="flex flex-wrap gap-1.5">
          <StatusBadge status={item.status} prefix={labels.vendor} />
          <CheckBadge check={item.check} prefix={labels.client} />
        </span>
      </header>
      {evidence.responses === 0 ? (
        <p className="text-sm text-muted-foreground">Ninguém respondeu sobre este recurso ainda.</p>
      ) : (
        <>
          <Alerts alerts={item.alerts} labels={labels} />
          <EvidenceBars evidence={evidence} />
          <div className="border-t pt-4">
            <EvidenceColumns evidence={evidence} />
          </div>
          <TicketLine evidence={evidence} labels={labels} />
          <Comments comments={evidence.comments} />
        </>
      )}
    </article>
  );
}
