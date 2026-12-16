// Contratos do plugin. Puro: servidor e navegador.

export type Viewer = { id: string; email: string; name: string };

export type Capabilities = {
  /** Vê o painel e os resultados. Quem gerencia também vê. */
  view: boolean;
  /** Cadastra entregas, cria pesquisas e publica resultados. */
  manage: boolean;
};

/** Papel de quem está na lista de acesso (escolhida em /admin/entregas). */
export type MemberRole = "viewer" | "manager";

export type Person = { email: string; name: string };

export type MemberView = Person & { role: MemberRole; addedAt: string };

export type DeliveryStatus = "delivered" | "in_progress" | "not_delivered" | "unconfirmed" | "not_applicable";

/** Como a entrega está em relação ao prazo. Calculado na leitura, nunca gravado. */
export type Timing =
  | { kind: "none" }
  | { kind: "no_deadline" }
  | { kind: "on_time"; daysLeft: number }
  | { kind: "overdue"; days: number }
  | { kind: "delivered_on_time" }
  | { kind: "delivered_late"; days: number };

/** Nota média (1 a 5) e quantas respostas a compõem. null = ninguém avaliou. */
export type Quality = { average: number; responses: number } | null;

export type DeliveryView = {
  id: string;
  groupName: string;
  title: string;
  inContract: boolean;
  contractRef: string | null;
  status: DeliveryStatus;
  dueDate: string | null;
  deliveredOn: string | null;
  notes: string | null;
  timing: Timing;
  quality: Quality;
};

export type PanelSummary = {
  total: number;
  /** Total sem as que não se aplicam. */
  applicable: number;
  delivered: number;
  inProgress: number;
  /** Não entregues ou a confirmar. */
  pending: number;
  /** Fora do prazo e ainda não entregues. */
  overdue: number;
  /** Entregues com atraso. */
  deliveredLate: number;
  inContract: number;
  /** Entregues que já têm nota. */
  rated: number;
  average: number | null;
};

export type PanelFilter = "all" | "delivered" | "in_progress" | "pending" | "overdue" | "unrated";

export type PanelData = {
  summary: PanelSummary;
  groups: { name: string; deliveries: DeliveryView[] }[];
  groupNames: string[];
};

export type SaveDeliveryInput = {
  id?: string;
  groupName: string;
  title: string;
  inContract: boolean;
  contractRef?: string | null;
  status: DeliveryStatus;
  dueDate?: string | null;
  deliveredOn?: string | null;
  notes?: string | null;
};

export type SurveySummary = {
  id: string;
  token: string;
  title: string;
  open: boolean;
  published: boolean;
  itemCount: number;
  respondents: number;
  createdAt: string;
};

export type SurveysData = {
  surveys: SurveySummary[];
  /** Entregas que podem entrar numa pesquisa nova (as entregues), por grupo. */
  candidates: { name: string; deliveries: { id: string; title: string }[] }[];
};

export type SurveyFormItem = { deliveryId: string; title: string; groupName: string; score: number | null; comment: string };

export type SurveyForm = {
  token: string;
  title: string;
  open: boolean;
  published: boolean;
  /** A pessoa já respondeu ao menos um item. */
  answered: boolean;
  items: SurveyFormItem[];
};

export type AnswerInput = { deliveryId: string; score: number | null; comment?: string };

export type SurveyResultItem = { deliveryId: string; title: string; groupName: string; average: number | null; responses: number; comments: string[] };

export type SurveyResults = {
  id: string;
  token: string;
  title: string;
  open: boolean;
  published: boolean;
  respondents: number;
  items: SurveyResultItem[];
};
