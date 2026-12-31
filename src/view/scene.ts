import * as THREE from 'three';
import { CFG } from '../config';
import type { Level } from '../sim/alley';
import { LeadDog, type Person } from '../sim/people';
import type { Traffic } from '../sim/traffic';
import { Grump, Kind } from '../sim/strangers';
import { LeadView, MissileView, PersonView, type PeopleModels } from './people';
import { VehiclesView } from './vehicles';
import { DishView, FoodView } from './food';
import { TinView } from './tin';
import { dress, type Live, type SetAssets } from './dressing';
import type { Home } from '../sim/home';
import type { Captive } from '../sim/captive';
import { CrateView, FriendView } from './friend';
import { Weather } from './weather';
import { DogView, type DogLook, type DogModels, type DogPose } from './dogs';

/** A small made-up night sky with a few warm windows, so wet ground and metal have something to reflect. */
function nightSky(renderer: THREE.WebGLRenderer) {
  const sky = new THREE.Scene(), c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#33415c'); g.addColorStop(0.45, '#4a5874'); g.addColorStop(0.52, '#1a1c22'); g.addColorStop(1, '#0c0c0f');
  x.fillStyle = g; x.fillRect(0, 0, 4, 128);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide })));
  for (const [px, py, pz] of [[-9, 6, -3], [9, 4, 5], [-8, 3, 9], [2, 3, -14]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb765').multiplyScalar(6), side: THREE.DoubleSide }));
    w.position.set(px, py, pz); w.lookAt(0, 0, 0); sky.add(w);
  }
  const gen = new THREE.PMREMGenerator(renderer), env = gen.fromScene(sky, 0.02).texture;
  gen.dispose();
  return env;
}

export class View {
  readonly renderer: THREE.WebGLRenderer; readonly camera = new THREE.PerspectiveCamera(78, 1, 0.015, 60);
  private scene = new THREE.Scene(); private dogs: DogView[] = []; private tins: TinView[] = []; private env: THREE.Texture; private paws: THREE.Group[] = [];
  private hemi = new THREE.HemisphereLight('#a9bbd8', '#6b5d52', 2.7); private moon = new THREE.DirectionalLight('#b5c7ea', 2.6);
  private fog = new THREE.Fog('#1b222e', 4, 34);
  private people: PersonView[] = []; private leads: LeadView[] = []; private missiles: MissileView[] = []; private vehicles: VehiclesView | null = null; private live: Live = {}; private weather = new Weather(); private crate: CrateView | null = null; private guest: FriendView | null = null;
  private foods: (FoodView | DishView)[] = []; private dip = 0;
  private stir = 1; private bob = 0; private eye = CFG.kitten.standHeight * 0.85; private rise = 0;

  constructor(canvas: HTMLCanvasElement, private models: DogModels, private set: SetAssets, private crowd: PeopleModels) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.camera.rotation.order = 'YXZ';

    this.env = nightSky(this.renderer);
    this.moon.castShadow = true; this.moon.shadow.mapSize.set(2048, 2048); this.moon.shadow.bias = -0.0006; this.moon.shadow.normalBias = 0.01;
    this.moon.shadow.camera.up.set(1, 0, 0);

    const fur = new THREE.MeshStandardMaterial({ color: '#c98f55', roughness: 1 }), toe = new THREE.MeshStandardMaterial({ color: '#efe3d0', roughness: 1 });
    for (const s of [-1, 1]) {
      const paw = new THREE.Group();
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.16, 4, 10), fur); leg.rotation.x = 1.1; leg.position.set(0, 0.03, 0.078);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 10), toe); foot.scale.set(1, 0.7, 1.25);
      paw.add(leg, foot); paw.userData.side = s;
      this.paws.push(paw); this.camera.add(paw);
    }
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  /** Put up an area, replacing whatever was there. */
  load(level: Level, looks: DogLook[]) {
    const old = this.scene, shared = new Set<unknown>();
    // Models and textures are loaded once and used again; only what was built for the old area goes
    for (const g of [...Object.values(this.models), ...Object.values(this.set.models), ...Object.values(this.crowd)]) g.scene.traverse((o) => { if (o instanceof THREE.Mesh) shared.add(o.geometry); });
    old.remove(this.camera, this.weather.root);
    old.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Sprite)) return;
      if (!shared.has(o.geometry) && !(o instanceof THREE.SkinnedMesh)) (o.geometry as THREE.BufferGeometry).dispose();
      // Anything let go of here that a later area uses again is simply sent to the graphics card afresh
      for (const m of [o.material].flat() as THREE.Material[]) { for (const t of Object.values(m)) if (t instanceof THREE.Texture && t !== this.env) t.dispose(); m.dispose(); }
    });
    this.moon.shadow.map?.dispose(); this.moon.shadow.map = null;

    this.scene = new THREE.Scene();
    this.scene.fog = this.fog; this.scene.add(this.weather.root);
    this.scene.environment = this.env; this.scene.environmentIntensity = 0.55;
    this.live = dress(this.scene, level, this.set);
    const walking = [...(level.people ?? []), ...(level.grumps ?? []), ...(level.kind ? [level.kind] : []), ...(level.home ? [{ look: level.home.look, shade: level.home.shade }] : []), ...level.dogs.flatMap((d) => (d.lead ? [d.lead] : []))];
    this.people = walking.map((p) => new PersonView(this.crowd, p.look, p.shade));
    this.leads = level.dogs.flatMap((d) => (d.lead ? [new LeadView()] : []));
    this.missiles = (level.grumps ?? []).map(() => new MissileView());
    this.vehicles = level.road ? new VehiclesView(this.set.models.car.scene) : null;
    if (this.vehicles) this.scene.add(this.vehicles.root);
    this.foods = level.foods.map((f) => (f.dish ? new DishView(f) : new FoodView(f))); this.tins = level.knocks.map((k) => new TinView(k));
    this.crate = level.captive ? new CrateView(level.captive) : null; this.guest = level.home ? new FriendView() : null;
    for (const x of [this.crate, this.guest]) if (x) this.scene.add(x.root);
    this.dogs = looks.map((l) => new DogView(this.models, l));

    const { minX, maxX, minZ } = level.bounds, wide = maxX - minX;
    this.moon.position.set(3.5, 12, minZ / 2 + 6); this.moon.target.position.set(0, 0, minZ / 2);
    const half = -minZ / 2 + 3.5;
    Object.assign(this.moon.shadow.camera, { left: -half, right: half, top: wide / 2 + 5, bottom: -wide / 2 - 5, near: 1, far: 34 }); this.moon.shadow.camera.updateProjectionMatrix();
    this.scene.add(this.hemi, this.moon, this.moon.target, this.camera, ...[...this.dogs, ...this.foods, ...this.tins, ...this.people, ...this.leads, ...this.missiles].map((x) => x.root));
    // Warm light means shelter: the lamp over the den, and the glow beyond the way out
    const den = new THREE.PointLight('#ffb765', 13, 9, 1.7); den.position.set(level.den.minX + 0.2, 2.75, level.den.minZ - 0.6);
    const hole = { alley: 0, lots: 3, road: -3, houses: 0, gardens: 0 }[level.area], out = new THREE.PointLight('#ffb765', 9, 9, 1.6); out.position.set(hole, 0.9, minZ - 1.2);
    if (level.home) out.position.set(-0.4, 1.2, level.home.line - 0.6);
    this.scene.add(den, out);
    this.dip = 0; this.bob = 0;
  }
  /** Extra dogs for the line-up page; they stand still and idle. */
  addDog(look: DogLook) { const d = new DogView(this.models, look); this.scene.add(d.root); return d; }
  private resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }

  draw(o: { x: number; y: number; z: number; yaw: number; pitch: number; speed: number; height: number; fear: number; hissing: number; pinned: boolean; darkness: number; bobAmount: number; dogs: DogPose[]; knocked?: (number | null)[]; traffic?: Traffic | null; walkers?: Person[]; meal?: { reach: number } | null; food?: number[]; home?: Home | null; /** Time over the whole journey, rain and lightning, all 0 to 1. */ hour?: number; rain?: number; flash?: number; covered?: boolean; captive?: Captive | null; /** The kitten you let out has found the house too. */ friend?: boolean; dt: number; time: number }) {
    const { dt, time } = o, ease = 1 - Math.exp(-12 * dt);
    this.eye += (o.height * 0.85 - this.eye) * ease;
    this.rise += ((o.hissing > 0 ? 0.05 : 0) - this.rise) * ease;
    this.bob += o.speed * dt * (o.speed > 2 ? 11 : 17);
    const amp = Math.min(1, o.speed / 2.5) * 0.011 * o.bobAmount, tremble = (Math.max(0, o.fear - 50) / 50) * (o.home?.safe ? 0.005 : 0.0025) * o.bobAmount;
    this.camera.position.set(o.x, Math.max(0.05, o.y + this.eye + this.rise + Math.sin(this.bob) * amp + Math.sin(time * 31) * tremble - (o.pinned ? 0.08 : 0)), o.z);
    // Head down in food: the view drops until only the ground just ahead is left
    this.dip += ((o.meal ? 1 : 0) - this.dip) * (1 - Math.exp(-9 * dt));
    const c = this.camera.position, lean = this.dip * Math.max(0, Math.min(0.14, (o.meal?.reach ?? 0.2) - 0.07));
    c.x -= Math.sin(o.yaw) * lean; c.z -= Math.cos(o.yaw) * lean;
    c.y += (o.y + 0.115 + Math.sin(time * 11) * 0.004 * o.bobAmount - c.y) * this.dip;
    this.foods.forEach((f, i) => f.update(o.food?.[i] ?? 1, time));
    this.camera.rotation.set(o.pitch + (-1.05 - o.pitch) * this.dip, o.yaw, Math.sin(this.bob / 2) * amp * 0.5 + (o.pinned ? 0.35 : 0));
    for (const p of this.paws) {
      const s = p.userData.side as number, swing = Math.sin(this.bob / 2 + (s > 0 ? Math.PI : 0)), k = Math.min(1, o.speed / 1.3);
      const show = Math.max(k > 0.1 ? k : 0, o.hissing > 0 ? 1 : 0, o.pitch < -0.5 || this.dip > 0.5 ? 1 : 0);
      p.position.x = s * (o.hissing > 0 ? 0.062 : 0.04);
      p.position.y += ((show ? -0.092 + Math.max(0, swing) * 0.018 * k : -0.16) - p.position.y) * ease;
      p.position.z = -0.13 - swing * 0.028 * k;
    }
    this.weather.update({ hour: o.hour ?? 0.55, rain: o.rain ?? 0, flash: o.flash ?? 0, covered: !!o.covered, darkness: o.darkness, house: !!o.home, eye: this.camera.position, time }, this.scene, this.hemi, this.moon, this.fog);
    this.dogs.forEach((d, i) => { d.root.visible = !!o.dogs[i]; if (o.dogs[i]) d.update(o.dogs[i], dt, time); });
    this.crate?.update(o.captive ?? null, time);
    // Curled up in the basket in the hall; it lifts its head as you're carried in
    if (this.guest) { this.guest.root.visible = !!o.friend; const awake = o.home?.state === 'carry' && o.home.pos.z < -45.6; this.stir += ((awake ? 0 : 1) - this.stir) * (1 - Math.exp(-2.2 * dt)); this.guest.pose(0.85, 0.2, -49.58, Math.PI + 0.25, 0, time, 0.5 * (1 - this.stir), this.stir); }
    this.vehicles?.update(o.traffic ?? null);
    if (o.traffic) this.live.lights?.(o.traffic.light, time);
    this.live.home?.(o.home ?? null, dt);
    this.people.forEach((p, i) => { if (o.walkers?.[i]) p.update(o.walkers[i], dt, this.camera.position, o.yaw); if (o.walkers?.[i] instanceof Kind && !(o.walkers[i] as Kind).visible) p.root.visible = false; });
    if (o.home && !o.home.visible) this.people[this.people.length - this.leads.length - 1].root.visible = false;
    (o.walkers ?? []).filter((w) => w instanceof Grump).forEach((g, i) => this.missiles[i]?.update(g.missile, time));
    // Whoever holds a lead comes last in the list of people
    o.dogs.filter((d) => d instanceof LeadDog).forEach((d, i) => { const holder = this.people[this.people.length - this.leads.length + i]; this.leads[i].root.visible = holder.root.visible; this.leads[i].update(holder.hand, d.owner, d, 0.42); });
    this.tins.forEach((t, i) => t.update(o.knocked?.[i] ?? null));
    this.renderer.render(this.scene, this.camera);
  }
}
