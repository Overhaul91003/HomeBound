import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Person, PersonLook } from '../sim/people';
import type { Missile } from '../sim/strangers';

const LOOKS: PersonLook[] = ['suit', 'hoodie', 'casual', 'dress', 'coat'];
export type PeopleModels = Record<PersonLook, GLTF>;
export async function loadPeople(): Promise<PeopleModels> {
  const loader = new GLTFLoader();
  return Object.fromEntries(await Promise.all(LOOKS.map(async (k) => [k, await loader.loadAsync(`${import.meta.env.BASE_URL}models/person-${k}.glb`)]))) as PeopleModels;
}
const SKIN = ['#8d5a3c', '#c58c66', '#5f3b28', '#d9a581', '#a06c48'], HAIR = ['#17120f', '#2b1c12', '#4a3524', '#5d5a58'];
const CLOTHES = ['#39424f', '#5a3535', '#3e4a3a', '#54483a', '#2c2f38', '#4a4458', '#5b5548', '#33454c'];

/** Someone in the street, seen mostly as shoes and trouser legs. */
export class PersonView {
  readonly root = new THREE.Group();
  readonly hand: THREE.Object3D | undefined;
  private bones: Record<'foot' | 'shin' | 'arm' | 'fore' | 'thighL' | 'shinL' | 'torso' | 'body' | 'footL' | 'footR', THREE.Object3D | undefined>; private tall: number; private before: [THREE.Object3D, THREE.Vector3, THREE.Quaternion][] = [];
  private parts: THREE.Mesh[] = []; private shadowed = true;
  private mixer: THREE.AnimationMixer; private walk: THREE.AnimationAction; private idle: THREE.AnimationAction; private pace: number;

  constructor(models: PeopleModels, look: PersonLook, shade: number) {
    const gltf = models[look], model = clone(gltf.scene), cloth = new THREE.Color(CLOTHES[shade % CLOTHES.length]);
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; this.parts.push(o);
      const m = (o.material as THREE.MeshStandardMaterial).clone(); m.roughness = 0.9; m.metalness = 0;
      if (/^Skin/.test(m.name)) m.color.set(SKIN[shade % SKIN.length]);
      else if (/^(Hair|Eyebrows)/.test(m.name)) m.color.set(HAIR[shade % HAIR.length]);
      else if (m.name !== 'Eye') m.color.lerp(cloth, 0.72).multiplyScalar(0.8);
      o.material = m;
    });
    this.mixer = new THREE.AnimationMixer(model);
    const clip = (n: string) => { const c = THREE.AnimationClip.findByName(gltf.animations, n); if (!c) throw new Error(`Person ${look} has no ${n} animation`); return this.mixer.clipAction(c); };
    this.walk = clip('Walk'); this.idle = clip('Idle_Neutral');
    this.idle.play(); this.mixer.update(0); model.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(model, true), tall = 1.62 + (shade % 4) * 0.06;
    model.scale.multiplyScalar(tall / (size.max.y - size.min.y)); model.rotation.y = Math.PI;
    this.root.add(model);
    const bone = (n: string) => model.getObjectByName(n.replace('.', '')) ?? model.getObjectByName(n);
    this.bones = { foot: bone('UpperLeg.R'), shin: bone('LowerLeg.R'), arm: bone('UpperArm.R'), fore: bone('LowerArm.R'), thighL: bone('UpperLeg.L'), shinL: bone('LowerLeg.L'), torso: bone('Torso'), body: bone('Body'), footL: bone('Foot.L'), footR: bone('Foot.R') };
    this.tall = tall;
    this.hand = model.getObjectByName('WristR') ?? model.getObjectByName('Wrist.R');
    // How fast the feet travel in the clip, so shoes don't slide over the ground
    this.idle.stop(); this.walk.play();
    const foot = model.getObjectByName('FootL') ?? model.getObjectByName('Foot.L'), at = new THREE.Vector3(), len = this.walk.getClip().duration;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 20 && foot; i++) { this.mixer.setTime((len * i) / 20); this.root.updateMatrixWorld(true); const z = foot.getWorldPosition(at).z; lo = Math.min(lo, z); hi = Math.max(hi, z); }
    this.pace = foot ? Math.max(0.4, (hi - lo) / (len * 0.6)) : 1.4;
    this.idle.play(); this.walk.time = (shade * 0.37) % len;
  }
  /** `yaw` is where you're looking: nobody far away or behind you is drawn, and only those close by cast a shadow. */
  update(p: Person, dt: number, eye: THREE.Vector3, yaw: number) {
    const dx = p.pos.x - eye.x, dz = p.pos.z - eye.z, d = Math.hypot(dx, dz), ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
    this.root.visible = d < 6 || (d < 34 && ahead > d * 0.45 - 2);
    const near = d < 11; if (near !== this.shadowed) { this.shadowed = near; for (const m of this.parts) m.castShadow = near; }
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z); this.root.rotation.y = p.yaw;
    if (!this.root.visible) return;
    const k = Math.min(1, p.speed / 0.5);
    this.walk.setEffectiveWeight(k); this.idle.setEffectiveWeight(1 - k);
    this.walk.setEffectiveTimeScale(Math.max(0.3, p.speed / this.pace));
    // The mixer only writes what has changed, so take off the last gesture before the next step
    for (const [o, at, turn] of this.before.splice(0)) { o.position.copy(at); o.quaternion.copy(turn); }
    this.mixer.update(dt);
    this.gesture(p.pose);
  }
  /** Lay a raised boot, a lifted arm or bent knees over whatever the body is doing. */
  private gesture({ foot, arm, crouch, reach }: Person['pose']) {
    if (foot < 0.01 && arm < 0.01 && crouch < 0.01) return;
    const b = this.bones; this.root.updateMatrixWorld(true);
    for (const o of Object.values(b)) if (o) this.before.push([o, o.position.clone(), o.quaternion.clone()]);
    // Turn a bone about the person's own left-right axis, whatever way the rig's axes point
    const swing = (o: THREE.Object3D | undefined, angle: number) => {
      if (!o?.parent || Math.abs(angle) < 0.001) return;
      const across = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion), q = o.parent.getWorldQuaternion(new THREE.Quaternion());
      o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(across.applyQuaternion(q.invert()), angle)); o.updateMatrixWorld(true);
    };
    // The feet hang from the rig's root, not the shins, so they have to be moved along with them
    const shift = (o: THREE.Object3D | undefined, up: number, ahead: number) => {
      if (!o?.parent) return;
      const at = o.getWorldPosition(new THREE.Vector3()); at.y += up; at.x -= Math.sin(this.root.rotation.y) * ahead; at.z -= Math.cos(this.root.rotation.y) * ahead;
      o.position.copy(o.parent.worldToLocal(at)); o.updateMatrixWorld(true);
    };
    const T = this.tall;
    shift(b.body, -crouch * T * 0.25, 0);
    swing(b.thighL, crouch * 1.5); swing(b.shinL, -crouch * 1.75); swing(b.foot, foot * 1.15 + crouch * 0.55); swing(b.shin, -foot * 1.25 - crouch * 2.0);
    shift(b.footR, foot * T * 0.17 + crouch * 0.05, foot * T * 0.13 - crouch * T * 0.2); shift(b.footL, 0, crouch * T * 0.13);
    swing(b.torso, -crouch * 0.35 - reach * 0.5); swing(b.arm, arm * 2.1 + crouch * 0.75); swing(b.fore, arm * 0.5 - reach * 0.75);
  }
}

/** Something thrown: it spins through the air, bounces once and lies where it fell. */
export class MissileView {
  readonly root = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 20), new THREE.MeshStandardMaterial({ color: '#7f8a92', roughness: 0.35, metalness: 0.8 }));
  private rest: { x: number; z: number } | null = null;
  constructor() { this.root.castShadow = true; this.root.visible = false; }
  update(m: Missile | null, time: number) {
    if (m) {
      const k = Math.min(1, m.t); this.root.visible = true; this.rest = { x: m.to.x, z: m.to.z };
      this.root.position.set(m.from.x + (m.to.x - m.from.x) * k, m.from.y + (0.035 - m.from.y) * k + Math.sin(k * Math.PI) * 0.35, m.from.z + (m.to.z - m.from.z) * k);
      this.root.rotation.set(time * 17, 0, time * 11);
    } else if (this.rest) { this.root.position.set(this.rest.x, 0.035, this.rest.z); this.root.rotation.set(Math.PI / 2, 0, 0.7); this.rest = null; }
  }
}

/** The lead: a cord from the owner's hand to the dog's neck. */
export class LeadView {
  readonly root = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), new THREE.MeshStandardMaterial({ color: '#7a2f26', roughness: 0.8 }));
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0);
  update(hand: THREE.Object3D | undefined, owner: Person, dog: { pos: { x: number; z: number }; yaw: number }, neck: number) {
    if (hand) hand.getWorldPosition(this.a); else this.a.set(owner.pos.x, 0.85, owner.pos.z);
    this.b.set(dog.pos.x - Math.sin(dog.yaw) * neck * 0.35, neck, dog.pos.z - Math.cos(dog.yaw) * neck * 0.35);
    const d = this.b.clone().sub(this.a), len = d.length();
    this.root.position.copy(this.a).addScaledVector(d, 0.5); this.root.scale.y = len;
    this.root.quaternion.setFromUnitVectors(this.up, d.divideScalar(len));
  }
}
