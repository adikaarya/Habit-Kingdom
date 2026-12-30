const STORAGE_KEY = 'kerajaan-habit-muted';

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (isSfxMuted()) return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage quota errors
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'square',
  gainPeak = 0.055
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playDoneSfx() {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.09, 'square', 0.04); // C5
  playTone(ctx, 659.25, 0.07, 0.09, 'square', 0.045); // E5
  playTone(ctx, 783.99, 0.14, 0.16, 'triangle', 0.06); // G5
}

export function playMissSfx() {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 311.13, 0, 0.12, 'triangle', 0.05); // Eb4
  playTone(ctx, 261.63, 0.1, 0.2, 'triangle', 0.045); // C4
}

export function playMonumentSfx() {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.1, 'square', 0.04);
  playTone(ctx, 659.25, 0.09, 0.1, 'square', 0.04);
  playTone(ctx, 783.99, 0.18, 0.1, 'square', 0.045);
  playTone(ctx, 1046.5, 0.27, 0.34, 'triangle', 0.065);
}

export function playTruceSfx() {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 392.0, 0, 0.16, 'sine', 0.05); // G4
  playTone(ctx, 523.25, 0.1, 0.22, 'sine', 0.05); // C5
  playTone(ctx, 659.25, 0.2, 0.28, 'triangle', 0.045); // E5
}

export function playTapSfx() {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 620, 0, 0.04, 'triangle', 0.025);
}

export function playStageUpSfx() {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.08, 'square', 0.038); // C5
  playTone(ctx, 659.25, 0.06, 0.08, 'square', 0.04); // E5
  playTone(ctx, 783.99, 0.12, 0.09, 'square', 0.042); // G5
  playTone(ctx, 987.77, 0.19, 0.1, 'triangle', 0.05); // B5
  playTone(ctx, 1046.5, 0.27, 0.24, 'triangle', 0.06); // C6
}

export function playPlaceSfx() {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 220, 0, 0.06, 'triangle', 0.06); // crisp thud
  playTone(ctx, 440, 0.04, 0.09, 'square', 0.032); // A4 chime
  playTone(ctx, 659.25, 0.09, 0.14, 'triangle', 0.045); // E5
}

export function playBulldozeSfx() {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 155, 0, 0.14, 'sawtooth', 0.04); // low rumble
  playTone(ctx, 120, 0.08, 0.18, 'triangle', 0.055);
  playTone(ctx, 92, 0.16, 0.24, 'triangle', 0.045);
}
