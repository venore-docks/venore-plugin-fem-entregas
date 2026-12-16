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

/** O que o fornecedor diz da entrega (Situação do fornecedor). */
export type DeliveryStatus = "delivered" | "in_progress" | "not_started" | "not_reported" | "not_applicable";

/** O que a instituição confirmou no uso (Situação da instituição). */
export type CheckStatus = "confirmed" | "with_issues" | "not_delivered" | "not_found" | "waiting" | "unvalidated";

/**
 * Nomes que aparecem na tela, configurados em /admin/entregas para o nome do fornecedor e do sistema dele não irem
 * para o código: as duas colunas de situação e como se chama um protocolo (chamado) do sistema do fornecedor.
 */
export type Labels = { vendor: string; client: string; ticket: string };

/** Ajustes de /admin/entregas. `ticketUrl` = endereço de um protocolo, com {numero} no lugar do número. */
export type PanelSettings = Labels & { ticketUrl: string | null };

/** Situação de um protocolo aberto no sistema do fornecedor. */
export type TicketStatus = "open" | "in_progress" | "waiting" | "resolved" | "cancelled";

export type Ticket = { number: string; status: TicketStatus };

/** O protocolo na tela: com link quando o endereço está configurado. */
export type TicketView = Ticket & { url: string | null };

/** Como a entrega está em relação ao prazo. Calculado na leitura, nunca gravado. */
export type Timing =
  | { kind: "none" }
  | { kind: "no_deadline" }
  | { kind: "on_time"; daysLeft: number }
  | { kind: "overdue"; days: number }
  | { kind: "delivered_on_time" }
  | { kind: "delivered_late"; days: number };

/** Nota média (1 a 10) e quantas notas a compõem. null = ninguém deu nota. */
export type Quality = { average: number; responses: number } | null;

/** O totalizador da pesquisa de uma entrega, somando todas as pesquisas em que ela entrou. */
export type SurveyTally = {
  /** Média das notas; null quando só há textos. */
  average: number | null;
  scores: number;
  texts: number;
  /** Quantas notas 1, 2, …, 10 (posição 0 = nota 1). */
  distribution: number[];
  bySurvey: { token: string; title: string; average: number | null; scores: number; texts: number }[];
  /** Os textos, sem o nome de quem escreveu. */
  comments: string[];
};

export type DeliveryView = {
  id: string;
  groupName: string;
  title: string;
  inContract: boolean;
  contractRef: string | null;
  /** Situação do fornecedor e o dia em que ele diz que entregou. */
  status: DeliveryStatus;
  deliveredOn: string | null;
  /** Situação da instituição: o que ela confirmou, quando, por quem e a observação. */
  check: CheckStatus;
  checkedOn: string | null;
  checkedBy: string | null;
  checkNote: string | null;
  dueDate: string | null;
  notes: string | null;
  timing: Timing;
  /** O fornecedor diz que entregou e a instituição contesta (não entregue ou não encontrada). */
  divergent: boolean;
  /** Protocolos do sistema do fornecedor ligados a esta entrega (pode haver vários). */
  tickets: TicketView[];
  quality: Quality;
  tally: SurveyTally | null;
  /** A pesquisa própria da entrega (nasce quando a instituição confirma). */
  ownSurvey: { token: string; open: boolean } | null;
};

export type PanelSummary = {
  total: number;
  /** Total sem as que não se aplicam. */
  applicable: number;
  /** O fornecedor diz que entregou. */
  claimed: number;
  /** A instituição confirmou (com ou sem ressalvas). */
  accepted: number;
  /** O fornecedor diz que entregou e a instituição ainda não validou. */
  toValidate: number;
  divergent: number;
  /** Fora do prazo e ainda não confirmadas pela instituição. */
  overdue: number;
  /** Confirmadas depois do prazo. */
  deliveredLate: number;
  inContract: number;
  /** Confirmadas que já têm nota. */
  rated: number;
  average: number | null;
};

export type PanelFilter = "all" | "divergent" | "to_validate" | "accepted" | "in_progress" | "overdue" | "unrated";

/** Recorte do painel pelo contrato: tudo, só o previsto em contrato ou só o que ficou fora dele. */
export type PanelScope = "all" | "contract" | "extra";

export type PanelData = {
  labels: Labels;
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
  deliveredOn?: string | null;
  check: CheckStatus;
  checkedOn?: string | null;
  checkNote?: string | null;
  dueDate?: string | null;
  notes?: string | null;
  /** A lista completa: substitui a que estava gravada. */
  tickets?: Ticket[];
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
  /** Pesquisa própria de uma entrega (criada sozinha); false = pesquisa de área, criada à mão. */
  own: boolean;
};

export type SurveysData = {
  surveys: SurveySummary[];
  /** Entregas que podem entrar numa pesquisa nova (todas, menos "Não se aplica"), por grupo, com a situação da instituição. */
  candidates: { name: string; deliveries: { id: string; title: string; check: CheckStatus }[] }[];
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
  /** Pesquisa própria de uma entrega: não se apaga, só se encerra. */
  own: boolean;
  respondents: number;
  items: SurveyResultItem[];
};
