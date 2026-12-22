import Phaser from 'phaser';
import { Run, sliceConfig } from '../core/run';
import { bedroomArt, button, characterArt, HEIGHT, label, notebookArt, palette, WIDTH } from './visuals';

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
  private timer!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private objective!: Phaser.GameObjects.Text;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private movementKeys?: Record<'left' | 'right' | 'a' | 'd', Phaser.Input.Keyboard.Key>;
  private readonly movementPointers = new Map<number, Direction>();
  private paused = false;
  private touchControls = false;
  private lastTick = 0;

  constructor() {
    super('morning');
  }

  create(): void {
    this.run = new Run();
    this.paused = false;
    this.touchControls = window.matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;

    bedroomArt(this);
    this.notebook = notebookArt(this, room.notebook, 304);
    this.character = characterArt(this, room.start, room.floor);
    this.add.rectangle(0, 0, WIDTH, 80, palette.navy).setOrigin(0);
    this.timer = label(this, 30, 40, '', 30, palette.cream, true).setOrigin(0, 0.5);
    this.objective = label(this, 468, 40, 'Pick up the notebook', 25, palette.cream, true);
    button(this, 877, 40, 108, 'Pause', () => this.pause(), palette.cream);

    this.add.rectangle(0, 450, WIDTH, 90, palette.navy).setOrigin(0);
    this.prompt = label(this, 480, 494, '', 23, palette.cream).setWordWrapWidth(this.touchControls ? 420 : 860);
    if (this.touchControls) {
      this.addDirectionButton(58, '‹', -1);
      this.addDirectionButton(145, '›', 1);
      button(this, 866, 495, 130, 'Interact', () => this.interact());
    }

    const shade = this.add.rectangle(0, 0, WIDTH, HEIGHT, palette.navy, 0.88).setOrigin(0).setInteractive();
    const heading = label(this, 480, 156, 'Paused', 66, palette.cream, true);
    const resume = button(this, 480, 253, 198, 'Resume', () => this.resume());
    const restart = button(this, 480, 325, 198, 'Restart', () => this.scene.restart(), palette.cream);
    const menu = button(this, 480, 397, 198, 'Main Menu', () => this.scene.start('menu'), palette.cream);
    this.pauseOverlay = this.add.container(0, 0, [shade, heading, resume, restart, menu]).setVisible(false);

    this.bindInput();
    this.updateHud();
    this.lastTick = performance.now();
  }

  update(_time: number, delta: number): void {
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

  private addDirectionButton(x: number, caption: string, direction: Direction): void {
    const control = button(this, x, 495, 73, caption, () => {}, palette.cream);
    control.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.paused) this.movementPointers.set(pointer.id, direction);
    });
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
    }
    if (target === 'door') this.run.leave();
    if (!this.finishIfOver()) this.updateHud();
  }

  private updateHud(): void {
    this.timer.setText(`0:${String(Math.ceil(this.run.remainingMs / 1000)).padStart(2, '0')}`);
    this.objective.setText(this.run.hasNotebook ? 'Notebook packed · Head to the door' : 'Pick up the notebook');
    const action = this.touchControls ? 'Tap Interact' : 'E';
    const target = this.target();

    if (target === 'notebook') this.prompt.setText(`${action} · Pick up notebook`);
    else if (target === 'door' && this.run.hasNotebook) this.prompt.setText(`${action} · Leave`);
    else if (target === 'door') this.prompt.setText('Find your notebook first.');
    else if (this.touchControls) this.prompt.setText('Hold an arrow to move');
    else this.prompt.setText('A / D or ← / → to move · E to interact');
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
