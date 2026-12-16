import "server-only";
import type { Viewer } from "../contracts/types";
import { newSurveyToken } from "./codes";
import { isAccepted, isCheck } from "./rules/delivery";
import { planOwnSurvey } from "./rules/survey";
import { findOwnSurvey, insertSurvey, updateSurvey } from "./store";

// A pesquisa própria de cada entrega: nasce sozinha quando a instituição confirma a entrega (com ou sem ressalvas),
// fecha se a confirmação for desfeita e reabre se ela voltar. Quem confirmou fica como quem criou.

function accepted(checkStatus: string | null): boolean {
  return checkStatus !== null && isCheck(checkStatus) && isAccepted(checkStatus);
}

/** `previousCheck` = a situação da instituição antes de gravar (null = entrega nova). */
export async function syncOwnSurvey(delivery: { id: string; title: string; checkStatus: string }, previousCheck: string | null, viewer: Viewer): Promise<void> {
  const existing = await findOwnSurvey(delivery.id);
  const plan = planOwnSurvey(existing, { was: accepted(previousCheck), now: accepted(delivery.checkStatus) }, delivery.title);
  if (plan.kind === "create") {
    await insertSurvey({ token: newSurveyToken(), title: delivery.title, createdBy: viewer, deliveryIds: [delivery.id], ownerId: delivery.id });
  } else if (plan.kind === "update" && existing) {
    await updateSurvey(existing.id, { open: plan.open, title: plan.title });
  }
}
