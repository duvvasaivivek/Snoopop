import Phaser from 'phaser';
import { canStand, doorToward, hallSpill, house, inHallSpill, morningSpawn, movedGear, preparedKeys, scenarioSpots, type Door, type Point, type RoomId, type Spot } from '../core/house';
import { essentialItems, formatClock, morningConfig, Run, startingEnergy, wakeMinute, type EssentialItem, type MorningStart } from '../core/run';
import { playSound } from './audio';
import { openActivity, type MiniGame } from './activities';
import { SprintScene } from './sprint';
import { phaseBriefing } from './briefing';
import { doorArt, furnish, houseMap, prepareRooms, propArt, roomGround, ROOM_HEIGHT, ROOM_WIDTH } from './houseArt';
import { eventNotice } from './notice';
import { button, characterArt, label, palette, panel, soundButton } from './visuals';
import { fitLayout, reveal } from './viewport';
import { setMusicIntensity, setMusicPaused, setMusicTrack } from './score';

const inventoryLabels: Record<EssentialItem, string> = {
  idCard: 'ID',
  backpack: 'Bag',
  notebook: 'Notebook',
  shoes: 'Shoes',
  hallTicket: 'Ticket',
  pens: 'Pens',
};

type Direction = 'left' | 'right' | 'up' | 'down';
type Target = Spot | { kind: 'door'; door: Door; at: Point; prompt: string }
  | { kind: 'pack'; at: Point; prop: Point; prompt: string };
type RoomTarget = { target: Target; cue: Phaser.GameObjects.Graphics; prop?: Phaser.GameObjects.Graphics; loneShoe?: Phaser.GameObjects.Graphics };

export class MorningScene extends Phaser.Scene {
  private run!: Run;
  private room: RoomId = 'bedroom';
  private character!: Phaser.GameObjects.Container;
  private avatar!: ReturnType<typeof characterArt>;
  private roomLayer!: Phaser.GameObjects.Container;
  private furnitureLayer!: Phaser.GameObjects.Container;
  private map!: ReturnType<typeof houseMap>;
  private roomName!: Phaser.GameObjects.Text;
  private roomTargets: RoomTarget[] = [];
  private timer!: Phaser.GameObjects.Text;
  private gameClock!: Phaser.GameObjects.Text;
  private energyFill!: Phaser.GameObjects.Rectangle;
  private notice!: ReturnType<typeof eventNotice>;
  private briefing!: ReturnType<typeof phaseBriefing>;
  private prompt!: Phaser.GameObjects.Text;
  private actionBox!: Phaser.GameObjects.Container;
  private instructions!: Phaser.GameObjects.Container;
  private nextStep!: Phaser.GameObjects.Text;
  private priority?: RoomTarget;
  private objectiveRing!: Phaser.GameObjects.Graphics;
  private interactButton?: Phaser.GameObjects.Container;
  private inventory!: Phaser.GameObjects.Container;
  private inventoryCells: Array<{
    item: EssentialItem;
    contents: Phaser.GameObjects.Container;
    state: Phaser.GameObjects.Text;
  }> = [];
  private pauseOverlay!: Phaser.GameObjects.Container;
  private movementKeys?: Record<Direction | 'w' | 'a' | 's' | 'd' | 'sprint', Phaser.Input.Keyboard.Key>;
  private readonly movementPointers = new Map<number, Direction>();
  private paused = false;
  private touchControls = false;
  private sprintPointer?: number;
  private timerUrgent = false;
  private phoneWarning = false;
  private portrait = false;
  private readonly visitedRooms = new Set<RoomId>();
  private readonly eventAlerts = new Set<string>();
  private eventArt?: Phaser.GameObjects.Graphics | Phaser.GameObjects.Container;
  private lastTick = 0;
  private nextFootstep = 0;
  private wasSprinting = false;
  private activity?: ReturnType<typeof openActivity>;

  constructor() {
    super('morning');
  }

  create({ preparation = [], snoozes = 0, director, options }: Partial<MorningStart> = {}): void {
    setMusicTrack('morning');
    reveal(this);
    this.run = new Run({ preparation, snoozes, director, options });
    this.activity = undefined;
    this.paused = false;
    this.timerUrgent = false;
    this.phoneWarning = false;
    this.nextFootstep = 0;
    this.wasSprinting = false;
    this.sprintPointer = undefined;
    this.visitedRooms.clear();
    this.eventAlerts.clear();
    this.visitedRooms.add('bedroom');
    this.touchControls = window.matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    prepareRooms(this);

    this.roomLayer = this.add.container(0, 0);
    this.avatar = characterArt(this, 0, 0).setScale(0.82);
    this.character = this.add.container(0, 0, [this.avatar]);
    this.furnitureLayer = this.add.container(0, 0, [this.character]);
    const playfield = this.add.container(0, 0, [this.roomLayer, this.furnitureLayer]);
    this.roomName = label(this, 0, 0, '', 21, palette.cream, true);
    this.map = houseMap(this);
    this.showRoom('bedroom', morningSpawn);

    const clockPlate = panel(this, 92, 38, palette.panel, palette.line, 9);
    const clockIcon = this.add.graphics();
    clockIcon.lineStyle(1.5, palette.amber).strokeCircle(0, 0, 6.5).lineBetween(0, -4, 0, 0).lineBetween(0, 0, 3, 2);
    this.timer = label(this, 8, -7, '', 18, palette.cream, true);
    this.gameClock = label(this, 8, 10, '', 11, palette.muted);
    const clock = this.add.container(0, 0, [clockPlate, clockIcon.setX(-29), this.timer, this.gameClock]);
    this.energyFill = this.add.rectangle(-29, 8, 58, 4, palette.mint).setOrigin(0, 0.5);
    const energy = this.add.container(0, 0, [panel(this, 79, 33), label(this, 0, -4, 'Energy', 12, palette.muted),
      this.add.rectangle(0, 8, 58, 4, 0x40545b), this.energyFill]);
    this.inventory = this.createInventory();
    const pause = button(this, 0, 0, 73, 'Pause', () => this.pause(), 'secondary', 34);

    const motto = label(this, 0, -19, 'Sleep. Snooze. Scramble.', 13, palette.muted);
    const objective = label(this, 0, 0, `Leave for college by ${formatClock(morningConfig.departureMinute)}`, 19, palette.cream, true);
    this.nextStep = label(this, 0, 21, '', 16, palette.amber, true);
    const mission = this.add.container(0, 0, [motto, objective, this.nextStep]);
    this.prompt = label(this, 0, 0, '', 16, palette.cream, true);
    this.actionBox = this.add.container(0, 0, [panel(this, 256, 32, palette.panel, 0x816b55, 8), this.prompt]);
    const controls = button(this, 0, 0, 81, 'Controls', () => this.toggleInstructions(), 'secondary', 30);
    this.instructions = this.add.container(0, 0, [
      panel(this, 218, 53, palette.panel, palette.line, 8),
      label(this, 0, -10, this.touchControls ? 'D-pad · Move' : 'WASD or arrows · Move', 14),
      label(this, 0, 10, this.touchControls ? 'Hold Sprint · Use energy' : 'E · Interact    Shift · Sprint', 14),
    ]).setVisible(false);
    const pad = this.touchControls ? this.createDirectionPad() : undefined;
    this.interactButton = this.touchControls ? button(this, 0, 0, 105, 'Interact', () => this.interact(), 'primary', 44) : undefined;
    const sprint = this.touchControls ? button(this, 0, 0, 76, 'Sprint', undefined, 'secondary', 38) : undefined;
    sprint?.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.paused && !this.briefing.open) this.sprintPointer = pointer.id;
    });
    this.notice = eventNotice(this, 218);
    this.pauseOverlay = this.createPauseOverlay();
    this.briefing = phaseBriefing(this, {
      title: 'Morning Rush',
      budget: `${formatClock(wakeMinute(this.run.snoozes))} · ${this.run.remainingMs / 1000} seconds to leave`,
      description: 'Brush your teeth and finish the gear checklist before leaving. Breakfast and water are optional. Follow the gold marker.',
      action: 'Start rush',
    }, () => {
      this.clearMovement();
      this.lastTick = performance.now();
      this.notice.show('Morning Rush', `${preparation.length} prepared · ${this.run.snoozes} snoozed`);
    });

    const shade = this.pauseOverlay.getAt(0) as Phaser.GameObjects.Rectangle;
    const card = this.pauseOverlay.getAt(1) as Phaser.GameObjects.Container;
    fitLayout(this, (width, height, portrait) => {
      this.portrait = portrait;
      const margin = portrait ? 20 : 24;
      const scale = portrait ? (width - margin * 2) / ROOM_WIDTH : (height - 119) / ROOM_HEIGHT;
      const fieldY = portrait ? 244 : 78;
      const fieldBottom = fieldY + ROOM_HEIGHT * scale;
      const center = width / 2 - (portrait ? 0 : 53);
      playfield.setPosition(center - ROOM_WIDTH * scale / 2, fieldY).setScale(scale);
      this.roomName.setPosition(portrait ? 130 : 106, portrait ? 221 : 123);
      this.map.view.setPosition(width - (portrait ? 115 : 92), portrait ? 221 : 169).setScale(portrait ? 0.65 : 0.74);
      clock.setPosition(margin + 46, portrait ? 47 : 25);
      energy.setPosition(portrait ? width / 2 : width - 163, portrait ? 47 : 25);
      pause.setPosition(width - margin - 36.5, portrait ? 47 : 25);
      this.inventory.setPosition(width / 2, portrait ? 89 : 25).setScale(0.89);
      mission.setPosition(width / 2, portrait ? 150 : 76);
      this.actionBox.setPosition(center, portrait ? fieldBottom + 11 : height - 20);
      const controlsY = portrait ? height - 101 : height - 91;
      pad?.setPosition(portrait ? 105 : 88, controlsY);
      this.interactButton?.setPosition(width - margin - 57, controlsY);
      sprint?.setPosition(width - margin - 57, controlsY - 48);
      controls.setPosition(width - margin - 41, portrait ? height - 42 : height - 20);
      this.instructions.setPosition(portrait ? width / 2 + 22 : width - (this.touchControls ? 255 : 139), portrait ? 620 : height - 67);
      this.notice.view.setPosition(portrait ? 130 : width - 116, portrait ? 221 : 256);
      shade.setSize(width, height).input?.hitArea.setSize(width, height);
      card.setPosition(width / 2, height / 2);
      this.briefing.layout(width, height);
      this.activity?.layout(width, height);
    });

    this.bindInput();
    this.refreshRoomTargets();
    this.refreshInventory();
    this.refreshObjective();
    this.updateHud();
    this.lastTick = performance.now();
  }

  update(time: number, delta: number): void {
    if (this.briefing.open || this.paused || this.run.outcome) return;
    const elapsed = this.tick();
    if (this.finishIfOver()) return;
    if (this.activity) {
      this.activity.update(elapsed);
      this.updateHud();
      return;
    }

    const keys = this.movementKeys;
    const touch = Array.from(this.movementPointers.values());
    const dx = Number(keys?.right.isDown || keys?.d.isDown || touch.includes('right'))
      - Number(keys?.left.isDown || keys?.a.isDown || touch.includes('left'));
    const dy = Number(keys?.down.isDown || keys?.s.isDown || touch.includes('down'))
      - Number(keys?.up.isDown || keys?.w.isDown || touch.includes('up'));
    let moving = false;
    const stepMs = Math.min(delta, 50);
    const sprinting = this.run.energy > 0 && (keys?.sprint.isDown || this.sprintPointer !== undefined);
    if (dx || dy) {
      const wet = this.room === 'entrance' && this.run.director.scenario.disruption === 'hall-spill'
        && !this.run.setupComplete('hall-spill');
      const inSpill = wet && inHallSpill(this.character.x, this.character.y);
      const speed = morningConfig.walkSpeed * (sprinting ? morningConfig.sprintMultiplier : 1) * (inSpill ? 0.70 : 1);
      const distance = speed * stepMs / (1000 * Math.hypot(dx, dy));
      const room = house[this.room];
      const x = this.character.x + dx * distance;
      const y = this.character.y + dy * distance;
      if (dx && canStand(room, x, this.character.y)) {
        this.character.x = x;
        moving = true;
      }
      if (dy && canStand(room, this.character.x, y)) {
        this.character.y = y;
        this.character.setDepth(y);
        this.furnitureLayer.sort('depth');
        moving = true;
      }
      if (dx) this.avatar.scaleX = Math.sign(dx) * this.avatar.scaleY;
      if (moving && wet && inHallSpill(this.character.x, this.character.y)) this.run.crossSpill();
    }
    if (moving && sprinting) {
      if (!this.wasSprinting) playSound('sprint');
      this.run.consumeEnergy(stepMs);
      if (this.run.energy === 0) this.notice.show('Sprint energy used up');
    }
    this.wasSprinting = moving && sprinting;
    if (moving && time >= this.nextFootstep) {
      playSound('step');
      this.nextFootstep = time + (sprinting ? 145 : 240);
    }
    this.avatar.pose(moving ? sprinting ? 'run' : 'walk' : 'idle', time / (sprinting ? 51 : 76));
    this.updateHud();
  }

  private tick(): number {
    const now = performance.now();
    const elapsed = now - this.lastTick;
    this.run.advance(elapsed);
    this.lastTick = now;
    return elapsed;
  }

  private startActivity(kind: MiniGame, complete: () => void, message: string): void {
    this.clearMovement();
    this.activity = openActivity(this, kind, result => {
      this.activity = undefined;
      this.clearMovement();
      this.tick();
      if (this.finishIfOver()) return;
      if (result === 'done') {
        complete();
        playSound(kind === 'pack' ? 'pack' : 'task');
        this.notice.show(message, undefined, true);
      } else if (result === 'missed') {
        playSound('blocked');
        this.notice.show('Try again', 'You can return to the activity.');
      }
      this.refreshRoomTargets();
      this.refreshInventory();
      this.refreshObjective();
      this.updateHud();
    });
    this.activity.layout(this.cameras.main.width / this.cameras.main.zoom, this.cameras.main.height / this.cameras.main.zoom);
  }

  private createPauseOverlay(): Phaser.GameObjects.Container {
    const shade = this.add.rectangle(0, 0, 1, 1, 0x101b24, 0.72).setOrigin(0).setInteractive();
    const modal = panel(this, 310, 306, palette.panel, palette.line, 18);
    const heading = label(this, 0, -101, 'Paused', 42, palette.cream, true);
    const resume = button(this, 0, -30, 182, 'Resume', () => this.resume());
    const restart = button(this, 0, 27, 182, 'Restart', () => this.scene.start('night', { retry: this.run.director, options: this.run.options }), 'secondary');
    const menu = button(this, 0, 84, 182, 'Main Menu', () => this.scene.start('menu'), 'secondary');
    const sound = soundButton(this, -56, 129);
    const music = soundButton(this, 56, 129, true);
    const card = this.add.container(0, 0, [modal, heading, resume, restart, menu, sound, music]);
    return this.add.container(0, 0, [shade, card]).setVisible(false);
  }

  private createInventory(): Phaser.GameObjects.Container {
    const hud = this.add.container(0, 0);
    this.inventoryCells = this.run.requiredItems.map((item, index) => {
      const width = this.run.requiredItems.length > 4 ? 75 : 114;
      const x = (index - (this.run.requiredItems.length - 1) / 2) * (width + 5);
      const background = panel(this, width, 40);
      const icon = propArt(this, -width / 2 + 15, 0, item).setScale(0.33);
      const caption = label(this, -width / 2 + 29, 0, width < 100 && item === 'notebook' ? 'Book' : inventoryLabels[item],
        width < 100 ? 11 : 14, palette.cream, true).setOrigin(0, 0.5);
      const state = label(this, width / 2 - 9, 11, '', 11, palette.muted, true);
      const contents = this.add.container(0, 0, [icon, caption]);
      hud.add(this.add.container(x, 0, [background, contents, state]));
      return { item, contents, state };
    });
    return hud;
  }

  private refreshInventory(): void {
    for (const { item, contents, state } of this.inventoryCells) {
      const ready = this.run.itemReady(item);
      const loose = this.run.has(item) && !ready;
      contents.setAlpha(ready || loose ? 1 : 0.5);
      state.setText(ready ? '\u2713' : loose ? '!' : '\u2013').setColor(ready ? '#9bd4c5' : loose ? '#f3be84' : '#b5c7c7');
    }
  }

  private showRoom(room: RoomId, position: Point): void {
    this.room = room;
    this.character.setPosition(position.x, position.y).setDepth(position.y);
    this.roomName.setText(house[room].name);
    this.map.highlight(room);
    this.roomLayer.removeAll(true);
    this.roomLayer.add(roomGround(this, room));
    this.furnitureLayer.remove(this.character);
    this.furnitureLayer.removeAll(true);
    const layout = house[room];
    this.furnitureLayer.add(layout.fixtures.map(fixture => furnish(this, fixture)));
    this.furnitureLayer.add(this.character);
    this.roomLayer.add(layout.doors.map(door => doorArt(this, door)));
    this.eventArt = this.drawDirectorEvent(room);

    const targets: Target[] = scenarioSpots(room, this.run.director.scenario).map(spot => spot.kind === 'activity' && spot.id === 'keys' && this.run.prepared('keys')
      ? { ...spot, ...preparedKeys }
      : spot);
    if (this.run.options.mode === 'exam-panic') {
      if (room === 'bedroom') targets.push({ kind: 'item', id: 'hallTicket', at: { x: 681, y: 154 }, prop: { x: 623, y: 146 }, prompt: 'Take hall ticket' });
      if (room === 'kitchen') targets.push({ kind: 'item', id: 'pens', at: { x: 585, y: 235 }, prop: { x: 585, y: 180 }, prompt: 'Take pens' });
    }
    for (const door of layout.doors) {
      const prompt = door.to === 'outside' ? 'Leave the house' : `Go to ${house[door.to].name.toLowerCase()}`;
      targets.push({ kind: 'door', door, at: door.at, prompt });
    }
    const desk = layout.spots.find(spot => spot.kind === 'item' && spot.id === 'notebook');
    if (desk) targets.push({ kind: 'pack', at: desk.at, prop: desk.prop, prompt: 'Pack notebook' });

    this.roomTargets = targets.map(target => {
      let prop: Phaser.GameObjects.Graphics | undefined;
      let loneShoe: Phaser.GameObjects.Graphics | undefined;
      let cue: Phaser.GameObjects.Graphics;
      if (target.kind === 'door') {
        cue = this.add.graphics(target.at).setDepth(target.at.y - 15);
        cue.fillStyle(0x334b4b, 0.72).fillEllipse(0, 0, 32, 23);
        const angle = Math.atan2(target.door.edge.y - target.at.y, target.door.edge.x - target.at.x);
        cue.fillStyle(target.door.to === 'outside' ? palette.amber : palette.mint)
          .fillTriangle(-4, -5, -4, 5, 5, 0).setRotation(angle);
      } else {
        const { x, y } = target.prop;
        if (target.kind !== 'pack') {
          const surface = layout.fixtures.find(fixture =>
            x >= fixture.x && x <= fixture.x + fixture.w && y >= fixture.y && y <= fixture.y + fixture.h);
          prop = propArt(this, x, y, target.id).setDepth((surface ? surface.y + surface.h : y) + 0.3);
          this.furnitureLayer.add(prop);
          if (target.kind === 'item' && target.id === 'shoes') {
            loneShoe = propArt(this, x, y, 'spareShoe').setDepth(prop.depth);
            this.furnitureLayer.add(loneShoe);
          }
        }
        cue = this.add.graphics({ x, y: y - 35 }).setDepth(ROOM_HEIGHT);
        cue.fillStyle(palette.navy, 0.92).fillCircle(0, 0, 9);
        cue.fillStyle(target.kind === 'activity' ? palette.mint : palette.amber).fillTriangle(-4, -2, 4, -2, 0, 4);
      }
      this.furnitureLayer.add(cue);
      return { target, prop, cue, loneShoe };
    });
    this.objectiveRing = this.add.graphics().setDepth(ROOM_HEIGHT + 1);
    this.objectiveRing.lineStyle(2, 0xffd48f).strokeCircle(0, 0, 15);
    this.furnitureLayer.add(this.objectiveRing);
    this.furnitureLayer.sort('depth');
  }

  private available(target: Target): boolean {
    switch (target.kind) {
      case 'item': return !this.run.has(target.id) && !this.run.blockingSetup(target.id);
      case 'activity': return !this.run.completed(target.id) && !this.run.activityBlocker(target.id);
      case 'setup': return !this.run.setupComplete(target.id);
      case 'pack': return this.run.canPackNotebook();
      default: return true;
    }
  }

  private drawDirectorEvent(room: RoomId): Phaser.GameObjects.Graphics | Phaser.GameObjects.Container | undefined {
    const scenario = this.run.director.scenario;
    const gear = movedGear(scenario);
    if (room === 'bedroom' && gear && !this.run.has(gear.item)) {
      const spot = house.bedroom.spots.find(spot => spot.kind === 'item' && spot.id === gear.item);
      if (spot) {
        const art = this.add.container(spot.prop.x, spot.prop.y - 27, [
          panel(this, 143, 29, 0xffdf9b, 0xbd8657, 5),
          label(this, 0, 0, `Note · ${house[gear.room].name}`, 15, palette.navy, true),
        ]);
        // The note sits above the original item surface.
        this.furnitureLayer.add(art.setDepth(ROOM_HEIGHT - 2));
        return art;
      }
    }
    if (room !== 'entrance') return;
    if (scenario.disruption === 'moved-stop') {
      const sign = this.add.container(500, 420, [
        panel(this, 146, 32, 0xffd793, 0xb88758, 5),
        label(this, 0, 0, 'Bus detour →', 17, palette.navy, true),
      ]);
      this.roomLayer.add(sign);
      return sign;
    }
    if (scenario.disruption === 'hall-spill' && !this.run.setupComplete('hall-spill')) {
      const { x, y, w, h } = hallSpill;
      const art = this.add.graphics();
      art.fillStyle(0x518b95, 0.86).fillRoundedRect(x, y, w, h, 23);
      art.lineStyle(2, 0xb4e2dc, 0.8).lineBetween(x + 29, y + 24, x + 65, y + 24)
        .lineBetween(x + 63, y + 51, x + 103, y + 51);
      art.fillStyle(0x518b95, 0.8).fillCircle(x + 19, y - 5, 4).fillCircle(x + w + 6, y + 40, 5);
      this.roomLayer.add(art);
      return art;
    }
  }

  private eventAlert(key: string, title: string, detail: string): void {
    if (this.eventAlerts.has(key)) return;
    this.eventAlerts.add(key);
    this.notice.show(title, detail);
  }

  private noticeDirectorEvent(current?: RoomTarget): void {
    const scenario = this.run.director.scenario;
    const gear = movedGear(scenario);
    if (this.room === 'bedroom' && gear && !this.run.has(gear.item) && this.eventArt
      && Math.hypot(this.character.x - this.eventArt.x, this.character.y - this.eventArt.y) < 128) {
      this.eventAlert('gear', 'A note on the furniture', `${essentialItems[gear.item]} is in the ${house[gear.room].name.toLowerCase()}.`);
    }
    if (this.room === 'entrance' && scenario.disruption === 'hall-spill' && !this.run.setupComplete('hall-spill')) {
      this.eventAlert('spill', 'Hallway spill', 'Wipe it up or take the dry way around.');
    }
    if (this.room === 'entrance' && scenario.disruption === 'moved-stop'
      && current?.target.kind === 'door' && current.target.door.to === 'outside') {
      this.eventAlert('stop', 'Bus stop moved', 'Follow the roadwork detour. Same departure.');
    }
    if (this.room === 'kitchen' && this.run.activityBlocker('breakfast')) {
      this.eventAlert('toaster', 'Toast is jammed', 'Free it to make breakfast.');
    }
    if (this.room === 'bathroom' && this.run.activityBlocker('brush')) {
      this.eventAlert('laundry', 'Laundry by the sink', 'Move the basket to brush your teeth.');
    }
  }

  private refreshRoomTargets(): void {
    for (const { target, prop, cue, loneShoe } of this.roomTargets) {
      const visible = this.available(target);
      cue.setVisible(visible);
      const station = target.kind === 'activity' && (target.id === 'brush' || target.id === 'breakfast' && !this.run.activityBlocker('breakfast'));
      prop?.setVisible(visible || station);
      loneShoe?.setVisible(!this.run.setupComplete('spareShoe'));
    }
  }

  private nearbyTarget(): RoomTarget | undefined {
    let nearest: RoomTarget | undefined;
    let limit: number = morningConfig.interactionDistance;
    for (const view of this.roomTargets) {
      const { x, y } = view.target.at;
      const distance = Math.hypot(this.character.x - x, this.character.y - y);
      if (distance <= limit && this.available(view.target)) {
        nearest = view;
        limit = distance;
      }
    }
    return nearest;
  }

  private interact(): void {
    if (this.briefing.open || this.paused || this.activity || this.run.outcome) return;
    this.tick();
    if (this.finishIfOver()) return;

    const target = this.nearbyTarget()?.target;
    if (!target) return;
    switch (target.kind) {
      case 'item':
        if (target.id === 'shoes' && !this.run.prepared('shoes')) {
          this.startActivity('shoes', () => this.run.collect('shoes'), 'Matching shoes on');
          return;
        }
        this.run.collect(target.id);
        playSound('pickup');
        this.notice.show(target.id === 'shoes' ? 'Matching shoes on' : `${essentialItems[target.id]} picked up`);
        break;
      case 'activity':
        if (target.id === 'breakfast' || target.id === 'brush') {
          const activity = target.id;
          this.startActivity(activity, () => this.run.complete(activity), target.done);
          return;
        }
        this.run.complete(target.id);
        playSound('task');
        this.notice.show(target.done, target.id === 'phone' && this.run.prepared('phone') ? 'Departure reminder enabled' : undefined);
        if (target.id === 'phone' && this.run.prepared('phone') && this.run.director.scenario.disruption === 'moved-stop') {
          this.eventAlert('stop', 'Phone alert · bus stop moved', 'Roadwork detour. The ride still leaves at 8:00.');
        }
        break;
      case 'setup':
        this.run.completeSetup(target.id);
        if (target.id === 'hall-spill') this.eventArt?.setVisible(false);
        playSound('task');
        this.notice.show(target.done, target.id === 'spareShoe' ? 'Your pair is ready at the entrance' : undefined);
        break;
      case 'pack':
        this.startActivity('pack', () => this.run.packNotebook(), 'Notebook packed');
        return;
      case 'door': {
        const destination = target.door.to;
        if (destination === 'outside') {
          if (!this.run.startStreet()) {
            playSound('blocked');
            this.notice.show('Before you leave', this.run.missingRequirements().slice(0, 2).join(' · '), true);
            this.refreshObjective();
            return;
          }
          playSound('door');
          this.scene.start(SprintScene.KEY, { run: this.run, lastTick: this.lastTick });
          return;
        } else {
          const entry = house[destination].doors.find(door => door.to === this.room);
          if (entry) {
            playSound('door');
            this.showRoom(destination, entry.arrival);
            reveal(this, 140);
            if (!this.visitedRooms.has(destination)) {
              this.visitedRooms.add(destination);
              this.notice.show(`Entered the ${house[destination].name.toLowerCase()}`);
            }
          }
        }
        break;
      }
    }
    if (this.finishIfOver()) return;
    this.refreshRoomTargets();
    this.refreshInventory();
    this.refreshObjective();
    this.updateHud();
  }

  private refreshObjective(): void {
    const scenario = this.run.director.scenario;
    const tasks = this.run.requiredItems.filter(item => !this.run.itemReady(item)).map(item => {
      const setup = this.run.blockingSetup(item);
      let room: RoomId = setup === 'spareShoe' ? 'bathroom' : item === 'shoes' ? 'entrance' : item === 'pens' ? 'kitchen' : 'bedroom';
      const gear = movedGear(scenario);
      if (gear?.item === item && !this.run.has(item)) room = gear.room;
      return { item, setup, room };
    });
    const task = tasks.find(task => task.room === this.room) ?? tasks[0];
    const item = task?.item;
    const brushing = !task && !this.run.completed('brush');
    const destination = task?.room ?? (brushing ? 'bathroom' : 'entrance');
    const packing = item === 'notebook' && this.run.canPackNotebook();
    const pickup = scenarioSpots(destination, scenario).find(spot => task?.setup ? spot.kind === 'setup' && spot.id === task.setup
      : spot.kind === 'item' && spot.id === item);
    const step = brushing ? this.run.activityBlocker('brush') ? 'Move the laundry basket' : 'Brush your teeth'
      : packing ? 'Pack the notebook' : pickup?.prompt ?? (item ? essentialItems[item] : 'Head out the front door');
    this.nextStep.setText(destination === this.room ? step : `${house[destination].name} · ${step}`);

    if (destination !== this.room) {
      const door = doorToward(this.room, destination);
      this.priority = this.roomTargets.find(view => view.target.kind === 'door' && view.target.door === door);
    } else {
      this.priority = this.roomTargets.find(({ target }) => packing
        ? target.kind === 'pack'
        : brushing ? this.run.activityBlocker('brush') ? target.kind === 'setup' && target.id === 'laundry'
          : target.kind === 'activity' && target.id === 'brush'
        : task?.setup ? target.kind === 'setup' && target.id === task.setup
          : item ? target.kind === 'item' && target.id === item : target.kind === 'door' && target.door.to === 'outside');
    }
    this.objectiveRing.setVisible(Boolean(this.priority));
    if (this.priority) this.objectiveRing.setPosition(this.priority.cue.x, this.priority.cue.y);
  }

  private updateHud(): void {
    const seconds = Math.ceil(this.run.remainingMs / 1000);
    setMusicIntensity((55 - seconds) / 55);
    this.timer.setText(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
    const minute = morningConfig.departureMinute - Math.ceil(this.run.remainingMs / this.run.minuteMs);
    this.gameClock.setText(formatClock(minute));
    this.energyFill.setScale(this.run.energy / startingEnergy(morningConfig.maxSnoozes), 1);
    if (!this.phoneWarning && seconds <= 30 && this.run.prepared('phone') && this.run.completed('phone')) {
      this.phoneWarning = true;
      playSound('pickup');
      this.notice.show('Ride reminder', `${seconds}s left to reach the front door`, true);
    }
    if (!this.timerUrgent && seconds <= 10) {
      this.timerUrgent = true;
      playSound('warning');
      this.timer.setColor('#f3be84');
      this.notice.show('Almost out of time!', `The ride leaves at ${formatClock(morningConfig.departureMinute)}.`, true);
    }
    this.roomName.setAlpha(this.portrait && this.notice.view.visible ? 0 : 1);

    const current = this.nearbyTarget();
    this.noticeDirectorEvent(current);
    for (const view of this.roomTargets) {
      const active = view === current || view === this.priority;
      view.cue.setAlpha(active ? 1 : view.target.kind === 'activity' ? 0.34 : 0.66).setScale(active ? 1.12 : 1);
    }
    this.interactButton?.setAlpha(current ? 1 : 0.56);
    if (current && !this.activity) {
      this.prompt.setText(this.touchControls ? current.target.prompt : `E  \u00b7  ${current.target.prompt}`);
    } else {
      this.prompt.setText('');
    }
    this.actionBox.setVisible(Boolean(this.prompt.text));
  }

  private toggleInstructions(): void {
    if (!this.briefing.open && !this.paused) this.instructions.setVisible(!this.instructions.visible);
  }

  private bindInput(): void {
    const keyboard = this.input.keyboard;
    this.movementKeys = keyboard?.addKeys({
      left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN', w: 'W', a: 'A', s: 'S', d: 'D', sprint: 'SHIFT',
    }, true, false) as typeof this.movementKeys;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (this.paused) {
        if (event.key === 'Escape') this.resume();
      } else if (this.activity) this.activity.key(event.key);
      else if (event.key === 'Escape') this.pause();
      else if (event.key === 'Enter') this.briefing.begin();
      else if (event.key.toLowerCase() === 'h') this.toggleInstructions();
      else if (event.key.toLowerCase() === 'e') this.interact();
    };
    keyboard?.on('keydown', onKey);

    const releasePointer = (pointer: Phaser.Input.Pointer) => {
      this.movementPointers.delete(pointer.id);
      if (this.sprintPointer === pointer.id) this.sprintPointer = undefined;
    };
    this.input.on('pointerup', releasePointer);
    this.input.on('pointerupoutside', releasePointer);
    this.game.events.on(Phaser.Core.Events.BLUR, this.pause, this);
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.pause, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard?.off('keydown', onKey);
      this.input.off('pointerup', releasePointer);
      this.input.off('pointerupoutside', releasePointer);
      this.game.events.off(Phaser.Core.Events.BLUR, this.pause, this);
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.pause, this);
      this.movementPointers.clear();
    });
  }

  private createDirectionPad(): Phaser.GameObjects.Container {
    const commands: [Direction, string, number, number][] = [
      ['up', '\u2191', 0, -47], ['down', '\u2193', 0, 47],
      ['left', '\u2190', -47, 0], ['right', '\u2192', 47, 0],
    ];
    const controls = commands.map(([direction, caption, x, y]) => {
      const control = button(this, x, y, 45, caption, undefined, 'secondary', 45);
      control.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (!this.briefing.open && !this.paused) this.movementPointers.set(pointer.id, direction);
      });
      return control;
    });
    return this.add.container(0, 0, controls);
  }

  private pause(): void {
    if (this.briefing.open || this.paused || this.run.outcome) return;
    this.tick();
    if (this.finishIfOver()) return;
    this.paused = true;
    setMusicPaused(true);
    this.clearMovement();
    this.updateHud();
    this.children.bringToTop(this.pauseOverlay);
    this.pauseOverlay.setVisible(true);
  }

  private resume(): void {
    this.clearMovement();
    this.lastTick = performance.now();
    this.paused = false;
    setMusicPaused(false);
    this.pauseOverlay.setVisible(false);
  }

  private clearMovement(): void {
    this.input.keyboard?.resetKeys();
    this.movementPointers.clear();
    this.sprintPointer = undefined;
  }

  private finishIfOver(): boolean {
    const result = this.run.result();
    if (!result) return false;
    this.scene.start('results', result);
    return true;
  }
}
