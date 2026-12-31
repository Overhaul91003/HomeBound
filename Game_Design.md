# The Cat Distribution System: Homebound

Design document for version 1.0. It replaces the original brief, kept in `docs/Game_Design.original.md`. Where they differ, this one wins.

**Nine lives. One mission. Find a home.**

## 1. What we are making

A free, first-person browser game, 20–30 minutes long. You are an abandoned kitten crossing one dense stretch of city, from an alley to the house where someone finally takes you in. You cannot fight. You survive by being small, quiet and observant.

**Message:** street life is no alternative to a loving home. Adopt, don't abandon. The game shows this and never lectures.

**Player:** anyone with an ordinary laptop, a keyboard and a mouse.

**Not in v1:** park and woodland, bears, cougars, foxes, badgers, snakes, snow, phones, multiplayer, accounts, hostile children, and a playable stray-rescue system beyond the one trapped kitten.

## 2. The route

Five areas in a fixed order, each with two or three ways through that rejoin at a den. One way is typically short and dangerous, another long and quiet, and another needs a climb or a squeeze.

| Area | Main threat | What it adds |
|---|---|---|
| 1. Alley | One stray dog | Moving, hiding, hissing, first food |
| 2. Back lots | Two strays working together | Distraction, exits, the optional trapped kitten |
| 3. The road | Traffic, a leashed dog | Timing, listening, the indifferent crowd |
| 4. Residential street | Hostile people, a territorial dog | Reading people, the kind stranger |
| 5. Gardens and house | One guard dog, then no danger | Everything combined, then trust |

- No map markers. Warm light means shelter, scent wisps drift towards food, and the final house's lit window is glimpsed from a ledge in area 2.
- Time runs from dusk to night to rain as the player progresses. Lost lives bring it forward, up to a cap. *As built:* dusk in the alley, night by the road, rain from halfway along the street of houses, storm in the last garden. Lost lives make it darker, but don't bring the rain sooner.
- **Weather and noise:** rain dulls small sounds a little, and thunder covers most of them for about 4 seconds. Sprinting, the creaking gate and a falling tin are heard as usual.
- **Back lots, as built:** two yards split by a brick wall. Left is a climb over the loading dock and along a ledge. The middle is short and watched, with the bait in it. Right is a slow crawl through cable ducts. The big dog can't get under things and the small dog can't climb, so each hiding place beats one of them; only the ducts, the high ledges and the den beat both.
- **Pack rules:** a dog that spots you barks, and any other within about 13 m comes to look. If one pins you, the other holds off. Pushing a tin off a ledge makes a crash that draws dogs away, even from guarding you.
- **The road, as built:** a dual carriageway, four lanes, with an island in the middle where the bait lies. Three ways over: straight across in the gaps, the striped crossing (cars stop there on a cycle of about 37 s, and a dog on a lead walks past it), or a footbridge that is long, clear of traffic, and on the round of a big loose stray. It walks both pavements and the bridge but never steps into the road. Boxes on the deck are too small for its head: keep still in one and it walks by. Vehicles hoot and slow a little for a kitten but never stop. Under a stopped car is safe only until it moves; it revs first. Walking between two lanes is terrifying but survivable.
- **The dog on a lead** hunts like any other but can't go further than 1.8 m from its owner, who drags it off after about 4 seconds.
- **The street of houses, as built:** the open street is short but has three hostile people on it. Hedges on the left hide you completely and are slow. A small loose dog on that side can follow you under hedges and the left-hand cars, but not up the crates. On the right, crates lead up to a garden wall above the yard dog, except where the wall has crumbled and it can reach you. The food is behind the dog's kennel.
- **The dog's yard:** it is fierce inside a line of edging stones, but never crosses or bites over them. It barks at the edge.
- **The last garden, as built:** the biggest dog keeps coming back to the gate. Hedges and decking on the left are hidden and slow, the lawn has sunbeds to lie under and scraps by the barbecue, and crates lead to a shed roof and wall on the right, with a tin to push off.
- **The last gate** is shut and heavy. You lean on it for about 2.6 seconds, holding still while it creaks, so you must lose the dog first. It swings back if you let go. Once you're through, it shuts for good.
- **Passers-by** in the road area are all indifferent. They step over you and don't hear you call.
- **The trapped kitten, as built:** it cries from a crate in the far left corner of the back lots, off every route, and answers if you call. Pulling the crate open takes 3.2 seconds, holding still, and creaks loudly enough to bring a dog. It runs off through the fence. Saving it is optional and is remembered through lost lives. It is then in the basket in the hall when you are carried in, and in the closing text.

## 3. Lives, dens and being caught

- Nine lives for the whole journey. Losing the ninth means a full restart.
- Dens are shelters you curl up in, about five along the route. They are the checkpoints.
- You always wake with enough strength to recover and no enemy nearby. Lives, eaten food and used hisses are never restored.
- **Caught with Condition above 50:** pinned, a loss of Condition (35 to 60, by the dog's size), then about 2 seconds' head start.
- **Caught with Condition at 50 or below:** a life is lost.
- **Hit by a moving vehicle:** always a life, cutting to black before impact. Vehicles must be heard and seen well in advance. Near misses frighten but do not hurt.
- Progress is saved in the browser. No gore, ever.

## 4. What the kitten can do

| Input | Action |
|---|---|
| WASD, mouse | Move, look |
| Shift | Sprint (uses Energy, loud) |
| C | Crouch or stand (quiet, fits under cars) |
| Space | Small jump, about 60 cm |
| E | Eat, drink, push things off ledges, push the last gate, enter closed boxes |
| F | Hiss |
| Q | Meow |
| Esc | Pause |

Crouch is not on Ctrl because Ctrl+W closes the browser tab. There are three speeds: sneak, trot and sprint.

**Hiding is physical.** There is no hide button. You are hidden if nothing can see, hear or reach you. Major hiding places have two exits.

**Hissing** works up to three times on each dog, weaker each time:

| Hiss at the same dog | Effect |
|---|---|
| 1st | About 3 s of hesitation |
| 2nd | About 1.5 s |
| 3rd | About 0.7 s |
| 4th onward | Nothing. It growls and keeps coming |

- Dogs remember across all nine lives.
- There is an 8-second cooldown. A hiss out of range makes noise but is not spent.
- Every encounter must be beatable without hissing.
- The player feels it through a rising view, planted paws, bristling fur at the screen edges, and the dog's reaction.

**Meowing** carries far. It can bring a person or a dog.

## 5. Staying alive

| Stat | Timescale | Role |
|---|---|---|
| Energy | Seconds | Sprinting drains it |
| Fear | Seconds to minutes | Rises with threats, falls in hiding |
| Condition | Whole run | Your buffer against being caught |
| Nourishment | Minutes | Hunger and thirst combined. When low, Energy refills slowly and rest stops healing. It never kills directly |

**Food is bait.** The best food always sits somewhere risky. A meal takes about 4 seconds with your head down, so you can hear but not see what is coming. Any movement stops it at once and you keep what you have eaten. Chewing can be heard by a dog within about 2 metres. Puddles are the safer choice: drinking takes the edge off hunger but never fills you up. In the alley the bait is a torn bin bag right beside the dog's round.

High Fear can force a mew while hiding. A caught breath always warns you about 2 seconds ahead, and staying still always prevents it. Fear never slows a chase.

Paw icons for lives stay on screen. Other stats appear only when they change or matter.

## 6. Dogs

About five individuals, each recognisable by size, coat and bark, from 38 cm to 110 cm tall (a standing kitten is 24 cm). Dogs act only on what they see, hear or smell, never on the kitten's true position.

`patrol → investigate → chase → search or guard → patrol`, plus `hesitate` (hissed at) and `pin`.

**Size changes the hunt:**

| | Small | Medium | Big |
|---|---|---|---|
| Speed | You can outrun it, until you tire | Slightly faster than you | Much faster |
| Follows you under cars and through kitten gaps | Yes, at a crawl | No | No |
| Reach | Low | Most ledges | The top of the crates |
| Condition lost when caught | 35 | 60 | 60 |
| Hiss | Holds it 1.5 times longer | Normal | Normal |
| Sound | Quiet, sharp | Normal | Loud, deep, heard early |
| Best answer | Run or climb | Hide low | Hide low, never race it |

No dog of any size can enter a den.

- A dog that loses you goes to where it last sensed you and searches for about 12 seconds.
- A dog that saw you go in guards that spot for about 9 seconds.
- There is no detection meter. Ears, posture and voice show the state and always match it. Sound captions are available.

## 7. People

About 20 per run, cast rather than rolled, in positions shuffled each time: roughly 16 indifferent, 3 hostile, 1 kind.

- Pace, posture and voice hint at personality before you get close.
- **Hostile people drive you into danger.** They shout, stamp and throw things near you. Fear jumps and the noise brings the dog. They never take a life or Condition directly; the danger is always what they push you towards. They glare and shout before they act, get behind you, and are slower than a sprinting kitten. It is shown seriously and never rewarded.
- **The kind stranger** appears after the midpoint, feeds and pets you (Fear drops to zero, some Condition returns), then walks on.
- About 2% of runs, decided once at the start, the stranger adopts you instead. This has its own short ending. The house is the true one.

## 8. The ending

Danger ends at the last garden gate. Night, rain, a lit window.

1. You meow. Someone opens the door.
2. They put food down and step back. They wait if you're standing where the dish should go. Eating or simply sitting near it both count. Rushing or hissing makes them pause. Bolting resets the moment.
3. They crouch and hold out a hand. You choose to close the distance. Fear shakes the view, and stillness calms it.
4. You touch their hand, and they carry you inside.

It cannot be failed, only slowed. The last obstacle is the kitten's own fear.

**Closing text:** "You found your home." and "Lives left: N". On the last life only: "All nine lives were worth it." Then one quiet screen about adoption.

**Ninth life lost:** "Nine chances. One little life. Every stray deserves a safe place to call home."

## 9. Look and sound

**Setting:** an unnamed city that could be anywhere. No readable signs, flags or number plates.

**Grounded, lightly stylised:** serious light, wet ground and rain, with simple faceted animals in real proportions. It does not need to be highly realistic. People are mostly seen from the knees down.

T-DAY is a reference for perspective and tension only. Nothing is copied from it.

- **Budget:** $0. Only CC0 or CC BY assets, each recorded in an asset register. No noncommercial licences.
- **Download:** under about 60 MB in total, with the alley loading first.
- **Sound** is gameplay. Dog audio is directional, carried by claw clicks, panting and growls. No collar jingles. Most sounds are free recordings, with sounds made in code behind them. The menu has a credits screen.

## 10. Technology

TypeScript, Three.js, Vite. Rapier handles kitten collision only. Dog, human and survival logic is plain code, tested without graphics. Static hosting, no server.

**Performance target:** at least 30 fps at 1080p on Low with integrated graphics, 60 fps with a basic graphics card. One shadow-casting light, about 3 dogs and 6–8 people active at once. Current Chrome, Edge and Firefox, with Safari as best effort.

**Accessibility:** adjustable camera movement and look speed, sound captions, remappable keys, and an option to remove lightning flashes.

## 11. Build order

1. **Grey-box alley:** movement, hiding, one dog, hissing. *Done.*
2. **Find the dog:** *Done.* Three CC0 models by Quaternius, listed in `docs/assets.md`.
3. **Go or no-go:** *Go.* The playtest was tense, fair and led to hiding.
4. **One finished alley** at final quality, to prove look and frame rate. *Look, frame rate and first food done; recorded sounds in, not yet judged by ear.*
5. **Areas 2–5,** then the house and trust scene. *Back lots playable with two dogs; the trapped kitten can be freed. The road is playable with traffic, a crowd and a dog on a lead. The street of houses is playable with hostile people, a yard dog and the kind stranger. The last garden, the house and the true ending are playable.*
6. **Polish and release.**

Every number in this document is a starting value. The live ones are in `src/config.ts`.
