# The Cat Distribution System: Homebound

**Nine lives. One mission. Find a home.**

### ▶ [Play it in your browser](https://homebound-psi.vercel.app)

Free, with nothing to install. You need a computer with a keyboard and mouse; it doesn't work on phones. Headphones help, because you often hear danger before you see it.

![The alley at dusk, seen from a kitten's height, with a stray dog ahead](docs/images/alley.jpeg)

## The vision

You are an abandoned kitten, 24 centimetres tall, crossing a city at night to reach the one house where somebody will take you in.

You can't fight. You survive by being small, quiet and observant: hiding under cars, slipping behind bins, climbing where dogs can't follow, and knowing when to keep still. The people are strangers. Most walk past, a few want you gone, and one or two are kind.

The game has one message: **life on the street is no alternative to a loving home. Adopt, don't abandon.** It tries to show this rather than lecture.

![Hiding beside a box on the footbridge as a big stray walks past](docs/images/bridge.jpeg)

## How to play

| Key | What it does |
|---|---|
| W A S D | Move |
| Mouse | Look |
| Shift | Sprint |
| C | Crouch or stand |
| Space | Small jump |
| F | Hiss. Each dog falls for it three times, a little less each time |
| Q | Meow. Someone may hear you, for better or worse |
| E | Eat, drink, push or pull |
| Esc | Pause |

Your progress is saved in your browser. Lose all nine lives and the journey starts again.

## What has been made

The whole journey can be played from the first box to the front door.

| Level | What you face |
|---|---|
| 1. The alley | One stray dog, and food that puts you in danger |
| 2. The back lots | Two dogs that hunt together, and somebody small who needs help |
| 3. The road | Four lanes of traffic, a dog on a lead, and a big stray that walks the footbridge |
| 4. The street of houses | Hostile people, a dog that guards its yard, and a small one that follows you under hedges |
| 5. The last garden | The biggest dog of all, between you and the last gate |
| The house | The ending |

Also in the game:

- Dogs of different sizes that see, hear and smell, and hunt in different ways
- Hunger, energy, fear and health
- Two or three ways through every level
- Dusk that turns to night, rain and thunder as you travel
- Recorded sound that comes from where things are, with captions
- Settings for look speed, camera movement, volume, captions and lightning flashes
- 154 automatic tests, including bots that play the whole game

## What is left to do

- [ ] Balance the difficulty with more real players
- [ ] Check the sound mix by ear
- [ ] A low quality setting for slower computers
- [ ] Keys you can change
- [ ] Checks in Firefox, Edge and Safari
- [ ] Climbing into closed boxes
- [ ] Better paws, and a shadow for the kitten

The detailed list is in [`docs/PROGRESS.md`](docs/PROGRESS.md), and the full design is in [`Game_Design.md`](Game_Design.md). Both give away the ending.

## Credits

Thank you to everyone who shares their work for free. Every file, with its source link and licence, is listed in [`docs/assets.md`](docs/assets.md).

**Models and surfaces**

| What | Who | Licence |
|---|---|---|
| Dogs, people and cars | [Quaternius](https://quaternius.com) | CC0 1.0 |
| Bins, boxes, the covered car, brick, asphalt and other surfaces | [Poly Haven](https://polyhaven.com) | CC0 1.0 |

**Sounds that require credit.** All were shortened and adjusted in loudness.

| What | Who | Licence |
|---|---|---|
| Dog growls ([small](https://commons.wikimedia.org/wiki/File:Dogs%27-Expectation-about-Signalers%27-Body-Size-by-Virtue-of-Their-Growls-pone.0015175.s006.ogg), [large](https://commons.wikimedia.org/wiki/File:Dogs%27-Expectation-about-Signalers%27-Body-Size-by-Virtue-of-Their-Growls-pone.0015175.s007.ogg)) | Faragó T, Pongrácz P, Miklósi Á, Huber L, Virányi Z and Range F, PLoS ONE | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) |
| [Paws and footsteps](https://opengameart.org/content/footsteps-on-different-surfaces) | congusbongus, from recordings by sabotovat and swuing | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Thunder](https://opengameart.org/content/thunder) | Jerimee | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Creaky light wooden door](https://opengameart.org/content/creaky-light-wooden-door) | fractilegames | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

**Other sounds** (CC0 or public domain): HaelDB, qubodup, AntumDeluge, Kerzoven, Zabuhailo, Mysid, admin_phpbb, rubberduck, mujtaba-io, GGBotNet, 15HPanska_Ruttner_Jan, IgnasD, Kresiek The Furry, TinyWorlds and bart.

**Made with** [Three.js](https://threejs.org), [Rapier](https://rapier.rs), [TypeScript](https://www.typescriptlang.org) and [Vite](https://vite.dev). Idea and design by [Aditya](https://github.com/Overhaul91003), built with [Claude Code](https://claude.com/claude-code).

## Run it on your own computer

You need [Node.js](https://nodejs.org).

```
git clone https://github.com/Overhaul91003/HomeBound.git
cd HomeBound
npm install
npm run dev
```

Then open the address it prints. `npm test` runs the tests, and `npm run build` makes the version that goes online.

## Licence

The game's own code is under the [MIT licence](LICENSE), © 2026 Aditya. You may use, change and share it as long as you keep that notice.

The models, surfaces and sounds made by other people keep their own licences, listed in [`docs/assets.md`](docs/assets.md). If you reuse the CC BY sounds, you must credit their creators too.
