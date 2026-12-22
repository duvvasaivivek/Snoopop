import Phaser from 'phaser';
import { difficulties, modes, type Mode } from '../core/modes';
import { setSoundVolume, soundVolume } from './audio';
import { finishTime, personalBest } from './personalBest';
import { finishTutorial, gameOptions, saveOptions } from './preferences';
import { musicVolume, setMusicVolume } from './score';
import { button, label, palette, panel, soundButton } from './visuals';
import { fitLayout, reveal } from './viewport';

export class PagesScene extends Phaser.Scene {
  constructor() { super('pages'); }

  create({ page, next = 'menu' }: { page: 'modes' | 'help' | 'settings' | 'bests'; next?: string }): void {
    reveal(this);
    const view = this.add.container(0, 0);
    const titles = { modes: 'Game Modes', help: 'How to Play', settings: 'Settings', bests: 'Personal Bests' };
    view.add([panel(this, 488, 444), label(this, 0, -182, titles[page], 32, palette.cream, true)]);
    const close = () => {
      if (page === 'help') finishTutorial();
      this.scene.start(next);
    };
    view.add(button(this, 0, 179, 160, next === 'menu' ? 'Back' : 'Let’s play', close));
    const keys: Array<() => void> = [];
    const options = gameOptions();
    if (page === 'modes') {
      const status = label(this, 0, 113, '', 15, palette.amber);
      const modeNames = Object.keys(modes) as Mode[];
      const controls = modeNames.map((mode, index) => {
        const select = () => { options.mode = mode; saveOptions(options); update(); };
        keys.push(select);
        const control = button(this, 0, -107 + index * 58, 231, modes[mode].name, select, 'secondary');
        view.add(control);
        return control;
      });
      const difficulty = button(this, 0, 80, 260, '', () => {
        options.difficulty = difficulties[(difficulties.indexOf(options.difficulty) + 1) % difficulties.length];
        saveOptions(options);
        update();
      }, 'secondary', 34);
      const description = label(this, 0, -143, '', 14, palette.muted).setWordWrapWidth(440).setAlign('center');
      const update = () => {
        controls.forEach((control, i) => control.setAlpha(options.mode === modeNames[i] ? 1 : 0.6));
        (difficulty.getAt(3) as Phaser.GameObjects.Text).setText(`Difficulty · ${options.difficulty}`);
        description.setText(modes[options.mode].description);
        status.setText(`Selected · ${modes[options.mode].name}`);
      };
      view.add([description, difficulty, status]);
      keys.push(() => difficulty.emit('pointerup'));
      update();
    } else if (page === 'help') {
      const paragraphs = [
        'Prepare a few things at night to save time tomorrow.',
        'Wake up or trade five minutes for sprint energy.',
        'Move with WASD / arrows or the touch D-pad.',
        'Use E / Interact near a highlighted item or activity.',
        'Brush teeth, wear matching shoes and pack your gear.',
        'Breakfast, water, phone and keys can be skipped.',
        'Outside, Space / Jump clears obstacles. Shift sprints.',
        'Escape / Pause freezes the clock. Reach the bus by 8:00.',
      ];
      paragraphs.forEach((text, index) => view.add(label(this, 0, -123 + index * 34, text, 16, palette.cream)));
    } else if (page === 'settings') {
      view.add([soundButton(this, -59, -116), soundButton(this, 59, -116, true)]);
      const addVolume = (name: string, y: number, get: () => number, set: (value: number) => void) => {
        const value = label(this, 0, y, '', 20, palette.cream, true);
        const adjust = (change: number) => { set(Math.round((get() + change) * 10) / 10); value.setText(`${name} · ${Math.round(get() * 100)}%`); };
        view.add([button(this, -164, y, 44, '−', () => adjust(-0.1), 'secondary', 40), value,
          button(this, 164, y, 44, '+', () => adjust(0.1), 'secondary', 40)]);
        keys.push(() => adjust(-0.1), () => adjust(0.1));
        adjust(0);
      };
      addVolume('Music', -34, musicVolume, setMusicVolume);
      addVolume('Sound effects', 35, soundVolume, setSoundVolume);
      view.add(label(this, 0, 109, 'Keys 1 / 2 · Music   3 / 4 · Effects', 15, palette.muted));
    } else {
      let row = 0;
      for (const [mode, config] of Object.entries(modes)) {
        for (const difficulty of difficulties) {
          const best = personalBest({ mode: mode as Mode, difficulty });
          view.add(label(this, -205, -127 + row * 29, `${config.name} · ${difficulty}`, 15, palette.cream).setOrigin(0, 0.5));
          view.add(label(this, 207, -127 + row * 29, best === undefined ? '—' : finishTime(best), 15, palette.mint, true).setOrigin(1, 0.5));
          row++;
        }
      }
    }
    fitLayout(this, (width, height) => view.setPosition(width / 2, height / 2));
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === 'Escape' || event.key === 'Enter') close();
      else keys[Number(event.key) - 1]?.();
    };
    this.input.keyboard?.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', onKey));
  }
}
