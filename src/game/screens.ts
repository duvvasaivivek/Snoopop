import Phaser from 'phaser';
import { essentialItems, type RunResult } from '../core/run';
import { playSound } from './audio';
import { finishTime, personalBest, recordFinish } from './personalBest';
import { button, characterArt, label, palette, panel, soundButton } from './visuals';
import { fitLayout, motionAllowed, reveal } from './viewport';
import { setMusicTrack } from './score';
import { gameOptions, tutorialDone } from './preferences';
import { modes } from '../core/modes';

export function bedroomVignette(scene: Phaser.Scene, stage: 'night' | 'prep' | 'dawn' = 'night') {
  const dawn = stage === 'dawn';
  const preparing = stage === 'prep';
  const frame = panel(scene, 416, 300, 0x293e4a, 0x46626c, 22);
  const room = scene.add.graphics();
  room.fillStyle(dawn ? 0xa97569 : 0x344c56).fillRoundedRect(-182, -119, 364, 233, 12);
  room.lineStyle(1, 0x41606a);
  for (let x = -163; x <= 175; x += 24) room.lineBetween(x, -111, x, 91);
  room.fillStyle(0x2a3e48).fillRoundedRect(-182, 91, 364, 32, 10);

  room.fillStyle(0x759094).fillRoundedRect(29, -103, 115, 112, 10);
  room.fillStyle(dawn ? 0xeeb388 : 0x192e40).fillRoundedRect(35, -97, 103, 100, 7);
  room.fillStyle(0xffdfa4).fillCircle(98, -65, 19);
  if (!dawn) room.fillStyle(0x192e40).fillCircle(105, -72, 16);
  room.fillStyle(0xffdfa4).fillCircle(56, -76, 2).fillCircle(69, -43, 1.5).fillCircle(114, -26, 2);
  room.fillStyle(0x759094).fillRect(82, -96, 4, 100).fillRect(35, -48, 103, 4);
  room.fillRoundedRect(23, 3, 127, 8, 3);

  room.fillStyle(0x244b55).fillEllipse(-59, 97, 211, 31);
  room.fillStyle(0x433d43).fillRoundedRect(-159, 36, 253, 66, 9);
  room.fillStyle(0x986b5c).fillRoundedRect(-161, 45, 251, 41, 8);
  room.fillStyle(0xc18973).fillRoundedRect(-159, 48, 247, 7, 2);
  room.fillStyle(0x715759).fillRoundedRect(-155, 80, 14, 22, 3).fillRoundedRect(71, 80, 14, 22, 3);
  room.fillStyle(0xe6c7ab).fillRoundedRect(-153, 29, 242, 26, 8);
  room.fillStyle(0xffe4c8).fillRoundedRect(-153, 16, 109, 34, 12);
  room.lineStyle(2, 0xc8a68f).lineBetween(-139, 24, -125, 24);

  room.fillStyle(0x715457).fillRoundedRect(108, 59, 52, 41, 6);
  room.fillStyle(0xb98372).fillRoundedRect(104, 54, 61, 11, 3);
  room.fillStyle(0xf5bd83).fillRoundedRect(118, 32, 32, 23, 7);
  room.fillStyle(0x5c4448).fillRoundedRect(123, 37, 22, 12, 3);
  room.lineStyle(1.5, 0xffdfa4).lineBetween(126, 44, 132, 44).lineBetween(135, 44, 141, 44);

  const expressions = dawn ? (['sleeping', 'worried', 'awake', 'happy'] as const) : (['sleeping'] as const);
  const reactions = expressions.map((expression, index) => characterArt(scene, -45, 63, expression)
    .setRotation(-0.88 + 0.14 * index).setScale(0.9).setVisible(!preparing && index === 0));
  const quilt = scene.add.graphics();
  quilt.fillStyle(0x25484b).fillRoundedRect(-75, 28, 167, 43, 12);
  quilt.fillStyle(0x5b8c83).fillRoundedRect(-72, 25, 163, 38, 11);
  quilt.fillStyle(0x7daba0).fillRoundedRect(-71, 26, 11, 35, 5);
  quilt.lineStyle(1.5, 0x91b6a8);
  for (let x = -51; x < 85; x += 16) quilt.lineBetween(x, 29, x - 5, 59);
  quilt.lineBetween(-62, 46, 88, 46);
  const snooze = label(scene, -160, -44, 'z z', 18, palette.mint, true).setRotation(-0.22);
  snooze.setAlpha(0.8).setVisible(!preparing);
  if (motionAllowed()) {
    scene.tweens.add({ targets: snooze, y: -52, alpha: 0.4, duration: 1350, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    if (!preparing) scene.tweens.addCounter({ from: 0, to: Math.PI * 2, duration: 2700, repeat: -1,
      onUpdate: tween => reactions[0].pose('sleep', tween.getValue() ?? 0) });
  }
  const ring = scene.add.graphics({ x: 134, y: 42 }).setVisible(dawn);
  ring.lineStyle(2, 0xffdc9f).beginPath().arc(0, 0, 25, -1.3, -0.35).strokePath();
  ring.lineStyle(2, 0xffdc9f).beginPath().arc(0, 0, 26, -2.8, -1.86).strokePath();
  if (dawn && motionAllowed()) scene.tweens.add({ targets: ring, alpha: 0.15, scale: 1.35, duration: 330, yoyo: true, repeat: -1 });
  const view = scene.add.container(0, 0, [frame, room, ...reactions, quilt, snooze, ring]);
  if (preparing) {
    const papers = scene.add.graphics();
    papers.fillStyle(0xf0dbb5).fillRoundedRect(-53, 34, 44, 23, 3);
    papers.lineStyle(1, 0xa87765).lineBetween(-47, 40, -16, 40).lineBetween(-47, 46, -26, 46);
    view.add([papers, characterArt(scene, 21, 104).setScale(0.86)]);
  }
  return {
    view,
    react(count: number) {
      const current = Math.min(count, reactions.length - 1);
      reactions.forEach((character, index) => character.setVisible(index === current));
      if (count > 0 && motionAllowed()) {
        scene.tweens.killTweensOf(reactions[current]);
        scene.tweens.add({ targets: reactions[current], y: 52, duration: 110, yoyo: true, ease: 'Sine.Out' });
      }
      snooze.setVisible(count === 0);
    },
  };
}

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    setMusicTrack('night');
    reveal(this, 260);
    const illustration = bedroomVignette(this).view;
    const title = label(this, 0, 0, 'SNOOPOP', 76, palette.cream, true).setLetterSpacing(1);
    const tagline = label(this, 0, 0, 'Sleep. Snooze. Scramble.', 22, palette.amber);
    const start = () => this.scene.start(tutorialDone() ? 'prologue' : 'pages', tutorialDone() ? {} : { page: 'help', next: 'prologue' });
    const play = button(this, 0, 0, 164, 'Play', start);
    const options = gameOptions();
    const mode = button(this, 0, 0, 204, modes[options.mode].name, () => this.scene.start('pages', { page: 'modes' }), 'secondary', 32);
    const links = (['help', 'bests', 'settings'] as const).map((page, index) =>
      button(this, 0, 0, 126, ['How to Play', 'Bests', 'Settings'][index],
        () => this.scene.start('pages', { page }), 'secondary', 30));
    const sound = soundButton(this);
    const music = soundButton(this, 0, 0, true);
    const hint = label(this, 0, 0, 'Grab your college gear and get out the door.', 17, palette.muted);
    const best = personalBest(options);
    const record = best === undefined ? undefined : label(this, 0, 0, `Personal best · ${finishTime(best)}`, 16, palette.mint, true);
    fitLayout(this, (width, height, portrait) => {
      const center = portrait ? width / 2 : 250;
      const titleY = portrait ? 142 : 185;
      title.setPosition(center, titleY);
      tagline.setPosition(center, titleY + 61);
      illustration.setPosition(portrait ? width / 2 : 710, portrait ? 388 : height / 2);
      play.setPosition(center, portrait ? 553 : 315);
      mode.setPosition(center, portrait ? 600 : 364);
      links.forEach((link, index) => link.setPosition(center + (index - 1) * 135, portrait ? 642 : 409));
      hint.setPosition(center, portrait ? 685 : 457);
      record?.setPosition(center, portrait ? 708 : 486);
      sound.setPosition(width - 70, height - 30);
      music.setPosition(width - 181, height - 30);
    });
    const key = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === 'Enter') start();
      const pages: Record<string, string> = { h: 'help', m: 'modes', b: 'bests', o: 'settings' };
      if (pages[event.key.toLowerCase()]) this.scene.start('pages', { page: pages[event.key.toLowerCase()] });
    };
    this.input.keyboard?.on('keydown', key);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', key));
  }
}

export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('results');
  }

  create({ outcome, remainingMs, missing, looseNotebook, needsBrushing, options = gameOptions(), director, directorRecap }: RunResult): void {
    setMusicTrack();
    reveal(this);
    const success = outcome === 'ready';
    const finish = recordFinish({ outcome, remainingMs, options });
    playSound(success ? 'win' : 'miss');
    const badge = sceneBadge(this, success);
    const hero = characterArt(this, 0, 0, success ? 'happy' : 'worried').setScale(1.28);
    if (success) {
      hero.pose('celebrate', 0);
      if (motionAllowed()) this.tweens.addCounter({ from: 0, to: Math.PI, duration: 510, repeat: 2,
        onUpdate: tween => hero.pose('celebrate', tween.getValue() ?? 0) });
    } else hero.pose('stumble', 0);
    const titles = { ready: 'Caught the Bus!', forgotten: 'Forgot Something!', late: 'Late Again!' };
    const title = label(this, 0, 0, titles[outcome], 49, success ? palette.mint : palette.amber, true);
    const checklist: string[] = missing.map(item => item === 'notebook' && looseNotebook ? 'pack the notebook' : essentialItems[item]);
    if (needsBrushing) checklist.push('brush teeth');
    const details = {
      ready: finish ? finishTime(finish.tenths) : '',
      forgotten: `Still needed · ${checklist.join(', ')}`,
      late: 'The bus left without you.',
    };
    const detail = label(this, 0, 0, details[outcome], success ? 34 : 18, success ? palette.cream : palette.muted, success)
      .setWordWrapWidth(440).setAlign('center');
    const record = finish ? label(this, 0, 0, finish.isRecord ? 'New personal best!' : `Personal best · ${finishTime(finish.best)}`,
      16, finish.isRecord ? palette.mint : palette.muted, finish.isRecord) : undefined;
    const sources = { live: 'Live AI scenario', cached: 'Saved AI scenario', procedural: 'Local scenario', bundled: 'Bundled scenario' };
    const source = label(this, 0, 0, [sources[director.source], directorRecap].filter(Boolean).join('  ·  '), 13, palette.muted)
      .setWordWrapWidth(440).setAlign('center');
    const retryRound = () => this.scene.start('night', { retry: director, options });
    const retry = button(this, 0, 0, 144, 'Retry', retryRound);
    const next = button(this, 0, 0, 144, 'Next Morning', () => this.scene.start('night', { options }), 'secondary');
    const menu = button(this, 0, 0, 144, 'Main Menu', () => this.scene.start('menu'), 'secondary');
    fitLayout(this, (width, height) => {
      const x = width / 2;
      const y = height / 2;
      badge.setPosition(x, y - 113);
      hero.setPosition(x, y - 57);
      title.setPosition(x, y + 45);
      detail.setPosition(x, y + 94);
      record?.setPosition(x, y + 133);
      source.setPosition(x, y + (success ? 158 : 132));
      retry.setPosition(x - 156, y + 193);
      next.setPosition(x, y + 193);
      menu.setPosition(x + 156, y + 193);
    });
    this.input.keyboard?.once('keydown-ENTER', retryRound);
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('menu'));
  }
}

function sceneBadge(scene: Phaser.Scene, success: boolean): Phaser.GameObjects.Graphics {
  const art = scene.add.graphics();
  const accent = success ? palette.mint : palette.amber;
  art.fillStyle(0x243b43).fillCircle(0, 0, 81);
  art.lineStyle(1, 0x466168).strokeCircle(0, 0, 90);
  art.fillStyle(accent).fillCircle(-63, -30, 3).fillCircle(67, -21, 2).fillCircle(56, 46, 2);
  art.lineStyle(2, accent).lineBetween(-73, 40, -61, 40).lineBetween(-67, 34, -67, 46)
    .lineBetween(56, -54, 68, -54).lineBetween(62, -60, 62, -48);
  return art;
}
