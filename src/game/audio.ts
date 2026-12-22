import { attachScore, detachScore, musicEnabled, toggleMusic } from './score';
import { readVolume, writeVolume } from './volume';

type Tone = [offset: number, duration: number, frequency: number, level: number, wave: OscillatorType, endFrequency?: number];
type Noise = [offset: number, duration: number, frequency: number, level: number];
type Cue = { tones?: Tone[]; noise?: Noise[] };

const cues = {
  tap: { tones: [[0, 0.055, 515, 0.10, 'triangle', 355]] },
  start: { tones: [[0, 0.14, 392, 0.12, 'triangle'], [0.075, 0.2, 587, 0.11, 'sine']] },
  prep: {
    tones: [[0, 0.075, 330, 0.12, 'triangle', 410], [0.068, 0.15, 659, 0.12, 'sine'], [0.145, 0.18, 880, 0.08, 'sine']],
    noise: [[0, 0.045, 1250, 0.12]],
  },
  sleep: { tones: [[0, 0.19, 523, 0.11, 'sine'], [0.11, 0.24, 392, 0.10, 'sine'], [0.24, 0.26, 262, 0.08, 'triangle']] },
  alarm: {
    tones: [[0, 0.15, 850, 0.11, 'triangle', 940], [0, 0.10, 1710, 0.045, 'sine'],
      [0.19, 0.15, 970, 0.11, 'triangle', 870], [0.19, 0.10, 1906, 0.045, 'sine']],
    noise: [[0, 0.045, 3300, 0.09], [0.19, 0.045, 3300, 0.09]],
  },
  snooze: { tones: [[0, 0.18, 670, 0.15, 'triangle', 210], [0.1, 0.21, 190, 0.09, 'sine', 78]], noise: [[0, 0.09, 700, 0.08]] },
  wake: { tones: [[0, 0.14, 349, 0.11, 'triangle'], [0.08, 0.18, 523, 0.11, 'sine'], [0.16, 0.25, 698, 0.10, 'sine']] },
  pickup: { tones: [[0, 0.075, 535, 0.12, 'triangle', 790], [0.06, 0.15, 1047, 0.11, 'sine']], noise: [[0, 0.035, 2600, 0.11]] },
  pack: {
    tones: [[0.095, 0.08, 420, 0.12, 'triangle', 275], [0.15, 0.14, 740, 0.09, 'sine']],
    noise: [[0, 0.04, 950, 0.10], [0.032, 0.05, 1600, 0.13], [0.075, 0.045, 2900, 0.12]],
  },
  task: { tones: [[0, 0.09, 370, 0.12, 'triangle', 490], [0.072, 0.16, 622, 0.10, 'sine']], noise: [[0, 0.07, 1740, 0.11]] },
  door: { tones: [[0, 0.17, 185, 0.09, 'triangle', 105], [0.13, 0.07, 290, 0.07, 'sine']], noise: [[0.024, 0.16, 750, 0.15]] },
  step: { tones: [[0, 0.045, 131, 0.055, 'sine', 78]], noise: [[0, 0.042, 510, 0.095]] },
  sprint: { tones: [[0, 0.2, 160, 0.08, 'triangle', 540]], noise: [[0, 0.23, 1100, 0.14]] },
  warning: { tones: [[0, 0.10, 622, 0.12, 'triangle'], [0.125, 0.13, 831, 0.12, 'triangle']] },
  blocked: { tones: [[0, 0.10, 270, 0.095, 'triangle', 147]] },
  win: {
    tones: [[0, 0.16, 523, 0.14, 'triangle'], [0.10, 0.17, 659, 0.13, 'triangle'], [0.20, 0.18, 784, 0.12, 'triangle'],
      [0.32, 0.35, 1047, 0.13, 'sine'], [0.32, 0.32, 659, 0.08, 'triangle'], [0.32, 0.28, 262, 0.08, 'sine']],
    noise: [[0.31, 0.16, 2700, 0.10]],
  },
  miss: { tones: [[0, 0.16, 392, 0.13, 'triangle', 370], [0.14, 0.16, 311, 0.12, 'triangle'],
    [0.27, 0.31, 247, 0.11, 'triangle', 155], [0.28, 0.26, 110, 0.075, 'sine', 74]] },
} satisfies Record<string, Cue>;

const muteKey = 'snoopop.sfx-muted';
const masterLevel = 0.68;
const silence = 0.0001;
let enabled = readEnabled();
let volume = readVolume('snoopop.sfx-volume.v1');
export const soundVolume = () => volume;
export function setSoundVolume(value: number): void {
  volume = writeVolume('snoopop.sfx-volume.v1', value);
  if (context && master) master.gain.setTargetAtTime(enabled ? masterLevel * volume : 0, context.currentTime, 0.02);
}
let context: AudioContext | undefined;
let master: GainNode | undefined;
let noiseBuffer: AudioBuffer | undefined;
let resuming: Promise<void> | undefined;

function readEnabled(): boolean {
  try {
    return localStorage.getItem(muteKey) !== 'true';
  } catch {
    return true;
  }
}

function unlock(): void {
  if ((!enabled && !musicEnabled()) || typeof AudioContext === 'undefined') return;
  if (!context) {
    try {
      context = new AudioContext();
    } catch {
      return;
    }
    master = context.createGain();
    master.gain.value = enabled ? masterLevel * volume : 0;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 4;
    master.connect(limiter).connect(context.destination);
    attachScore(context, limiter);
  }
  if (context.state !== 'running' && !resuming) {
    resuming = context.resume().catch(() => {}).finally(() => { resuming = undefined; });
  }
}

export function bindSoundPlayback(): () => void {
  const gestures = ['pointerdown', 'pointerup', 'keydown'];
  for (const gesture of gestures) window.addEventListener(gesture, unlock, true);
  return () => {
    for (const gesture of gestures) window.removeEventListener(gesture, unlock, true);
    detachScore();
    if (context) void context.close().catch(() => {});
    context = undefined;
    master = undefined;
    noiseBuffer = undefined;
  };
}

export function soundEnabled(): boolean {
  return enabled;
}

export function toggleMusicPlayback(): boolean {
  const active = toggleMusic();
  if (active) unlock();
  return active;
}

export function toggleSound(): boolean {
  enabled = !enabled;
  if (enabled) unlock();
  if (context && master) {
    master.gain.setTargetAtTime(enabled ? masterLevel * volume : 0, context.currentTime, 0.012);
  }
  try {
    localStorage.setItem(muteKey, String(!enabled));
  } catch {
    // Sound still works when browser storage is blocked.
  }
  if (enabled) playSound('start');
  return enabled;
}

export function playSound(name: keyof typeof cues): void {
  if (!enabled || document.hidden) return;
  if (context?.state === 'running') play(cues[name]);
  else if (resuming) void resuming.then(() => {
    if (enabled && !document.hidden && context?.state === 'running') play(cues[name]);
  });
}

function play(cue: Cue): void {
  const audio = context;
  const output = master;
  if (!audio || !output) return;
  const time = audio.currentTime + 0.005;
  for (const [offset, duration, frequency, level, wave, endFrequency] of cue.tones ?? []) {
    const oscillator = audio.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, time + offset);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, time + offset + duration);
    voice(audio, output, oscillator, oscillator, time + offset, duration, level);
  }
  for (const [offset, duration, frequency, level] of cue.noise ?? []) {
    if (!noiseBuffer) {
      noiseBuffer = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = audio.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.75;
    source.connect(filter);
    voice(audio, output, source, filter, time + offset, duration, level);
  }
}

function voice(
  audio: AudioContext,
  output: GainNode,
  source: AudioScheduledSourceNode,
  signal: AudioNode,
  start: number,
  duration: number,
  level: number,
): void {
  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(silence, start);
  envelope.gain.exponentialRampToValueAtTime(level, start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(silence, start + duration);
  signal.connect(envelope).connect(output);
  source.start(start);
  source.stop(start + duration + 0.003);
  source.onended = () => {
    source.disconnect();
    if (signal !== source) signal.disconnect();
    envelope.disconnect();
  };
}
