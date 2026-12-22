import Phaser from 'phaser';
import { motionAllowed, RENDER_SCALE } from './viewport';
import { playSound, soundEnabled, toggleSound, toggleMusicPlayback } from './audio';
import { musicEnabled } from './score';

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
  const caption = label(scene, 0, 0, value, height <= 34 ? 14 : 18, foreground, true);
  const control = scene.add.container(x, y, [shadow, plate, hovered, caption]).setSize(width, height);
  control.setInteractive({ useHandCursor: true });
  control.on('pointerover', () => hovered.setVisible(true));
  control.on('pointerout', () => hovered.setVisible(false));
  if (action) control.on('pointerup', () => {
    playSound('tap');
    action();
  });
  return control;
}

export function soundButton(scene: Phaser.Scene, x = 0, y = 0, music = false): Phaser.GameObjects.Container {
  const caption = (enabled: boolean) => `${music ? 'Music' : 'SFX'} ${enabled ? 'On' : 'Off'}`;
  const control = button(scene, x, y, 102, caption(music ? musicEnabled() : soundEnabled()), () => {
    (control.getAt(3) as Phaser.GameObjects.Text).setText(caption(music ? toggleMusicPlayback() : toggleSound()));
  }, 'secondary', 30);
  return control;
}

export function outlined(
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
type Pose = 'idle' | 'walk' | 'run' | 'jump' | 'stumble' | 'celebrate' | 'sleep';

export function characterArt(
  scene: Phaser.Scene,
  x: number,
  y: number,
  expression: Expression = 'awake',
) {
  const art = scene.add.graphics();
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x1e2226, 0.25).fillEllipse(0, 1, 65, 12);
  const feet = [-12, 13].map(x => {
    const foot = scene.add.graphics({ x, y: -14 });
    outlined(foot, -12, -2, 24, 15, 0x57414a, 7);
    foot.lineStyle(1.5, 0xc98f86).lineBetween(-8, 6, 5, 6);
    foot.fillStyle(0xe4b69e).fillRoundedRect(-8, 10, 16, 2, 1);
    return foot;
  });
  const hands = [-24, 24].map(x => {
    const hand = scene.add.graphics({ x, y: -37 });
    outlined(hand, -6, 0, 12, 20, palette.peach, 6);
    return hand;
  });
  outlined(art, -25, -51, 50, 40, 0x528d85, 13);
  art.fillStyle(0x3c6b6b).fillRoundedRect(-23, -23, 46, 10, 4);
  art.lineStyle(1, 0x9dc5ad).lineBetween(-14, -33, 15, -33).lineBetween(-17, -27, 17, -27);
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
  const body = scene.add.container(0, 0, [art, ...hands]);
  const character = scene.add.container(x, y, [shadow, ...feet, body]);
  const animate = motionAllowed();
  return Object.assign(character, {
    pose(pose: Pose, phase: number, elevation = 0) {
      const stride = animate && (pose === 'walk' || pose === 'run') ? Math.sin(phase) : 0;
      const reach = pose === 'run' ? 12 : 7;
      const celebration = animate && pose === 'celebrate' ? Math.abs(Math.sin(phase)) * 14 : 0;
      feet.forEach((foot, index) => {
        const amount = index === 0 ? stride : -stride;
        const lift = pose === 'jump' ? 8 - index * 3 : Math.max(0, amount) * reach * 0.56;
        foot.setPosition((index === 0 ? -12 : 13) + amount * reach, -14 - lift - celebration).setRotation(amount * 0.23);
      });
      hands.forEach((hand, index) => {
        const side = index === 0 ? -1 : 1;
        const swing = pose === 'celebrate' ? -side * (2.35 + stride * 0.1)
          : pose === 'jump' || pose === 'stumble' ? -side * 1.35 : stride * side * -0.68;
        hand.setRotation(swing);
      });
      body.y = animate ? pose === 'sleep' ? Math.sin(phase) * 1.5
        : pose === 'celebrate' ? -celebration
          : -Math.abs(stride) * 3 : 0;
      body.rotation = pose === 'stumble' ? -0.24 : pose === 'run' ? 0.13 : 0;
      shadow.setY(elevation).setScale(pose === 'jump' ? 0.72 : 1, 1);
    },
  });
}
