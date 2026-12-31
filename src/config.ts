/** Every tunable number lives here. Units: metres, seconds, stats 0-100. */
export const CFG = {
  kitten: {
    radius: 0.065, standHeight: 0.24, crouchHeight: 0.14,
    sneak: 0.55, trot: 1.3, sprint: 3.2, accel: 14, jumpSpeed: 3.4, gravity: 9.81,
    /** A jump pressed this long before landing, or after walking off an edge, still counts. */
    jumpEarly: 0.15, jumpLate: 0.1,
    sprintDrain: 18, energyRegen: 9, energyRegenStill: 16, sprintMinEnergy: 15,
  },
  noise: { sneak: 0.6, trot: 2.4, sprint: 6, meow: 12, hiss: 7, mew: 5, land: 3, eat: 2.2, drink: 0.8 },
  dog: {
    patrolSpeed: 0.95, investigateSpeed: 1.5, searchSpeed: 1.3, crawlSpeed: 0.65, turnRate: 7,
    viewRange: 10, viewHalfAngle: (55 * Math.PI) / 180, smellRange: 1.0,
    investigateAt: 0.35, awarenessDecay: 0.12,
    searchTime: 12, guardTime: 9, boredTime: 8, boredFactor: 0.15,
  },
  /** Size decides how a dog hunts. `radius` and `clearance` are the space it needs to get through. */
  dogSize: {
    // Follows you under cars, but you can outrun it and it scares easily
    small: { radius: 0.12, clearance: 0.18, eyeHeight: 0.26, chaseSpeed: 2.9, reach: 0.3, reachHeight: 0.55, bite: 35, hissScale: 1.5, coverFactor: 0.6, coverSight: 6, loudness: 0.8, pitch: 1.5 },
    medium: { radius: 0.22, clearance: 0.6, eyeHeight: 0.55, chaseSpeed: 3.6, reach: 0.42, reachHeight: 1.0, bite: 60, hissScale: 1, coverFactor: 0.25, coverSight: 2.5, loudness: 1, pitch: 1 },
    // Fast, and reaches the top of the crates, but it can't use narrow gaps and you hear it early
    big: { radius: 0.3, clearance: 0.8, eyeHeight: 0.75, chaseSpeed: 4.1, reach: 0.7, reachHeight: 1.3, bite: 60, hissScale: 1, coverFactor: 0.2, coverSight: 2.5, loudness: 1.6, pitch: 0.7 },
    // The last one, 110 cm tall. Crates and car bonnets are no use against it; a shed roof is
    guard: { radius: 0.32, clearance: 0.9, eyeHeight: 0.9, chaseSpeed: 4.1, reach: 0.65, reachHeight: 1.4, bite: 60, hissScale: 1, coverFactor: 0.2, coverSight: 2.5, loudness: 1.9, pitch: 0.58 },
  },
  /** Two dogs hunt as a pack: one that spots you barks, and any other within earshot comes to look. */
  pack: { barkRange: 13, holdRange: 6 },
  /** Things to nudge off a ledge. The crash pulls dogs away, even ones waiting beneath you. */
  knock: { reach: 0.5, fallTime: 1.5, noise: 14 },
  /** Seconds for each light, speeds in metres and seconds. `edge` is how far out of sight vehicles start. */
  traffic: { drive: 19, amber: 3, walk: 12, clear: 3, gapMin: 2.8, gapSpread: 11, edge: 58, accelerate: 2.8, brake: 5, brakeHard: 8, revTime: 1.3, missFear: 22 },
  /** A dog on a lead: how far it gets, how close you must be to excite it, how long its owner puts up with it. */
  lead: { length: 1.8, notice: 6, lungeTime: 4, calmTime: 7 },
  /** People who want you gone. They only ever frighten you: Fear, noise, and a flinch away from a stamping foot. */
  grump: {
    see: 7.5, notice: 1.9, hear: 8, chase: 2.15, glare: 1.1, windUp: 0.55, lose: 2.5, calm: 6, leash: 11, patience: 14,
    stampAt: 1.05, stampReach: 1.45, stampEvery: 1.4, stampFear: 18, stampNoise: 8, shove: 4, shoveTime: 0.45, bolt: 5, lean: 1.4,
    shoutFear: 8, shoutNoise: 9, throwEvery: 4, throwFear: 10, throwNoise: 12, flight: 0.55,
  },
  /** How far outside its own yard a territorial dog still minds you. It never crosses the line. */
  yard: { notice: 2.5 },
  /** The kind stranger. `adopts` is the share of runs in which they take you home, decided at the start. */
  kind: { see: 4.5, hear: 11, guard: 4, touch: 1.1, settle: 1.6, pet: 4, heals: 30, adopts: 0.02 },
  /** The house. Times in seconds, distances in metres, `...Fear` per metre closer to the hand. Nothing here can be failed. */
  home: {
    /** Leaning on the gate until it gives. It creaks, and swings back if you let go too soon. */
    push: 2.6, pushBack: 0.35, pushReach: 0.42, creakEvery: 0.8, creakNoise: 6,
    gateTime: 0.7, callAfter: 9, doorAt: 1.8, doorTime: 0.9, doorJump: 2.6,
    room: 0.9, serve: 1.7, settle: 3, settleRange: 0.75, kneel: 1.6,
    /** Simply being about, moving or not, is enough in the end: `company` seconds, or `settle` if you're too full to eat. */
    company: 8, companyRange: 3, remindEvery: 14,
    rush: 2, rushRange: 4.5, rushHold: 2.5, hissRange: 5, hissHold: 4, bolt: 4.5, boltFear: 15,
    startFear: 45, sneakFear: 30, trotFear: 75, falterAt: 88, brave: 60, calm: 3, stillCalm: 13,
    touch: 0.45, stroke: 5, lift: 2.4, reachOut: 0.3,
  },
  /** The kitten shut in a crate in the back lots. Pulling it open takes a while, holding still, and it creaks. */
  captive: { pull: 3.2, slip: 0.35, reach: 0.4, creakEvery: 0.9, creakNoise: 7, hear: 12, cryEvery: 6.5, look: 1.3, run: 3 },
  people: { brushRange: 0.4, brushFear: 12, meowRange: 4 },
  hiss: { durations: [3, 1.5, 0.7], range: 3, cooldown: 8 },
  /** Caught above this Condition, you lose the dog's `bite` and wriggle free; otherwise you lose a life. */
  caught: { surviveAbove: 50, pinTime: 1.2, headStart: 2 },
  fear: { pass: 30, passRange: 2.6, passCap: 50, mewAbove: 65, mewInterval: 7, mewWarning: 2, stillSpeed: 0.05 },
  /** Hunger and thirst in one. Below `low`, Energy refills slowly and rest stops healing; it never kills. */
  nourishment: {
    start: 35, low: 30, drain: 0.12, sprintDrain: 0.3, hungryRegen: 0.4,
    reach: 0.32, mealTime: 4, biteEvery: 0.55,
    /** Puddles take the edge off, but only food fills you up. */
    drinkRate: 4, drinkUpTo: 36,
  },
  respawn: { condition: 70, energy: 100, fear: 10, nourishment: 35 },
  lives: 9,
  restHeal: 6,
  /** Night deepens a little with each lost life, up to a cap. */
  darknessPerLife: 0.12, darknessMax: 0.45,
};
