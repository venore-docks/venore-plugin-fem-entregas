import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { searchUsers } from "@venore/plugin-sdk/auth";
import type { Person } from "../../contracts/types";
import { requireConfigure } from "../../shared/access";
import { searchPeople, type SearchPortalUsers } from "./service";

// Contas aprovadas do portal, por nome ou e-mail.
const searchPortalUsers: SearchPortalUsers = async (term, limit) => {
  const result = await searchUsers({ search: term, status: "approved", limit });
  return result.success ? result.data.entries.map((user) => ({ email: user.email, name: user.name })) : [];
};

// A lista de pessoas do portal é só para quem escolhe quem acessa (/admin/entregas).
export async function searchPeopleHandler(input: { query?: unknown }): Promise<OperationResult<Person[]>> {
  const access = await requireConfigure();
  if (!access.success) return access;
  return searchPeople(input.query, searchPortalUsers);
}
