import * as THREE from 'three';

/** One moment of the journey: sky overhead and at the horizon, haze, light from the sky and from the sun or moon. */
interface Moment { at: number; high: string; low: string; haze: string; sky: string; fill: number; beam: string; shine: number; far: number; wet: number }
const DAY: Moment[] = [
  { at: 0, high: '#3a4672', low: '#d98a58', haze: '#57454c', sky: '#d6b8b0', fill: 3.3, beam: '#ffb184', shine: 2.5, far: 44, wet: 0.75 },
  { at: 0.2, high: '#28325a', low: '#9a5d5c', haze: '#403c4e', sky: '#bcadc2', fill: 3, beam: '#dba89f', shine: 2.3, far: 40, wet: 0.66 },
  { at: 0.4, high: '#18213c', low: '#454766', haze: '#282d40', sky: '#aab4d6', fill: 2.8, beam: '#b7b9e2', shine: 2.5, far: 37, wet: 0.58 },
  { at: 0.55, high: '#111828', low: '#232b3b', haze: '#1b222e', sky: '#a9bbd8', fill: 2.7, beam: '#b5c7ea', shine: 2.6, far: 34, wet: 0.55 },
  { at: 0.82, high: '#0c111b', low: '#1a202b', haze: '#181e29', sky: '#a9bbd8', fill: 2, beam: '#b5c7ea', shine: 1.9, far: 33, wet: 0.55 },
  { at: 1, high: '#0a0e16', low: '#161b25', haze: '#161b25', sky: '#a9bbd8', fill: 1.9, beam: '#b5c7ea', shine: 1.8, far: 31, wet: 0.55 },
];
const a = new THREE.Color(), b = new THREE.Color();

/** The sky, the light it gives, and the rain, for any hour of the journey. */
export class Weather {
  readonly root = new THREE.Group();
  private dome: THREE.ShaderMaterial; private drops: THREE.ShaderMaterial; private lines: THREE.LineSegments;
  constructor() {
    this.dome = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { high: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // The glow lies lowest straight ahead, where the sun went down; a little noise hides the bands
      fragmentShader: `uniform vec3 high; uniform vec3 low; varying vec3 d;
        void main() { vec3 n = normalize(d); float up = clamp(n.y, 0., 1.), glow = exp(-up * 3.2) * (.62 + .38 * max(0., -n.z));
          vec3 c = mix(high, low, glow); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 200.; gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 20), this.dome); sky.renderOrder = -10; sky.frustumCulled = false;

    // Rain in a box that travels with you: each streak wraps round, so a few hundred are enough
    const n = 1100, at = new Float32Array(n * 6), end = new Float32Array(n * 2), turn = new Float32Array(n * 2), W = 9, H = 5;
    for (let i = 0; i < n; i++) { const p = [Math.random() * W, Math.random() * H, Math.random() * W]; at.set([...p, ...p], i * 6); end.set([0, 1], i * 2); turn.fill(i / n, i * 2, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1)); g.setAttribute('turn', new THREE.BufferAttribute(turn, 1));
    this.drops = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { eye: { value: new THREE.Vector3() }, time: { value: 0 }, amount: { value: 0 }, dry: { value: 0.35 }, house: { value: 0 } },
      vertexShader: `uniform vec3 eye; uniform float time; uniform float amount; uniform float dry; attribute float end; attribute float turn; varying float a; varying vec3 w;
        void main() { vec3 size = vec3(${W}., ${H}., ${W}.); vec3 p = position; p.y -= time * (6.5 + fract(position.x * 7.3) * 1.5); p.x += time * .35;
          vec3 corner = eye - vec3(${W / 2}, 1.2, ${W / 2}); p = corner + mod(p - corner, size); float near = distance(p.xz, eye.xz);
          p.y += end * .16; p.x -= end * .008; w = p; a = step(turn, amount) * (1. - end * .8) * smoothstep(dry, dry + .65, near) * (1. - smoothstep(3., 4.5, near)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      // None falls indoors or under the porch
      fragmentShader: 'uniform float house; varying float a; varying vec3 w; void main() { if (a <= 0. || w.y < 0. || (house > 0. && ((w.z < -45. && abs(w.x) < 1.2 && w.y < 2.4) || w.z < -46.))) discard; gl_FragColor = vec4(.72, .79, .92, a * .3); }',
    });
    this.lines = new THREE.LineSegments(g, this.drops); this.lines.frustumCulled = false; this.lines.renderOrder = 3;
    this.root.add(sky, this.lines);
  }
  update(o: { hour: number; rain: number; flash: number; covered: boolean; darkness: number; house: boolean; eye: THREE.Vector3; time: number }, scene: THREE.Scene, hemi: THREE.HemisphereLight, beam: THREE.DirectionalLight, fog: THREE.Fog) {
    // Each lost life brings the night on a little sooner
    const h = Math.min(1, o.hour + o.darkness * 0.45), i = Math.min(DAY.length - 2, Math.max(0, DAY.findIndex((m) => m.at > h) - 1)), k = h >= 1 ? 1 : (h - DAY[i].at) / (DAY[i + 1].at - DAY[i].at), p = DAY[h >= 1 ? DAY.length - 2 : i], q = DAY[h >= 1 ? DAY.length - 1 : i + 1];
    const mix = (x: number, y: number) => x + (y - x) * k, hue = (to: THREE.Color, x: string, y: string) => to.copy(a.set(x)).lerp(b.set(y), k), dim = 1 - o.darkness, u = this.dome.uniforms, r = this.drops.uniforms;
    hue(u.high.value as THREE.Color, p.high, q.high); hue(u.low.value as THREE.Color, p.low, q.low); hue(fog.color, p.haze, q.haze); hue(hemi.color, p.sky, q.sky); hue(beam.color, p.beam, q.beam);
    const bolt = b.set('#9fb4dc');
    (u.high.value as THREE.Color).multiplyScalar(dim).lerp(bolt, o.flash * 0.26); (u.low.value as THREE.Color).multiplyScalar(dim).lerp(bolt, o.flash * 0.34); fog.color.multiplyScalar(1 - o.darkness * 0.5).lerp(bolt, o.flash * 0.12);
    hemi.intensity = mix(p.fill, q.fill) * dim + o.flash * 2.6; beam.intensity = mix(p.shine, q.shine) * (1 - o.darkness * 0.7) + o.flash * 2; fog.far = mix(p.far, q.far) - o.darkness * 24; scene.environmentIntensity = mix(p.wet, q.wet);
    this.root.children[0].position.copy(o.eye); this.lines.visible = o.rain > 0;
    (r.eye.value as THREE.Vector3).copy(o.eye); r.time.value = o.time % 1000; r.amount.value = o.rain; r.dry.value = o.covered ? 1.1 : 0.35; r.house.value = o.house ? 1 : 0;
  }
}
