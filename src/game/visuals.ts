import Phaser from 'phaser';
import { RENDER_SCALE } from './viewport';

export const ROOM_WIDTH = 960;
export const ROOM_HEIGHT = 440;

export const palette = {
  navy: 0x17252e,
  panel: 0x22343e,
  line: 0x3c555d,
  teal: 0x345e60,
  mint: 0x9bd4c5,
  amber: 0xf3be84,
  cream: 0xffebd6,
  muted: 0xb5c7c7,
  outline: 0x3a302e,
  wood: 0x9f5e43,
  peach: 0xf6c1a0,
};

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
    fontFamily: 'Trebuchet MS, system-ui, sans-serif',
    fontSize: size,
    fontStyle: bold ? 'bold' : 'normal',
    color: Phaser.Display.Color.IntegerToColor(fill).rgba,
    resolution: RENDER_SCALE,
    padding: { x: 2, y: 2 },
  }).setOrigin(0.5);
}

export function panel(
  scene: Phaser.Scene,
  width: number,
  height: number,
  fill: number = palette.panel,
  stroke: number = palette.line,
  radius = 12,
): Phaser.GameObjects.Graphics {
  const art = scene.add.graphics();
  const x = -width / 2;
  const y = -height / 2;
  art.fillStyle(fill).fillRoundedRect(x, y, width, height, radius);
  art.lineStyle(1, stroke).strokeRoundedRect(x, y, width, height, radius);
  return art;
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  value: string,
  action?: () => void,
  kind: 'primary' | 'secondary' = 'primary',
  height = 46,
): Phaser.GameObjects.Container {
  const primary = kind === 'primary';
  const fill = primary ? palette.mint : palette.panel;
  const hover = primary ? 0xb9e6d6 : 0x344954;
  const foreground = primary ? palette.navy : palette.cream;
  const rim = primary ? 0xb9e4d7 : palette.line;
  const shadow = panel(scene, width, height, 0x101b24, 0x101b24).setY(3);
  const plate = panel(scene, width, height, fill, rim);
  const hovered = panel(scene, width, height, hover, rim).setVisible(false);
  const caption = label(scene, 0, 0, value, value === '‹' || value === '›' ? 30 : 18, foreground, true);
  const control = scene.add.container(x, y, [shadow, plate, hovered, caption]).setSize(width, height);
  control.setInteractive({ useHandCursor: true });
  control.on('pointerover', () => hovered.setVisible(true));
  control.on('pointerout', () => hovered.setVisible(false));
  if (action) control.on('pointerup', action);
  return control;
}

function outlined(
  art: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: number,
  radius = 6,
  stroke: number = palette.outline,
): void {
  art.fillStyle(fill).fillRoundedRect(x, y, width, height, radius);
  art.lineStyle(2, stroke).strokeRoundedRect(x, y, width, height, radius);
}

export function notebookArt(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Graphics {
  const art = scene.add.graphics({ x, y });
  art.fillStyle(0x4b312a, 0.3).fillEllipse(1, 13, 51, 11);
  outlined(art, -23, -7, 47, 20, 0xe9d1ad, 4);
  outlined(art, -24, -14, 48, 23, 0xf3b15d, 4);
  art.fillStyle(0xd48743).fillRoundedRect(-24, -14, 8, 23, 3);
  art.fillStyle(palette.cream).fillRoundedRect(-9, -9, 24, 10, 2);
  art.lineStyle(1, 0xbe9773).lineBetween(-5, -5, 9, -5).lineBetween(-5, -2, 4, -2);
  return art;
}

type Expression = 'awake' | 'sleeping' | 'happy' | 'worried';

export function characterArt(
  scene: Phaser.Scene,
  x: number,
  y: number,
  expression: Expression = 'awake',
): Phaser.GameObjects.Container {
  const art = scene.add.graphics();
  art.fillStyle(0x1e2226, 0.25).fillEllipse(0, 1, 65, 12);
  outlined(art, -24, -16, 25, 15, 0x57414a, 7);
  outlined(art, 1, -16, 25, 15, 0x57414a, 7);
  art.lineStyle(2, 0xb98985).lineBetween(-19, -7, -9, -7).lineBetween(6, -7, 16, -7);
  outlined(art, -25, -51, 50, 40, 0x528d85, 13);
  art.fillStyle(0x3c6b6b).fillRoundedRect(-23, -23, 46, 10, 4);
  art.lineStyle(1, 0x9dc5ad).lineBetween(-14, -33, 15, -33).lineBetween(-17, -27, 17, -27);
  outlined(art, -31, -39, 12, 20, palette.peach, 6);
  outlined(art, 20, -39, 12, 20, palette.peach, 6);
  outlined(art, -38, -70, 15, 20, 0xeaa17d, 7);
  outlined(art, 23, -70, 15, 20, 0xeaa17d, 7);
  outlined(art, -32, -92, 64, 60, palette.peach, 23);
  art.fillStyle(0xfbd6ad).fillEllipse(1, -62, 50, 38);
  art.fillStyle(0xf29787).fillEllipse(-21, -51, 13, 7).fillEllipse(21, -51, 13, 7);
  const ink = 0x382b31;
  art.fillStyle(ink).fillEllipse(-12, -87, 49, 25).fillEllipse(9, -91, 39, 24).fillEllipse(-27, -80, 15, 23);
  art.lineStyle(2, 0x76515a).lineBetween(-18, -93, -5, -97).lineBetween(-12, -87, 0, -92);
  art.fillStyle(0xd88d6f).fillEllipse(2, -57, 7, 4);

  if (expression === 'sleeping' || expression === 'happy') {
    const eyeTip = expression === 'sleeping' ? -61 : -66;
    art.lineStyle(2, ink).beginPath().moveTo(-17, -64).lineTo(-12, eyeTip).lineTo(-7, -64)
      .moveTo(7, -64).lineTo(12, eyeTip).lineTo(17, -64).strokePath();
  } else {
    art.fillStyle(ink).fillEllipse(-12, -64, 7, 10).fillEllipse(12, -64, 7, 10);
    art.fillStyle(palette.cream).fillCircle(-11, -66, 1.4).fillCircle(13, -66, 1.4);
    if (expression === 'worried') {
      art.lineStyle(2, ink).lineBetween(-17, -73, -8, -76).lineBetween(8, -76, 17, -73);
    }
  }
  if (expression === 'happy') {
    art.fillStyle(ink).fillEllipse(2, -47, 14, 10);
    art.fillStyle(0xed9b8d).fillEllipse(3, -45, 8, 4);
  } else if (expression === 'sleeping' || expression === 'worried') {
    art.fillStyle(ink).fillEllipse(2, -47, 7, 6);
  } else {
    art.lineStyle(2, ink).beginPath().moveTo(-4, -48).lineTo(2, -45).lineTo(7, -48).strokePath();
  }
  return scene.add.container(x, y, [art]);
}

export function bedroomArt(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const key = 'bedroom-art';
  if (!scene.textures.exists(key)) {
    const art = scene.add.graphics().setScale(RENDER_SCALE);
    drawBedroom(art);
    art.generateTexture(key, ROOM_WIDTH * RENDER_SCALE, ROOM_HEIGHT * RENDER_SCALE);
    art.destroy();
  }
  return scene.add.image(0, 0, key).setOrigin(0).setScale(1 / RENDER_SCALE);
}

function drawBedroom(art: Phaser.GameObjects.Graphics): void {
  const wall = 0xf1d6b6;
  const wood = palette.wood;
  const trim = 0xd9ae8b;
  const floor = 0xbc8262;
  const light = 0xffe7ad;

  art.fillStyle(wall).fillRect(0, 0, ROOM_WIDTH, 377);
  art.fillStyle(0xe4c5a5).fillRect(0, 296, ROOM_WIDTH, 76);
  art.fillStyle(trim).fillRect(0, 296, ROOM_WIDTH, 6).fillRect(0, 365, ROOM_WIDTH, 12);
  art.lineStyle(1, 0xe4c1a0, 0.7);
  for (let x = 26; x < ROOM_WIDTH; x += 36) art.lineBetween(x, 0, x, 296);
  for (let x = 18; x < ROOM_WIDTH; x += 53) art.lineBetween(x, 304, x, 365);

  art.fillStyle(floor).fillRect(0, 377, ROOM_WIDTH, 63);
  art.lineStyle(2, 0x68463f, 0.65);
  for (const [y, offset] of [[384, 76], [399, 20], [419, 110]]) {
    art.lineBetween(0, y, ROOM_WIDTH, y);
    for (let x = offset; x < ROOM_WIDTH; x += 159) art.lineBetween(x, y, x - 12, Math.min(y + 22, ROOM_HEIGHT));
  }
  art.fillStyle(0x7f9d8c).fillEllipse(472, 407, 408, 52);
  art.lineStyle(2, 0xc1d1a8).strokeEllipse(472, 407, 370, 40);
  art.lineStyle(1, 0xaaba98).strokeEllipse(472, 407, 348, 32);

  outlined(art, 126, 49, 179, 159, trim, 10);
  outlined(art, 137, 59, 157, 137, 0x8bbab4, 4);
  art.fillStyle(light).fillCircle(249, 101, 22);
  art.fillStyle(0xc7d9c1).fillEllipse(181, 121, 57, 12).fillEllipse(195, 115, 30, 14);
  art.fillStyle(0x709e95).fillEllipse(181, 182, 88, 24).fillEllipse(258, 188, 67, 20);
  art.fillStyle(trim).fillRect(210, 60, 7, 137).fillRect(138, 128, 156, 6);
  outlined(art, 114, 201, 204, 12, trim, 4);
  art.lineStyle(5, 0x875942).lineBetween(106, 44, 324, 44);
  for (const x of [113, 274]) {
    outlined(art, x, 46, 41, 151, 0x58887e, 6);
    art.lineStyle(2, 0x7da096).lineBetween(x + 11, 54, x + 11, 191)
      .lineBetween(x + 21, 54, x + 21, 191).lineBetween(x + 31, 54, x + 31, 191);
    art.fillStyle(light).fillRoundedRect(x + 1, 140, 39, 6, 2);
  }

  art.fillStyle(palette.outline, 0.22).fillEllipse(201, 383, 265, 27);
  outlined(art, 75, 260, 29, 121, wood, 9);
  outlined(art, 312, 302, 23, 81, wood, 8);
  outlined(art, 80, 329, 254, 37, wood, 6);
  art.lineStyle(2, trim).lineBetween(94, 351, 321, 351);
  outlined(art, 84, 311, 250, 26, trim, 9);
  outlined(art, 99, 292, 91, 29, palette.cream, 12);
  outlined(art, 166, 307, 160, 36, 0x477d74, 11);
  art.lineStyle(2, 0x79a99a);
  for (let x = 180; x < 320; x += 16) art.lineBetween(x, 313, x - 4, 334);
  art.lineBetween(173, 323, 320, 323);

  outlined(art, 350, 321, 56, 49, wood);
  outlined(art, 344, 315, 67, 11, trim, 3);
  art.fillStyle(light).fillCircle(378, 339, 2.5);
  outlined(art, 355, 290, 37, 26, 0xb76551, 8);
  art.fillStyle(0x633b39).fillRoundedRect(360, 295, 27, 14, 4);
  art.lineStyle(1.5, light).lineBetween(364, 303, 369, 303).lineBetween(372, 303, 377, 303)
    .lineBetween(380, 303, 384, 303);

  art.fillStyle(palette.outline, 0.2).fillEllipse(539, 382, 183, 22);
  outlined(art, 456, 318, 10, 65, wood, 3);
  outlined(art, 595, 318, 10, 65, wood, 3);
  outlined(art, 530, 322, 72, 48, wood, 4);
  art.lineStyle(1.5, trim).lineBetween(538, 347, 594, 347);
  art.fillStyle(light).fillRoundedRect(560, 334, 15, 4, 2).fillRoundedRect(560, 354, 15, 4, 2);
  outlined(art, 447, 319, 165, 10, trim, 4);
  art.fillStyle(wood).fillRoundedRect(575, 313, 27, 5, 2);
  art.lineStyle(3, 0x926d60).beginPath().moveTo(587, 313).lineTo(591, 286).lineTo(574, 274).strokePath();
  outlined(art, 558, 270, 25, 13, 0xedb77e, 3);

  outlined(art, 456, 136, 165, 12, wood, 3);
  for (const [x, h, fill] of [[468, 30, 0xba785b], [485, 25, 0x668a85], [503, 36, 0xbf996e], [521, 22, 0x747f98]]) {
    outlined(art, x, 136 - h, 15, h, fill, 2);
    art.lineStyle(1, light, 0.7).lineBetween(x + 4, 145 - h, x + 11, 145 - h);
  }
  art.lineStyle(2, 0x5c8971).lineBetween(590, 118, 590, 90);
  art.fillStyle(0x719d75).fillEllipse(582, 101, 16, 9).fillEllipse(593, 94, 15, 11)
    .fillEllipse(600, 107, 16, 9);
  outlined(art, 580, 116, 22, 20, 0xbb765d, 4);

  outlined(art, 655, 72, 82, 91, wood, 4);
  outlined(art, 662, 79, 68, 77, 0xf7d4ab, 2);
  art.fillStyle(0x76a694).fillEllipse(689, 137, 41, 27);
  art.fillStyle(0xed9f6d).fillCircle(705, 110, 12);
  art.fillStyle(0x79a6aa).fillEllipse(710, 144, 31, 14);

  art.fillStyle(palette.outline, 0.23).fillEllipse(829, 386, 146, 23);
  outlined(art, 768, 163, 122, 216, trim, 7);
  outlined(art, 778, 173, 102, 206, wood, 5);
  const inset = 0xba7f64;
  outlined(art, 790, 187, 78, 72, inset, 4);
  outlined(art, 790, 290, 78, 75, inset, 4);
  art.lineStyle(1, trim, 0.65).strokeRoundedRect(795, 192, 68, 62, 3).strokeRoundedRect(795, 295, 68, 65, 3);
  art.fillStyle(0x67453d).fillRoundedRect(844, 265, 11, 21, 3);
  art.fillStyle(light).fillRoundedRect(836, 270, 17, 5, 2);
}
