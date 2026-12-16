import { notFound, redirect } from "next/navigation";
import { isPluginActive } from "@venore/plugin-sdk";
import { getCurrentUser } from "@venore/plugin-sdk/auth";
import { getAccess, type Access } from "../../shared/access";
import { EMPTY_CLASS } from "../views/shared";

// A porta de toda página do plugin. Rota pública de plugin não tem login automático: cada página confere a sessão.

export async function enter(returnPath: string): Promise<Access> {
  if (!(await isPluginActive("entregas"))) notFound();
  const user = await getCurrentUser();
  if (!user.success || !user.data) redirect(`/login?callbackUrl=${encodeURIComponent(returnPath)}`);
  const access = await getAccess();
  if (!access.success) notFound();
  return access.data;
}

export function Problem({ message }: { message: string }) {
  return <p className={EMPTY_CLASS}>{message}</p>;
}

export const NO_ACCESS = "Você não está na lista de quem acessa o painel de entregas. Peça a inclusão a quem administra o portal.";
