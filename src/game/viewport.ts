import Phaser from 'phaser';

export const RENDER_SCALE = 2;
export const LANDSCAPE = { width: 960, height: 540 };
export const PORTRAIT = { width: 540, height: 760 };
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
export const motionAllowed = () => !motionPreference.matches;

export function reveal(scene: Phaser.Scene, duration = 170): void {
  if (motionAllowed()) scene.cameras.main.fadeFrom(duration, 23, 37, 46, true);
}

export function fitLayout(
  scene: Phaser.Scene,
  layout: (width: number, height: number, portrait: boolean) => void,
): void {
  const resize = () => {
    const width = scene.scale.width / RENDER_SCALE;
    const height = scene.scale.height / RENDER_SCALE;
    scene.cameras.main.setZoom(RENDER_SCALE).centerOn(width / 2, height / 2);
    layout(width, height, height > width);
  };

  scene.scale.on(Phaser.Scale.Events.RESIZE, resize);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, resize));
  resize();
}
