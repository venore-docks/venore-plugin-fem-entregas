"use client";

import { useState } from "react";
import { Button, cn } from "@venore/plugin-sdk/ui";
import type { MemberRole, MemberView } from "../../contracts/types";
import { MEMBER_ROLES, ROLE_HINT, ROLE_LABEL } from "../../shared/permissions";
import { removeMemberAction, saveMemberAction } from "../actions";
import { FIELD } from "./fields";
import { PersonPicker } from "./person-picker";
import { useRun } from "./use-run";

const LIST_CLASS = "divide-y overflow-hidden rounded-lg border bg-card";

// Quem acessa /entregas: a pessoa é escolhida pelo mesmo seletor das outras telas do portal (contas aprovadas, por
// nome ou e-mail). Mudar o papel e tirar alguém gravam na hora (dá para incluir de novo).

function RoleSelect({ value, onChange, disabled, label }: { value: MemberRole; onChange: (role: MemberRole) => void; disabled?: boolean; label: string }) {
  return (
    <select aria-label={label} className={cn(FIELD, "w-auto")} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value as MemberRole)}>
      {MEMBER_ROLES.map((role) => (
        <option key={role} value={role}>
          {ROLE_LABEL[role]}
        </option>
      ))}
    </select>
  );
}

function MemberRow({ member }: { member: MemberView }) {
  const { busy, run } = useRun();

  function remove() {
    run(() => removeMemberAction({ email: member.email }), { message: `${member.name} saiu da lista.` });
  }

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="block truncate text-sm font-medium text-foreground">{member.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{member.email}</span>
      </span>
      <RoleSelect
        label={`Papel de ${member.name}`}
        value={member.role}
        disabled={busy}
        onChange={(role) => run(() => saveMemberAction({ email: member.email, role }), { message: `${member.name} agora ${role === "manager" ? "gerencia" : "só consulta"}.` })}
      />
      <button type="button" disabled={busy} className="text-sm text-muted-foreground hover:underline disabled:opacity-50" onClick={remove}>
        Tirar
      </button>
    </li>
  );
}

export function MembersAdmin({ members }: { members: MemberView[] }) {
  const { busy, run } = useRun();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>("viewer");

  return (
    <div className="space-y-4">
      <form
        className="space-y-4 rounded-lg border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => saveMemberAction({ email, role }), {
            message: "Pessoa incluída.",
            onDone: () => {
              setEmail("");
              setRole("viewer");
            },
          });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="block space-y-1.5 text-sm">
            <span className="block font-medium text-foreground">Incluir pessoa</span>
            <PersonPicker value={email} onChange={setEmail} exclude={members.map((member) => member.email)} label="Pessoa que vai acessar o painel" />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="block font-medium text-foreground">Papel</span>
            <RoleSelect label="Papel" value={role} onChange={setRole} />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">{ROLE_HINT[role]}</p>
        <Button type="submit" disabled={busy || !email}>
          Incluir
        </Button>
      </form>

      {members.length > 0 ? (
        <ul className={LIST_CLASS}>
          {members.map((member) => (
            <MemberRow key={member.email} member={member} />
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Ninguém na lista ainda. Por enquanto, só superadmin abre o painel.</p>
      )}
    </div>
  );
}
