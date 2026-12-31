import { CFG } from './config';
import { CREDITS } from './credits';
import { AREAS, buildAlley, type Area } from './sim/alley';
import type { Dog, DogEvent, DogSize } from './sim/dog';
import type { DogPlan } from './sim/alley';
import { distXZ, wrapAngle, yawTo } from './sim/geometry';
import { Game, moveOn, readSave, type GameEvent, type Input, type Save } from './sim/game';
import { buildLots } from './sim/lots';
import { buildRoad } from './sim/road';
import { buildHouses } from './sim/houses';
import { buildGardens } from './sim/gardens';
import type { CaptiveEvent } from './sim/captive';
import type { HomeEvent } from './sim/home';
import { Grump, type GrumpEvent } from './sim/strangers';
import { KittenMover } from './sim/mover';
import { Sound } from './view/audio';
import { fetchRecordings } from './view/recordings';
import { CAST, loadDogs, type DogModels } from './view/dogs';
import { loadSet, type SetAssets } from './view/dressing';
import { View } from './view/scene';
import { loadPeople, type PeopleModels } from './view/people';
import { UI, type Settings } from './view/ui';

/** Try the other dogs in the alley with ?dog=small or ?dog=big, or start further on with ?area=lots, ?area=road, ?area=houses, ?area=gardens or ?area=house (past the last gate; add &friend to have let the other kitten out). These trials keep their own save. */
const query = new URLSearchParams(location.search), asked = query.get('dog');
const SIZE: DogSize | undefined = asked === 'small' || asked === 'big' ? asked : undefined;
/** Starts beyond the last gate, for looking at the ending. */
const AT_HOUSE = !SIZE && query.get('area') === 'house';
const FIRST: Area = AT_HOUSE ? 'gardens' : (!SIZE && AREAS.find((a) => a === query.get('area'))) || 'alley';
const TRIAL = SIZE ?? (AT_HOUSE ? 'house' : FIRST === 'alley' ? '' : FIRST), SAVE = `homebound.save${TRIAL && `.${TRIAL}`}`;
const LEVELS = { alley: buildAlley, lots: buildLots, road: buildRoad, houses: () => buildHouses(), gardens: () => buildGardens() }, PLACE = { alley: 'the alley', lots: 'the back lots', road: 'the road', houses: 'the street of houses', gardens: 'the last garden' };
const HINT: Record<Area, string> = {
  alley: 'You are alone. Warm light means shelter.',
  lots: 'Two dogs here. The big one can’t get under things. The small one can’t climb.',
  road: 'Cars only stop at the striped crossing. A big dog walks the footbridge: if you hear claws up there, get in a box.',
  houses: 'Heavy steps and muttering mean trouble. One dog never leaves its yard. The small one can follow you under a hedge, but not up a crate.',
  gardens: 'One big dog, one gate, and a window with the light on. Everything you’ve learned, once more.',
};
/** What you read on leaving an area. */
const ONWARD: Partial<Record<Area, [title: string, text: string]>> = {
  alley: ['Out of the alley', 'Beyond the fence are the back lots, and you can hear two dogs. You curl up in a box and rest a while.'],
  lots: ['Out of the back lots', 'Something roars past, then something else. A road. You find a dry box in a doorway and wait for your heart to slow.'],
  road: ['Across the road', 'It’s quieter here, and the windows are warm. You find a box against a garden wall, and sleep a little.'],
  houses: ['Through the last fence', 'The rain has set in. One more garden, and past its gate a window with the light on. You shelter in a box until you stop shaking.'],
};
/** What a trial of the ending begins with. */
const START: Save = { version: 2, area: 'gardens', lives: CFG.lives, hisses: [], condition: 100, safe: true, ...(query.has('friend') && { friend: true as const }) };
const lookOf = (d: DogPlan) => CAST[SIZE === 'small' ? 'lotsSmall' : SIZE === 'big' ? 'lotsBig' : d.look];
const NAME: Record<DogSize, string> = { small: 'small dog', medium: 'dog', big: 'big dog', guard: 'guard dog' };
const SETTINGS = 'homebound.settings', DT = 1 / 60;
const read = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
const write = (k: string, value: unknown) => { try { if (value === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(value)); } catch { /* private browsing: play on without saving */ } };
const loadSave = (): Save | null => { const s = readSave(read(SAVE)); return s && (!TRIAL || s.area === FIRST) ? s : null; };

const settings: Settings = { sensitivity: 1, bob: 0.7, volume: 0.8, captions: true, flashes: !matchMedia('(prefers-reduced-motion: reduce)').matches, ...read<Partial<Settings>>(SETTINGS) };
const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const sound = new Sound(); sound.volume = settings.volume;
const ui = new UI(settings, () => { sound.setVolume(settings.volume); write(SETTINGS, settings); });

/** Open with ?dogs to see the whole cast side by side from kitten height. */
function lineup(view: View) {
  ui.hide();
  const dogs = Object.values(CAST).map((look, i) => ({ look, x: -2.5 + i * 1.25, d: view.addDog(look) }));
  const list = document.createElement('p'); list.id = 'lineup';
  list.textContent = dogs.map((d) => `${d.look.name}, ${Math.round(d.look.height * 100)} cm`).join('   ·   ');
  document.body.append(list);
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000), time = now / 1000; last = now;
    dogs.forEach(({ x, d }) => d.update({ pos: { x, z: -3.6 }, yaw: Math.PI + 0.55, speed: 0, state: 'patrol' }, dt, time));
    view.draw({ x: 0, y: 0, z: -0.6, yaw: 0, pitch: 0.06, hour: 0.55, speed: 0, height: CFG.kitten.standHeight, fear: 0, hissing: 0, pinned: false, darkness: 0, bobAmount: 0, dogs: [], dt, time });
  };
  requestAnimationFrame(frame);
}

async function boot() {
  fetchRecordings();
  let level = LEVELS[loadSave()?.area ?? FIRST]();
  ui.show('Homebound', 'Loading…', [], { dark: true });
  let models: DogModels, set: SetAssets, crowd: PeopleModels;
  try { [models, set, crowd] = await Promise.all([loadDogs(), loadSet(), loadPeople()]); } catch {
    ui.show('The game didn’t finish loading', 'Check your connection, then reload the page.', [['Reload', () => location.reload()]], { dark: true });
    return;
  }
  let view: View;
  try { view = new View(canvas, models, set, crowd); view.load(level, level.dogs.map(lookOf)); } catch {
    ui.show('This browser can’t draw 3D', 'Homebound needs WebGL. Try a current version of Chrome, Edge or Firefox, or turn on hardware acceleration.', [], { dark: true });
    return;
  }
  if (new URLSearchParams(location.search).has('dogs')) return lineup(view);
  /** Build the area this save belongs to, if it isn't the one already standing. */
  const newGame = async (save: Save | null) => {
    const area = save?.area ?? FIRST;
    if (area !== level.area) { level = LEVELS[area](); view.load(level, level.dogs.map(lookOf)); }
    return new Game(level, await KittenMover.create(level.boxes, level.spawn, level.ramps), save, Math.random, SIZE);
  };
  let game = await newGame(loadSave() ?? (AT_HOUSE ? START : null));
  let running = false, yaw = level.spawnYaw, pitch = 0, crouch = false, hissing = 0, time = 0, acc = 0, prevT = performance.now();
  let prev = game.pos, cur = game.pos;
  const keys = new Set<string>(), tap = { jump: false, hiss: false, meow: false, eat: false };

  const play = () => {
    ui.hide(); ui.hud(true); sound.start(); running = true; keys.clear();
    canvas.requestPointerLock?.()?.catch?.(() => { /* a later click on the view retries */ });
  };
  const wake = () => { game.respawn(); yaw = level.spawnYaw; pitch = 0; crouch = false; prev = cur = game.pos; play(); };
  const restart = async () => {
    write(SAVE, null); game = await newGame(AT_HOUSE ? START : null); game.lucky = Math.random() < CFG.kind.adopts;
    yaw = level.spawnYaw; pitch = 0; crouch = false; prev = cur = game.pos; play();
    ui.hint(AT_HOUSE ? 'You are through the last gate.' : HINT[level.area], time, 8);
  };
  const enter = async (save: Save) => {
    game = await newGame(save);
    yaw = level.spawnYaw; pitch = 0; crouch = false; prev = cur = game.pos; play();
    ui.hint(HINT[level.area], time, 8);
  };
  const stop = () => { running = false; sound.suspend(); if (document.pointerLockElement) document.exitPointerLock(); };
  const menu = () => {
    const save = loadSave();
    ui.show('Homebound', `Nine lives. One mission. Find a home. Cross the city from the alley to the house with the light on. Get out of each place by the way through its far fence.`,
      [...(save ? [[`Continue in ${PLACE[save.area]} (${save.lives} ${save.lives === 1 ? 'life' : 'lives'})`, play], ['New game', () => void restart()]] : [['Start', () => void restart()]]) as [string, () => void][], ['Credits', credits]], { controls: true, settings: true });
  };
  const credits = () => ui.show('Credits', 'Homebound is built with work that generous people gave away for free.', [['Back', menu]], { credits: CREDITS });
  const pause = () => { if (running) { stop(); ui.show('Paused', level.road ? 'The traffic waits too.' : game.home?.safe ? 'There’s no hurry now.' : level.dogs.length > 1 ? 'The dogs wait too.' : 'The dog waits too.', [['Resume', play], ['New game', () => void restart()]], { controls: true, settings: true }); } };

  addEventListener('keydown', (e) => {
    if (!running) return;
    if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyC') crouch = !crouch;
    if (e.code === 'Space') { if (crouch) crouch = false; else tap.jump = true; }
    if (e.code === 'KeyF') tap.hiss = true;
    if (e.code === 'KeyQ') tap.meow = true;
    if (e.code === 'KeyE') tap.eat = true;
    if (e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', pause);
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
  canvas.addEventListener('click', () => { if (running && !document.pointerLockElement) canvas.requestPointerLock?.()?.catch?.(() => {}); });
  addEventListener('mousemove', (e) => {
    if (!running || document.pointerLockElement !== canvas || game.meal) return;
    yaw = wrapAngle(yaw - e.movementX * 0.0022 * settings.sensitivity);
    pitch = Math.max(-1.3, Math.min(1.4, pitch - e.movementY * 0.0022 * settings.sensitivity));
  });

  const side = (at: { x: number; y: number; z: number }) => {
    const a = wrapAngle(yawTo(game.pos, at) - yaw);
    return Math.abs(a) < 0.6 ? 'ahead' : Math.abs(a) > 2.4 ? 'behind you' : a > 0 ? 'to your left' : 'to your right';
  };
  const onDog = (d: Dog, e: DogEvent) => {
    const at = { ...d.pos, y: d.pos.y + 0.4 }, who = NAME[SIZE ?? level.dogs[game.dogs.indexOf(d)].size], cap = (s: string) => ui.caption(`A ${who} ${s} ${side(d.pos)}`, time);
    sound.voice = d.traits;
    switch (e) {
      case 'curious': sound.huff(at); cap('stops and listens'); break;
      case 'spotted': sound.bark(at); cap(level.dogs[game.dogs.indexOf(d)].lead ? 'lunges on its lead' : level.dogs[game.dogs.indexOf(d)].yard ? 'barks from its yard' : 'barks and runs'); break;
      case 'lost': sound.huff(at); cap('sniffs around'); break;
      case 'giveUp': if (level.dogs[game.dogs.indexOf(d)].lead) { sound.mutter(at); cap('is dragged away'); } else { sound.huff(at); cap('wanders off'); } break;
      case 'flinch': sound.yelp(at); cap('flinches'); write(SAVE, game.toSave()); break;
      case 'unimpressed': cap('growls. It isn’t fooled any more'); break;
    }
  };
  const caughtBy = () => {
    if (game.lostTo === 'car') return 'A car never saw you.';
    const d = game.dogs.indexOf(game.dog), n = NAME[SIZE ?? level.dogs[d].size]; return `The ${n} caught you.`;
  };
  const on = (e: GameEvent) => {
    switch (e) {
      case 'nudge': sound.nudge(); break;
      case 'nearMiss': ui.hint('It missed you by a whisker.', time, 2.5); break;
      case 'brushed': ui.hint('A shoe comes down beside you. They don’t look.', time, 3); break;
      case 'unheard': if (time > nextSnub) { nextSnub = time + 12; ui.hint('You call. Nobody looks down.', time, 3); } break;
      case 'startled': sound.land(); ui.hint('You jump away before you can think.', time, 2.5); break;
      case 'offer': ui.hint('Someone has stopped. They crouch, and put something down.', time, 5); break;
      case 'pet': sound.purr(); ui.hint('A warm hand rests on your back. For a moment, nothing is frightening.', time, 5); break;
      case 'leave': if (!game.lucky) ui.hint('They look back once, then walk on.', time, 5); write(SAVE, game.toSave()); break;
      case 'adopted': write(SAVE, null); stop(); ui.hud(false);
        ui.show('Someone stopped', `They don’t walk on. They open their coat, and carry you home. Lives left: ${game.lives}. Most strays never meet this person. You could be them.`, [['Play again from the start', () => void restart()]], { dark: true }); break;
      case 'step': sound.step(game.speed); break;
      case 'meow': sound.meow(); break;
      case 'mew': sound.meow(true); ui.hint('A mew slips out.', time); break;
      case 'breathCatch': sound.breath(); ui.hint('Your breath catches. Stay completely still.', time, 2); break;
      case 'hiss': case 'hissEmpty': sound.catHiss(); hissing = 0.8; break;
      case 'eatStart': sound.bite(); ui.hint('Head down, you can only listen. Move to stop.', time, 3); break;
      case 'bite': sound.bite(); break;
      case 'drinkStart': case 'lap': sound.lap(); break;
      case 'eatStop': write(SAVE, game.toSave()); break;
      case 'foodGone': ui.hint('Every scrap is gone. The ache in your belly eases.', time); break;
      case 'full': ui.hint(game.home?.safe ? 'You’re too full to eat, and that’s all right. It was put there for you.' : 'You couldn’t eat another bite.', time); break;
      case 'hungry': if (!game.home?.safe) ui.hint('Your belly aches. Until you eat or drink, you tire for longer and rest won’t heal you.', time, 6); break;
      case 'land': sound.land(); break;
      case 'pinned': sound.pin(); write(SAVE, game.toSave()); ui.hint('You wriggle free. Run!', time, 3); break;
      case 'lifeLost': write(SAVE, { ...game.toSave(), condition: CFG.respawn.condition, nourishment: Math.max(game.nourishment, CFG.respawn.nourishment) }); stop(); ui.hud(false);
        ui.show(`${game.lives} ${game.lives === 1 ? 'life' : 'lives'} left`, game.lives === 1 ? `${caughtBy()} This is the last chance.` : `${caughtBy()} You wake in your box, and the night is a little darker.`, [['Wake up', wake]], { dark: true }); break;
      case 'gameOver': write(SAVE, null); stop(); ui.hud(false);
        ui.show('Nine chances. One little life.', 'Every stray deserves a safe place to call home.', [['Start again', () => void restart()]], { dark: true }); break;
      case 'escaped': {
        stop(); ui.hud(false);
        const lives = `Lives left: ${game.lives}.`;
        const after = AREAS[AREAS.indexOf(level.area) + 1], [title, text] = ONWARD[level.area] ?? ['', ''];
        if (after && !SIZE) {
          const next = moveOn(game.toSave(), after); write(SAVE, next);
          ui.show(title, `${lives} ${text}${level.area === 'lots' && game.friend ? ' Somewhere ahead of you, something small is running too.' : ''}`, [['Go on', () => void enter(next)]], { dark: true }); break;
        }
        write(SAVE, null);
        ui.show(SIZE ? 'You made it out' : title, `${lives} ${SIZE ? 'That was a trial with a different dog.' : text}`, [['Play again from the start', () => void restart()]], { dark: true }); break;
      }
    }
  };

  /** The gate, and whoever lives behind the lit window. */
  const onHome = (e: HomeEvent) => {
    const h = game.home!, at = { ...h.pos, y: 1.4 }, gate = { ...h.at.push, y: 0.8 }, door = { x: 0, y: 1, z: -46 };
    switch (e) {
      case 'creak': sound.creak(gate); ui.caption('The gate creaks', time); break;
      case 'gateGives': sound.creak(gate, true); ui.hint('It gives. Go through.', time, 3); break;
      case 'gate': sound.gate(gate); write(SAVE, game.toSave()); ui.hint('The gate swings shut behind you. Nothing can follow you here.', time, 6); break;
      case 'callOut': ui.hint('There’s a light on. Someone might hear you if you call. (Q)', time, 6); break;
      case 'lamp': sound.steps(door); ui.caption('Footsteps, inside the house', time); break;
      case 'doorOpens': sound.latch(door); ui.hint('The door opens. Somebody looks down, and sees you.', time, 5); break;
      case 'giveRoom': sound.coo(at); ui.hint('They have a dish for you, and nowhere to put it. Step back a little.', time, 5); break;
      case 'foodDown': sound.dish({ ...h.at.serve, y: 0.1 }); ui.hint('A dish, still warm. They back away and leave you to it.', time, 5); break;
      case 'stepBack': sound.coo(at); ui.caption('A quiet voice says something kind', time); break;
      case 'kneels': sound.coo(at); ui.hint('They kneel, and hold out a hand. They don’t come any closer. That part is up to you.', time, 7); break;
      case 'tooFast': ui.hint('You both startle. They hold still, and wait.', time, 4); break;
      case 'hissedAt': ui.hint('They don’t shout. They only wait.', time, 4); break;
      case 'bolted': sound.coo(at); ui.hint('You run. When you look back, they’re still there.', time, 5); break;
      case 'falter': sound.breath(); ui.hint('Too fast. Your legs won’t go. Stop, and breathe.', time, 4); break;
      case 'nearlyThere': sound.breath(); ui.hint('You could touch it. Stay still until you stop shaking.', time, 5); break;
      case 'remind': ui.hint(h.state === 'quiet' ? 'There’s a light on in the house. Call, and someone might hear you. (Q)' : h.state === 'bring' ? 'They’re waiting to put the dish down. Step back a little.' : h.state === 'wait' ? 'Go and sit by the dish. You don’t have to eat.' : 'Go slowly up to the open hand, then keep still.', time, 7); break;
      case 'touched': sound.purr(); ui.hint('You lean your head into the hand. It doesn’t hurt.', time, 5); break;
      case 'lifted': sound.purr(); ui.hint('', time); met = false; break;
      case 'home': {
        write(SAVE, null); stop(); ui.hud(false);
        const after = () => ui.show('Somewhere, one is still out there', 'Most kittens on the street never find a door that opens. Shelters are full of the ones who were found. If you have room for one, adopt. If you already have one, don’t leave them behind.', [['Play again from the start', () => void restart()]], { home: true });
        ui.show('You found your home.', `Lives left: ${game.lives}.${game.lives === 1 ? ' All nine lives were worth it.' : ''}${game.friend ? ' The kitten from the crate got here first. It has kept you half the basket.' : ''}`, [['Go on', after]], { home: true });
      }
    }
  };

  /** The other kitten, heard before it's seen. */
  const onCaptive = (e: CaptiveEvent) => {
    const at = { ...game.captive!.pos, y: 0.15 };
    switch (e) {
      case 'cry': sound.cry(at); ui.caption(`A small cry ${side(at)}`, time); if (!heardCry) { heardCry = true; ui.hint('That wasn’t you. Somebody else is crying.', time, 5); } break;
      case 'creak': sound.creak(at); ui.caption('The crate creaks', time); break;
      case 'free': sound.creak(at, true); sound.cry(at); write(SAVE, game.toSave()); ui.hint('It’s smaller than you are. It looks at you for one breath.', time, 4); break;
      case 'gone': ui.hint('Through the gap in the fence, and gone. Run, little one.', time, 5); break;
    }
  };
  let heardCry = false, met = false, flash = 0, nextSnub = 0, nextTick = 0, nextCar = 0;
  const strides = new Map<number, number>();
  /** What an unfriendly person does, as heard and read. */
  const onGrump = (e: GrumpEvent) => {
    const say = (s: string) => ui.caption(`${s} ${side(e.at)}`, time);
    switch (e.kind) {
      case 'mutter': if (distXZ(e.at, cur) < 12) { sound.mutter(e.at); if (distXZ(e.at, cur) < 9) say('Someone mutters angrily'); } break;
      case 'shout': sound.shout(e.at); say('Someone shouts at you'); break;
      case 'stamp': sound.stamp(e.at); say('A boot slams down'); break;
      case 'throw': sound.shout(e.at, true); break;
      case 'clatter': sound.clatter(e.at); say('Something clatters down'); break;
      case 'satisfied': case 'giveUp': sound.mutter(e.at); say('The heavy steps turn away'); break;
    }
  };
  /** Everything you hear and read about the traffic and the crowd. */
  const street = (dt: number) => {
    const t = game.traffic;
    sound.traffic(t ? t.cars.map((c) => ({ id: c.id, at: t.at(c), speed: c.speed, van: c.kind === 'van' })) : [], dt);
    for (const e of game.grumpEvents.splice(0)) onGrump(e);
    game.walkers.forEach((w, i) => {
      const s = (strides.get(i) ?? 0) + w.speed * dt; strides.set(i, s % 0.72);
      if (s >= 0.72 && distXZ(w.pos, cur) < 9) sound.shoe(w.pos, w instanceof Grump);
    });
    if (!t) return;
    for (const e of t.events.splice(0)) { sound[e.kind](e.at); if (e.kind === 'horn') ui.caption(`A horn blares ${side(e.at)}`, time); }
    const { x0, x1 } = t.road.crossing;
    if (time > nextTick) { nextTick = time + (t.light === 'walk' ? 0.13 : 0.9); sound.tick({ x: (x0 + x1) / 2, y: 1, z: cur.z > -11.9 ? -4.8 : -19 }); }
    const coming = t.cars.filter((c) => Math.abs(t.road.lanes[c.lane].z - cur.z) < 3.2 && t.eta(c, cur.x) < 3).sort((a, b) => t.eta(a, cur.x) - t.eta(b, cur.x))[0];
    if (coming && time > nextCar) { nextCar = time + 1.6; ui.caption(`A ${coming.kind} is coming ${side(t.at(coming))}`, time); }
  };
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - prevT) / 1000); prevT = now;
    flash *= Math.exp(-5 * dt); // one flash that fades over about half a second, never a flicker
    if (running) {
      time += dt; acc += dt; hissing = Math.max(0, hissing - dt);
      while (acc >= DT && running) {
        acc -= DT;
        const h = (k: string) => (keys.has(k) ? 1 : 0);
        const input: Input = { forward: h('KeyW') - h('KeyS'), right: h('KeyD') - h('KeyA'), sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'), crouch, yaw, ...tap };
        tap.jump = tap.hiss = tap.meow = tap.eat = false;
        prev = cur; game.step(DT, input); cur = game.pos;
        for (const { dog, event } of game.dogEvents.splice(0)) onDog(game.dogs[dog], event);
        for (const at of game.crashes.splice(0)) { sound.crash(at); ui.caption(`A tin crashes down ${side(at)}`, time); }
        for (const e of game.storm.events.splice(0)) if (e === 'thunder') { sound.thunder(); ui.caption('Thunder rolls. It covers small sounds', time); } else if (settings.flashes) flash = 1;
        for (const e of game.captiveEvents.splice(0)) onCaptive(e);
        for (const e of game.homeEvents.splice(0)) onHome(e);
        for (const e of game.events.splice(0)) on(e);
      }
      if (game.meal?.kind === 'food' && distXZ(cur, game.meal.at) > 0.03) yaw = wrapAngle(yaw + wrapAngle(yawTo(cur, game.meal.at) - yaw) * (1 - Math.exp(-10 * dt)));
      const near = game.meal || game.pinned > 0 ? null : game.inReach;
      ui.prompt(near ? (near.kind === 'food' ? (game.full && game.home?.safe ? 'E  Sniff the dish' : 'E  Eat') : 'E  Drink') : game.nudgeable >= 0 ? 'E  Push it off' : game.atGate && !game.pushing ? 'E  Push the gate' : game.atCrate && !game.pushing ? 'E  Pull the crate open' : ''); ui.headDown(!!game.meal);
      sound.listener(cur, yaw); game.dogs.forEach((d, i) => sound.dog(i, d.state, d.speed, { ...d.pos, y: d.pos.y + 0.4 }, time, d.traits, !!level.dogs[i].yard)); sound.heart(game.fear, time); sound.city(level.road ? 1 : level.area === 'houses' ? 0.35 : 0, dt); sound.rain(game.rain, game.target.concealed || !!game.home?.carrying, dt); street(dt);
      // In their arms your head turns with them, towards the open door
      if (game.friend && !met && game.home?.carrying && game.home.pos.z < -46) { met = true; ui.hint('There’s somebody in the basket already. You know that face.', time, 9); }
      if (game.home?.carrying) { yaw = wrapAngle(yaw + wrapAngle(game.home.yaw - yaw) * (1 - Math.exp(-1.6 * dt))); pitch += (-0.05 - pitch) * (1 - Math.exp(-1.6 * dt)); }
      ui.update({ lives: game.lives, energy: game.energy, fear: game.fear, condition: game.condition, nourishment: game.nourishment, hissing: hissing > 0 }, time);
    }
    const k = acc / DT, mix = (a: number, b: number) => a + (b - a) * k;
    view.draw({ x: mix(prev.x, cur.x), y: mix(prev.y, cur.y), z: mix(prev.z, cur.z), yaw, pitch, speed: running ? game.speed : 0, height: game.mover.height, fear: game.fear, hissing, pinned: game.pinned > 0, darkness: game.darkness, bobAmount: settings.bob, dogs: game.dogs, traffic: game.traffic, walkers: game.walkers, knocked: game.knocked, meal: game.meal && { reach: game.meal.kind === 'food' ? distXZ(cur, game.meal.at) : 0.2 }, food: game.food.map((f, i) => (game.served(i) ? f : -1)), home: game.home, hour: game.hour, rain: game.rain, flash: settings.flashes && flash > 0.01 ? flash : 0, covered: game.target.concealed, captive: game.captive, friend: game.friend, dt, time });
  };
  menu();
  requestAnimationFrame(frame);
  if (import.meta.env.DEV) Object.assign(window, { __hb: { sound, get game() { return game; }, look: (y: number, p = 0) => { yaw = y; pitch = p; }, view } });
}
void boot();
