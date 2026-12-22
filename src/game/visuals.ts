import Phaser from 'phaser';

export const WIDTH = 960;
export const HEIGHT = 540;
export const palette = {
  navy: 0x17252e,
  teal: 0x345e60,
  mint: 0x80d5cd,
  amber: 0xefb77e,
  cream: 0xede4d4,
  outline: 0x29343a,
  wood: 0x9d6c57,
  peach: 0xf1c5a6,
};

function color(value: number): string {
  return Phaser.Display.Color.IntegerToColor(value).rgba;
}

export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  value: string,
  size: number,
  fill: number = palette.cream,
  bold = false,
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, value, {
    fontFamily: 'Trebuchet MS, sans-serif',
    fontSize: size,
    fontStyle: bold ? 'bold' : 'normal',
    color: color(fill),
  }).setOrigin(0.5);
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  value: string,
  action: () => void,
  fill: number = palette.mint,
): Phaser.GameObjects.Container {
  const plate = scene.add.rectangle(0, 0, width, 52, fill).setStrokeStyle(3, palette.navy);
  const caption = label(scene, 0, 0, value, 23, palette.navy, true);
  const control = scene.add.container(x, y, [plate, caption]).setSize(width, 52);
  control.setInteractive({ useHandCursor: true });
  control.on('pointerover', () => plate.setFillStyle(palette.cream));
  control.on('pointerout', () => plate.setFillStyle(fill));
  control.on('pointerup', action);
  return control;
}

function box(
  art: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: number,
  radius = 8,
): void {
  art.fillStyle(fill).fillRoundedRect(x, y, width, height, radius);
  art.lineStyle(3, palette.outline).strokeRoundedRect(x, y, width, height, radius);
}

export function notebookArt(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Graphics {
  const art = scene.add.graphics({ x, y });
  box(art, -21, -13, 42, 26, palette.amber, 3);
  art.lineStyle(2, palette.outline).lineBetween(-12, -11, -12, 11);
  art.fillStyle(palette.cream).fillRoundedRect(-6, -7, 18, 8, 2);
  return art;
}

export function characterArt(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
  const art = scene.add.graphics();
  art.fillStyle(palette.outline, 0.25).fillEllipse(0, 1, 58, 13);
  box(art, -20, -19, 17, 18, palette.navy, 6);
  box(art, 3, -19, 17, 18, palette.navy, 6);
  box(art, -24, -51, 48, 38, palette.teal, 14);
  box(art, -33, -91, 66, 58, palette.peach, 24);
  art.fillStyle(palette.navy).fillEllipse(-10, -65, 5, 8).fillEllipse(12, -65, 5, 8);
  art.fillStyle(0xe99885).fillEllipse(-20, -55, 10, 5).fillEllipse(22, -55, 10, 5);
  art.lineStyle(2, palette.outline).beginPath().moveTo(-4, -54).lineTo(1, -51).lineTo(6, -54).strokePath();
  box(art, -33, -93, 65, 17, palette.navy, 8);
  art.fillStyle(palette.navy).fillEllipse(-9, -93, 28, 15);
  return scene.add.container(x, y, [art]);
}

export function bedroomArt(scene: Phaser.Scene): void {
  const art = scene.add.graphics();
  art.fillStyle(0xd6bc9c).fillRect(0, 0, WIDTH, 400);
  art.fillStyle(0xc8aa8a).fillRect(0, 360, WIDTH, 40);
  art.fillStyle(0xac765f).fillRect(0, 400, WIDTH, HEIGHT - 400);
  art.lineStyle(2, 0x875942, 0.55);
  for (let y = 424; y < HEIGHT; y += 25) art.lineBetween(0, y, WIDTH, y);
  art.fillStyle(0x7c9988).fillEllipse(490, 428, 395, 67);
  art.lineStyle(3, 0xaec6a6).strokeEllipse(490, 428, 363, 53);

  box(art, 120, 135, 160, 121, palette.cream);
  box(art, 130, 145, 140, 101, 0x9bc5bd, 3);
  art.fillStyle(palette.amber).fillCircle(235, 173, 16);
  art.lineStyle(4, palette.cream).lineBetween(200, 145, 200, 246).lineBetween(130, 194, 270, 194);
  box(art, 103, 129, 39, 132, palette.teal);
  box(art, 257, 129, 39, 132, palette.teal);
  box(art, 86, 337, 246, 62, palette.wood);
  box(art, 96, 319, 90, 35, palette.cream, 13);
  box(art, 169, 331, 163, 46, palette.teal);

  box(art, 458, 327, 117, 70, palette.wood);
  box(art, 447, 319, 139, 15, palette.cream, 4);
  box(art, 620, 208, 68, 73, palette.wood);
  box(art, 628, 216, 52, 57, palette.amber, 4);
  art.fillStyle(palette.teal).fillCircle(654, 245, 14);

  box(art, 774, 217, 111, 188, palette.cream);
  box(art, 783, 225, 93, 177, palette.wood, 4);
  box(art, 795, 240, 69, 59, 0xb37f64, 6);
  box(art, 795, 331, 69, 59, 0xb37f64, 6);
  art.fillStyle(palette.amber).fillCircle(850, 315, 7);
}
