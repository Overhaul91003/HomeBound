# THE CAT DISTRIBUTION SYSTEM

## Working subtitle: HOMEBOUND

### Master Game Design Document and Development Brief

## 1. PROJECT OVERVIEW

**Project name:** The Cat Distribution System: Homebound

**Genre:** First-person 3D survival, exploration and light stealth adventure.

**Platform:** Web browser, free to play.

**Game engine:** Three.js.

**Language:** TypeScript.

**Development environment:** Vite.

**Physics:** Rapier 3D or another suitable browser-compatible physics solution.

**Camera perspective:** First-person, positioned at the approximate eye level of a small kitten.

### The core concept

The player controls a small abandoned kitten trying to survive in a dangerous world and ultimately find a loving human who will adopt it.

The player starts in an urban alley, separated from its family and without food, water or shelter.

The world is enormous relative to the kitten. Stray dogs, territorial animals, aggressive predators, vehicles, hostile people, extreme weather and environmental hazards all threaten its survival.

The kitten cannot fight or overpower these threats. It must use its small size, speed, senses, hiding abilities and intelligence to survive.

The journey progresses through streets, alleys, parks, gardens, residential neighbourhoods and potentially woodland outskirts.

The final objective is to reach a safe home and establish enough trust with a human to be taken in.

The game should communicate one central message:

**Street life is not a desirable alternative to a loving home. Every stray animal deserves safety, food, shelter and compassion. Adopt rather than abandon.**

## 2. DESIGN INSPIRATION AND CAMERA PERSPECTIVE

Use T-DAY as a reference for the overall first-person survival experience.

Reference: https://play.blueprintbin.com/t-day/

The intention is to capture the feeling of experiencing a dangerous environment as a tiny, vulnerable animal.

Do NOT create a top-down game, a conventional third-person platformer or an endless racing game.

The entire main gameplay experience must be from the kitten's first-person perspective.

### Camera requirements

- Camera should be extremely close to ground level.
- The player should perceive the environment from a kitten's physical scale.
- Human legs, vehicles, dogs, fences and buildings should appear enormous.
- Movement should have subtle head bobbing and natural camera movement.
- The kitten's paws may occasionally appear at the bottom of the screen.
- The kitten's shadow and reflections can provide additional visual feedback.
- Looking around should feel natural and responsive.
- Running should produce slightly stronger camera movement.
- Being frightened should subtly affect camera movement and breathing.
- Avoid excessive camera shake, motion blur or effects that cause motion sickness.

The player should feel as though they ARE the kitten, rather than controlling one from a distance.

Take inspiration from T-DAY's perspective and survival tension, but develop original characters, environments, mechanics, visuals, code and story.

## 3. THE WORLD AND STORY

The player starts as a small kitten abandoned or separated from its family.

It wakes up inside a discarded cardboard box in an alley.

There is no immediate explanation or long introductory cinematic. Let the player discover the world naturally.

The kitten is hungry, vulnerable and frightened.

Its mother and siblings are nowhere to be found.

The kitten must leave its starting location and search for food, shelter and safety.

### World structure

Create one interconnected environment that feels like a continuous journey rather than five completely separate levels.

The intended progression is:

1. Urban alley.
2. Streets and roads.
3. Public park and gardens.
4. Suburban residential neighbourhood.
5. Woodland or wilderness outskirts, where appropriate.
6. A residential home and the final adoption sequence.

Areas should connect naturally using alleys, fences, pathways, roads, gardens and small passages.

Use environmental storytelling rather than relying on constant dialogue or written explanations.

The world should feel alive even when the player is not directly interacting with it.

## 4. CORE GAMEPLAY LOOP

The main gameplay loop is:

1. Explore the surrounding environment.
2. Listen for nearby threats.
3. Search for food, water and shelter.
4. Avoid dogs, predators, vehicles and dangerous humans.
5. Hide, crouch, run or use narrow passages to escape.
6. Encounter other stray animals.
7. Make decisions about whether to help them.
8. Navigate increasingly dangerous environments.
9. Discover humans and possible places of refuge.
10. Reach a house and complete the adoption sequence.

Every encounter should create a meaningful decision.

Should the kitten run across the road now or wait?

Should it enter a dark passage when a dog is nearby?

Should it use its one available intimidation attempt?

Should it risk approaching a person for food?

Should it help another kitten even when doing so creates additional danger?

The game should reward careful observation, patience and decision-making rather than constant running.

## 5. PLAYER ABILITIES

The kitten is vulnerable but not completely defenceless.

The available actions should be:

### Movement

- Walk.
- Run.
- Sprint.
- Crouch.
- Small jumps.
- Squeeze through narrow passages.
- Climb accessible low objects.
- Hide under suitable environmental objects.

Movement should be physically appropriate for a small kitten.

Do not give the character unrealistic human-like jumping or climbing abilities.

### Hissing — one-time intimidation mechanic

The kitten can hiss when threatened.

The behaviour should include an arched back, raised fur, defensive posture and an audible hiss.

Rules:

1. Hissing can startle an eligible nearby enemy.
2. The enemy may hesitate, retreat or lose its immediate pursuit briefly.
3. The first successful hiss works only once against that particular enemy.
4. That enemy learns not to be fooled again.
5. Hissing again at the same enemy does not provide another guaranteed escape.
6. Large predators such as bears and cougars must not be reliably intimidated.

The player must use the opportunity to escape or hide.

Hissing is defensive, not an attack. It does not damage enemies.

### Meowing

Meowing has several possible purposes:

- Attract a nearby human's attention.
- Signal distress.
- Interact with another cat.
- Discover whether someone is nearby.
- Potentially draw the attention of a dog or other threat.

Meowing should create sound that travels through the environment. Nearby animals may investigate it.

This makes it a decision rather than a free way to summon help.

### Hiding

The player must be able to hide in:

- Cardboard boxes.
- Spaces underneath parked cars.
- Bushes.
- Gaps beneath fences.
- Behind rubbish bins.
- Under benches.
- Small abandoned structures.
- Suitable garden objects.

Not every hiding location should guarantee safety.

Some predators may investigate hiding places or detect the kitten through sound.

## 6. ENEMY AND ANIMAL SYSTEM

Animals are one of the most important parts of this game.

They should not behave like stationary obstacles. They should have independent movement, awareness, reactions and AI states.

### A. Dogs — persistent threats

Dogs should exist throughout the urban and residential portions of the game.

Types of dogs:

**Stray dogs**

- Roam alleys and streets.
- Detect movement and sound.
- Investigate noises.
- Chase the kitten when detected.

**Territorial dogs**

- Patrol and protect a particular area.
- React aggressively when the kitten approaches.
- Guard particular locations.

**Pack dogs**

- Multiple dogs operating together.
- Attempt to surround or corner the kitten.
- Make certain escape routes difficult to use.

**Leashed dogs**

- Accompany humans.
- May bark, pull towards the kitten or attempt to lunge.
- Their owner may or may not react to the situation.

**Guard dogs**

- Protect residential gardens, industrial locations or properties.
- Make some routes inaccessible without careful planning.

Dogs should be present during both daytime and nighttime.

Their detection should use sight, proximity and sound rather than simply knowing the player's location.

### B. Nighttime predators

At night, particularly near parks, woodland and wilderness-edge environments, introduce larger predators.

Examples:

- Bears.
- Cougars.
- Foxes.
- Badgers.
- Snakes.

Important environmental rule:

Bears and cougars should appear in appropriate wilderness or woodland-edge settings, not randomly in ordinary city streets.

Snakes should be difficult to notice in grass, rubble and natural terrain.

Cougars should use stalking and ambush behaviours.

Bears should be intimidating and extremely dangerous.

Foxes and badgers should have distinct behaviours rather than sharing the same AI.

### C. Other stray cats

The world should contain many other stray cats and kittens.

They should have different personalities:

- Frightened kittens that hide.
- Hungry cats searching through rubbish.
- Defensive cats protecting territory.
- Injured or exhausted strays.
- Friendly cats that approach cautiously.
- Cats that run away when the player approaches.

Some encounters should be optional.

The player may encounter a kitten trapped near a dangerous dog, for example. Helping it may create extra risk.

Eventually, this can expand into a system where helping other strays becomes an optional objective.

## 7. HUMAN NPC SYSTEM

Humans should be treated as independent characters with different personalities.

Not everyone is kind.

Some people ignore stray animals entirely. Some actively mistreat them. A small minority demonstrate compassion.

### Starting behavioural distribution

Use the following as initial game-balancing weights for eligible street-human encounters:

| Human personality | Starting probability | Behaviour                                    |
| ----------------- | -------------------: | -------------------------------------------- |
| Indifferent       |                  80% | Ignores the kitten and continues walking.    |
| Hostile           |                  15% | Attempts to scare or mistreat the kitten.    |
| Compassionate     |                   5% | May offer assistance, food, water or rescue. |

These percentages are configurable game-design parameters, not claims about real-world human behaviour.

### Indifferent humans

This should be the most frequent encounter.

Examples:

- People walking past without noticing the kitten.
- People who notice it but do not stop.
- People who are busy or unwilling to interact.
- People who simply continue with their daily activities.

The kitten can meow, follow them or approach them, but most will not respond.

### Hostile humans

Some individual NPCs may intentionally scare or mistreat the kitten.

Examples include:

- Shouting.
- Stamping or threatening to kick near the kitten.
- Throwing objects towards it.
- Deliberately chasing it away.
- Children behaving carelessly or aggressively towards it.

These encounters should be portrayed seriously and non-graphically.

Do not make cruelty entertaining or reward it.

### Compassionate humans

These encounters should be rare and meaningful.

Examples:

- Someone notices the kitten and stops.
- Someone puts down food or water.
- Someone approaches carefully.
- Someone contacts an animal rescue organisation.
- Someone takes the kitten somewhere safe.
- In rare circumstances, someone adopts it.

The player should experience genuine relief when encountering such a person.

### Human trust system

Trust is not automatically earned by repeatedly meowing.

The player may:

- Approach slowly.
- Sit nearby.
- Meow.
- Accept food.
- Avoid sudden movements.
- Allow the person to approach.

Humans should respond according to their personality and the current situation.

Most indifferent people will not suddenly become adoptive owners.

Compassionate people may be willing to help, but assistance and permanent adoption are separate outcomes.

## 8. SURVIVAL SYSTEM

Keep the system understandable, but make survival meaningful.

Use four principal player-state systems.

### Energy

- Sprinting consumes energy.
- Running consumes less energy.
- Resting in safe locations restores energy.
- Exhaustion reduces escape capability.

### Fear

- Nearby predators increase fear.
- Aggressive human encounters increase fear.
- Being chased increases fear.
- Hiding in a sufficiently safe location gradually reduces fear.
- Excessive fear may affect movement and increase involuntary noise.

### Condition

Represents the kitten's overall physical wellbeing.

It can deteriorate through dangerous encounters, environmental exposure and prolonged neglect.

Avoid graphic depictions of injury.

### Hunger and thirst

Track these separately internally, but keep the HUD uncluttered.

- Food restores hunger.
- Water restores hydration.
- Prolonged hunger and dehydration affect condition and energy.
- Food and water can be discovered in appropriate locations.

The game should not punish players arbitrarily. Every important survival mechanic should provide clear environmental clues and opportunities for recovery.

## 9. VEHICLES AND ENVIRONMENTAL HAZARDS

Vehicles are a constant threat in the urban environment.

Include:

- Cars.
- Vans.
- Delivery vehicles.
- Bicycles.
- Scooters.
- Reversing vehicles.
- Busy road crossings.

Vehicles should move according to believable paths and traffic rules.

The player must find safe crossing opportunities.

Use headlights, engine sounds, tyre sounds and visual cues to communicate danger.

Other environmental hazards can include:

- Broken glass.
- Rubbish and debris.
- Construction areas.
- Open drains.
- Unstable objects.
- Dangerous fences.
- Narrow passages with limited escape routes.

## 10. DAY/NIGHT CYCLE

Time of day must influence gameplay rather than merely changing the lighting.

### Daytime

- Better visibility.
- More pedestrians.
- More vehicles.
- Dogs accompanied by their owners.
- Fewer large wilderness predators.
- Greater opportunity to encounter people.

### Evening

- Changing visibility.
- Fewer pedestrians.
- Some areas become quieter.
- Stray dogs remain active.
- More opportunities to reach gardens and sheltered areas.

### Nighttime

- Reduced visibility.
- Greater dependence on sound.
- More dangerous predator encounters near natural environments.
- Greater risk when crossing unfamiliar spaces.
- More threatening atmosphere.

Implement a configurable time-of-day system.

Do not make the game dependent on the actual local time of the player's computer.

## 11. DYNAMIC WEATHER

Weather should affect visibility, movement, sounds and survival.

Possible weather conditions:

**Rain**

- Wet surfaces.
- Puddles.
- Reduced visibility.
- Increased environmental discomfort.

**Thunderstorms**

- Thunder can mask approaching predators.
- Lightning can briefly illuminate surroundings.
- Certain outdoor hiding places become less desirable.

**Fog**

- Reduced sight distance.
- Greater uncertainty about nearby threats.

**Snow**

- Difficult movement.
- Greater exposure to cold.
- Different environmental visuals and sounds.

**Wind**

- Moving objects.
- Rustling vegetation.
- Environmental noise that can mask footsteps.

**Heat**

- Increased need for shade and water.

Weather transitions should be dynamic but controlled.

Avoid making adverse weather occur so frequently that the player feels there is no opportunity to recover.

## 12. STRAY ENCOUNTERS AND OPTIONAL OBJECTIVES

Create optional encounters with other stray animals.

Examples:

- Find a lost kitten.
- Locate food for another stray.
- Help a frightened cat reach a hiding place.
- Discover a safe shelter.
- Find a place where other strays gather.

These interactions should not be mandatory for completing the game.

Helping others should have emotional value, while sometimes requiring the player to take additional risks.

In later development, these encounters can lead to alternative endings or additional adoption outcomes.

## 13. THE ADOPTION SYSTEM — MAIN OBJECTIVE

The player ultimately needs to reach a safe home.

Simply reaching a doorstep should not automatically complete the game.

When the player arrives at a house, activate the Human Trust Phase.

### Suggested sequence

1. The kitten reaches a residential property.
2. It sees or hears a human nearby.
3. It approaches carefully.
4. It meows to attract attention.
5. The human notices the kitten.
6. The human may put out food or water.
7. The kitten is given the opportunity to approach.
8. The human attempts to establish contact.
9. A suitable interaction sequence builds trust.
10. The human takes the kitten inside.

Avoid making the ending a conventional score-based minigame.

It should be an emotional interaction that feels like a natural conclusion to the journey.

### Alternative ending: rescued by a stranger

A rare compassionate street encounter may result in rescue or adoption without the kitten completing the main route.

### Main ending

The kitten is adopted.

The environment changes from a dangerous outdoor setting to a warm and safe home.

Possible final scene:

- Warm indoor lighting.
- Food and water bowls.
- A comfortable bed.
- A human gently interacting with the kitten.
- The kitten resting peacefully.

The final message:

"YOU FOUND YOUR HOME."

## 14. GAME OVER AND CHECKPOINTS

The player should face real consequences for dangerous decisions.

However, do not use graphic violence.

If the kitten is caught by a predator or fails to survive an encounter:

- Use a brief fade-out.
- Avoid visible gore or explicit suffering.
- Return the player to an appropriate checkpoint or provide a restart option.
- Communicate what happened without making cruelty entertaining.

The game should be challenging but fair.

Use checkpoints at meaningful points in the journey.

## 15. USER INTERFACE AND CONTROLS

### Initial desktop controls

| Input         | Action                        |
| ------------- | ----------------------------- |
| W / A / S / D | Movement                      |
| Mouse         | Look around                   |
| Shift         | Sprint                        |
| Ctrl          | Crouch                        |
| Space         | Small jump                    |
| E             | Interact / hide / exit hiding |
| F             | Hiss                          |
| Q             | Meow                          |
| Esc           | Pause                         |

Allow remapping later.

### HUD

Keep the interface minimal.

Display:

- Energy.
- Fear.
- Condition.
- Hunger/thirst indicators.
- Contextual interaction prompts.

Do not permanently cover large parts of the screen.

The game should rely heavily on environmental audio and visual storytelling.

### Main menus

Create:

- Start Game.
- Continue, when a save exists.
- Settings.
- Controls.
- Accessibility.
- Credits.
- About the game.

Include pause, restart and game-over screens.

## 16. VISUAL AND AUDIO DIRECTION

### Visual style

The goal is a polished indie survival game.

Use:

- Grounded environments.
- Realistic scale relationships.
- Convincing lighting.
- Detailed but optimised textures.
- Atmospheric weather.
- Strong environmental composition.
- Expressive animal animations.

The kitten itself should look small, vulnerable and endearing.

Avoid making the environment excessively cartoonish.

A browser game must balance visual quality and performance.

### Audio

Audio is essential to survival.

Include:

- Footsteps and paw movement.
- Kitten breathing.
- Meowing.
- Hissing.
- Dog barking and growling.
- Predator movement.
- Vehicle engines.
- Rain and thunder.
- Wind and rustling vegetation.
- Human footsteps and voices.
- Environmental ambience.

Directional audio should help players identify possible threats.

Sound must be useful to gameplay, not merely decorative.

## 17. TECHNICAL ARCHITECTURE

Recommended initial stack:

- TypeScript.
- Three.js.
- Vite.
- Rapier 3D physics.
- Vitest for unit and logic testing.
- Playwright for browser-level testing.

Use the current stable versions and official documentation when setting up dependencies. Check package compatibility rather than assuming versions.

### Suggested architecture

Organise the code into separate systems:

**Core**

- Game initialisation.
- Main game loop.
- Configuration.
- Scene management.
- Input management.
- Event system.

**Player**

- First-person camera.
- Movement controller.
- Animation.
- Energy and survival state.
- Hiss and meow abilities.
- Hiding and interactions.

**World**

- Environment and map.
- Collision systems.
- Interactive objects.
- Weather.
- Day/night cycle.
- Traffic and environmental hazards.

**AI**

- Animal base behaviour.
- Dog AI.
- Wildlife AI.
- Human NPC AI.
- Other cat behaviour.
- Detection and sound systems.

**Gameplay**

- Survival mechanics.
- Interaction system.
- Human trust system.
- Objectives.
- Checkpoints.
- Adoption sequence.

**UI**

- Main menu.
- HUD.
- Pause menu.
- Settings.
- Game-over screen.
- Ending screen.

**Audio**

- Sound manager.
- Positional audio.
- Music and ambient environment.

Keep systems modular and avoid putting the entire game into one large file.

### AI architecture

Use state machines for the initial animal and human behaviours.

Examples of dog states:

- Idle.
- Patrol.
- Investigate.
- Detect.
- Chase.
- Attack.
- Hesitate after first hiss.
- Search for hidden kitten.
- Return to patrol.

Examples of human states:

- Walking.
- Idle.
- Notice kitten.
- Ignore kitten.
- Approach kitten.
- Hostile reaction.
- Offer food.
- Assist or rescue.

The AI should be modular so more behaviours can be introduced later.

## 18. DEVELOPMENT PRIORITIES

The project should be built incrementally.

Do not attempt to implement the complete game in one giant development session.

### Phase 0 — Planning and architecture

Before writing major gameplay code:

1. Inspect the repository and development environment.
2. Check the installed Node.js and package manager versions.
3. Research current Three.js and Rapier documentation.
4. Review the installed ECC plugin and available features.
5. Create the game design document.
6. Create the technical architecture document.
7. Create the development roadmap.
8. Create the testing strategy.
9. Identify asset requirements and licensing considerations.
10. Establish the initial project structure.

### Phase 1 — First-person prototype

Build:

- Browser game initialisation.
- Basic environment.
- Kitten movement.
- First-person camera.
- Mouse look.
- Collision detection.
- Basic interactive objects.

At the end of this phase, the player should be able to walk around a small 3D environment from kitten eye level.

### Phase 2 — First survival encounter

Build:

- One detailed alley.
- One dog.
- Dog patrol behaviour.
- Detection through vision and sound.
- Chasing behaviour.
- Hiding places.
- Hissing.
- Meowing.
- Energy and fear.

At the end of this phase, the player must be able to experience a complete encounter and escape.

### Phase 3 — Environment and survival

Build:

- Roads and vehicles.
- Food and water.
- Hunger and thirst.
- Condition.
- Weather.
- Day/night cycle.
- Additional environmental obstacles.

### Phase 4 — Humans and other strays

Build:

- Human NPC personalities.
- Indifferent humans.
- Hostile encounters.
- Rare compassionate encounters.
- Leashed dogs and owners.
- Other stray cats.
- Basic rescue interactions.

### Phase 5 — Wildlife and expanded world

Build:

- Park environment.
- Gardens.
- Woodland outskirts.
- Foxes.
- Snakes.
- Bears and cougars in appropriate environments.
- More complex predator AI.
- Additional survival encounters.

### Phase 6 — Adoption and completion

Build:

- Residential area.
- Final house.
- Human trust system.
- Adoption sequence.
- Main ending.
- Alternative rescue ending.
- Game completion and restart.

### Phase 7 — Polish and release

Build:

- Final character models and animation.
- Environment optimisation.
- Sound design.
- Menus and accessibility.
- Browser performance improvements.
- Responsive layout where practical.
- Error handling.
- Final testing.
- Free public browser deployment.

## 19. IMPORTANT ENGINEERING AND DESIGN CONSTRAINTS

1. The game must work directly in a modern browser.
2. No paid game engine or paid hosting should be required for the initial release.
3. Keep the project free to play.
4. Do not copy T-DAY's code, assets, maps, characters, branding or exact implementation.
5. Use original assets, properly licensed assets or temporary placeholders.
6. Record third-party asset licenses in an asset register.
7. Do not introduce multiplayer into the initial release.
8. Do not introduce unnecessary backend infrastructure or user accounts.
9. Prioritise a stable playable experience over a large collection of incomplete features.
10. Optimise for ordinary desktop computers and browsers.
11. Provide graceful handling of unsupported graphics features.
12. Keep predator AI and survival systems independently testable.
13. Never allow the hissing mechanic to repeatedly fool the same enemy.
14. Make environmental sounds and visual cues consistent with the actual threat state.
15. Avoid graphic cruelty, gore or glorification of animal abuse.
16. Make the adoption and rescue message meaningful without turning the game into a lecture.

## 20. PROJECT SUCCESS CRITERIA

The initial release will be considered successful when:

- The game launches in a browser.
- The player experiences a genuine first-person kitten perspective.
- The environment feels enormous relative to the kitten.
- Movement and interactions work reliably.
- A dog can detect, pursue and temporarily be distracted by the kitten's first hiss.
- The player can successfully hide and escape.
- Survival systems respond to gameplay.
- At least one vehicle encounter works.
- Weather and time-of-day changes are visible and meaningful.
- Human NPCs display distinct behaviours.
- The player can reach a house and complete the adoption sequence.
- The game runs reliably at an acceptable frame rate.
- The ending communicates the importance of animal adoption.

The first release does not need every animal, every neighbourhood or every planned feature. A complete, polished vertical slice is more important than an enormous unfinished game.

--

# 21. THE NINE LIVES SYSTEM — NINE CHANCES TO FIND A HOME

The kitten begins the game with exactly **nine lives**.

This is one of the game's signature mechanics and should be integrated into its story, user interface, gameplay and overall identity.

The central idea is:

**Nine lives. One mission. Find a home.**

### How it works

- The kitten starts with nine lives.
- Each life represents one chance to survive the dangerous world and ultimately find a home.
- When the kitten suffers a fatal gameplay failure, one life is lost.
- The player then gets another chance to continue the journey.
- The game ends when all nine lives have been lost without finding a home.
- Successfully completing the adoption sequence ends the game immediately, regardless of how many lives remain.

### What causes a life to be lost?

Possible failure conditions:

- Being caught by a dangerous predator.
- A fatal vehicle encounter.
- Reaching a critical physical condition and failing to recover.
- Other sufficiently serious survival failures.

Failures should be clearly communicated. Avoid graphic injury or death animations.

### What happens after losing a life?

When a life is lost:

1. The screen fades out.
2. A short animation or transition communicates the lost life.
3. The remaining life count is displayed.
4. The player returns to an appropriate checkpoint or starting position.
5. The next attempt begins.

The nine-life counter must persist across retries and checkpoints. Restarting a checkpoint must never restore lost lives.

### Life counter

Display nine small cat-paw icons or kitten silhouettes on the HUD.

Each icon represents one remaining life.

As lives are lost, the icons gradually disappear.

The interface should make the remaining chances immediately understandable without overwhelming the player.

### The emotional progression

The experience should change as the kitten loses lives.

- **9–7 lives:** The player has room to explore and learn.
- **6–4 lives:** Survival becomes more serious. Players should become more cautious.
- **3–2 lives:** Every dangerous encounter feels significant.
- **1 life:** The final chance. The player must reach safety.

Do not artificially increase enemy difficulty just because lives are running low. The increased tension should come from the consequences of failure.

### Final life lost

When the ninth life is lost, display a serious game-over screen.

The message should reinforce the importance of stray animal rescue and adoption, without showing graphic suffering.

Possible message:

"Nine chances. One little life. Every stray deserves a safe place to call home."

Offer the player an opportunity to restart the game.

### Successful adoption

If the player reaches a home and completes the adoption sequence, display:

"ALL NINE LIVES WERE WORTH IT. YOU FOUND YOUR HOME."

The player has successfully completed the journey.

### Important implementation rules

- Store the remaining lives in persistent game-session state.
- Prevent accidental life loss from minor collisions or harmless interactions.
- Make the conditions for losing a life consistent and predictable.
- Use checkpoints to avoid unnecessarily repeating long sections.
- Do not reset the life count when restarting a checkpoint.
- Save progress locally if the player refreshes the browser.
- Provide a deliberate New Game option to reset the entire journey.

The nine lives mechanic must be a core part of the game, not just a visual counter.
