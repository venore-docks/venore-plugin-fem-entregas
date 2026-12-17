"use client";

import { useId, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, Clock, EyeOff, LayoutList, Pencil, SkipForward, X } from "lucide-react";
import { toast } from "sonner";
import { Button, Input, Textarea, cn } from "@venore/plugin-sdk/ui";
import type { AlternativeCode, Availability, Fit, ReasonCode, ResourceAnswer, SurveyForm, SurveyFormItem, TicketAnswer, Usage } from "../../contracts/types";
import { formatDay } from "../../shared/dates";
import {
  ALTERNATIVES,
  ALTERNATIVE_LABEL,
  AVAILABILITY,
  AVAILABILITY_LABEL,
  FITS,
  FIT_LABEL,
  REASON_LABEL,
  RESOURCE_REASONS,
  ROLLOUT_REASONS,
  SCORES,
  SCORE_MAX,
  TICKET_ANSWERS,
  TICKET_ANSWER_LABEL,
  USAGES,
  USAGE_LABEL,
  cleanTicketNumbers,
  emptyAnswer,
  isAnswered,
  scoreLabel,
  visibleQuestions,
} from "../../shared/rules/survey";
import { answerSurveyAction } from "../actions";

// A pesquisa de recursos, passo a passo: abertura, um recurso por tela (as perguntas aparecem conforme as respostas),
// revisão e agradecimento. Cada recurso é gravado ao sair dele ("Salvo"); dá para voltar e ajustar pelo mesmo link
// enquanto a pesquisa estiver aberta.

type Step = "intro" | number | "review" | "done";
type Answers = Record<string, ResourceAnswer>;

function startAnswers(items: readonly SurveyFormItem[]): Answers {
  return Object.fromEntries(items.map((item) => [item.deliveryId, item.answer ?? emptyAnswer()]));
}

function minutes(count: number): string {
  const value = Math.max(1, count);
  return `cerca de ${value} ${value === 1 ? "minuto" : "minutos"}`;
}

export function SurveyFormView({ form }: { form: SurveyForm }) {
  const { items, labels } = form;
  const [answers, setAnswers] = useState<Answers>(() => startAnswers(items));
  const [step, setStep] = useState<Step>("intro");
  const [saving, startSaving] = useTransition();
  const [savedFlash, setSavedFlash] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(new Set<string>());
  const top = useRef<HTMLDivElement>(null);
  const answeredCount = items.filter((item) => isAnswered(answers[item.deliveryId])).length;

  function patch(deliveryId: string, change: Partial<ResourceAnswer>) {
    dirty.current.add(deliveryId);
    setAnswers((current) => ({ ...current, [deliveryId]: { ...current[deliveryId], ...change } }));
  }

  /** Grava o que mudou e vai para `next`. Se a gravação falhar, fica onde está. `latest` = mudança ainda não aplicada. */
  function go(next: Step, latest?: { deliveryId: string; answer: ResourceAnswer }) {
    const current = latest ? { ...answers, [latest.deliveryId]: latest.answer } : answers;
    const ids = [...dirty.current];
    const move = () => {
      setStep(next);
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    if (ids.length === 0) {
      move();
      return;
    }
    startSaving(async () => {
      const result = await answerSurveyAction({ token: form.token, answers: ids.map((deliveryId) => ({ deliveryId, ...current[deliveryId] })) });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      for (const id of ids) dirty.current.delete(id);
      setSavedFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setSavedFlash(false), 2000);
      move();
    });
  }

  const index = typeof step === "number" ? step : -1;
  const withRail = step !== "intro" && step !== "done";

  return (
    <div ref={top} className={cn("scroll-mt-24", withRail && "grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)]")}>
      {withRail && (
        <nav aria-label="Recursos desta pesquisa" className="hidden md:block">
          <div className="sticky top-20 space-y-1">
            <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">Recursos desta pesquisa</p>
            {items.map((item, position) => {
              const answer = answers[item.deliveryId];
              return (
                <button
                  key={item.deliveryId}
                  type="button"
                  aria-current={step === position ? "step" : undefined}
                  disabled={saving}
                  onClick={() => go(position)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    step === position ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
                  )}
                >
                  <StepMark answer={answer} number={position + 1} />
                  <span className="min-w-0 break-words">{item.title}</span>
                </button>
              );
            })}
            <button
              type="button"
              aria-current={step === "review" ? "step" : undefined}
              disabled={saving}
              onClick={() => go("review")}
              className={cn(
                "mt-2 flex w-full items-center gap-2 rounded-md border-t px-2 pt-3 pb-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                step === "review" ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px]">
                <LayoutList className="size-3" />
              </span>
              Revisar e enviar
            </button>
          </div>
        </nav>
      )}

      <div className="min-w-0 space-y-3">
        {withRail && <Progress items={items} answers={answers} index={index} />}
        {typeof step === "number" && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Recurso {step + 1} de {items.length}
            </span>
            <SavedFlash show={savedFlash} saving={saving} />
          </div>
        )}

        {step === "intro" && <Intro form={form} answeredCount={answeredCount} onStart={() => setStep(0)} onReview={() => setStep("review")} />}

        {typeof step === "number" && (
          <ResourceStep
            key={items[step].deliveryId}
            item={items[step]}
            answer={answers[items[step].deliveryId]}
            labels={labels}
            onChange={(change) => patch(items[step].deliveryId, change)}
            onSkip={() => {
              const deliveryId = items[step].deliveryId;
              const answer = { ...emptyAnswer(), skipped: true };
              patch(deliveryId, answer);
              go(step === items.length - 1 ? "review" : step + 1, { deliveryId, answer });
            }}
            back={() => go(step === 0 ? "intro" : step - 1)}
            backLabel={step === 0 ? "Início" : "Anterior"}
            next={() => go(step === items.length - 1 ? "review" : step + 1)}
            nextLabel={step === items.length - 1 ? "Revisar" : "Próximo"}
            busy={saving}
          />
        )}

        {step === "review" && (
          <Review
            items={items}
            answers={answers}
            labels={labels}
            busy={saving}
            canSend={answeredCount > 0}
            onEdit={(position) => go(position)}
            onBack={() => go(items.length - 1)}
            onSend={() => go("done")}
          />
        )}

        {step === "done" && <Done form={form} onReview={() => setStep("review")} />}
      </div>
    </div>
  );
}

function StepMark({ answer, number }: { answer: ResourceAnswer; number: number }) {
  const done = isAnswered(answer);
  return (
    <span
      aria-hidden
      className={cn(
        "mt-px flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] tabular-nums",
        answer.skipped ? "border-dashed text-muted-foreground" : done ? "border-primary bg-primary text-primary-foreground" : "bg-background",
      )}
    >
      {answer.skipped ? "–" : done ? <Check className="size-3" /> : number}
    </span>
  );
}

function Progress({ items, answers, index }: { items: readonly SurveyFormItem[]; answers: Answers; index: number }) {
  return (
    <div aria-hidden className="flex gap-1">
      {items.map((item, position) => {
        const answer = answers[item.deliveryId];
        return (
          <span
            key={item.deliveryId}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              answer.skipped ? "bg-muted-foreground/30" : isAnswered(answer) ? "bg-primary" : position === index ? "bg-primary/40" : "bg-muted",
            )}
          />
        );
      })}
    </div>
  );
}

/** "Salvo" que aparece por um instante depois de gravar. */
function SavedFlash({ show, saving }: { show: boolean; saving: boolean }) {
  return (
    <span aria-live="polite" className={cn("inline-flex items-center gap-1.5 transition-opacity duration-500", saving || show ? "opacity-100" : "opacity-0")}>
      <span aria-hidden className={cn("size-1.5 rounded-full", saving ? "bg-muted-foreground" : "bg-success")} />
      {saving ? "Salvando…" : "Salvo"}
    </span>
  );
}

const SHEET = "rounded-xl border bg-card p-5 shadow-sm sm:p-7";

function Intro({ form, answeredCount, onStart, onReview }: { form: SurveyForm; answeredCount: number; onStart: () => void; onReview: () => void }) {
  const count = form.items.length;
  return (
    <article className={cn(SHEET, "mx-auto max-w-2xl space-y-5")}>
      <div className="space-y-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Pesquisa de recursos{form.audience ? ` · ${form.audience}` : ""}</p>
        {form.message && <p className="text-base break-words whitespace-pre-line text-foreground">{form.message}</p>}
      </div>
      <ul className="flex flex-wrap gap-2 text-xs text-muted-foreground">
        <Fact icon={<LayoutList className="size-3.5" />}>{count === 1 ? "1 recurso" : `${count} recursos`}</Fact>
        <Fact icon={<Clock className="size-3.5" />}>{minutes(count)}</Fact>
        <Fact icon={<EyeOff className="size-3.5" />}>resultado sem o seu nome</Fact>
        <Fact icon={<Pencil className="size-3.5" />}>{form.dueDate ? `dá para ajustar até ${formatDay(form.dueDate)}` : "dá para ajustar depois"}</Fact>
      </ul>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Para cada recurso, leia para que ele serve.</li>
        <li>
          Se não conhece o recurso, toque em <span className="font-medium text-foreground">Não conheço: pular este recurso</span>.
        </li>
        <li>As perguntas seguintes aparecem conforme as suas respostas.</li>
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="lg" onClick={onStart}>
          {answeredCount > 0 ? "Começar do primeiro" : "Começar"}
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
        </Button>
        {answeredCount > 0 && (
          <Button type="button" size="lg" variant="outline" onClick={onReview}>
            Rever minhas respostas
          </Button>
        )}
      </div>
      {answeredCount > 0 && (
        <p className="text-xs text-muted-foreground">
          Você já respondeu {answeredCount} de {count}. O que mudar fica gravado no lugar do anterior.
        </p>
      )}
    </article>
  );
}

function Fact({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1">
      <span aria-hidden>{icon}</span>
      {children}
    </li>
  );
}

// ---- um recurso

function Question({ number, title, hint, children }: { number: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3 border-t pt-5 first:border-t-0 first:pt-0">
      <legend className="float-left mb-3 flex w-full items-start gap-2.5 text-[15px] font-medium text-foreground">
        <span aria-hidden className="mt-0.5 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-muted px-1 text-[11px] font-semibold text-muted-foreground tabular-nums">
          {number}
        </span>
        <span>{title}</span>
      </legend>
      <div className="clear-both space-y-3 pl-0 sm:pl-7">
        {hint && <p className="-mt-2 text-xs text-muted-foreground">{hint}</p>}
        {children}
      </div>
    </fieldset>
  );
}

const OPTION =
  "flex min-h-10 cursor-pointer items-center justify-center rounded-lg border bg-background px-3 py-2 text-center text-sm text-foreground transition-colors select-none hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:font-medium has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";
const CHIP =
  "inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-sm text-foreground transition-colors select-none hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";

function Choice<T extends string>({ name, options, labels, value, onChange, columns = 3 }: { name: string; options: readonly T[]; labels: Record<T, string>; value: T | null; onChange: (value: T) => void; columns?: 2 | 3 }) {
  return (
    <div className={cn("grid gap-2", columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
      {options.map((option) => (
        <label key={option} className={OPTION}>
          <input type="radio" className="sr-only" name={name} value={option} checked={value === option} onChange={() => onChange(option)} />
          {labels[option]}
        </label>
      ))}
    </div>
  );
}

function Chips<T extends string>({ name, options, labels, value, onChange }: { name: string; options: readonly T[]; labels: Record<T, string>; value: readonly T[]; onChange: (value: T[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <label key={option} className={CHIP}>
          <input
            type="checkbox"
            className="sr-only"
            name={name}
            value={option}
            checked={value.includes(option)}
            onChange={(event) => onChange(event.target.checked ? [...value, option] : value.filter((item) => item !== option))}
          />
          {labels[option]}
        </label>
      ))}
    </div>
  );
}

function ResourceStep({
  item,
  answer,
  labels,
  onChange,
  onSkip,
  back,
  backLabel,
  next,
  nextLabel,
  busy,
}: {
  item: SurveyFormItem;
  answer: ResourceAnswer;
  labels: SurveyForm["labels"];
  onChange: (change: Partial<ResourceAnswer>) => void;
  onSkip: () => void;
  back: () => void;
  backLabel: string;
  next: () => void;
  nextLabel: string;
  busy: boolean;
}) {
  const baseId = useId();
  const [ticketDraft, setTicketDraft] = useState("");
  const visible = visibleQuestions(answer);
  const ticketWord = labels.ticket.toLowerCase();
  const name = (suffix: string) => `${baseId}-${suffix}`;

  function addTicket() {
    const numbers = cleanTicketNumbers([...answer.ticketNumbers, ticketDraft]);
    onChange({ ticketNumbers: numbers });
    setTicketDraft("");
  }

  return (
    <article className={cn(SHEET, "space-y-6")} aria-labelledby={name("title")}>
      <header className="space-y-3">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{item.groupName}</p>
        <h2 id={name("title")} className="text-xl font-semibold tracking-tight break-words text-foreground sm:text-2xl">
          {item.title}
        </h2>
        <div className="rounded-lg bg-muted/60 px-4 py-3 text-sm">
          <p className="mb-0.5 text-xs font-medium text-muted-foreground">Para que serve</p>
          {item.description ? (
            <p className="break-words whitespace-pre-line text-foreground">{item.description}</p>
          ) : (
            <p className="text-muted-foreground italic">A descrição deste recurso ainda não foi cadastrada.</p>
          )}
        </div>
        {!answer.skipped && (
          <Button type="button" variant="outline" size="sm" className="text-muted-foreground" onClick={onSkip} disabled={busy}>
            <SkipForward className="size-4 rtl:rotate-180" aria-hidden />
            Não conheço: pular este recurso
          </Button>
        )}
      </header>

      {answer.skipped ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          <span>Você marcou que não conhece este recurso. Ele não entra na sua resposta.</span>
          <Button type="button" variant="outline" size="sm" onClick={() => onChange({ skipped: false })}>
            Desfazer
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <Question number="1" title="Este recurso está disponível para uso?" hint="Se você consegue abrir e usar no sistema hoje.">
            <Choice<Availability> name={name("available")} options={AVAILABILITY} labels={AVAILABILITY_LABEL} value={answer.available} onChange={(available) => onChange({ available })} />
          </Question>

          {visible.fits && (
            <Question number="2" title="Ele atende à finalidade descrita acima?">
              <Choice<Fit> name={name("fits")} options={FITS} labels={FIT_LABEL} value={answer.fits} onChange={(fits) => onChange({ fits })} />
            </Question>
          )}

          {visible.usage && (
            <Question number="3" title="Você usa este recurso hoje?">
              <Choice<Usage> name={name("usage")} options={USAGES} labels={USAGE_LABEL} value={answer.usage} onChange={(usage) => onChange({ usage })} />
            </Question>
          )}

          {visible.reasons && (
            <Question number="3.1" title="Por que você não usa?" hint="Marque quantos quiser.">
              <p className="text-xs font-medium text-muted-foreground">Sobre o recurso</p>
              <Chips<ReasonCode> name={name("reasons-resource")} options={RESOURCE_REASONS} labels={REASON_LABEL} value={answer.reasons.filter((code) => RESOURCE_REASONS.includes(code))} onChange={(codes) => onChange({ reasons: [...codes, ...answer.reasons.filter((code) => ROLLOUT_REASONS.includes(code))] })} />
              <p className="text-xs font-medium text-muted-foreground">Sobre a implantação</p>
              <Chips<ReasonCode> name={name("reasons-rollout")} options={ROLLOUT_REASONS} labels={REASON_LABEL} value={answer.reasons.filter((code) => ROLLOUT_REASONS.includes(code))} onChange={(codes) => onChange({ reasons: [...answer.reasons.filter((code) => RESOURCE_REASONS.includes(code)), ...codes] })} />
              <Input value={answer.reasonOther} onChange={(event) => onChange({ reasonOther: event.target.value })} maxLength={200} placeholder="Outro motivo (opcional)" aria-label="Outro motivo" />
            </Question>
          )}

          {visible.score && (
            <Question number="4" title="Como você avalia a experiência de usar este recurso?">
              <div role="radiogroup" aria-label="Nota de 1 a 10" className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                {SCORES.map((score) => (
                  <label key={score} className={cn(OPTION, "min-h-11 px-0 tabular-nums")} title={scoreLabel(score)}>
                    <input type="radio" className="sr-only" name={name("score")} value={score} checked={answer.score === score} onChange={() => onChange({ score })} />
                    {score}
                  </label>
                ))}
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1 · Muito ruim</span>
                <span>{SCORE_MAX} · Excelente</span>
              </div>
              {answer.score !== null && (
                <p className="text-sm text-foreground">
                  <span className="font-semibold tabular-nums">{answer.score}</span> · {scoreLabel(answer.score)}
                </p>
              )}
            </Question>
          )}

          {visible.alternatives && (
            <Question number="5" title="Hoje, como você faz isso sem o recurso?" hint="Marque quantos quiser.">
              <Chips<AlternativeCode> name={name("alternatives")} options={ALTERNATIVES} labels={ALTERNATIVE_LABEL} value={answer.alternatives} onChange={(alternatives) => onChange({ alternatives })} />
              <Input value={answer.alternativeOther} onChange={(event) => onChange({ alternativeOther: event.target.value })} maxLength={200} placeholder="Outro jeito (opcional)" aria-label="Outro jeito" />
            </Question>
          )}

          {visible.ticket && (
            <Question number="6" title={`Já foi aberto ${ticketWord} no ${labels.vendor} sobre isso?`} hint={`Você apontou um problema neste recurso. O ${ticketWord} no ${labels.vendor} é o que registra o problema com o fornecedor.`}>
              <Choice<TicketAnswer> name={name("ticket")} options={TICKET_ANSWERS} labels={TICKET_ANSWER_LABEL} value={answer.ticketOpened} onChange={(ticketOpened) => onChange({ ticketOpened })} />
              {visible.ticketNumbers && (
                <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
                  <label htmlFor={name("ticket-number")} className="block text-sm text-muted-foreground">
                    Número do {ticketWord} <span className="text-xs">(opcional; pode ser mais de um)</span>
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id={name("ticket-number")}
                      inputMode="numeric"
                      value={ticketDraft}
                      onChange={(event) => setTicketDraft(event.target.value.replace(/\D/g, "").slice(0, 20))}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          addTicket();
                        }
                      }}
                      placeholder="Só os números"
                      className="max-w-48"
                    />
                    <Button type="button" variant="outline" onClick={addTicket} disabled={!ticketDraft}>
                      Adicionar
                    </Button>
                  </div>
                  {answer.ticketNumbers.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                      {answer.ticketNumbers.map((number) => (
                        <li key={number} className="inline-flex items-center gap-1 rounded-full border bg-background py-0.5 pr-1 pl-2.5 text-sm tabular-nums">
                          {number}
                          <button
                            type="button"
                            aria-label={`Tirar o ${ticketWord} ${number}`}
                            onClick={() => onChange({ ticketNumbers: answer.ticketNumbers.filter((item) => item !== number) })}
                            className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <X className="size-3.5" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {answer.ticketOpened === "no" && (
                <p className="rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm text-foreground">
                  Se o problema continua, vale abrir um {ticketWord} no {labels.vendor}. Sem ele, o fornecedor não tem registro do problema e a cobrança fica sem base.
                </p>
              )}
            </Question>
          )}

          {visible.comment && (
            <Question number="7" title="Quer deixar um comentário, sugestão ou problema?" hint="Opcional. O resultado mostra o texto sem o seu nome.">
              <Textarea value={answer.comment} onChange={(event) => onChange({ comment: event.target.value })} rows={3} placeholder="O que funciona bem, o que falta, o que atrapalha o dia a dia." className="min-h-20" />
            </Question>
          )}
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        <Button type="button" variant="ghost" onClick={back} disabled={busy}>
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {backLabel}
        </Button>
        <span className="flex flex-wrap items-center justify-end gap-3">
          {!isAnswered(answer) && <span className="text-xs text-muted-foreground">Responda a pergunta 1 ou pule o recurso.</span>}
          <Button type="button" size="lg" onClick={next} disabled={busy || !isAnswered(answer)}>
            {nextLabel}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
          </Button>
        </span>
      </footer>
    </article>
  );
}

// ---- revisão e fim

function reviewRows(answer: ResourceAnswer, ticketTitle: string): { label: string; value: string; warn?: boolean }[] {
  if (answer.skipped) return [{ label: "Situação", value: "Não conhece" }];
  if (answer.available === null) return [{ label: "Situação", value: "Sem resposta", warn: true }];
  const visible = visibleQuestions(answer);
  const rows: { label: string; value: string; warn?: boolean }[] = [{ label: "Disponível", value: AVAILABILITY_LABEL[answer.available] }];
  if (visible.fits) rows.push({ label: "Atende", value: answer.fits ? FIT_LABEL[answer.fits] : "—" });
  if (visible.usage) rows.push({ label: "Uso", value: answer.usage ? USAGE_LABEL[answer.usage] : "—" });
  const reasons = [...answer.reasons.map((code) => REASON_LABEL[code]), answer.reasonOther.trim()].filter(Boolean);
  if (visible.reasons && reasons.length > 0) rows.push({ label: "Por quê", value: reasons.join(", ") });
  if (visible.score) rows.push({ label: "Nota", value: answer.score ? `${answer.score} · ${scoreLabel(answer.score)}` : "—" });
  const alternatives = [...answer.alternatives.map((code) => ALTERNATIVE_LABEL[code]), answer.alternativeOther.trim()].filter(Boolean);
  if (visible.alternatives && alternatives.length > 0) rows.push({ label: "Sem o recurso", value: alternatives.join(", ") });
  if (visible.ticket)
    rows.push({ label: ticketTitle, value: answer.ticketOpened ? `${TICKET_ANSWER_LABEL[answer.ticketOpened]}${answer.ticketNumbers.length > 0 ? ` · ${answer.ticketNumbers.join(", ")}` : ""}` : "—" });
  if (answer.comment.trim()) rows.push({ label: "Comentário", value: answer.comment.trim() });
  return rows;
}

function Review({
  items,
  answers,
  labels,
  busy,
  canSend,
  onEdit,
  onBack,
  onSend,
}: {
  items: readonly SurveyFormItem[];
  answers: Answers;
  labels: SurveyForm["labels"];
  busy: boolean;
  canSend: boolean;
  onEdit: (position: number) => void;
  onBack: () => void;
  onSend: () => void;
}) {
  const ticketTitle = `${labels.ticket} no ${labels.vendor}`;
  return (
    <article className={cn(SHEET, "space-y-5")}>
      <h2 className="text-xl font-semibold tracking-tight text-foreground">Revise antes de enviar</h2>
      <ul className="divide-y">
        {items.map((item, position) => (
          <li key={item.deliveryId} className="flex items-start justify-between gap-3 py-4 first:pt-0">
            <div className="min-w-0 space-y-2">
              <p className="text-sm font-medium break-words text-foreground">{item.title}</p>
              <dl className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-4 gap-y-1 text-sm">
                {reviewRows(answers[item.deliveryId], ticketTitle).map((row) => (
                  <div key={row.label} className="contents">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd className={cn("break-words whitespace-pre-line text-foreground", row.warn && "inline-flex items-center gap-1.5 font-medium")}>
                      {row.warn && <span aria-hidden className="size-1.5 rounded-full bg-warning" />}
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(position)} disabled={busy}>
              Alterar
            </Button>
          </li>
        ))}
      </ul>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        <Button type="button" variant="ghost" onClick={onBack} disabled={busy}>
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          Anterior
        </Button>
        <Button type="button" size="lg" onClick={onSend} disabled={busy || !canSend}>
          {busy ? "Enviando…" : "Enviar respostas"}
        </Button>
      </footer>
    </article>
  );
}

function Done({ form, onReview }: { form: SurveyForm; onReview: () => void }) {
  return (
    <article className={cn(SHEET, "mx-auto max-w-2xl space-y-3 text-center")}>
      <span aria-hidden className="mx-auto flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
        <Check className="size-6" />
      </span>
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">Obrigado, resposta enviada</h2>
      <p className="text-sm text-muted-foreground">
        {form.dueDate ? `Você pode voltar e ajustar até ${formatDay(form.dueDate)} pelo mesmo link.` : "Você pode voltar e ajustar pelo mesmo link enquanto a pesquisa estiver aberta."}{" "}
        {form.published ? "O resultado já está publicado." : "Quando o resultado for publicado, ele aparece neste link."}
      </p>
      <Button type="button" variant="outline" onClick={onReview}>
        Rever minhas respostas
      </Button>
    </article>
  );
}
