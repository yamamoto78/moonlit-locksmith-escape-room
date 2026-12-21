// The Moonlit Locksmith — make.fun entry hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html + style.css + game.js,
// no build step, no network requests). This program copies game/ and screenshots/
// beside it into the output directory ($MAKEFUN_OUTPUT_DIR, or /output in the grader)
// and writes dossier.json there with the vendored make.fun library, exactly as the
// kit starter prescribes. Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Copy the playable game and its screenshots into the output tree.
mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

// The scorer's caps, as in the kit starter: dossier text budget, at most 4
// screenshots of at most 256 KiB, and the game/ tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  console.log("dossier.json written to " + out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error("main.ts: no dossier.json written: " + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
