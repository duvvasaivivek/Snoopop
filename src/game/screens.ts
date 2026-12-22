import Phaser from 'phaser';
import type { Outcome } from '../core/run';
import { button, characterArt, HEIGHT, label, palette, WIDTH } from './visuals';

function screenBackdrop(scene: Phaser.Scene): void {
  const art = scene.add.graphics();
  art.fillStyle(palette.navy).fillRect(0, 0, WIDTH, HEIGHT);
  art.fillStyle(0x21383e).fillCircle(480, 270, 211);
  art.lineStyle(2, 0x345057).strokeCircle(480, 270, 218);
  art.fillStyle(palette.amber);
  for (const [x, y, radius] of [[118, 108, 3], [197, 210, 4], [757, 148, 4], [836, 387, 3], [696, 439, 4]]) {
    art.fillCircle(x, y, radius);
  }
}

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    screenBackdrop(this);
    const character = characterArt(this, 480, 189);
    this.tweens.add({ targets: character, y: 195, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    label(this, 480, 233, 'SNOOPOP', 80, palette.cream, true);
    label(this, 480, 292, 'Sleep. Snooze. Scramble.', 27, palette.amber);
    button(this, 480, 365, 184, 'Play', () => this.scene.start('morning'));
    label(this, 480, 429, 'Grab your notebook and get out the door.', 23);
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('morning'));
  }
}

export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('results');
  }

  create({ outcome, remainingMs }: { outcome: Outcome; remainingMs: number }): void {
    screenBackdrop(this);
    characterArt(this, 480, 192);

    if (outcome === 'ready') {
      label(this, 480, 244, 'Out the Door!', 65, palette.mint, true);
      label(this, 480, 309, `Notebook in hand, ${Math.ceil(remainingMs / 1000)} seconds to spare.`, 24);
    } else {
      label(this, 480, 244, 'Late Again!', 65, palette.amber, true);
      label(this, 480, 309, 'The clock won this round.', 24);
    }

    button(this, 378, 387, 174, 'Retry', () => this.scene.start('morning'));
    button(this, 582, 387, 174, 'Main Menu', () => this.scene.start('menu'), palette.cream);
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('morning'));
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('menu'));
  }
}
