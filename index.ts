// Barrel público do plugin: só o que outro plugin ou o core pode importar.
export { entregasBreadcrumbSegments } from "./breadcrumbs";
export { ENTREGAS_PERMISSIONS, type EntregasPermission } from "./shared/permissions";
export type { DeliveryStatus, MemberRole } from "./contracts/types";
