import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { DogState } from '../sim/dog';

export type Breed = 'a' | 'b' | 'c';
/** `height` is ground to ear tips in metres; a standing kitten is 0.24. `coat` recolours the main fur. */
export interface DogLook { name: string; breed: Breed; height: number; coat?: string }
/** The v1 cast. Size and coat make each dog recognisable at a glance. Only the alley dog is in the game so far. */
export const CAST: Record<'alley' | 'lotsSmall' | 'lotsBig' | 'street' | 'guard', DogLook> = {
  alley: { name: 'Alley stray', breed: 'a', height: 0.8 },
  lotsSmall: { name: 'Small back-lot stray', breed: 'c', height: 0.38 },
  lotsBig: { name: 'Big back-lot stray', breed: 'b', height: 0.92, coat: '#5b4a3a' },
  street: { name: 'Street dog', breed: 'c', height: 0.62, coat: '#8f7a63' },
  guard: { name: 'Guard dog', breed: 'b', height: 1.1 },
};
/** What the view needs to know about a dog; the simulation's Dog fits this. */
export interface DogPose { pos: { x: number; y?: number; z: number }; yaw: number; speed: number; state: DogState; crawling?: boolean }
type Clip = 'Idle' | 'Idle_2_HeadLow' | 'Walk' | 'Gallop' | 'Attack' | 'Idle_HitReact_Left';
export type DogModels = Record<Breed, GLTF>;

export async function loadDogs(): Promise<DogModels> {
  const loader = new GLTFLoader();
  const [a, b, c] = await Promise.all((['a', 'b', 'c'] as const).map((k) => loader.loadAsync(`${import.meta.env.BASE_URL}models/dog-${k}.glb`)));
  return { a, b, c };
}

export class DogView {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer; private actions = {} as Record<Clip, THREE.AnimationAction>; private current: Clip = 'Idle';
  private ears: THREE.Object3D[] = []; private earBack = 0; private pitch = 0; private pace = { Walk: 1, Gallop: 3 };

  constructor(models: DogModels, look: DogLook) {
    const gltf = models[look.breed], model = clone(gltf.scene);
    model.traverse((o) => {
      if (/^Ear1/.test(o.name)) this.ears.push(o);
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const m = (o.material as THREE.MeshStandardMaterial).clone();
      m.roughness = 0.9; m.metalness = 0;
      if (look.coat && (m.name === 'Main' || m.name === 'Material')) m.color.set(look.coat);
      o.material = m;
    });
    this.mixer = new THREE.AnimationMixer(model);
    for (const n of ['Idle', 'Idle_2_HeadLow', 'Walk', 'Gallop', 'Attack', 'Idle_HitReact_Left'] as Clip[]) {
      const clip = THREE.AnimationClip.findByName(gltf.animations, n);
      if (!clip) throw new Error(`Dog model ${look.breed} has no ${n} animation`);
      this.actions[n] = this.mixer.clipAction(clip);
    }
    this.actions.Idle_HitReact_Left.setLoop(THREE.LoopOnce, 1); this.actions.Idle_HitReact_Left.clampWhenFinished = true;
    this.actions.Idle.play(); this.mixer.update(0); model.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(model, true);
    model.scale.multiplyScalar(look.height / (size.max.y - size.min.y));
    model.rotation.y = Math.PI;
    this.root.add(model);
    this.pace = { Walk: this.groundSpeed(model, 'Walk', 0.6), Gallop: this.groundSpeed(model, 'Gallop', 0.35) };
    this.mixer.stopAllAction(); this.actions.Idle.reset().play();
  }
  /** Measure how fast the paws travel in a clip, so they don't skate over the ground. */
  private groundSpeed(model: THREE.Object3D, n: 'Walk' | 'Gallop', onGround: number): number {
    const hindPaw = model.getObjectByName('FFBL');
    if (!hindPaw) return n === 'Walk' ? 1 : 3;
    const a = this.actions[n], len = a.getClip().duration, tip = new THREE.Vector3();
    this.mixer.stopAllAction(); a.reset().play();
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 16; i++) {
      this.mixer.setTime((len * i) / 16); this.root.updateMatrixWorld(true);
      const z = hindPaw.getWorldPosition(tip).z;
      lo = Math.min(lo, z); hi = Math.max(hi, z);
    }
    return Math.max(0.2, (hi - lo) / (len * onGround));
  }
  private play(n: Clip, fade = 0.18) {
    if (n === this.current) return;
    this.actions[this.current].fadeOut(fade);
    this.actions[n].reset().fadeIn(fade).play();
    this.current = n;
  }
  update(dog: DogPose, dt: number, time: number) {
    // Flatten to the belly under low things
    this.root.scale.y += ((dog.crawling ? 0.5 : 1) - this.root.scale.y) * (1 - Math.exp(-12 * dt));
    const y = dog.pos.y ?? 0, was = this.root.position, went = Math.hypot(dog.pos.x - was.x, dog.pos.z - was.z);
    // Nose up or down the slope of a ramp
    if (went > 0.004 && went < 1) this.pitch += (Math.atan2(y - was.y, went) - this.pitch) * (1 - Math.exp(-8 * dt));
    this.root.position.set(dog.pos.x, y, dog.pos.z); this.root.rotation.set(this.pitch, dog.yaw, 0, 'YXZ');
    const s = dog.state, moving = dog.speed > 0.1;
    this.play(s === 'pin' ? 'Attack' : s === 'hesitate' ? 'Idle_HitReact_Left' : dog.speed > 2 ? 'Gallop' : moving ? 'Walk'
      : s === 'guard' ? (time % 3.2 < 1.1 ? 'Attack' : 'Idle_2_HeadLow') : s === 'search' ? 'Idle_2_HeadLow' : 'Idle');
    if (this.current === 'Walk' || this.current === 'Gallop')
      this.actions[this.current].timeScale = THREE.MathUtils.clamp(dog.speed / this.pace[this.current], 0.5, 1.8);
    // The mixer skips bones whose value hasn't changed, so take last frame's ear pose off first or it would build up
    for (const e of this.ears) e.rotateX(this.earBack);
    this.mixer.update(dt);
    // Ears: relaxed on patrol, pricked when alert, flat when startled
    const want = s === 'hesitate' ? 1 : s === 'patrol' ? 0.45 : 0;
    this.earBack += (want - this.earBack) * (1 - Math.exp(-10 * dt));
    for (const e of this.ears) e.rotateX(-this.earBack);
  }
}
