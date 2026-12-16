import { describe, expect, it } from "vitest";
import { cleanSettings, cleanTickets, sortTickets, ticketUrl } from "./ticket";

describe("cleanTickets", () => {
  it("aceita objetos ou só o número, ignora linha vazia e tira o #", () => {
    expect(cleanTickets([{ number: " #123 ", status: "resolved" }, "456", { numero: 789, situacao: "Em atendimento" }, { number: "" }])).toEqual({
      success: true,
      data: [
        { number: "123", status: "resolved" },
        { number: "456", status: "open" },
        { number: "789", status: "in_progress" },
      ],
    });
    expect(cleanTickets(undefined)).toEqual({ success: true, data: [] });
  });

  it("recusa número repetido e situação desconhecida", () => {
    expect(cleanTickets(["1", { number: "1" }]).success).toBe(false);
    expect(cleanTickets([{ number: "1", status: "talvez" }]).success).toBe(false);
    expect(cleanTickets("1").success).toBe(false);
  });
});

describe("ticketUrl", () => {
  it("troca {numero} pelo número; sem endereço, sem link", () => {
    expect(ticketUrl("https://sistema.exemplo/protocolo/{numero}", "12 3")).toBe("https://sistema.exemplo/protocolo/12%203");
    expect(ticketUrl(null, "1")).toBeNull();
  });
});

describe("cleanSettings", () => {
  const labels = { vendor: " Fornecedor X ", client: "Escola", ticket: "Chamado" };

  it("exige os três nomes e aceita endereço vazio", () => {
    expect(cleanSettings({ ...labels, ticketUrl: "" })).toEqual({ success: true, data: { vendor: "Fornecedor X", client: "Escola", ticket: "Chamado", ticketUrl: null } });
    expect(cleanSettings({ ...labels, vendor: " " }).success).toBe(false);
  });

  it("o endereço precisa ser http(s) e ter {numero}", () => {
    expect(cleanSettings({ ...labels, ticketUrl: "https://sistema.exemplo/p?id={numero}" }).success).toBe(true);
    expect(cleanSettings({ ...labels, ticketUrl: "https://sistema.exemplo/p" }).success).toBe(false);
    expect(cleanSettings({ ...labels, ticketUrl: "javascript:alert({numero})" }).success).toBe(false);
    expect(cleanSettings({ ...labels, ticketUrl: "nao e endereco {numero}" }).success).toBe(false);
  });
});

describe("sortTickets", () => {
  it("põe primeiro o que pede acompanhamento, mantendo a ordem dentro de cada parte", () => {
    const tickets = [
      { number: "1", status: "resolved" as const },
      { number: "2", status: "waiting" as const },
      { number: "3", status: "cancelled" as const },
      { number: "4", status: "in_progress" as const },
    ];
    expect(sortTickets(tickets).map((ticket) => ticket.number)).toEqual(["2", "4", "1", "3"]);
  });
});
