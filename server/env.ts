/**
 * Grove — the project's own `.env`, read once when a server process starts.
 *
 * A server started from a terminal has the shell's environment; one started by a desktop app or a launcher
 * often has not, and then a key exported in a shell profile never reaches it. So the settings Grove reads
 * (CLAUDE.md, "Environment") may also be written in a `.env` file beside package.json, one `NAME=value` a line.
 *
 * A value already in the environment wins, as it does everywhere: the file only fills in what is not set
 * (or is set to nothing). `fileEnv` is what the file itself says — the agent's key in it is tried when the
 * one in the environment is turned away (server/claude.ts).
 *
 * Never read under the test runner: a test must not pick up a real key, or anybody's database.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const ENV_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');

function read(): Record<string, string> {
  if (process.env.VITEST) return {};
  try {
    if (!existsSync(ENV_FILE)) return {};
    const out: Record<string, string> = {};
    for (const [name, value] of Object.entries(parseEnv(readFileSync(ENV_FILE, 'utf8')))) {
      if (typeof value === 'string') out[name] = value.trim();
    }
    return out;
  } catch (e) {
    process.stderr.write(`[grove] .env could not be read (${e instanceof Error ? e.message : String(e)}); carrying on without it\n`);
    return {};
  }
}

/** What `.env` says, whether or not the environment already said otherwise. */
export const fileEnv: Readonly<Record<string, string>> = read();

for (const [name, value] of Object.entries(fileEnv)) {
  if (value && !process.env[name]) process.env[name] = value;
}
