import Phaser from 'phaser';
import { label, palette, panel } from './visuals';

type EventMessage = { title: string; detail?: string };

export function eventNotice(scene: Phaser.Scene, width = 230) {
  const title = label(scene, 0, 0, '', 15, palette.cream, true);
  const detail = label(scene, 0, 12, '', 12, palette.muted).setWordWrapWidth(width - 20).setAlign('center');
  const view = scene.add.container(0, 0, [panel(scene, width, 51, 0x26383f, 0x8c7355, 10), title, detail])
    .setVisible(false);
  const pending: EventMessage[] = [];
  let timeout: Phaser.Time.TimerEvent | undefined;

  function display(message: EventMessage): void {
    title.setText(message.title).setY(message.detail ? -9 : 0);
    detail.setText(message.detail ?? '').setVisible(Boolean(message.detail));
    view.setVisible(true);
    timeout = scene.time.delayedCall(1650, () => {
      timeout = undefined;
      const next = pending.shift();
      if (next) display(next);
      else view.setVisible(false);
    });
  }

  return {
    view,
    show(title: string, detail?: string, immediate = false): void {
      if (immediate) {
        timeout?.remove(false);
        display({ title, detail });
      } else if (timeout) pending.push({ title, detail });
      else display({ title, detail });
    },
  };
}
