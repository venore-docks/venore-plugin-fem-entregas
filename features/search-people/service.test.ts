import { describe, expect, it, vi } from "vitest";
import { PEOPLE_LIMIT, searchPeople, type SearchPortalUsers } from "./service";

describe("searchPeople", () => {
  it("com menos de duas letras não procura", async () => {
    const search = vi.fn<SearchPortalUsers>();
    expect(await searchPeople("a", search)).toEqual({ success: true, data: [] });
    expect(await searchPeople(undefined, search)).toEqual({ success: true, data: [] });
    expect(search).not.toHaveBeenCalled();
  });

  it("normaliza o e-mail, tira repetidos e usa o e-mail quando falta nome", async () => {
    const search = vi.fn<SearchPortalUsers>(async () => [
      { email: "Ana@Exemplo.org", name: " Ana " },
      { email: "ana@exemplo.org", name: "Ana de novo" },
      { email: "bia@exemplo.org", name: null },
    ]);
    const result = await searchPeople("  an ", search);
    expect(search).toHaveBeenCalledWith("an", PEOPLE_LIMIT);
    expect(result).toEqual({ success: true, data: [{ email: "ana@exemplo.org", name: "Ana" }, { email: "bia@exemplo.org", name: "bia@exemplo.org" }] });
  });
});
