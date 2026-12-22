import Phaser from 'phaser';
import { playSound } from './audio';
import { propArt } from './houseArt';
import { button, label, palette, panel } from './visuals';

export type MiniGame = 'pack' | 'shoes' | 'breakfast' | 'brush';
export type MiniResult = 'done' | 'missed' | 'cancelled';

const titles = { pack: 'Pack the backpack', shoes: 'Match the shoes', breakfast: 'Make toast', brush: 'Brush your teeth' };
const hints = {
  pack: 'Drag the notebook into the bag, or tap the book then the bag.',
  shoes: 'Pick the shoe with the same stripe. Keys 1–3 also work.',
  breakfast: 'Tap Toast or press Space when the marker hits gold.',
  brush: 'Swipe across the teeth or alternate left and right.',
};
const timeLimit = 8000;

export function openActivity(scene: Phaser.Scene, kind: MiniGame, finish: (result: MiniResult) => void) {
  const shade = scene.add.rectangle(0, 0, 1, 1, 0x101b24, 0.78).setOrigin(0).setInteractive();
  const card = scene.add.container(0, 0, [
    panel(scene, 420, 320, palette.panel, palette.line, 16),
    label(scene, 0, -123, titles[kind], 26, palette.cream, true),
    label(scene, 0, -80, hints[kind], 15, palette.muted).setWordWrapWidth(345).setAlign('center'),
  ]);
  const root = scene.add.container(0, 0, [shade, card]);
  const countdown = label(scene, -135, 126, '8s', 16, palette.amber, true);
  const sandbar = scene.add.rectangle(-182, 102, 364, 3, palette.mint).setOrigin(0, 0.5);
  let elapsed = 0;
  let closed = false;
  let action: (key: string) => void = () => {};
  let animate = () => {};

  function close(result: MiniResult): void {
    if (closed) return;
    closed = true;
    root.destroy();
    finish(result);
  }

  card.add([scene.add.rectangle(0, 102, 364, 3, palette.line), sandbar, countdown,
    button(scene, 135, 126, 92, 'Cancel', () => close('cancelled'), 'secondary', 32)]);
  const point = (pointer: Phaser.Input.Pointer) => scene.cameras.main.getWorldPoint(pointer.x, pointer.y);

  if (kind === 'pack') {
    let selected = false;
    const book = scene.add.container(-106, 15, [panel(scene, 84, 70), propArt(scene, 0, 0, 'notebook')])
      .setSize(84, 70).setInteractive({ draggable: true, useHandCursor: true });
    const bag = scene.add.container(105, 15, [panel(scene, 104, 84, palette.teal), propArt(scene, 0, 0, 'backpack').setScale(1.4)])
      .setSize(104, 84).setInteractive({ useHandCursor: true });
    const tip = label(scene, 0, 82, 'Space · Pack notebook', 14, palette.muted);
    book.on('pointerdown', () => { selected = true; tip.setText('Put the notebook in the bag'); });
    book.on('drag', (pointer: Phaser.Input.Pointer) => {
      const position = point(pointer);
      book.setPosition(position.x - card.x, position.y - card.y);
    });
    book.on('dragend', (pointer: Phaser.Input.Pointer) => {
      const position = point(pointer);
      if (Math.abs(position.x - card.x - 105) < 61 && Math.abs(position.y - card.y - 15) < 48) close('done');
      else book.setPosition(-106, 15);
    });
    bag.on('pointerup', () => { if (selected) close('done'); });
    action = key => { if (key === ' ' || key === 'Enter') close('done'); };
    card.add([bag, book, tip]);
  } else if (kind === 'shoes') {
    const colors = [0xf0aa70, 0x9bd4c5, 0xcea5df];
    const answer = Phaser.Math.Between(0, 2);
    const swatch = (x: number, y: number, color: number) => scene.add.rectangle(x, y, 19, 5, color);
    const sample = propArt(scene, -15, -21, 'spareShoe').setScale(1.4);
    card.add([sample, swatch(-15, -25, colors[answer])]);
    const choose = (index: number) => {
      if (index === answer) close('done');
      else {
        sandbar.setScale(1 - elapsed / timeLimit, 1);
        if (elapsed > timeLimit * 0.75) sandbar.setFillStyle(palette.amber);
        elapsed += 1300;
        playSound('blocked');
        feedback.setText('Wrong stripe · try again');
      }
    };
    const feedback = label(scene, 0, 87, '', 15, palette.amber);
    colors.forEach((color, index) => {
      const x = (index - 1) * 86;
      const pick = scene.add.container(x, 39, [
        panel(scene, 72, 57), propArt(scene, 0, -6, 'spareShoe'), swatch(0, -10, color),
        label(scene, 0, 16, String(index + 1), 13, palette.muted),
      ]).setSize(72, 57).setInteractive({ useHandCursor: true });
      pick.on('pointerup', () => choose(index));
      card.add(pick);
    });
    card.add(feedback);
    action = key => { if (['1', '2', '3'].includes(key)) choose(Number(key) - 1); };
  } else if (kind === 'breakfast') {
    const track = scene.add.rectangle(0, 10, 270, 16, 0x384e53);
    const goal = scene.add.rectangle(42, 10, 58, 16, palette.amber);
    const marker = scene.add.rectangle(-132, 10, 5, 28, palette.cream);
    const toast = () => {
      if (Math.abs(marker.x - goal.x) <= 29) close('done');
      else {
        elapsed += 950;
        playSound('blocked');
      }
    };
    card.add([propArt(scene, 0, -31, 'breakfast'), track, goal, marker, button(scene, 0, 65, 112, 'Toast', toast)]);
    animate = () => { marker.x = 132 - Math.abs((elapsed % 1700) / 850 - 1) * 264; };
    action = key => { if (key === ' ' || key === 'Enter' || key.toLowerCase() === 'e') toast(); };
  } else {
    let strokes = 0;
    let last = '';
    const teeth = scene.add.graphics();
    teeth.fillStyle(0x8a5558).fillRoundedRect(-95, -13, 190, 53, 17);
    for (let index = 0; index < 6; index++) teeth.fillStyle(palette.cream).fillRoundedRect(-76 + index * 26, -4, 22, 32, 6);
    const progress = label(scene, 0, 87, '0 / 4 strokes', 15, palette.muted);
    const brush = (side: string) => {
      if (side === last) return;
      last = side;
      strokes++;
      playSound('step');
      progress.setText(`${strokes} / 4 strokes`);
      if (strokes === 4) close('done');
    };
    const surface = scene.add.rectangle(0, 15, 200, 66, 0x000000, 0.01).setInteractive({ draggable: true });
    let origin = 0;
    surface.on('dragstart', (pointer: Phaser.Input.Pointer) => { origin = point(pointer).x; });
    surface.on('dragend', (pointer: Phaser.Input.Pointer) => {
      const distance = point(pointer).x - origin;
      if (Math.abs(distance) >= 34) brush(distance < 0 ? 'left' : 'right');
    });
    card.add([teeth, surface, progress,
      button(scene, -72, 61, 100, 'Left', () => brush('left'), 'secondary', 30),
      button(scene, 72, 61, 100, 'Right', () => brush('right'), 'secondary', 30)]);
    action = key => { if (key === 'ArrowLeft' || key === 'ArrowRight') brush(key === 'ArrowLeft' ? 'left' : 'right'); };
  }

  return {
    layout(width: number, height: number) {
      shade.setSize(width, height).input?.hitArea.setSize(width, height);
      card.setPosition(width / 2, height / 2);
    },
    update(delta: number) {
      elapsed += delta;
      if (elapsed >= timeLimit) close('missed');
      else {
        countdown.setText(`${Math.ceil((timeLimit - elapsed) / 1000)}s`);
        animate();
      }
    },
    key(key: string) { if (key === 'Escape') close('cancelled'); else action(key); },
  };
}
