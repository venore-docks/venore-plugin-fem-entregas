import "server-only";
import { cookies } from "next/headers";

// Modo de edição: quem gerencia vê o painel como quem só consulta (padrão) e liga a edição pelo switch. É só
// preferência de tela, não trava: quem decide se a pessoa PODE editar é a lista de acesso (requireCapability). O cookie
// só vale para quem gerencia, então forjá-lo não dá nada a quem só consulta. Dura 8 horas: depois volta à visualização.
const COOKIE = "entregas_modo";
const TTL_SECONDS = 8 * 60 * 60;

/** A pessoa está editando? Só para quem gerencia e ligou o switch. */
export async function isEditing(canManage: boolean): Promise<boolean> {
  if (!canManage) return false;
  return (await cookies()).get(COOKIE)?.value === "edicao";
}

// Só em Server Action (cookies().set não funciona durante a renderização).
export async function writeEditMode(on: boolean): Promise<void> {
  const jar = await cookies();
  if (!on) {
    jar.delete(COOKIE);
    return;
  }
  jar.set(COOKIE, "edicao", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: TTL_SECONDS });
}
