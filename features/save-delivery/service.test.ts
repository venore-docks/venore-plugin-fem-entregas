import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../../shared/store", () => ({}));

const { withChecker } = await import("./service");

const VIEWER = { id: "u", email: "ana@exemplo.org", name: "Ana" };
const BASE = { groupName: "G", title: "T", inContract: true, contractRef: null, status: "delivered" as const, deliveredOn: null, dueDate: null, notes: null, checkNote: null };

describe("withChecker", () => {
  it("registra quem mudou a situação da instituição e o dia, se ninguém informou", () => {
    expect(withChecker({ ...BASE, checkStatus: "confirmed", checkedOn: null }, { checkStatus: "unvalidated", checkedByName: null }, VIEWER, "2026-12-16")).toMatchObject({ checkedByName: "Ana", checkedOn: "2026-12-16" });
    expect(withChecker({ ...BASE, checkStatus: "confirmed", checkedOn: "2026-12-01" }, null, VIEWER, "2026-12-16")).toMatchObject({ checkedByName: "Ana", checkedOn: "2026-12-01" });
  });

  it("sem mudança, mantém quem validou", () => {
    expect(withChecker({ ...BASE, checkStatus: "confirmed", checkedOn: "2026-12-01" }, { checkStatus: "confirmed", checkedByName: "Bruno" }, VIEWER, "2026-12-16")).toMatchObject({ checkedByName: "Bruno" });
  });

  it("sem validação não tem nome nem dia", () => {
    expect(withChecker({ ...BASE, checkStatus: "unvalidated", checkedOn: null }, { checkStatus: "confirmed", checkedByName: "Bruno" }, VIEWER, "2026-12-16")).toMatchObject({ checkedByName: null, checkedOn: null });
  });
});
