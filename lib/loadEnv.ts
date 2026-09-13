import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Next.js auto-loads .env.local / .env for the web app, but a standalone
 * tsx script doesn't. Rather than pull in a dependency for this, we parse
 * simple KEY=VALUE lines ourselves. .env.local takes precedence over .env
 * when both exist, matching Next.js's own precedence order.
 */
export function loadEnvFiles(cwd: string = process.cwd()) {
  // Merge both files into a plain object first, in precedence order
  // (.env as the base, .env.local overriding it), THEN apply to
  // process.env.
  const merged: Record<string, string> = {};

  for (const filename of [".env", ".env.local"]) {
    const path = resolve(cwd, filename);
    if (!existsSync(path)) continue;
    const content = readFileSync(path, "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      merged[key] = value; // .env.local is processed second, so it overwrites .env here
    }
  }

  // Real shell/OS environment variables still win over both files.
  for (const [key, value] of Object.entries(merged)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
