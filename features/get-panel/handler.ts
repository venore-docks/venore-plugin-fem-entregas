import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { PanelData } from "../../contracts/types";
import { requireAccess } from "../../shared/access";
import { PANEL_PERMISSIONS } from "../../shared/permissions";
import { getPanel } from "./service";

export async function getPanelHandler(): Promise<OperationResult<PanelData>> {
  const access = await requireAccess(PANEL_PERMISSIONS);
  if (!access.success) return access;
  return getPanel();
}
