"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input, Textarea, cn } from "@venore/plugin-sdk/ui";
import type { CheckStatus, DeliveryStatus, DeliveryView, Labels, TicketStatus } from "../../contracts/types";
import { CHECKS, CHECK_LABEL, STATUSES, STATUS_LABEL } from "../../shared/rules/delivery";
import { TICKET_LABEL, TICKET_STATUSES } from "../../shared/rules/ticket";
import { removeDeliveryAction, saveDeliveryAction } from "../actions";
import { CHECK, FIELD, LABEL, LABEL_TEXT } from "./fields";
import { useRun } from "./use-run";

type TicketDraft = { key: number; number: string; status: TicketStatus };

const FIELDSET = "space-y-3 rounded-lg border p-3";
const LEGEND = "px-1 text-sm font-medium text-foreground";

// Cadastro de uma entrega: nova (botão da página) ou existente (botão "Editar" da linha). Duas situações lado a lado:
// a do fornecedor (o que ele diz) e a da instituição (o que ela confirmou), mais os protocolos abertos no sistema do
// fornecedor. Apagar leva junto as notas e os protocolos, por isso pede um segundo clique.
export function DeliveryDialog({ delivery, groupNames, labels }: { delivery?: DeliveryView; groupNames: string[]; labels: Labels }) {
  const { busy, run } = useRun();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<DeliveryStatus>(delivery?.status ?? "not_reported");
  const [check, setCheck] = useState<CheckStatus>(delivery?.check ?? "unvalidated");
  const [inContract, setInContract] = useState(delivery?.inContract ?? true);
  const [tickets, setTickets] = useState<TicketDraft[]>([]);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const listId = `entregas-grupos-${delivery?.id ?? "novo"}`;

  function change(next: boolean) {
    setOpen(next);
    if (next) {
      setStatus(delivery?.status ?? "not_reported");
      setCheck(delivery?.check ?? "unvalidated");
      setInContract(delivery?.inContract ?? true);
      setTickets((delivery?.tickets ?? []).map((ticket, index) => ({ key: index, number: ticket.number, status: ticket.status })));
      setConfirmRemove(false);
    }
  }

  function patchTicket(key: number, patch: Partial<TicketDraft>) {
    setTickets((current) => current.map((ticket) => (ticket.key === key ? { ...ticket, ...patch } : ticket)));
  }

  function addTicket() {
    setTickets((current) => [...current, { key: Math.max(-1, ...current.map((ticket) => ticket.key)) + 1, number: "", status: "open" }]);
  }

  function save(form: FormData) {
    const text = (name: string) => String(form.get(name) ?? "");
    run(
      () =>
        saveDeliveryAction({
          id: delivery?.id,
          title: text("title"),
          description: text("description"),
          groupName: text("groupName"),
          inContract,
          contractRef: text("contractRef"),
          status,
          deliveredOn: text("deliveredOn") || null,
          check,
          checkedOn: text("checkedOn") || null,
          checkNote: text("checkNote"),
          dueDate: text("dueDate") || null,
          notes: text("notes"),
          tickets: tickets.map((ticket) => ({ number: ticket.number, status: ticket.status })),
        }),
      { message: delivery ? "Recurso atualizado." : "Recurso cadastrado.", onDone: () => setOpen(false) },
    );
  }

  function remove() {
    if (!delivery) return;
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    run(() => removeDeliveryAction({ id: delivery.id }), { message: "Recurso apagado.", onDone: () => setOpen(false) });
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        {delivery ? (
          <Button variant="ghost" size="sm" className="shrink-0" aria-label={`Editar ${delivery.title}`}>
            Editar
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" aria-hidden />
            Novo recurso
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form action={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{delivery ? "Editar recurso" : "Novo recurso"}</DialogTitle>
            <DialogDescription>O atraso é calculado sozinho: conta até a {labels.client} confirmar que o recurso foi entregue.</DialogDescription>
          </DialogHeader>

          <label className={LABEL}>
            <span className={LABEL_TEXT}>Nome</span>
            <Input name="title" required maxLength={200} defaultValue={delivery?.title} />
          </label>
          <label className={LABEL}>
            <span className={LABEL_TEXT}>Para que serve</span>
            <Textarea
              name="description"
              rows={3}
              maxLength={1000}
              defaultValue={delivery?.description ?? ""}
              placeholder="O que o recurso faz e para quem, em uma ou duas frases. Aparece no painel e no alto do recurso na pesquisa."
            />
          </label>
          <label className={LABEL}>
            <span className={LABEL_TEXT}>Grupo</span>
            <Input name="groupName" required maxLength={80} list={listId} defaultValue={delivery?.groupName} placeholder="Ex.: Financeiro" />
            <datalist id={listId}>
              {groupNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>

          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" className={CHECK} checked={inContract} onChange={(event) => setInContract(event.target.checked)} />
            Prevista em contrato
          </label>
          {inContract && (
            <label className={LABEL}>
              <span className={LABEL_TEXT}>Onde no contrato (cláusula, anexo ou módulo)</span>
              <Input name="contractRef" maxLength={200} defaultValue={delivery?.contractRef ?? ""} />
            </label>
          )}

          <label className={`${LABEL} sm:w-1/2`}>
            <span className={LABEL_TEXT}>Prazo</span>
            <input type="date" name="dueDate" className={FIELD} defaultValue={delivery?.dueDate ?? ""} />
          </label>

          <fieldset className={FIELDSET}>
            <legend className={LEGEND}>Situação {labels.vendor}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={LABEL}>
                <span className={LABEL_TEXT}>O que o fornecedor diz</span>
                <select className={FIELD} value={status} onChange={(event) => setStatus(event.target.value as DeliveryStatus)}>
                  {STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {STATUS_LABEL[value]}
                    </option>
                  ))}
                </select>
              </label>
              {status === "delivered" && (
                <label className={LABEL}>
                  <span className={LABEL_TEXT}>Diz que entregou em</span>
                  <input type="date" name="deliveredOn" className={FIELD} defaultValue={delivery?.deliveredOn ?? ""} />
                </label>
              )}
            </div>
          </fieldset>

          <fieldset className={FIELDSET}>
            <legend className={LEGEND}>Situação {labels.client}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={LABEL}>
                <span className={LABEL_TEXT}>O que foi confirmado no uso</span>
                <select className={FIELD} value={check} onChange={(event) => setCheck(event.target.value as CheckStatus)}>
                  {CHECKS.map((value) => (
                    <option key={value} value={value}>
                      {CHECK_LABEL[value]}
                    </option>
                  ))}
                </select>
              </label>
              {check !== "unvalidated" && (
                <label className={LABEL}>
                  <span className={LABEL_TEXT}>Validada em (vazio = hoje)</span>
                  <input type="date" name="checkedOn" className={FIELD} defaultValue={delivery?.checkedOn ?? ""} />
                </label>
              )}
            </div>
            {check !== "unvalidated" && (
              <label className={LABEL}>
                <span className={LABEL_TEXT}>Observação curta (aparece no painel)</span>
                <Input name="checkNote" maxLength={300} defaultValue={delivery?.checkNote ?? ""} placeholder="Ex.: funciona, mas a conciliação ainda é manual" />
              </label>
            )}
            {delivery?.checkedBy && check === delivery.check && <p className="text-xs text-muted-foreground">Validada por {delivery.checkedBy}. Ao mudar a situação, fica o seu nome.</p>}
          </fieldset>

          <fieldset className={FIELDSET}>
            <legend className={LEGEND}>{labels.ticket}s no sistema do fornecedor</legend>
            {tickets.length === 0 && <p className="text-sm text-muted-foreground">Nenhum. Um recurso pode ter vários.</p>}
            {tickets.map((ticket, index) => (
              <div key={ticket.key} className="flex items-center gap-2">
                <Input
                  aria-label={`Número do ${labels.ticket.toLowerCase()} ${index + 1}`}
                  value={ticket.number}
                  maxLength={40}
                  inputMode="numeric"
                  placeholder="Número"
                  className="min-w-24 flex-1"
                  onChange={(event) => patchTicket(ticket.key, { number: event.target.value })}
                />
                <select aria-label={`Situação do ${labels.ticket.toLowerCase()} ${index + 1}`} className={cn(FIELD, "w-44 shrink-0")} value={ticket.status} onChange={(event) => patchTicket(ticket.key, { status: event.target.value as TicketStatus })}>
                  {TICKET_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {TICKET_LABEL[value]}
                    </option>
                  ))}
                </select>
                <Button type="button" variant="ghost" size="icon" aria-label={`Tirar o ${labels.ticket.toLowerCase()} ${ticket.number || index + 1}`} onClick={() => setTickets((current) => current.filter((item) => item.key !== ticket.key))}>
                  <X className="size-4" aria-hidden />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={addTicket}>
              <Plus className="size-4" aria-hidden />
              Adicionar {labels.ticket.toLowerCase()}
            </Button>
          </fieldset>

          <label className={LABEL}>
            <span className={LABEL_TEXT}>Observação</span>
            <Textarea name="notes" rows={2} maxLength={2000} defaultValue={delivery?.notes ?? ""} />
          </label>

          <DialogFooter className="gap-2 sm:justify-between">
            {delivery ? (
              <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={remove} disabled={busy}>
                {confirmRemove ? "Apagar mesmo? Notas e protocolos vão junto" : "Apagar"}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
