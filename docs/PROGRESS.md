# Progress: Homebound

**Read this first** in every new session and after every compaction. Update it after each milestone.
Last updated: 2026-12-31.

- `Game_Design.md`: the agreed design. It wins over the original.
- `docs/Game_Design.original.md`: what the user first wrote. Never edit it.
- `src/config.ts`: every live number.
- `docs/assets.md`: licence register.
- `README.md`: the public front page on GitHub. Keep its "made" and "left to do" lists in step with this file, and its credits with `docs/assets.md`.

## Where we are

**All five areas and the true ending are playable as one journey**: alley, back lots, road, street of houses, last garden, house.

**The user paused here on 2026-12-31 and will come back later.** Their verdict after playing: levels 1 and 2 are good; the ending got stuck with a full tummy (fixed); levels 3 and 4 were too easy (made harder), and the game is now "definitely better than before".

### Pick up here

1. Ask what they thought of the harder bridge (scary or annoying? too much waiting?), level 4, and level 5, which they haven't mentioned.
2. Ask how the recorded sounds are. Nobody has commented on them yet.
3. Difficulty: bots that know the tricks still finish without losing a life, in about 5 to 16 minutes. The 20 to 30 minute target is unproven.
4. Release work: low quality setting, remappable keys, Firefox, Edge and Safari checks, about screen, frame rate on the street of houses with the window in front.
5. Smaller: E to enter closed boxes, better paws, kitten shadow.
6. Raise the items from the original brief that were never discussed (list further down).

## Work order set by the user (2026-12-31): A, B, C, D, in this order

| Step | What | State |
|---|---|---|
| A | Full playthrough, then fix what it finds. The user plays; Claude runs the whole journey with bots and fixes what they find | Done: the user played it, and what they found is fixed |
| B | Sound: replace the computer-made sounds with free recorded ones (CC0 or CC BY) | Done: 46 files, 1.1 MB, credits screen. Mix measured, never heard by Claude |
| C | Weather and time: dusk at the start, slowly turning to night and rain; thunder, with an option to turn flashes off | Done: `src/sim/sky.ts`, `src/view/weather.ts` |
| D | The trapped kitten in the back lots, who then appears in the ending | Done: `src/sim/captive.ts`, `src/view/friend.ts` |

### C and D: how they work

- Time follows the route: `hourOf` in `src/sim/sky.ts`. Rain starts halfway along the street of houses; thunder needs heavy rain.
- Rain cuts small sounds (4 m or less) by up to 15%, thunder by a further 55% for about 4 s. Louder sounds are unchanged. When rain also dulled sprinting, the straight dash through the last garden went from 1 in 20 to 15 in 20, so don't bring that back.
- "Lightning flashes" is a setting, off by default if the system asks for reduced motion. Thunder is still heard.
- The kitten: crate in the far left corner of the back lots, E to pull for 3.2 s holding still, creak heard at 7 m (`captive` in the config). Saved as `friend`. Bots freed it and got out in 10 of 10 runs, 3 of them bitten.

After D: settings, browser checks, credits, release.

### A: what the whole-journey bots found (`tests/journeybot.ts`, 5 runs each, before the road and street were made harder)

| Player | Got home | Lives left | Time |
|---|---|---|---|
| Careful, skips food | 5 of 5 | 9 | 5 to 8 min |
| Careful, eats everything | 5 of 5 | 9 | 8 to 16 min |
| Bold, changes plan after two deaths | 5 of 5 | 5 to 7 | 5 to 11 min |

- Fixed: a hostile person on the street now walks past a gap in the hedges (about half the hedge runs get shouted at); the guard dog noses into the first hedge gap; a dog passing within 2.6 m of a hiding kitten raises Fear, capped at 50 so it never forces a mew; old areas' pictures are now cleared from graphics memory.
- Still open: a careful player who knows the way never loses a life. The bots know the route, so a first-time player will take longer, but the 20 to 30 minute target is not proven.
- All four changes of area were checked in the browser: right texts, right saves, no errors.

## Done and to do, by section of Game_Design.md

| Section | Done | To do |
|---|---|---|
| 2. Route | Alley; back lots (two dogs, three routes, tin to push); road (traffic, crossing, footbridge, dog on a lead, big stray on the bridge); street of houses (hedges, open street, crumbling garden wall, small loose dog); area changes; distant lit window; scent wisps over food; last garden and house; dusk to night to rain over the route; trapped kitten in the back lots | |
| 3. Lives and dens | Nine lives, a den per area, pinning, safe wake-ups, cars always fatal, browser saves, full restart on the 9th; past the last gate is saved too | |
| 4. Kitten | Sneak, trot, sprint, crouch, jump, three-step hiss, meow, physical hiding; E eats, drinks and pushes; a meow makes the kind stranger stop, and hostile people come | E to enter closed boxes |
| 5. Staying alive | Energy, Fear, Condition, Nourishment; food as bait; puddles; the held-back mew | Balance over the full route |
| 6. Dogs | Three sizes; sight, sound and smell; pack behaviour; lead dog; territorial dog that never leaves its yard; 110 cm guard dog that keeps returning to the gate | |
| 7. People | Indifferent passers-by; three hostile people who drive you towards the yard; the kind stranger; heavy steps and muttering as a warning; positions shuffled each run | Clearer difference in posture between people, if the playtest needs it |
| 8. Ending | Ninth-life-lost screen and text; rare stranger ending (2% of runs, as a text screen); trust scene, being carried in, closing texts, adoption screen; the saved kitten in the basket and in the closing text | |
| 9. Look and sound | Dressed areas, dog, car and people models, recorded directional sound, city background, rain, thunder and lightning | Mix judged by ear, better paws, kitten shadow |
| 10. Technology | Types, tests, 60 fps at 1080p on the user's laptop, about 17 MB, captions, lightning-flash option, look speed, camera movement, volume, WebGL message | Low quality setting, remappable keys, Firefox, Edge and Safari checks |
| 11. Build order | Steps 1 to 3; step 4 apart from judging the sound by ear; step 5; free hosting on Vercel | Polish, about screen |

## The user's original brief

**Kept but changed**
- Hiss once per enemy: now up to three times per dog, each weaker.
- Hunger and thirst separately: now one stat, Nourishment.
- People 80/15/5 by chance: now a cast of about 16 indifferent, 3 hostile, 1 kind.
- Ctrl to crouch: now C, because Ctrl+W closes the tab.
- "All nine lives were worth it": shown only when winning on the last life.
- A long open journey: now one dense 20 to 30 minute route.

**Left out of version 1 by agreement**
Park and woodland, bears, cougars, foxes, badgers, snakes, snow, hostile children, phones, multiplayer, accounts, wider stray rescue.

**In the original, but not in the current design. Not discussed one by one, so raise before release**
Other stray cats beyond the trapped kitten, bicycles and scooters, reversing vehicles, fog, wind, heat, broken glass and open drains, full day/night cycle, Playwright tests.

**Original success criteria (section 20)**

| Criterion | State |
|---|---|
| Launches in a browser; kitten's-eye view; world feels enormous | Done |
| Movement and interactions work reliably | Done for what exists |
| Dog detects, chases, is held by a hiss; you can hide and escape | Done |
| Survival systems respond; a vehicle encounter works | Done |
| Acceptable frame rate | Done on the user's laptop only |
| People show distinct behaviours | Done: indifferent, hostile and kind |
| Weather and time of day matter | Done: dusk to night to storm, and thunder covers small sounds |
| Reach a house and be adopted; ending carries the message | Done |

## Decisions already made (don't ask again)

1. One dense route, 20 to 30 minutes.
2. Dens are checkpoints. Losing the 9th life restarts everything.
3. Hiss works 3 times per dog (3, 1.5, 0.7 s), remembered across lives. Every encounter must be beatable without it.
4. Caught above 50 Condition: pinned, then free. At 50 or below: a life. Vehicles always cost a life.
5. Hiding is physical. No hide button, no detection meter.
6. Four stats. Staying still prevents the forced mew.
7. A cast crowd. The kind stranger pets and feeds you, and adopts in only about 2% of runs. The house is the true ending, earned by surviving.
8. The trust scene is about restraint and can't be failed.
9. Braided routes: two or three ways through each area.
10. Grounded look, needn't be very realistic. $0 budget, CC0 or CC BY only, under about 60 MB.
11. Ordinary laptops first.
12. Free animated dogs of different sizes, and size changes how they hunt. One dog in the alley, two in the back lots.
13. Unnamed city. No collar jingle; the step sound is fine.
14. Food is bait.
15. **Hostile people drive you into danger.** They shout, stamp and throw things near you; Fear jumps and the noise brings the dog. They never take a life or Condition directly.
16. **The street's territorial dog owns one garden.** Fierce inside its fence line, it stops at the edge and barks. Hostile people are dangerous because they push you over that line.
17. (Q24 = A) **The last garden is one final test**: hiding, climbing, food and distraction together, then the gate shuts and the danger is over for good.
18. **The last gate must be pushed for 2.6 s** (hold still, it creaks). My choice, because otherwise a straight sprint always won.

## Road and street made harder (user's playtest, 2026-12-31)

The user: alley and back lots are good; the road and the street of houses were too easy, above all the road, where the bridge had no danger.

- **Road:** a big loose stray (dog 1; the dog on the lead is dog 0) walks both pavements and the footbridge, never the road. Three boxes on the deck, one by the crossing and one on the far pavement: a big dog can't get its head in (`snug`), and walks past if you keep still. Dogs can now stand on a raised floor (`floor` in the dog's plan, `roadFloor`).
- **Street:** a small loose dog on the left, as far as the left-hand cars. It follows under hedges and cars but can't climb the crates in the hedge gaps. The yard dog can reach you on the crumbled middle of the garden wall. Hostile people are faster, and a stamp now sends you towards the yard.

| Bot, 20 runs each | Got through | Bitten |
|---|---|---|
| Road: bridge without looking | 1 | 20 |
| Road: bridge, hiding in the boxes | 20 | 1 |
| Road: crossing | 19 | 6 |
| Road: waiting for gaps | 19 | 4 (1 hit by a car) |
| Street: hedges without looking | 3 | 18 |
| Street: hedges, keeping still or climbing | 20 | 4 |
| Street: hiding under any car | 4 | 18 |
| Street: hiding only under right-hand cars | 19 | 0 |
| Street: wall, rushing the low part | 20 | 11 |
| Street: wall, watching the dog first | 20 | 0 |
| Street: strolling past everybody | 20 | 5 (15 herded into the yard) |

- Bridge, hiding: the bot waits for a full round and takes over 3 minutes. A person can hide in the first box and go sooner, but ask the user if it drags.
- Never run two bots at once inside one test file: the collision engine breaks. Use separate files.

## How the last garden and the house work

- Code: `src/sim/gardens.ts` (layout), `src/sim/home.ts` (gate, door, person, trust scene), `src/view/gardens.ts` (scenery, rain, moving gate and door). Numbers: `home` and `dogSize.guard` in the config.
- Ways through: hedge, decking, hedge (left); sunbed to sunbed over the lawn (middle, scraps by the barbecue); crates, shed roof, garden wall (right, with a tin to push off).
- Past the gate: nothing hurts you. Meow, the door opens, a dish is put down, they step back, kneel and hold out a hand. Fear rises with each step closer and falls while you're still. Rushing, hissing or bolting only makes them wait.
- Eating is never needed. Any of these makes the person kneel: eating, 3 s still by the dish, E at the dish with a full tummy, or being within 3 m (3 s if full, 8 s if not). A hint repeats every 14 s if you're left standing. **The user got stuck here on 2026-12-31**: nearness was measured from where the person stands, not from the dish, and nothing said what to do.

| Bot, 20 runs each | Reached the house side | Bitten |
|---|---|---|
| Hedge | 20 | 0 |
| Shed roof and wall | 20 | 0 |
| Sunbed to sunbed | 20 | 2 |
| Eating the scraps | 19 | 7 |
| Strolling straight through | 5 | 20 |
| Sprinting straight for the gate | 1 | 20 |

## How the street of houses works

- Code: `src/sim/houses.ts` (layout), `src/sim/strangers.ts` (`Grump`, `Kind`), `YardDog` in `src/sim/dog.ts`, `src/view/houses.ts` (scenery). Numbers: `grump`, `yard`, `kind` in the config.
- A hostile person notices you, glares and shouts (1.1 s), gets behind you, then stamps or throws. A stamp makes the kitten jump away. They give up if you hide, outrun them, or after 12 s.
- The dog's food is behind its kennel. Watch the dog leave, creep in through the fallen fence, eat, leave.
- The kind stranger is past the middle. Food, then a stroke: Fear to zero, 30 Condition back. Hostile people leave you alone meanwhile.

## Running and testing

- Dev server: `npx vite --port 5199 --strictPort`, then http://localhost:5199
- Jump ahead: `?area=lots`, `?area=road`, `?area=houses`, `?area=gardens`, `?area=house` (past the last gate, to see the ending; add `&friend` to have saved the other kitten). Other dogs in the alley: `?dog=small`, `?dog=big`. All dogs: `?dogs`. Trials keep separate saves.
- `npx vitest run` (154 tests in 39 files, 70 to 90 s; close the game page first or the long ones can time out), `npm run build`.
- `src/sim` is game logic without graphics; `src/view` draws and plays sound; `src/main.ts` joins them. Yaw 0 faces −Z, the way the kitten travels.
- Code: https://github.com/Overhaul91003/HomeBound (public), branch `main`. Own code is MIT, © 2026 Aditya; other people's assets keep their own licences. Live game: https://homebound-psi.vercel.app (Vercel project `homebound`).
- Commit, push or deploy only when asked. A push doesn't update the live game: run `npx vercel@latest deploy --prod --yes`. `.env.local` holds a Vercel token and must never be committed.

## Known problems and gaps

- Claude can't hear the game, so every sound needs the user's ear.
- The small dog is harsh on careful players who hide low; climbing is the answer.
- Street of houses: frame rate not confirmed at 60 with the window in front; it cost the same per frame as the back lots, which ran at 60.
- Last garden: hiding under hedges all the way was never even seen by the bot, so it may be too safe. Frame rate not confirmed with the window in front.
- Frame cost, measured with the window covered at 1295×727: 16 ms in the back lots and last garden, 21 ms in the street of houses. Sky and rain add nothing measurable. The street may miss 60 fps, so check it with the window in front.
- Lost lives darken the picture but don't bring rain sooner.
- Skyline fix, and the road's hedge and exit, not checked by eye.
- A browser tab that is covered shows about 1 fps. That is Chrome, not the game.

**Waiting on the user:** does the dressed alley still scare? Could they hear the dog in time while eating? Were two dogs exciting or unfair? On the road, could they tell by ear which side cars came from? On the street of houses, did being herded feel frightening or annoying? In the last garden, was the gate tense or tedious? Did the house scene move them, and was it too slow?
