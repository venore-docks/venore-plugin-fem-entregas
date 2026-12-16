import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { PanelData } from "../../contracts/types";
import { requireCapability } from "../../shared/access";
import { getPanel } from "./service";

export async function getPanelHandler(): Promise<OperationResult<PanelData>> {
  const access = await requireCapability("view");
  if (!access.success) return access;
  return getPanel();
}
