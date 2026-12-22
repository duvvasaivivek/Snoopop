import Phaser from 'phaser';
import { playSound } from './audio';
import { button, label, palette, panel } from './visuals';

type BriefingCopy = {
  title: string;
  budget: string;
  description: string;
  action: string;
};

export function phaseBriefing(scene: Phaser.Scene, copy: BriefingCopy, onStart: () => void) {
  const shade = scene.add.rectangle(0, 0, 1, 1, 0x0f1a22, 0.78).setOrigin(0).setInteractive();
  const title = label(scene, 0, -83, copy.title, 32, palette.cream, true);
  const budget = label(scene, 0, -41, copy.budget, 17, palette.amber, true);
  const description = label(scene, 0, 8, copy.description, 17, palette.cream)
    .setWordWrapWidth(320).setAlign('center').setLineSpacing(4);
  const start = button(scene, 0, 81, 176, copy.action, begin);
  const card = scene.add.container(0, 0, [panel(scene, 388, 240, palette.panel, 0x7c6958, 16), title, budget, description, start]);
  const overlay = scene.add.container(0, 0, [shade, card]);

  function begin(): void {
    if (!overlay.visible) return;
    overlay.setVisible(false);
    playSound('start');
    onStart();
  }

  return {
    get open() { return overlay.visible; },
    begin,
    layout(width: number, height: number): void {
      shade.setSize(width, height).input?.hitArea.setSize(width, height);
      card.setPosition(width / 2, height / 2);
    },
  };
}
