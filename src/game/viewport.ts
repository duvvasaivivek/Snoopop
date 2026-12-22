import Phaser from 'phaser';

export const RENDER_SCALE = 2;
export const LANDSCAPE = { width: 960, height: 540 };
export const PORTRAIT = { width: 540, height: 760 };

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
