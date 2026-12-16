import { describe, expect, it } from "vitest";
import { capabilitiesFor, isMemberRole } from "./permissions";

describe("capabilitiesFor", () => {
  it("fora da lista não vê nada, nem com o painel aberto no menu", () => {
    expect(capabilitiesFor(null, false)).toEqual({ view: false, manage: false });
  });

  it("consulta vê; gerencia vê e gerencia", () => {
    expect(capabilitiesFor("viewer", false)).toEqual({ view: true, manage: false });
    expect(capabilitiesFor("manager", false)).toEqual({ view: true, manage: true });
  });

  it("superadmin faz tudo, mesmo fora da lista", () => {
    expect(capabilitiesFor(null, true)).toEqual({ view: true, manage: true });
  });
});

describe("isMemberRole", () => {
  it("aceita só os dois papéis", () => {
    expect(isMemberRole("viewer")).toBe(true);
    expect(isMemberRole("manager")).toBe(true);
    expect(isMemberRole("admin")).toBe(false);
    expect(isMemberRole(undefined)).toBe(false);
  });
});
