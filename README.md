# Nusa Wings — Island Hopper

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/BendiCooL/flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/BendiCooL/flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

An original browser flight game, built for the [Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057) bounty on make.fun.

Fly a little red-and-cream prop plane over the Nusa islands: thread the rings, mind the fuel, and put the plane down gentle on the runway. Three sorties — Ring Run, Island Hop, and a Storm Run in a gusting crosswind — with a chase view over recognisable terrain, a lit-up HUD (airspeed, altitude, heading, throttle, fuel, damage, artificial horizon), and synthesised engine sound. No libraries, no network: vanilla JavaScript and Canvas 2D, all files under `game/`.

## Play

Serve `game/` with any static server and open `game/index.html` in desktop Chrome, or run `node serve.ts` if present.

- **Arrows / WASD** — pitch and bank
- **Shift / Ctrl** — throttle up / down
- **Space** — brake
- **Mouse** — steer by moving off-centre
- **P** — pause · **R** — restart mission · **M** — mute

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the kit's vendored `buildDossier`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
