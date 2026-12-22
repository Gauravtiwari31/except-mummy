# Except Mummy

**Play it: [play.notwork.world](https://play.notwork.world)** (laptop or phone, about two minutes, nothing to install)

![The title: Pintu the bouncer in front of a queue of notifications, and Mummy with a glass of chai](docs/title.jpg)

I can't finish my work because my phone won't stop. Somebody sent a reel, somebody wants a 2v2 match, and my clan has rewards waiting. I can't switch it off either, because one of those twenty notifications is always Mummy.

So here your attention has a door, and the door has a bouncer. You write him **one rule in your own words**, and he follows it exactly as written. Then a second AI reads your rule and writes notifications to slip past it.

Made for LARPATHON on 22 December 2026. The brief: turn a real problem from your daily life into a playable game.

## The problem, and how the game plays it

| In the game | In my life | What helps |
|---|---|---|
| **The bouncer** | Settings do what you said, not what you meant | Be specific, and fix the rule when it fails |
| **The Algorithm** | Apps learn what tempts you | Spot the trick, name it, block it |
| **Holding Space** | Every buzz makes you look up | Stay on the work, look up between stretches |
| **The Scroll** | "Five minutes" becomes forty | Put it down early |
| **Mummy calls** | Block everything and you miss the people who matter | Decide who may interrupt you before you start |

When an evening is over, **Copy my rule** gives you your final rule to use in your phone's own Do Not Disturb.

## How to play

| | Laptop | Phone |
|---|---|---|
| Work | Hold **Space** | Press and hold the desk |
| Throw someone out | **F**, or click him | Swipe him |
| "Oye!" Flip his decision, twice an evening | **E** | The Oye button |
| Change the rule | **R** | The rule button |
| Pause, sound | **P**, **M** | The buttons at the top |

Work only moves while you hold, and it goes faster the longer you hold. But while you work, the street goes dark and you can't see who is being let in.

Five evenings, Monday to Friday, each with its own place, deadline and people who must get through. Three bouncers: **Pintu** takes every word literally, **Shanti Tai** suspects everybody, and **Golu** is too kind.

![Friday: the hackathon hall, with one hour left to submit](docs/hackathon.jpg)

## The two AIs

**The bouncer** decides every visitor by reading your rule, not by matching words. All visitors of a wave go to a small, fast decision model (`clef-flash` on Cloudflare Workers AI) in one request, with the bouncer's character and your rule. It returns how sure he is that each one may come in. That number is what you see on his stamp, and near 50% he visibly struggles. An answer usually takes about a second.

**The Algorithm** (`gemma-4-26b` on Workers AI) gets your rule, who got in and who was turned away. It writes six new notifications that try to use the weakest words of your rule, and one sentence to tease you with. It starts writing while you are still playing the wave before, so you hardly ever wait.

![The Algorithm has circled the words it is going to use against you](docs/algorithm.jpg)

**Checks on what it writes:** its bait has to have the right shape, and the decision model looks at it once more so that it doesn't pass for a real message from the people you must let in.

**When an AI is slow or down:** a saved answer, then Cloudflare, then Gemini, then rules written by hand. The game can always be finished, and it says on screen when no AI was involved. For the ready-made rule, the first waves are picked and edited by hand, and marked as saved.

**Limits:** one Durable Object counts every AI call, so one player can't use up the free allowance for everybody and the backup key can't run dry.

**What is sent:** your rule, your task and your temptation go to the AI. Please keep secrets out of them. Progress stays in your browser. There are no accounts.

## Is it fair?

`node test/play/balance.ts` plays 200 simulated evenings for each kind of player, using real decisions from the AI that were recorded once. How often each of them finishes in time:

| | Never fixes the rule | Fixes it once | Careful |
|---|---|---|---|
| Monday | 25% | 67% | 98% |
| Tuesday | 26% | 73% | 90% |
| Wednesday | 37% | 67% | 100% |
| Thursday | 24% | 76% | 99% |
| Friday | 16% | 75% | 98% |

"Let everybody in" and "Block everybody" never win. These are simulated players, so real people will differ.

## How it is built

TypeScript and one canvas, with no game engine. Everything you see is drawn in code in the style of old Indian matchbox labels, and all sounds are made in the browser. A Cloudflare Worker serves the page and talks to the AI.

```
src/client/world    the rules of play, no drawing, same result for the same seed
src/client/draw     the street, the rooms, the people
src/client/scroll   The Scroll
src/client/ui       title, slate, the Algorithm, result
src/server          the two AIs, their backups and the limits
src/shared          the visitors, bouncers and evenings, and types both sides use
test                unit tests, and scripts that play the game
```

## Run it yourself

You need Node 22.19 or newer, pnpm, and a free Cloudflare account for the real AI.

```
pnpm install
pnpm dev
```

Add `?mock=1` to the address to play without any AI calls. `GEMINI_API_KEY` in a file called `.dev.vars` switches on the second AI. It is optional.

```
pnpm check      # types and lint
pnpm test       # unit tests
```

## Thanks

Fonts: Rozha One, Khand and Kalam, all under the SIL Open Font License, through Fontsource.

Made by a team of two, in one day.
