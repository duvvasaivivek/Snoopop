import { defaultOptions, validOptions, type GameOptions } from '../core/modes';

let selected: GameOptions = readOptions();
function readOptions(): GameOptions {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem('snoopop.options.v1') ?? 'null');
    if (validOptions(raw)) return { ...raw };
  } catch { /* Defaults also work without storage. */ }
  return { ...defaultOptions };
}
export function gameOptions(): GameOptions { return { ...selected }; }
export function saveOptions(value: GameOptions): void {
  selected = { ...value };
  try { localStorage.setItem('snoopop.options.v1', JSON.stringify(selected)); } catch { /* Session settings still work. */ }
}
export function tutorialDone(): boolean {
  try { return localStorage.getItem('snoopop.tutorial.v1') === 'true'; } catch { return false; }
}
export function finishTutorial(): void {
  try { localStorage.setItem('snoopop.tutorial.v1', 'true'); } catch { /* Help can be reopened. */ }
}
