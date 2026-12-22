import { readVolume, writeVolume } from './volume';
type Track = 'night' | 'morning' | 'street';

const arrangements = {
  night: { bpm: 74, bass: [48, 45, 41, 43], lead: [72, 0, 76, 79, 0, 76, 74, 0, 69, 0, 72, 76, 0, 74, 72, 0] },
  morning: { bpm: 105, bass: [48, 43, 45, 41], lead: [72, 76, 79, 0, 74, 79, 77, 0, 72, 76, 81, 79, 76, 74, 72, 0] },
  street: { bpm: 123, bass: [48, 46, 41, 43], lead: [72, 0, 76, 79, 74, 77, 79, 82, 81, 0, 77, 76, 74, 77, 79, 0] },
};
const preference = 'snoopop.music-muted';
let enabled = readMusic();
let volume = readVolume('snoopop.music-volume.v1');
export const musicVolume = () => volume;
export function setMusicVolume(value: number): void {
  volume = writeVolume('snoopop.music-volume.v1', value);
  syncLevel();
}
let track: Track | undefined;
let paused = false;
let intensity = 0;
let audio: AudioContext | undefined;
let output: GainNode | undefined;
let pulse: ReturnType<typeof setInterval> | undefined;
let beat = 0;
let next = 0;

function readMusic(): boolean {
  try { return localStorage.getItem(preference) !== 'true'; }
  catch { return true; }
}

export function musicEnabled(): boolean {
  return enabled;
}

export function toggleMusic(): boolean {
  enabled = !enabled;
  try { localStorage.setItem(preference, String(!enabled)); } catch { /* Storage is optional. */ }
  syncLevel();
  return enabled;
}

export function attachScore(context: AudioContext, destination: AudioNode): void {
  audio = context;
  output = context.createGain();
  output.gain.value = 0;
  output.connect(destination);
  pulse = setInterval(schedule, 60);
  document.addEventListener('visibilitychange', syncLevel);
  syncLevel();
}

export function detachScore(): void {
  if (pulse !== undefined) clearInterval(pulse);
  document.removeEventListener('visibilitychange', syncLevel);
  output?.disconnect();
  output = undefined;
  audio = undefined;
}

export function setMusicTrack(value?: Track): void {
  if (track !== value) {
    track = value;
    beat = 0;
    next = 0;
  }
  setMusicPaused(false);
  intensity = 0;
}

export function setMusicIntensity(value: number): void {
  intensity = Math.min(1, Math.max(0, value));
}

export function setMusicPaused(value: boolean): void {
  if (paused === value && value) return;
  paused = value;
  syncLevel();
}

function syncLevel(): void {
  if (!audio || !output) return;
  output.gain.setTargetAtTime(enabled && !paused && !document.hidden && track ? 0.42 * volume : 0, audio.currentTime, 0.06);
}

function schedule(): void {
  if (!audio || !output || !track || paused || !enabled || document.hidden || audio.state !== 'running') return;
  const arrangement = arrangements[track];
  const now = audio.currentTime;
  const interval = 30 / (arrangement.bpm + 24 * intensity);
  if (next < now || next > now + interval * 2) next = now + 0.02;

  while (next <= now + 0.13) {
    const index = beat % arrangement.lead.length;
    const melody = arrangement.lead[index];
    if (melody) note(audio, output, melody, next, interval * 0.94, 'triangle', 0.074);
    if (index % 4 === 0 || intensity > 0.35 && index % 2 === 0) {
      note(audio, output, arrangement.bass[Math.floor(index / 4)] - (index % 4 === 2 ? 12 : 0),
        next, interval * 1.04, 'sine', 0.10);
    }
    if (intensity > 0.6 && index % 2 === 1) note(audio, output, 88, next, 0.045, 'triangle', 0.023);
    next += interval;
    beat++;
  }
}

function note(audio: AudioContext, output: GainNode, midi: number, at: number, duration: number, wave: OscillatorType, level: number): void {
  const tone = audio.createOscillator();
  tone.type = wave;
  tone.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(level, at + 0.019);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  tone.connect(envelope).connect(output);
  tone.start(at);
  tone.stop(at + duration + 0.003);
  tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
}
