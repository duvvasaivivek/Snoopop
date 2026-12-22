import Phaser from 'phaser';
import { Run, sliceConfig } from '../core/run';
import { bedroomArt, button, characterArt, label, notebookArt, palette, panel, ROOM_HEIGHT, ROOM_WIDTH } from './visuals';
import { fitLayout } from './viewport';

const room = {
  left: 48,
  right: 912,
  start: 173,
  floor: 413,
  notebook: 515,
  door: 829,
} as const;

type Direction = -1 | 1;

export class MorningScene extends Phaser.Scene {
  private run!: Run;
  private character!: Phaser.GameObjects.Container;
  private notebook!: Phaser.GameObjects.Graphics;
  private notebookCue!: Phaser.GameObjects.Graphics;
  private doorCue!: Phaser.GameObjects.Graphics;
  private timer!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private objective!: Phaser.GameObjects.Text;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private movementKeys?: Record<'left' | 'right' | 'a' | 'd', Phaser.Input.Keyboard.Key>;
  private readonly movementPointers = new Map<number, Direction>();
  private paused = false;
  private touchControls = false;
  private timerUrgent = false;
  private lastTick = 0;

  constructor() {
    super('morning');
  }

  create(): void {
    this.run = new Run();
    this.paused = false;
    this.timerUrgent = false;
    this.touchControls = window.matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;

    const roomArt = bedroomArt(this);
    this.notebook = notebookArt(this, room.notebook, 304);
    this.notebookCue = this.drawTargetCue(room.notebook, 274, palette.amber);
    this.doorCue = this.drawTargetCue(room.door, 145, palette.mint).setVisible(false);
    this.character = characterArt(this, room.start, room.floor);
    const surround = panel(this, ROOM_WIDTH + 8, ROOM_HEIGHT + 8, 0x101c25, palette.line, 8)
      .setPosition(ROOM_WIDTH / 2, ROOM_HEIGHT / 2);
    const playfield = this.add.container(0, 0, [surround, roomArt, this.notebook, this.notebookCue, this.doorCue, this.character]);
    const clockPlate = panel(this, 96, 40, palette.panel, palette.line, 10);
    const clockIcon = this.add.graphics();
    clockIcon.lineStyle(1.5, palette.amber).strokeCircle(0, 0, 6.5).lineBetween(0, -4, 0, 0).lineBetween(0, 0, 3, 2);
    this.timer = label(this, 0, 0, '', 22, palette.cream, true);
    const clock = this.add.container(0, 0, [clockPlate, clockIcon.setX(-29), this.timer.setX(9)]);
    this.objective = label(this, 0, 0, '', 19, palette.cream, true);
    const pause = button(this, 0, 0, 96, 'Pause', () => this.pause(), 'secondary', 40);

    this.prompt = label(this, 0, 0, '', this.touchControls ? 18 : 16, palette.muted);
    const left = this.touchControls ? this.addDirectionButton('‹', -1) : undefined;
    const right = this.touchControls ? this.addDirectionButton('›', 1) : undefined;
    const interact = this.touchControls ? button(this, 0, 0, 114, 'Interact', () => this.interact(), 'primary', 44) : undefined;

    const shade = this.add.rectangle(0, 0, 1, 1, 0x101b24, 0.72).setOrigin(0).setInteractive();
    const modal = panel(this, 310, 306, palette.panel, palette.line, 18);
    const heading = label(this, 0, -101, 'Paused', 42, palette.cream, true);
    const resume = button(this, 0, -30, 182, 'Resume', () => this.resume());
    const restart = button(this, 0, 27, 182, 'Restart', () => this.scene.restart(), 'secondary');
    const menu = button(this, 0, 84, 182, 'Main Menu', () => this.scene.start('menu'), 'secondary');
    const card = this.add.container(0, 0, [modal, heading, resume, restart, menu]);
    this.pauseOverlay = this.add.container(0, 0, [shade, card]).setVisible(false);

    fitLayout(this, (width, height, portrait) => {
      const margin = portrait ? 20 : 24;
      const scale = (width - margin * 2) / ROOM_WIDTH;
      const fieldY = portrait ? 236 : 64;
      const fieldBottom = fieldY + ROOM_HEIGHT * scale;
      playfield.setPosition(margin, fieldY).setScale(scale);
      clock.setPosition(margin + 48, portrait ? 140 : 30);
      pause.setPosition(width - margin - 48, portrait ? 140 : 30);
      this.objective.setPosition(width / 2, portrait ? 195 : 30);
      this.prompt.setPosition(width / 2, portrait ? fieldBottom + 41 : height - 26);
      const controlsY = portrait ? fieldBottom + 101 : height - 26;
      left?.setPosition(margin + 30, controlsY);
      right?.setPosition(margin + 98, controlsY);
      interact?.setPosition(width - margin - 57, controlsY);
      shade.setSize(width, height).input?.hitArea.setSize(width, height);
      card.setPosition(width / 2, height / 2);
    });

    this.bindInput();
    this.updateHud();
    this.lastTick = performance.now();
  }

  update(time: number, delta: number): void {
    if (this.paused || this.run.outcome) return;
    this.tick();
    if (this.finishIfOver()) return;

    const keys = this.movementKeys;
    const touch = Array.from(this.movementPointers.values());
    const left = keys?.left.isDown || keys?.a.isDown || touch.includes(-1);
    const right = keys?.right.isDown || keys?.d.isDown || touch.includes(1);
    const direction = Number(right) - Number(left);
    if (direction !== 0) {
      const distance = direction * sliceConfig.walkSpeed * Math.min(delta, 50) / 1000;
      this.character.x = Phaser.Math.Clamp(this.character.x + distance, room.left, room.right);
      this.character.scaleX = direction;
    }
    this.character.y = room.floor - (direction ? Math.abs(Math.sin(time / 62)) * 4 : 0);
    this.updateHud();
  }

  private tick(): void {
    const now = performance.now();
    this.run.advance(now - this.lastTick);
    this.lastTick = now;
  }

  private bindInput(): void {
    const keyboard = this.input.keyboard;
    this.movementKeys = keyboard?.addKeys({ left: 'LEFT', right: 'RIGHT', a: 'A', d: 'D' }, true, false) as typeof this.movementKeys;
    const onInteract = (event: KeyboardEvent) => {
      if (!event.repeat) this.interact();
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (this.paused) this.resume();
      else this.pause();
    };
    keyboard?.on('keydown-E', onInteract);
    keyboard?.on('keydown-ESC', onEscape);

    const releasePointer = (pointer: Phaser.Input.Pointer) => this.movementPointers.delete(pointer.id);
    this.input.on('pointerup', releasePointer);
    this.input.on('pointerupoutside', releasePointer);
    this.game.events.on(Phaser.Core.Events.BLUR, this.pause, this);
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.pause, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard?.off('keydown-E', onInteract);
      keyboard?.off('keydown-ESC', onEscape);
      this.input.off('pointerup', releasePointer);
      this.input.off('pointerupoutside', releasePointer);
      this.game.events.off(Phaser.Core.Events.BLUR, this.pause, this);
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.pause, this);
      this.movementPointers.clear();
    });
  }

  private addDirectionButton(caption: string, direction: Direction): Phaser.GameObjects.Container {
    const control = button(this, 0, 0, 60, caption, undefined, 'secondary', 44);
    control.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.paused) this.movementPointers.set(pointer.id, direction);
    });
    return control;
  }

  private drawTargetCue(x: number, y: number, fill: number): Phaser.GameObjects.Graphics {
    const art = this.add.graphics({ x, y });
    art.fillStyle(palette.navy, 0.82).fillCircle(0, 0, 10);
    art.fillStyle(fill).fillTriangle(-4, -2, 4, -2, 0, 4);
    return art;
  }

  private target(): 'notebook' | 'door' | undefined {
    if (!this.run.hasNotebook && Math.abs(this.character.x - room.notebook) <= sliceConfig.interactionDistance) {
      return 'notebook';
    }
    if (Math.abs(this.character.x - room.door) <= sliceConfig.interactionDistance) return 'door';
  }

  private interact(): void {
    if (this.paused || this.run.outcome) return;
    this.tick();
    if (this.finishIfOver()) return;
    const target = this.target();
    if (target === 'notebook') {
      this.run.collectNotebook();
      this.notebook.setVisible(false);
      this.notebookCue.setVisible(false);
      this.doorCue.setVisible(true);
    }
    if (target === 'door') this.run.leave();
    if (!this.finishIfOver()) this.updateHud();
  }

  private updateHud(): void {
    this.timer.setText(`0:${String(Math.ceil(this.run.remainingMs / 1000)).padStart(2, '0')}`);
    if (!this.timerUrgent && this.run.remainingMs <= 5000) {
      this.timerUrgent = true;
      this.timer.setColor('#f3be84');
    }
    this.objective.setText(this.run.hasNotebook ? 'Head to the door' : 'Find your notebook');
    const target = this.target();

    if (target === 'notebook') this.prompt.setText(this.touchControls ? 'Pick up notebook' : 'E  ·  Pick up notebook');
    else if (target === 'door' && this.run.hasNotebook) this.prompt.setText(this.touchControls ? 'Open the door' : 'E  ·  Open the door');
    else if (target === 'door') this.prompt.setText('Find your notebook first.');
    else this.prompt.setText(this.touchControls ? '' : 'A / D or ← / →  ·  Move');
  }

  private pause(): void {
    if (this.paused || this.run.outcome) return;
    this.tick();
    if (this.finishIfOver()) return;
    this.paused = true;
    this.clearMovement();
    this.updateHud();
    this.pauseOverlay.setVisible(true);
  }

  private resume(): void {
    this.clearMovement();
    this.lastTick = performance.now();
    this.paused = false;
    this.pauseOverlay.setVisible(false);
  }

  private clearMovement(): void {
    this.input.keyboard?.resetKeys();
    this.movementPointers.clear();
  }

  private finishIfOver(): boolean {
    if (!this.run.outcome) return false;
    this.scene.start('results', { outcome: this.run.outcome, remainingMs: this.run.remainingMs });
    return true;
  }
}
