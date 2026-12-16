import type { PluginContributions } from "@venore/plugin-sdk";
import { entregasBreadcrumbSegments } from "./breadcrumbs";

export const entregasContributions: PluginContributions = { breadcrumbSegments: entregasBreadcrumbSegments };
