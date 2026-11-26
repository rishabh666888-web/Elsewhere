import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "src");
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const SERVER_ONLY = [/@\/features\/experience\/engine/, /@\/features\/experience\/quests/, /@\/server\/experience/, /\.\.\/engine/, /\.\.\/quests/, /\.\/engine"/, /\.\/quests/];

describe("puzzle solutions never reach the browser bundle", () => {
  const clientFiles = [
    ...walk(path.join(root, "components")).filter((f) => /\.(tsx?|ts)$/.test(f)),
    path.join(root, "features/experience/types.ts"),
    ...walk(path.join(root, "features/experience")).filter((f) => /use[A-Z].*\.tsx?$/.test(f) || f.includes("/client/")),
  ];
  it("no client file imports the engine, the quest definitions or the server module", () => {
    expect(clientFiles.length).toBeGreaterThan(10);
    for (const f of clientFiles) {
      const src = readFileSync(f, "utf8");
      for (const re of SERVER_ONLY) expect(re.test(src), `${path.relative(root, f)} must not match ${re}`).toBe(false);
    }
  });
  it("the shared types file declares no solution fields", () => {
    const t = readFileSync(path.join(root, "features/experience/types.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(t).not.toMatch(/solution|correct(Answer|Order)|\bkey:\s*string\[\]/i);
  });
});
