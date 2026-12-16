import Link from "next/link";
import { getPluginAdminPageData } from "@venore/plugin-sdk/admin";
import { AdminAccessDenied, AdminPageHeader, Button } from "@venore/plugin-sdk/ui";
import { listMembersHandler } from "../../features/manage-members/handler";
import { getSettingsHandler } from "../../features/manage-settings/handler";
import { HOME } from "../../shared/links";
import { MEMBER_ROLES, ROLE_HINT, ROLE_LABEL } from "../../shared/permissions";
import { MembersAdmin } from "../ui/members-admin";
import { SettingsForm } from "../ui/settings-form";

/** /admin/entregas: quem acessa o painel. É a única trava de /entregas (o menu não protege nada). */
export default async function EntregasAdminPage() {
  const gate = await getPluginAdminPageData("entregas");
  if (!gate.granted) return <AdminAccessDenied message="Você não tem permissão para escolher quem acessa o painel de entregas." />;

  const [members, settings] = await Promise.all([listMembersHandler(), getSettingsHandler()]);

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Entregas"
        description="Quem acessa o painel de entregas. Só as pessoas desta lista (e superadmin) abrem /entregas; quem não está nela recebe aviso de acesso negado, mesmo digitando o endereço."
        actions={
          <Button variant="outline" asChild>
            <Link href={HOME}>Abrir o painel</Link>
          </Button>
        }
      />

      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        {MEMBER_ROLES.map((role) => (
          <div key={role} className="contents">
            <dt className="font-medium text-foreground">{ROLE_LABEL[role]}</dt>
            <dd className="text-muted-foreground">{ROLE_HINT[role]}</dd>
          </div>
        ))}
      </dl>

      {members.success ? <MembersAdmin members={members.data} /> : <p className="text-sm text-destructive">{members.error.message}</p>}

      <p className="text-xs text-muted-foreground">Responder a uma pesquisa não depende desta lista: qualquer pessoa logada que receba o link responde.</p>

      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Nomes no painel</h2>
          <p className="text-sm text-muted-foreground">Como se chamam as duas colunas de situação e os protocolos do sistema do fornecedor. Ficam só no banco, fora do código.</p>
        </div>
        {settings.success ? <SettingsForm settings={settings.data} /> : <p className="text-sm text-destructive">{settings.error.message}</p>}
      </section>
    </div>
  );
}
