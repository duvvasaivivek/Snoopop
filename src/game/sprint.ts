import Phaser from 'phaser';
import { Run, morningConfig, startingEnergy } from '../core/run';
import { SprintCourse } from '../core/sprint';
import { playSound } from './audio';
import { fitLayout } from './viewport';
import { button, characterArt, label, palette, panel } from './visuals';

const width = 820;
const height = 328;
const runner = 145;
const pavement = 261;

export class SprintScene extends Phaser.Scene {
  static readonly KEY = 'sprint';
  private run!: Run;
  private course!: SprintCourse;
  private lastTick = 0;
  private paused = false;
  private sprintPointer?: number;
  private shift?: Phaser.Input.Keyboard.Key;
  private art!: Phaser.GameObjects.Graphics;
  private hero!: Phaser.GameObjects.Container;
  private timer!: Phaser.GameObjects.Text;
  private energy!: Phaser.GameObjects.Rectangle;
  private progress!: Phaser.GameObjects.Rectangle;
  private cue!: Phaser.GameObjects.Text;
  private pauseCard!: Phaser.GameObjects.Container;

  constructor() { super(SprintScene.KEY); }

  create({ run, lastTick }: { run: Run; lastTick: number }): void {
    this.run = run;
    this.lastTick = lastTick;
    this.course = new SprintCourse(run.director.scenario.disruption === 'moved-stop');
    this.paused = false;
    this.sprintPointer = undefined;
    this.art = this.add.graphics();
    this.hero = characterArt(this, runner, pavement).setScale(0.8);
    const track = this.add.container(0, 0, [this.art, this.hero]);
    const title = label(this, 0, 0, this.course.detour ? 'Roadwork detour' : 'Catch the bus', 27, palette.cream, true);
    this.timer = label(this, 0, 0, '', 22, palette.amber, true);
    this.cue = label(this, 0, 0, '', 17, palette.cream, true);
    const progressTrack = panel(this, 220, 15);
    this.progress = this.add.rectangle(-106, 0, 212, 5, palette.mint).setOrigin(0, 0.5);
    const route = this.add.container(0, 0, [progressTrack, this.progress]);
    this.energy = this.add.rectangle(-34, 7, 68, 4, palette.mint).setOrigin(0, 0.5);
    const meter = this.add.container(0, 0, [panel(this, 86, 36), label(this, 0, -5, 'Energy', 13, palette.muted),
      this.add.rectangle(0, 7, 68, 4, palette.line), this.energy]);
    const jump = button(this, 0, 0, 130, 'Jump', () => this.jump());
    const sprint = button(this, 0, 0, 130, 'Hold Sprint', undefined, 'secondary');
    sprint.on('pointerdown', (pointer: Phaser.Input.Pointer) => { if (!this.paused) this.sprintPointer = pointer.id; });
    const pause = button(this, 0, 0, 78, 'Pause', () => this.pause(), 'secondary', 34);
    const shade = this.add.rectangle(0, 0, 1, 1, palette.navy, 0.8).setOrigin(0).setInteractive();
    const modal = this.add.container(0, 0, [
      panel(this, 285, 180), label(this, 0, -42, 'Paused', 30, palette.cream, true),
      button(this, 0, 16, 155, 'Resume', () => this.resume()),
      button(this, 0, 66, 155, 'Main Menu', () => this.scene.start('menu'), 'secondary', 32),
    ]);
    this.pauseCard = this.add.container(0, 0, [shade, modal]).setVisible(false);
    const hint = label(this, 0, 0, 'Space / ↑ · Jump     Shift · Sprint', 15, palette.muted);
    this.children.bringToTop(this.pauseCard);
    fitLayout(this, (w, h, portrait) => {
      const scale = (w - 40) / width;
      const top = portrait ? 254 : 84;
      track.setPosition(20, top).setScale(scale);
      title.setPosition(w / 2, portrait ? 110 : 28);
      this.timer.setPosition(70, portrait ? 165 : 28);
      pause.setPosition(w - 60, portrait ? 165 : 28);
      route.setPosition(w / 2, portrait ? 196 : 62);
      meter.setPosition(portrait ? w / 2 : w - 164, portrait ? 226 : 28);
      this.cue.setPosition(w / 2, portrait ? 490 : 464);
      jump.setPosition(w - 92, portrait ? 581 : 477);
      sprint.setPosition(92, portrait ? 581 : 477);
      hint.setPosition(w / 2, portrait ? 634 : 514);
      hint.setVisible(navigator.maxTouchPoints === 0);
      shade.setSize(w, h).input?.hitArea.setSize(w, h);
      modal.setPosition(w / 2, h / 2);
    });
    this.shift = this.input.keyboard?.addKey('SHIFT');
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === 'Escape') this.paused ? this.resume() : this.pause();
      if (event.key === ' ' || event.key === 'ArrowUp') this.jump();
    };
    const release = (pointer: Phaser.Input.Pointer) => { if (this.sprintPointer === pointer.id) this.sprintPointer = undefined; };
    this.input.keyboard?.on('keydown', keydown);
    this.input.on('pointerup', release).on('pointerupoutside', release);
    this.game.events.on(Phaser.Core.Events.BLUR, this.pause, this).on(Phaser.Core.Events.HIDDEN, this.pause, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', keydown);
      this.input.off('pointerup', release).off('pointerupoutside', release);
      this.game.events.off(Phaser.Core.Events.BLUR, this.pause, this).off(Phaser.Core.Events.HIDDEN, this.pause, this);
    });
    this.draw();
  }

  update(): void {
    if (this.paused || this.run.outcome) return;
    const elapsed = this.tick();
    if (this.run.outcome) return this.finish();
    const dt = Math.min(elapsed, 50);
    const fast = this.run.energy > 0 && Boolean(this.shift?.isDown || this.sprintPointer !== undefined);
    if (fast && this.course.stumbleMs === 0) this.run.consumeEnergy(dt);
    if (this.course.advance(dt, fast)) {
      playSound('blocked');
      this.cameras.main.shake(125, 0.004);
    }
    if (this.course.distance >= this.course.length) {
      this.run.arrive();
      return this.finish();
    }
    this.draw();
  }

  private tick(): number {
    const now = performance.now();
    const elapsed = now - this.lastTick;
    this.run.advance(elapsed);
    this.lastTick = now;
    return elapsed;
  }

  private jump(): void {
    if (!this.paused && !this.run.outcome && this.course.jump()) playSound('sprint');
  }

  private pause(): void {
    if (this.paused || this.run.outcome) return;
    this.tick();
    if (this.run.outcome) return this.finish();
    this.paused = true;
    this.sprintPointer = undefined;
    this.shift?.reset();
    this.pauseCard.setVisible(true);
    this.draw();
  }

  private resume(): void {
    this.lastTick = performance.now();
    this.paused = false;
    this.pauseCard.setVisible(false);
  }

  private finish(): void {
    this.scene.start('results', this.run.result());
  }

  private draw(): void {
    const { distance, stumbleMs } = this.course;
    const art = this.art.clear();
    art.fillStyle(0xaccac2).fillRoundedRect(0, 0, width, height, 13);
    art.fillStyle(0xf8d39b).fillCircle(690, 62, 37);
    art.fillStyle(0xf4e1cb, 0.82);
    for (let x = 75 - (distance * 0.09 % 250); x < width; x += 250) {
      if (x > 15 && x < width - 54) art.fillEllipse(x + 23, 65, 78, 17).fillEllipse(x + 35, 56, 46, 19);
    }
    for (let i = 0; i < 7; i++) {
      const x = i * 142 - (distance * 0.32 % 142);
      const left = Math.max(0, x);
      const w = Math.min(x + 110, width) - left;
      if (w <= 0) continue;
      art.fillStyle(0x79998d).fillRect(left, 143 + i % 2 * 20, w, 84);
      if (x > 0 && x + 110 < width) {
        art.fillStyle(0x5f7976).fillTriangle(x - 8, 146, x + 55, 116, x + 118, 146);
        art.fillStyle(0xe5c39e).fillRect(x + 23, 165, 25, 33).fillRect(x + 65, 165, 24, 33);
      }
    }
    art.fillStyle(0x7b9b83).fillRect(0, 213, width, 22);
    art.fillStyle(0xd2b697).fillRect(0, 235, width, 38);
    art.fillStyle(0x566b72).fillRoundedRect(0, 273, width, 55, { tl: 0, tr: 0, bl: 12, br: 12 });
    art.lineStyle(2, 0xf2d3a4);
    for (let x = -(distance % 90); x < width; x += 90) {
      if (x + 42 > 0) art.lineBetween(Math.max(x, 0), 307, Math.min(x + 42, width), 307);
    }
    for (const [index, obstacle] of this.course.obstacles.entries()) {
      const x = runner + obstacle - distance;
      if (x < 28 || x > width - 28) continue;
      if (this.course.detour) {
        art.fillStyle(0x9f604b).fillRoundedRect(x - 17, pavement - 4, 34, 6, 2);
        art.fillStyle(0xf09a62).fillTriangle(x - 13, pavement - 4, x + 13, pavement - 4, x, pavement - 31);
        art.fillStyle(0xffdfad).fillTriangle(x - 7, pavement - 16, x + 7, pavement - 16, x, pavement - 25);
      } else if (index % 2 === 0) {
        art.fillStyle(0x6596a6).fillEllipse(x, pavement, 56, 18);
        art.lineStyle(2, 0xd1e0d4).lineBetween(x - 14, pavement - 2, x + 9, pavement - 2);
      } else {
        art.fillStyle(0xcd8261).fillRoundedRect(x - 14, pavement - 28, 28, 28, 3);
        art.lineStyle(2, 0xf0b787).strokeRect(x - 10, pavement - 24, 20, 20);
      }
    }
    const bus = runner + this.course.length - distance;
    if (bus < width - 25) {
      art.fillStyle(0xd68655).fillRoundedRect(bus - 20, 172, Math.min(153, width - bus + 19), 82, 13);
      for (let x = bus; x < Math.min(width - 29, bus + 101); x += 33) art.fillStyle(0xe3d9b6).fillRoundedRect(x, 183, 26, 29, 5);
      art.fillStyle(palette.navy).fillCircle(bus, 251, 13);
      if (bus + 105 < width) art.fillCircle(bus + 105, 251, 13);
    }
    this.hero.setY(pavement - this.course.height - (stumbleMs ? 0 : Math.abs(Math.sin(distance / 19)) * 4))
      .setRotation(stumbleMs ? -0.21 : 0);
    const seconds = Math.ceil(this.run.remainingMs / 1000);
    this.timer.setText(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
    this.progress.setScale(Math.min(1, distance / this.course.length), 1);
    this.energy.setScale(this.run.energy / startingEnergy(morningConfig.maxSnoozes), 1);
    const upcoming = this.course.obstacles.find(x => x >= distance + 19);
    this.cue.setText(stumbleMs ? 'Stumbled · keep going' : upcoming && upcoming - distance < 165 ? 'Obstacle ahead · jump!' : '');
  }
}
