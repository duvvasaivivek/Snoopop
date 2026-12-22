import Phaser from 'phaser';
import { NightPrep, prepDurationMs, prepOrder, prepTasks, type Preparation, type PrepTask } from '../core/preparation';
import { formatClock, morningConfig, startingEnergy, wakeMinute, type MorningStart } from '../core/run';
import { playSound } from './audio';
import { phaseBriefing } from './briefing';
import { directMorning } from './director';
import { replayScenario, type DirectedScenario } from '../core/scenario.ts';
import { propArt } from './houseArt';
import { eventNotice } from './notice';
import { bedroomVignette } from './screens';
import { fitLayout, reveal } from './viewport';
import { setMusicPaused, setMusicTrack } from './score';
import { button, label, palette, panel } from './visuals';
import { gameOptions } from './preferences';
import { minuteDuration, type GameOptions } from '../core/modes';

const prepProps = { bag: 'backpack', clothes: 'clothes', phone: 'phone', keys: 'keys', shoes: 'shoes', water: 'water' } as const;

export class PrologueScene extends Phaser.Scene {
  constructor() {
    super('prologue');
  }

  create(): void {
    setMusicTrack('night');
    reveal(this);
    const art = bedroomVignette(this, 'prep').view;
    const chapter = label(this, 0, 0, '11:18 PM', 15, palette.amber, true);
    const title = label(this, 0, 0, 'Class tomorrow.', 43, palette.cream, true);
    const story = label(this, 0, 0,
      `You stayed up finishing your notes. Your ride leaves at ${formatClock(morningConfig.departureMinute)}.`, 20, palette.muted)
      .setWordWrapWidth(350).setAlign('center').setLineSpacing(6);
    const next = () => this.scene.start('night');
    const start = button(this, 0, 0, 184, 'Continue to prep', next);

    fitLayout(this, (width, height, portrait) => {
      const x = portrait ? width / 2 : 700;
      art.setPosition(portrait ? x : 261, portrait ? 296 : height / 2).setScale(portrait ? 0.86 : 1);
      chapter.setPosition(x, portrait ? 105 : 163);
      title.setPosition(x, portrait ? 469 : 218);
      story.setPosition(x, portrait ? 540 : 293);
      start.setPosition(x, portrait ? 625 : 384);
    });
    this.input.keyboard?.once('keydown-ENTER', next);
  }
}

export class NightScene extends Phaser.Scene {
  private prep!: NightPrep;
  private timer!: Phaser.GameObjects.Text;
  private count!: Phaser.GameObjects.Text;
  private notice!: ReturnType<typeof eventNotice>;
  private briefing!: ReturnType<typeof phaseBriefing>;
  private controls: Array<{
    task: PrepTask;
    card: Phaser.GameObjects.Container;
    cost: Phaser.GameObjects.Text;
    progress: Phaser.GameObjects.Rectangle;
  }> = [];
  private lastTick = 0;
  private paused = false;
  private away = false;
  private ending = false;
  private retry?: DirectedScenario;
  private options!: GameOptions;

  constructor() {
    super('night');
  }

  create({ retry, options = gameOptions() }: { retry?: DirectedScenario; options?: GameOptions } = {}): void {
    this.options = options;
    setMusicTrack('night');
    reveal(this);
    this.retry = retry;
    this.prep = new NightPrep();
    this.ending = false;
    this.paused = false;
    this.away = false;
    const illustration = bedroomVignette(this, 'prep').view;
    const title = label(this, 0, 0, 'The Night Before', 38, palette.cream, true);
    const hint = label(this, 0, 0, 'Pick what to get ready first.', 16, palette.muted);
    this.timer = label(this, 0, 0, '', 22, palette.amber, true);
    const clock = this.add.container(0, 0, [panel(this, 82, 38), this.timer]);
    this.count = label(this, 0, 0, '', 15, palette.muted);
    const sleep = button(this, 0, 0, 152, 'Go to sleep', () => this.sleep());
    this.notice = eventNotice(this, 258);
    this.controls = prepOrder.map((task, index) => {
      const background = panel(this, 184, 51, palette.panel, palette.line, 10);
      const icon = propArt(this, -66, 0, prepProps[task]).setScale(0.62);
      const name = label(this, -45, -8, prepTasks[task].label, 15, palette.cream, true).setOrigin(0, 0.5);
      const cost = label(this, -45, 11, '', 12, palette.muted).setOrigin(0, 0.5);
      const progress = this.add.rectangle(-78, 21, 156, 2, palette.mint).setOrigin(0, 0.5).setVisible(false);
      const card = this.add.container(0, 0, [background, icon, name, cost, progress]).setSize(184, 51).setInteractive({ useHandCursor: true });
      card.on('pointerup', () => this.prepare(task));
      const key = label(this, 74, 0, String(index + 1), 12, palette.muted);
      if (!window.matchMedia('(any-pointer: coarse)').matches && navigator.maxTouchPoints === 0) card.add(key);
      else key.destroy();
      return { task, card, cost, progress };
    });
    const toggle = () => {
      this.togglePause();
      (pause.getAt(3) as Phaser.GameObjects.Text).setText(this.paused ? 'Resume' : 'Pause');
    };
    const pause = button(this, 0, 0, 71, 'Pause', toggle, 'secondary', 30);
    this.briefing = phaseBriefing(this, {
      title: 'The Night Before',
      budget: `${prepDurationMs / 1000} seconds to prepare`,
      description: 'Choose one task at a time. Tasks finish while the prep clock runs. You can go to sleep whenever you’re ready.',
      action: 'Start prep',
    }, () => { this.lastTick = performance.now(); });

    fitLayout(this, (width, height, portrait) => {
      const center = width / 2;
      title.setPosition(center, portrait ? 99 : 61);
      hint.setPosition(center, portrait ? 130 : 95);
      clock.setPosition(width - 67, portrait ? 45 : 61);
      pause.setPosition(60, portrait ? 45 : 61);
      illustration.setPosition(portrait ? center : 259, portrait ? 265 : height / 2 + 15).setScale(portrait ? 0.78 : 0.95);
      const column = portrait ? center : 703;
      this.controls.forEach(({ card }, index) => card.setPosition(column + (index % 2 ? 98 : -98), (portrait ? 425 : 184) + 61 * Math.floor(index / 2)));
      this.count.setPosition(column, portrait ? 588 : 347);
      sleep.setPosition(column, portrait ? 630 : 391);
      this.notice.view.setPosition(portrait ? center : 259, portrait ? 687 : 466);
      this.briefing.layout(width, height);
    });

    const keydown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (this.briefing.open) {
        if (event.key === 'Enter') this.briefing.begin();
        return;
      }
      if (event.key === 'Escape') toggle();
      else if (event.key === 'Enter') this.sleep();
      else {
        const task = prepOrder[Number(event.key) - 1];
        if (task) this.prepare(task);
      }
    };
    const blur = () => {
      this.tick();
      this.away = true;
      setMusicPaused(true);
    };
    const focus = () => {
      this.away = document.hidden || !document.hasFocus();
      setMusicPaused(this.away || this.paused);
      this.lastTick = performance.now();
    };
    this.input.keyboard?.on('keydown', keydown);
    this.game.events.on(Phaser.Core.Events.BLUR, blur).on(Phaser.Core.Events.HIDDEN, blur);
    this.game.events.on(Phaser.Core.Events.FOCUS, focus).on(Phaser.Core.Events.VISIBLE, focus);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', keydown);
      this.game.events.off(Phaser.Core.Events.BLUR, blur).off(Phaser.Core.Events.HIDDEN, blur);
      this.game.events.off(Phaser.Core.Events.FOCUS, focus).off(Phaser.Core.Events.VISIBLE, focus);
    });
    this.lastTick = performance.now();
    this.refresh();
  }

  update(): void {
    if (this.briefing.open || this.ending) return;
    this.tick();
    this.refresh();
    if (this.prep.remainingMs === 0 && !this.away && !this.paused) this.sleep();
  }

  private tick(): void {
    const now = performance.now();
    if (!this.briefing.open && !this.paused && !this.away && !this.ending) {
      const task = this.prep.advance(now - this.lastTick);
      if (task) {
        const { done, benefit } = prepTasks[task];
        playSound(task === 'bag' ? 'pack' : 'prep');
        this.notice.show(done, benefit);
      }
    }
    this.lastTick = now;
  }

  private refresh(): void {
    const { active, remainingMs } = this.prep;
    this.timer.setText(this.paused || this.away ? 'Paused' : `${(Math.floor(remainingMs / 100) / 10).toFixed(1)}s`);
    this.count.setText(`${this.prep.count} of ${prepOrder.length} ready`);
    for (const { task, card, cost, progress } of this.controls) {
      const done = this.prep.has(task);
      const working = active?.task === task;
      cost.setText(working ? `Working… ${Math.ceil(active.remainingMs / 1000)}s` : done ? 'Ready ✓' : `${prepTasks[task].costMs / 1000}s`);
      progress.setVisible(working);
      if (working) progress.setScale(1 - active.remainingMs / prepTasks[task].costMs, 1);
      card.setAlpha(!this.paused && !this.away && (working || done || this.prep.canStart(task)) ? 1 : 0.48);
    }
  }

  private prepare(task: PrepTask): void {
    if (this.briefing.open || this.paused || this.away || this.ending || this.prep.has(task)) return;
    this.tick();
    if (this.prep.active || this.prep.has(task)) return;
    if (!this.prep.start(task)) {
      playSound('blocked');
      this.notice.show('Not enough time', 'Pick a quicker task or go to sleep.', true);
      return;
    }
    playSound('tap');
    this.refresh();
  }

  private togglePause(): void {
    if (this.briefing.open || this.ending) return;
    this.tick();
    this.paused = !this.paused;
    setMusicPaused(this.paused || this.away);
    this.refresh();
  }

  private sleep(): void {
    if (this.briefing.open || this.paused || this.away || this.ending) return;
    this.tick();
    this.ending = true;
    setMusicPaused(true);
    playSound('sleep');
    const prep = this.prep;
    const preparation = prep.finish();
    if (this.retry) {
      this.scene.start('alarm', { preparation, director: replayScenario(this.retry, preparation), options: this.options });
      return;
    }
    this.notice.show('Turning in for the night', 'Getting the morning ready…', true);
    void directMorning(preparation, this.options).then(director => {
      if (this.scene.isActive() && this.prep === prep) this.scene.start('alarm', { preparation, director, options: this.options });
    });
  }
}

const reactions = ['Five more minutes…', 'The alarm is getting impatient.', 'Even the curtains are wide awake.'];

export class AlarmScene extends Phaser.Scene {
  constructor() {
    super('alarm');
  }

  create({ preparation = [], director, options = gameOptions() }: { preparation?: Preparation; director?: DirectedScenario; options?: GameOptions } = {}): void {
    setMusicTrack();
    reveal(this, 220);
    const art = bedroomVignette(this, 'dawn');
    const title = label(this, 0, 0, 'The Alarm', 32, palette.cream, true);
    const clock = label(this, 0, 0, '', 53, palette.amber, true);
    const budget = label(this, 0, 0, '', 17, palette.muted);
    const attempts = label(this, 0, 0, '', 15, palette.muted);
    const notice = eventNotice(this, 265);
    let count = 0;
    let waking = false;
    let ringAfter = 0;
    const alarm = this.time.addEvent({ delay: 1450, loop: true, callback: () => {
      if (this.time.now >= ringAfter) playSound('alarm');
    } });

    const wake = () => {
      if (waking) return;
      waking = true;
      alarm.remove();
      playSound('wake');
      const start: MorningStart = { preparation, snoozes: count, director, options };
      this.scene.start('morning', start);
    };
    const snooze = () => {
      if (count >= morningConfig.maxSnoozes || waking) return;
      count += 1;
      ringAfter = this.time.now + 850;
      playSound('snooze');
      art.react(count);
      updateReadout();
      notice.show(reactions[Math.min(count, reactions.length) - 1], `−${morningConfig.snoozeMinutes} in-game min · +${morningConfig.snoozeEnergy} energy`, true);
    };
    const wakeButton = button(this, 0, 0, 138, 'Wake Up', wake);
    const snoozeButton = button(this, 0, 0, 148, `Snooze +${morningConfig.snoozeMinutes}m`, snooze, 'secondary');

    function updateReadout(): void {
      clock.setText(formatClock(wakeMinute(count)));
      budget.setText(`${Math.round((morningConfig.departureMinute - wakeMinute(count)) * minuteDuration(options) / 1000)}s to leave  ·  Energy ${startingEnergy(count)}`);
      const remaining = morningConfig.maxSnoozes - count;
      attempts.setText(remaining > 0 ? `${remaining} snooze${remaining === 1 ? '' : 's'} left` : 'No snoozes left');
      if (remaining === 0) snoozeButton.disableInteractive().setAlpha(0.46);
    }

    fitLayout(this, (width, height, portrait) => {
      const right = portrait ? width / 2 : 711;
      art.view.setPosition(portrait ? right : 250, portrait ? 351 : height / 2).setScale(portrait ? 0.86 : 1);
      title.setPosition(right, portrait ? 88 : 132);
      clock.setPosition(right, portrait ? 153 : 195);
      budget.setPosition(right, portrait ? 204 : 244);
      attempts.setPosition(right, portrait ? 516 : 285);
      wakeButton.setPosition(right - 78, portrait ? 564 : 344);
      snoozeButton.setPosition(right + 78, portrait ? 564 : 344);
      notice.view.setPosition(right, portrait ? 637 : 422);
    });

    this.input.keyboard?.once('keydown-ENTER', wake);
    this.input.keyboard?.on('keydown-SPACE', (event: KeyboardEvent) => { if (!event.repeat) snooze(); });
    updateReadout();
    playSound('alarm');
    notice.show('The alarm is ringing', preparation.length ? `${preparation.length} night prep tasks ready` : 'No night prep completed');
  }
}
