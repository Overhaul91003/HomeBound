/** Recorded sounds. Where each one comes from is in `docs/assets.md`, and on the credits screen. */
const NAMES = ['bark1', 'bark2', 'bark3', 'bark4', 'growlsmall', 'growlbig', 'snarl', 'huff', 'claws1', 'claws2', 'claws3', 'claws4', 'claws5', 'claws6', 'meow', 'mew', 'hiss', 'purr', 'eat',
  'shoe1', 'shoe2', 'shoe3', 'shoe4', 'stamp', 'shout', 'mutter1', 'mutter2', 'coo', 'engine', 'horn', 'rev', 'city', 'rain', 'thunder1', 'thunder2',
  'creak1', 'creak2', 'gives', 'slam', 'latch', 'dish', 'crash', 'clang', 'clatter', 'nudge', 'heart'] as const;
export type Recording = (typeof NAMES)[number];
const files = new Map<Recording, Promise<ArrayBuffer | null>>();

/** Start downloading, before there is any audio to play them with. */
export function fetchRecordings() {
  for (const n of NAMES) if (!files.has(n)) files.set(n, fetch(`${import.meta.env.BASE_URL}sounds/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
}
/** Hand over each sound as soon as it's ready. One that fails is simply never handed over. */
export async function decodeRecordings(ctx: BaseAudioContext, ready: (name: Recording, sound: AudioBuffer) => void) {
  fetchRecordings();
  await Promise.all(NAMES.map(async (n) => {
    const raw = await files.get(n); if (!raw) return;
    try { ready(n, await ctx.decodeAudioData(raw.slice(0))); } catch { /* this browser can't read it: the sound made in code plays instead */ }
  }));
}
