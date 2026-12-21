# The Moonlit Locksmith — Escape Room

[![make.fun competition](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/yamamoto78/moonlit-locksmith-escape-room/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/yamamoto78/moonlit-locksmith-escape-room/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)

A complete, original one-room escape game for the make.fun competition
[Make the best escape room game](https://make.fun/bounty/best-escape-room-game-20261221-1600).
The locksmith has locked you in his moonlit vault: one room in a single frame,
three locks, a clue hidden in plain sight, a keypad and a dial, and an
inventory of everything you find.

![The vault, mid-escape](screenshots/1-play.jpg)

## Play

Open `game/index.html` in a desktop browser — it is plain static files
(HTML + CSS + JavaScript, hand-drawn inline SVG art, WebAudio sound) and makes
no network requests. Or serve the folder with any static file server.

- **Click** objects to examine them; hover or Tab to see what can be touched.
- **Keypads** take keyboard digits, Backspace and Enter; **dials** take arrow
  keys (Shift + arrows for minutes); **Esc** steps back; **H** asks for a hint.
- Found items land in the **inventory** and are used automatically on the right
  lock. The **clue journal** records every clue and engraved plate, in order.
- Hints are progressive but cost +30 seconds and −60 points. Three moon coins
  hide in the room. Finish fast, in few moves, for an S rating.

## The puzzle chain (spoiler-light)

Every answer is visible somewhere in the room — no guessing:

1. **Lock 1, desk drawer (code):** the framed poster counts what the moon sees.
2. **Lock 2, cabinet (padlock):** the drawer keeps the key.
3. **Lock 3, safe (dial):** fit the moon gear, then set the dials to the time
   the wall clock stopped.
4. **Exit door (keypad + silver key):** each opened lock shows an engraved
   plate; read the three plates in order.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `game.js`); screenshot
  states are reachable as `?shot=start|play|keypad|win`, logic self-test as
  `?autotest=1`.
- `screenshots/` — four real renders of the game (1280×800).
- `main.ts` — Node 22 hand-in program: copies `game/` + `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with the
  vendored library in `vendor/makefun-game.ts` (copied unchanged from the kit).
- `shots.json` — the screenshot states used to take the four renders.

Screenshot states: `game/index.html?shot=play|keypad|start|win`.

Local hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

## License

MIT — see [LICENSE](LICENSE).
