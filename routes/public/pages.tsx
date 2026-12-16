import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { isPluginActive } from "@venore/plugin-sdk";
import { getCurrentUser } from "@venore/plugin-sdk/auth";
import { Button, cn } from "@venore/plugin-sdk/ui";
import type { DeliveryView, PanelData, PanelFilter } from "../../contracts/types";
import { getSurveyFormHandler } from "../../features/answer-survey/handler";
import { getPanelHandler } from "../../features/get-panel/handler";
import { getSurveyResultsHandler } from "../../features/get-survey-results/handler";
import { listSurveysHandler } from "../../features/manage-surveys/handler";
import { getAccess, type Access } from "../../shared/access";
import { isEditing } from "../../shared/edit-mode";
import { formatDay, todayIso } from "../../shared/dates";
import { HOME, SURVEYS, panelHref, resultsHref, surveyHref } from "../../shared/links";
import { getSiteOrigin } from "../../shared/origin";
import { matchesFilter, needsAttention, parseFilter, qualityWord, timingText } from "../../shared/rules/delivery";
import { formatScore, plural } from "../../shared/rules/text";
import { CopyLink } from "../ui/copy-link";
import { DeliveryDialog } from "../ui/delivery-dialog";
import { EditModeSwitch } from "../ui/edit-mode-switch";
import { ImportDialog } from "../ui/import-dialog";
import { NewSurveyDialog } from "../ui/new-survey-dialog";
import { SurveyControls } from "../ui/survey-controls";
import { SurveyFormView } from "../ui/survey-form";
import { DotBadge, EMPTY_CLASS, Frame, LIST_CLASS, Notice, QualityText, ROW_CLASS, ROW_LINK_CLASS, SectionTitle, StatusBadge } from "../views/shared";

// Telas dentro da casca do portal. Rota pública de plugin não tem login automático: cada página confere a sessão.
// O painel e a lista de pesquisas pedem permissão; o link da pesquisa abre para qualquer pessoa logada.

async function enter(returnPath: string): Promise<Access> {
  if (!(await isPluginActive("entregas"))) notFound();
  const user = await getCurrentUser();
  if (!user.success || !user.data) redirect(`/login?callbackUrl=${encodeURIComponent(returnPath)}`);
  const access = await getAccess();
  if (!access.success) notFound();
  return access.data;
}

function Problem({ message }: { message: string }) {
  return <p className={EMPTY_CLASS}>{message}</p>;
}

const NO_ACCESS = "Você não está na lista de quem acessa o painel de entregas. Peça a inclusão a quem administra o portal.";

// ---- painel

function Summary({ data }: { data: PanelData }) {
  const { summary } = data;
  const cells: { label: string; value: string; hint: string; alert?: boolean }[] = [
    { label: "Entregues", value: `${summary.delivered} de ${summary.applicable}`, hint: summary.applicable > 0 ? `${Math.round((summary.delivered / summary.applicable) * 100)}% do previsto` : "Nada cadastrado" },
    { label: "Em andamento", value: String(summary.inProgress), hint: `${plural(summary.pending, "pendente", "pendentes")} sem previsão` },
    { label: "Atrasadas", value: String(summary.overdue), hint: summary.deliveredLate > 0 ? `e ${plural(summary.deliveredLate, "entregue", "entregues")} com atraso` : "Fora do prazo e não entregues", alert: summary.overdue > 0 },
    {
      label: "Qualidade",
      value: summary.average === null ? "—" : `${formatScore(summary.average)} de 10`,
      hint: summary.average === null ? "Nenhuma entrega avaliada" : `${qualityWord(summary.average)} · ${summary.rated} de ${summary.delivered} avaliadas`,
    },
  ];
  return (
    <dl className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-lg border bg-card sm:grid-cols-4 sm:divide-y-0">
      {cells.map((cell) => (
        <div key={cell.label} className="space-y-1 px-4 py-3">
          <dt className="text-xs text-muted-foreground">{cell.label}</dt>
          <dd className={cn("text-xl font-semibold tracking-tight tabular-nums", cell.alert ? "text-destructive" : "text-foreground")}>{cell.value}</dd>
          <dd className="text-xs text-muted-foreground">{cell.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

const FILTER_LABEL: Record<PanelFilter, string> = {
  all: "Todas",
  delivered: "Entregues",
  in_progress: "Em andamento",
  pending: "Pendentes",
  overdue: "Atrasadas",
  unrated: "Sem avaliação",
};

function FilterTabs({ current, all }: { current: PanelFilter; all: DeliveryView[] }) {
  return (
    <nav aria-label="Filtrar entregas" className="flex gap-5 overflow-x-auto border-b">
      {(Object.keys(FILTER_LABEL) as PanelFilter[]).map((filter) => (
        <Link
          key={filter}
          href={panelHref(filter)}
          aria-current={filter === current ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 pb-2 text-sm whitespace-nowrap",
            filter === current ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {FILTER_LABEL[filter]} <span className="text-xs text-muted-foreground tabular-nums">{all.filter((delivery) => matchesFilter(delivery, filter)).length}</span>
        </Link>
      ))}
    </nav>
  );
}

function DeliveryRow({ delivery, canManage, groupNames }: { delivery: DeliveryView; canManage: boolean; groupNames: string[] }) {
  const timing = timingText(delivery.timing);
  const dates = [delivery.dueDate ? `Prazo ${formatDay(delivery.dueDate)}` : null, delivery.deliveredOn ? `Entregue em ${formatDay(delivery.deliveredOn)}` : null].filter(Boolean).join(" · ");
  return (
    <li className={cn(ROW_CLASS, "flex-wrap sm:flex-nowrap")}>
      <div className="min-w-0 flex-1 basis-64 space-y-1">
        <p className="text-sm font-medium break-words text-foreground">{delivery.title}</p>
        <p className="text-xs text-muted-foreground">
          {delivery.inContract ? (
            <>
              <span className="font-medium text-foreground">Prevista em contrato</span>
              {delivery.contractRef ? ` · ${delivery.contractRef}` : ""}
            </>
          ) : (
            "Fora do contrato"
          )}
        </p>
        {(timing || dates) && (
          <p className="text-xs text-muted-foreground">
            {timing && <span className={needsAttention(delivery.timing) ? "font-medium text-destructive" : undefined}>{timing}</span>}
            {timing && dates ? " · " : ""}
            {dates}
          </p>
        )}
        {delivery.notes && <p className="text-xs break-words whitespace-pre-line text-muted-foreground">{delivery.notes}</p>}
      </div>
      {delivery.status === "delivered" && <QualityText quality={delivery.quality} />}
      <StatusBadge status={delivery.status} />
      {canManage && <DeliveryDialog delivery={delivery} groupNames={groupNames} />}
    </li>
  );
}

export async function HomePage({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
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
  const filter = parseFilter((await searchParams).filtro);
  const result = await getPanelHandler();
  const data = result.success ? result.data : null;
  const all = data ? data.groups.flatMap((group) => group.deliveries) : [];
  const groups = data ? data.groups.map((group) => ({ ...group, shown: group.deliveries.filter((delivery) => matchesFilter(delivery, filter)) })).filter((group) => group.shown.length > 0) : [];

  return (
    <Frame
      title="Entregas"
      subtitle="O que o fornecedor se comprometeu a entregar, o que já entregou, o que está atrasado e a qualidade de cada entrega."
      actions={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {capabilities.manage && <EditModeSwitch on={editing} />}
          {editing && data && <ImportDialog />}
          <Button variant="outline" asChild>
            <Link href={SURVEYS}>Pesquisas de qualidade</Link>
          </Button>
          {editing && data && <DeliveryDialog groupNames={data.groupNames} />}
        </div>
      }
    >
      {!result.success && <Problem message={result.error.message} />}
      {data && all.length === 0 && (
        <Problem message={editing ? "Nenhuma entrega cadastrada. Use “Importar lista” para trazer todas de uma vez, ou “Nova entrega” para cadastrar uma a uma." : capabilities.manage ? "Nenhuma entrega cadastrada. Ligue o modo de edição para importar a lista." : "Nenhuma entrega cadastrada ainda."} />
      )}
      {data && all.length > 0 && (
        <>
          <Summary data={data} />
          {data.summary.overdue > 0 && filter !== "overdue" && (
            <Notice tone="warning">
              {data.summary.overdue === 1 ? "Uma entrega passou do prazo e ainda não foi entregue." : `${data.summary.overdue} entregas passaram do prazo e ainda não foram entregues.`}{" "}
              <Link href={panelHref("overdue")} className="font-medium underline underline-offset-2">
                Ver as atrasadas
              </Link>
            </Notice>
          )}
          <FilterTabs current={filter} all={all} />
          {groups.length === 0 && <Problem message="Nenhuma entrega neste filtro." />}
          {groups.map((group) => {
            const delivered = group.deliveries.filter((delivery) => delivery.status === "delivered").length;
            const applicable = group.deliveries.filter((delivery) => delivery.status !== "not_applicable").length;
            return (
              <section key={group.name} className="space-y-3">
                <SectionTitle aside={`${delivered} de ${applicable} entregues`}>{group.name}</SectionTitle>
                <ul className={LIST_CLASS}>
                  {group.shown.map((delivery) => (
                    <DeliveryRow key={delivery.id} delivery={delivery} canManage={editing} groupNames={data.groupNames} />
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </Frame>
  );
}

// ---- pesquisas

export async function SurveysPage() {
  const access = await enter(SURVEYS);
  const { capabilities } = access;
  const back = { href: HOME, label: "Entregas" };
  if (!capabilities.view) {
    return (
      <Frame title="Pesquisas de qualidade" back={back}>
        <Problem message={NO_ACCESS} />
      </Frame>
    );
  }
  const editing = await isEditing(capabilities.manage);
  const result = await listSurveysHandler();
  const data = result.success ? result.data : null;

  return (
    <Frame
      title="Pesquisas de qualidade"
      subtitle="Cada pesquisa é um link com as entregas de uma área. O gestor responde sozinho ou repassa o link para a equipe; cada pessoa responde uma vez, com a conta do portal."
      back={back}
      actions={
        capabilities.manage && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <EditModeSwitch on={editing} />
            {editing && data && <NewSurveyDialog candidates={data.candidates} />}
          </div>
        )
      }
    >
      {!result.success && <Problem message={result.error.message} />}
      {data && data.surveys.length === 0 && (
        <Problem message={data.candidates.length === 0 ? "Ainda não há entregas marcadas como entregues para avaliar." : "Nenhuma pesquisa criada ainda."} />
      )}
      {data && data.surveys.length > 0 && (
        <ul className={LIST_CLASS}>
          {data.surveys.map((survey) => (
            <li key={survey.id}>
              <Link href={resultsHref(survey.token)} className={ROW_LINK_CLASS}>
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block truncate text-sm font-medium text-foreground">{survey.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {plural(survey.itemCount, "entrega", "entregas")} · {survey.respondents === 0 ? "ninguém respondeu ainda" : plural(survey.respondents, "pessoa respondeu", "pessoas responderam")} · criada em{" "}
                    {formatDay(todayIso(new Date(survey.createdAt)))}
                  </span>
                </span>
                {survey.published && <DotBadge tone="success">Resultado publicado</DotBadge>}
                <DotBadge tone={survey.open ? "warning" : "muted"}>{survey.open ? "Aberta" : "Encerrada"}</DotBadge>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Frame>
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
      subtitle="Pesquisa de qualidade: dê uma nota de 1 a 10 a cada entrega que você usa e escreva o que quiser sobre ela."
      width="medium"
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
        <Problem message="Esta pesquisa não tem entregas para avaliar." />
      ) : form.open ? (
        <>
          <Notice>
            Você responde como <span className="font-medium">{access.viewer.name}</span>. Pode voltar a este link e ajustar as notas enquanto a pesquisa estiver aberta. Se outras pessoas da sua área
            usam essas funções, repasse o link: cada uma responde com a própria conta. Os comentários aparecem no resultado sem o nome de quem escreveu.
          </Notice>
          <SurveyFormView form={form} />
        </>
      ) : (
        <Notice>Esta pesquisa foi encerrada e não aceita mais respostas.{form.answered ? " Suas respostas foram registradas." : ""}</Notice>
      )}
    </Frame>
  );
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
  const rated = data.items.filter((item) => item.average !== null);
  const overall = rated.length > 0 ? Math.round((rated.reduce((total, item) => total + (item.average ?? 0), 0) / rated.length) * 10) / 10 : null;

  return (
    <Frame
      title={data.title}
      subtitle={
        <>
          Resultado da pesquisa de qualidade · {data.respondents === 0 ? "ninguém respondeu ainda" : plural(data.respondents, "pessoa respondeu", "pessoas responderam")}
          {overall !== null ? ` · média ${formatScore(overall)} de 10` : ""}
        </>
      }
      width="medium"
      back={capabilities.view ? { href: SURVEYS, label: "Pesquisas" } : { href: surveyHref(data.token), label: "Pesquisa" }}
      actions={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {capabilities.manage && <EditModeSwitch on={editing} />}
          {data.published && <DotBadge tone="success">Resultado publicado</DotBadge>}
          <DotBadge tone={data.open ? "warning" : "muted"}>{data.open ? "Aberta" : "Encerrada"}</DotBadge>
        </div>
      }
    >
      {capabilities.view && (
        <section className="space-y-3">
          <SectionTitle>Link para responder</SectionTitle>
          <p className="text-sm text-muted-foreground">Envie ao gestor da área. Ele responde sozinho ou repassa para a equipe; quem abrir precisa entrar com a conta do portal.</p>
          <CopyLink url={url} />
          {editing && <SurveyControls surveyId={data.id} open={data.open} published={data.published} />}
        </section>
      )}

      <section className="space-y-3">
        <SectionTitle>Notas por entrega</SectionTitle>
        <ul className={LIST_CLASS}>
          {data.items.map((item) => (
            <li key={item.deliveryId} className="space-y-2 px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium break-words text-foreground">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.groupName}</p>
                </div>
                <QualityText quality={item.average === null ? null : { average: item.average, responses: item.responses }} />
              </div>
              {item.comments.length > 0 && (
                <ul className="space-y-1 border-l-2 pl-3 text-sm text-muted-foreground">
                  {item.comments.map((comment, index) => (
                    <li key={index} className="break-words whitespace-pre-line">
                      {comment}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>
    </Frame>
  );
}
