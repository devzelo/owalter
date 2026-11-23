import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import "@owalter/db"; // registers every model

/**
 * The API's database role in the runbook must name every collection the
 * models use: at startup the API lists each model's indexes, so a collection
 * the role leaves out stops it starting on Atlas.
 */
describe("runbook: the API's database role", () => {
  const runbook = readFileSync(fileURLToPath(new URL("../../../../docs/runbooks/database.md", import.meta.url)), "utf8");
  const section = runbook.slice(runbook.indexOf("**`owalter_api`**"), runbook.indexOf("**`owalter_migrate`**"));
  const rows = section.split("\n").filter((line) => line.startsWith("| `"));
  const granted = new Map<string, string>();
  for (const row of rows) {
    const [collections, actions] = row.split("|").slice(1, 3);
    for (const [, name] of collections.matchAll(/`([a-z_]+)`/g)) granted.set(name, actions);
  }

  it("covers every collection the models use, and can list their indexes", () => {
    const used = Object.values(mongoose.models).map((m) => m.collection.collectionName).sort();
    expect(used.length).toBeGreaterThan(20);
    const missing = used.filter((c) => !granted.get(c)?.includes("listIndexes"));
    expect(missing).toEqual([]);
  });

  it("keeps the audit log append-only and admins unremovable", () => {
    expect(granted.get("audit_logs")).not.toMatch(/update|remove/);
    expect(granted.get("admin_users")).not.toMatch(/remove/);
    expect(granted.get("admin_users")).toMatch(/insert/);
  });
});
