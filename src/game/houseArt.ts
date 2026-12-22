import Phaser from 'phaser';
import { house, type Door, type Fixture, type Point, type RoomId } from '../core/house';
import type { Activity, EssentialItem, SetupTask } from '../core/run';
import { RENDER_SCALE } from './viewport';
import { label, notebookArt, outlined, palette, panel } from './visuals';

type Graphics = Phaser.GameObjects.Graphics;
export const ROOM_WIDTH = 820;
export const ROOM_HEIGHT = 520;

const finishes = {
  bedroom: { floor: 0xe2ae83, grain: 0xb98365, wallTop: 0xb37f81, wall: 0xe7b4af, trim: 0x966367, shadow: 0x654b52 },
  bathroom: { floor: 0xc5ded0, grain: 0x91b8aa, wallTop: 0x729e97, wall: 0xb0d0c7, trim: 0x608982, shadow: 0x49676a },
  kitchen: { floor: 0xf2d6a6, grain: 0xc7a171, wallTop: 0xc89366, wall: 0xf0c994, trim: 0xa77755, shadow: 0x765748 },
  entrance: { floor: 0xcba789, grain: 0x9e7f66, wallTop: 0xaf7865, wall: 0xdfad96, trim: 0x965f55, shadow: 0x684c49 },
};

export function prepareRooms(scene: Phaser.Scene): void {
  for (const room of Object.keys(house) as RoomId[]) {
    const key = 'room-layout-' + room;
    if (scene.textures.exists(key)) continue;
    const art = scene.add.graphics().setScale(RENDER_SCALE);
    drawFloor(art, room);
    drawDecor(art, room);
    art.generateTexture(key, ROOM_WIDTH * RENDER_SCALE, ROOM_HEIGHT * RENDER_SCALE);
    art.destroy();
  }
}

export function roomGround(scene: Phaser.Scene, room: RoomId): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, 'room-layout-' + room).setOrigin(0).setScale(1 / RENDER_SCALE);
}

function polygon(art: Graphics, vertices: readonly Point[], fill: number, alpha = 1): void {
  art.fillStyle(fill, alpha).fillPoints([...vertices], true);
}

function wallFace(art: Graphics, from: Point, to: Point, dx: number, dy: number, fill: number): void {
  polygon(art, [from, to, { x: to.x + dx, y: to.y + dy }, { x: from.x + dx, y: from.y + dy }], fill);
}

function drawFloor(art: Graphics, room: RoomId): void {
  const floor = house[room].floor;
  const finish = finishes[room];
  polygon(art, floor.map(({ x, y }) => ({ x: x + 11, y: y + 29 })), 0x101a24, 0.68);
  polygon(art, floor.map(({ x, y }) => ({ x, y: y + 16 })), finish.shadow);
  polygon(art, floor, finish.floor);
  drawGrain(art, floor, finish.grain, room === 'bathroom' || room === 'kitchen');
  art.lineStyle(2, finish.trim).strokePoints([...floor], true);

  for (const [i, from] of floor.entries()) {
    const to = floor[(i + 1) % floor.length];
    if (from.y === to.y && to.x > from.x) {
      wallFace(art, from, to, 0, -35, finish.wall);
      art.lineStyle(5, finish.wallTop).lineBetween(from.x, from.y - 34, to.x, to.y - 34);
      art.lineStyle(2, finish.trim, 0.75).lineBetween(from.x, from.y - 5, to.x, to.y - 5);
    } else if (from.x === to.x) {
      const outside = to.y > from.y ? 1 : -1;
      wallFace(art, from, to, 11 * outside, 0, finish.trim);
      art.lineStyle(2, finish.wallTop).lineBetween(from.x + outside * 9, from.y, to.x + outside * 9, to.y);
    } else if (from.y === to.y) {
      art.lineStyle(4, finish.wallTop).lineBetween(from.x, from.y + 3, to.x, to.y + 3);
    }
  }
}

function drawGrain(art: Graphics, floor: readonly Point[], color: number, tiled: boolean): void {
  art.lineStyle(1, color, 0.55);
  const spacing = tiled ? 33 : 24;
  for (let y = 105; y < 461; y += spacing) {
    for (const [left, right] of floorSpans(floor, y, false)) art.lineBetween(left, y, right, y);
  }
  for (let x = tiled ? 101 : 139; x < 777; x += tiled ? 33 : 79) {
    for (const [top, bottom] of floorSpans(floor, x, true)) {
      if (tiled) {
        art.lineBetween(x, top, x, bottom);
      } else {
        const start = 105 + (x % 3) * spacing;
        for (let y = start; y < bottom; y += spacing * 3) {
          const y1 = Math.max(top, y);
          const y2 = Math.min(bottom, y + spacing);
          if (y1 < y2) art.lineBetween(x, y1, x, y2);
        }
      }
    }
  }
}

function floorSpans(floor: readonly Point[], coordinate: number, vertical: boolean): [number, number][] {
  const axis = vertical ? 'x' : 'y';
  const across = vertical ? 'y' : 'x';
  const intersections: number[] = [];
  for (const [i, a] of floor.entries()) {
    const b = floor[(i + 1) % floor.length];
    if ((a[axis] > coordinate) !== (b[axis] > coordinate)) {
      intersections.push(a[across] + (b[across] - a[across]) * (coordinate - a[axis]) / (b[axis] - a[axis]));
    }
  }
  intersections.sort((a, b) => a - b);
  const spans: [number, number][] = [];
  for (let i = 1; i < intersections.length; i += 2) spans.push([intersections[i - 1], intersections[i]]);
  return spans;
}

function windowArt(art: Graphics, x: number, y: number, width: number, fill: number): void {
  outlined(art, x, y, width, 42, 0xffe2bf, 5, 0x886768);
  art.fillStyle(fill).fillRoundedRect(x + 5, y + 5, width - 10, 28, 3);
  art.fillStyle(0xffe0a1).fillCircle(x + width * 0.73, y + 17, 7);
  art.fillStyle(0xf1dcb8).fillRect(x + width / 2 - 2, y + 5, 4, 28).fillRect(x + 5, y + 18, width - 10, 3);
}

function drawDecor(art: Graphics, room: RoomId): void {
  if (room === 'bedroom') {
    polygon(art, [{ x: 233, y: 104 }, { x: 333, y: 104 }, { x: 465, y: 257 }, { x: 348, y: 257 }], 0xffdf9e, 0.33);
    polygon(art, [{ x: 542, y: 79 }, { x: 652, y: 79 }, { x: 727, y: 200 }, { x: 627, y: 200 }], 0xffdf9e, 0.25);
    windowArt(art, 229, 62, 113, 0x83b5b3);
    windowArt(art, 537, 39, 121, 0x83b5b3);
    art.fillStyle(0xa45e70).fillRoundedRect(225, 63, 13, 45, 3).fillRoundedRect(335, 63, 13, 45, 3);
    art.fillStyle(0x986b80).fillRoundedRect(181, 340, 318, 95, 43);
    art.lineStyle(2, 0xdab49b).strokeRoundedRect(191, 350, 298, 75, 36);
    art.lineStyle(1, 0xf1ceb5, 0.7);
    for (let x = 226; x <= 457; x += 38) {
      art.lineBetween(x - 10, 387, x + 10, 387).lineBetween(x, 377, x, 397);
    }
    plant(art, 692, 117, 0xa16d71);
  } else if (room === 'bathroom') {
    polygon(art, [{ x: 302, y: 117 }, { x: 403, y: 117 }, { x: 518, y: 250 }, { x: 419, y: 250 }], 0xecf4d1, 0.38);
    windowArt(art, 298, 76, 108, 0x8ebebd);
    art.fillStyle(0x80a4a5).fillRoundedRect(270, 269, 142, 86, 35);
    art.lineStyle(2, 0xb6d8c6).strokeRoundedRect(280, 278, 122, 68, 28);
    outlined(art, 573, 300, 44, 61, 0xdd9b84, 5, 0x8e726e);
    art.lineStyle(2, 0xf9c8a4).lineBetween(580, 345, 610, 345).lineBetween(580, 351, 610, 351);
    art.fillStyle(0xece1c4).fillRoundedRect(231, 392, 24, 31, 4);
    art.fillStyle(0x87aaa0).fillRoundedRect(236, 388, 14, 7, 2);
  } else if (room === 'kitchen') {
    polygon(art, [{ x: 481, y: 124 }, { x: 591, y: 124 }, { x: 702, y: 318 }, { x: 580, y: 318 }], 0xffefbe, 0.47);
    windowArt(art, 473, 80, 126, 0x8eb6a5);
    art.fillStyle(0xd18b61).fillRoundedRect(271, 370, 289, 55, 22);
    art.lineStyle(2, 0xf4d49e).strokeRoundedRect(279, 377, 274, 41, 15);
    art.lineStyle(1, 0xf8dfa9, 0.78);
    for (let x = 297; x < 539; x += 24) art.lineBetween(x, 382, x - 8, 414);
    plant(art, 718, 350, 0xb37c56);
  } else {
    polygon(art, [{ x: 438, y: 437 }, { x: 485, y: 437 }, { x: 546, y: 362 }, { x: 511, y: 365 }], 0xfbd9a1, 0.31);
    art.fillStyle(0x6b8884).fillRoundedRect(353, 245, 145, 183, 24);
    art.lineStyle(3, 0xb3c3a3).strokeRoundedRect(362, 253, 127, 165, 18);
    art.lineStyle(1, 0xd0d6a4, 0.6).strokeRoundedRect(368, 259, 115, 153, 14);
    art.fillStyle(0xa96653).fillRoundedRect(169, 371, 89, 7, 2);
    plant(art, 548, 379, 0xa86e60);
    art.fillStyle(0x8b6359).fillRoundedRect(474, 121, 41, 31, 3);
    art.fillStyle(0xf8dfb2).fillRoundedRect(478, 125, 33, 23, 2);
    art.fillStyle(0x7b9d82).fillTriangle(480, 146, 492, 131, 503, 146).fillCircle(503, 132, 3);
  }
}

function plant(art: Graphics, x: number, y: number, pot: number): void {
  art.fillStyle(0x493c3a, 0.2).fillEllipse(x + 5, y + 8, 37, 17);
  outlined(art, x - 11, y - 3, 22, 17, pot, 4);
  art.lineStyle(2, 0x537668).lineBetween(x, y + 2, x - 3, y - 27);
  art.fillStyle(0x719a76).fillEllipse(x - 9, y - 19, 18, 12).fillEllipse(x + 8, y - 22, 20, 11)
    .fillEllipse(x - 2, y - 29, 13, 15);
}

export function furnish(scene: Phaser.Scene, fixture: Fixture): Graphics {
  const { kind, x, y, w, h } = fixture;
  const art = scene.add.graphics().setDepth(y + h);
  art.fillStyle(0x413238, 0.24).fillRoundedRect(x + 5, y + 9, w + 7, h + 5, 11);
  if (kind === 'bed') {
    outlined(art, x, y + 8, w, h, 0x80575c, 12);
    outlined(art, x + 4, y + 2, w - 8, h - 11, 0xf2d6be, 13);
    art.fillStyle(0x9a6f79).fillRoundedRect(x, y, w, 14, 7);
    outlined(art, x + 13, y + 19, 54, 29, 0xffebd6, 9, 0xb98c83);
    outlined(art, x + 76, y + 19, 58, 29, 0xffebd6, 9, 0xb98c83);
    outlined(art, x + 6, y + 58, w - 12, h - 57, 0x779995, 10, 0x577e80);
    art.fillStyle(0xa8c2ae).fillRoundedRect(x + 8, y + 60, w - 16, 13, 5);
    art.lineStyle(2, 0xa3b9a2, 0.8);
    for (let dx = 18; dx < w - 8; dx += 17) art.lineBetween(x + dx, y + 77, x + dx, y + h - 5);
    art.fillStyle(0xf5dbb3, 0.75).fillCircle(x + w / 2, y + h - 19, 5);
  } else if (kind === 'shower') {
    outlined(art, x, y + 5, w, h, 0x72a39f, 13, 0x52827e);
    outlined(art, x + 6, y, w - 12, h - 3, 0xc2ded5, 11, 0x689991);
    outlined(art, x + 13, y + 10, w - 26, h - 21, 0x96c2b9, 8, 0x82b0a5);
    art.lineStyle(2, 0xdbece3).lineBetween(x + 44, y + 18, x + 22, y + 60)
      .lineBetween(x + 58, y + 18, x + 32, y + 68);
    art.fillStyle(0x658f8b).fillCircle(x + w / 2, y + h - 30, 6).fillRoundedRect(x + w - 27, y + 15, 8, 23, 3);
  } else if (kind === 'toilet') {
    outlined(art, x + 5, y, w - 10, 23, 0xffead4, 5, 0x78938d);
    art.fillStyle(0xf7edde).fillEllipse(x + w / 2, y + 43, w, 44);
    art.lineStyle(2, 0x78938d).strokeEllipse(x + w / 2, y + 43, w, 44);
    art.fillStyle(0xc1dacf).fillEllipse(x + w / 2, y + 42, w - 17, 28);
    art.fillStyle(0x95bcb1).fillRoundedRect(x + w - 19, y + 8, 7, 4, 2);
  } else {
    const cabinetry = kind === 'counter' || kind === 'sink' || kind === 'island';
    const face = kind === 'fridge' ? 0x648d8a : cabinetry ? 0xb07555 : kind === 'vanity' ? 0x78a09a : 0x9b675b;
    const top = kind === 'fridge' ? 0xa8c6b8 : cabinetry ? 0xffe4b9 : kind === 'vanity' ? 0xf0ead6 : 0xca9b7c;
    outlined(art, x, y + 8, w, h, face, 7);
    outlined(art, x, y, w, h - 8, top, 7);
    art.lineStyle(1.5, 0xffe0bb, 0.8).lineBetween(x + 9, y + 8, x + w - 9, y + 8);
    art.fillStyle(0xf0c08a).fillRoundedRect(x + w / 2 - 12, y + h - 2, 24, 4, 2);
    if (kind === 'vanity' || kind === 'sink') {
      const bx = x + 51;
      const by = kind === 'sink' ? y + 56 : y + 32;
      art.fillStyle(0x85a5a0).fillEllipse(bx, by, 48, 27);
      art.fillStyle(0xb8d0c7).fillEllipse(bx, by - 1, 40, 19);
      art.lineStyle(4, 0x6a908e).lineBetween(bx, by - 15, bx, by - 3);
    } else if (kind === 'desk') {
      outlined(art, x + w - 46, y + 11, 27, 20, 0xdb9668, 4);
      art.lineStyle(2, 0xffdda2).lineBetween(x + w - 42, y + 24, x + w - 23, y + 24);
      art.fillStyle(0x88645e).fillEllipse(x + w - 34, y + 44, 24, 6);
    } else if (kind === 'fridge') {
      art.lineStyle(2, 0x6e8f87).lineBetween(x + 3, y + 30, x + w - 3, y + 30);
      art.fillStyle(0xe6dfb7).fillRoundedRect(x + 47, y + 38, 5, 20, 2);
    } else if (kind === 'counter') {
      art.fillStyle(0xcc8d64).fillEllipse(x + w - 60, y + 41, 48, 19);
      art.fillStyle(0xf1ad64).fillCircle(x + w - 69, y + 35, 9).fillCircle(x + w - 52, y + 33, 9);
      art.fillStyle(0x6c9672).fillEllipse(x + w - 54, y + 25, 8, 4);
    }
  }
  return art;
}

export function doorArt(scene: Phaser.Scene, door: Door): Phaser.GameObjects.Container {
  const { edge, at, to } = door;
  const outside = to === 'outside';
  const horizontal = edge.y !== at.y;
  const art = scene.add.graphics();
  const facing = Math.sign(horizontal ? edge.y - at.y : edge.x - at.x);
  if (outside) {
    outlined(art, -46, -4, 92, 27, 0xb08c70, 6);
    art.fillStyle(0xd4b08d).fillRoundedRect(-42, 3, 84, 16, 3);
    art.lineStyle(2, 0x8e6f60).lineBetween(-42, 14, 42, 14);
    outlined(art, -33, -10, 66, 15, 0xb77846, 4);
    art.lineStyle(2, 0xe4a867).lineBetween(-26, -4, 26, -4);
  } else if (horizontal && facing < 0) {
    const finish = finishes[to];
    outlined(art, -40, -27, 80, 36, finish.trim, 12);
    art.fillStyle(0x38464a).fillRoundedRect(-31, -21, 62, 29, { tl: 11, tr: 11, bl: 2, br: 2 });
    art.fillStyle(finish.floor).fillRoundedRect(-28, 1, 56, 7, 2);
  } else {
    const finish = finishes[to];
    outlined(art, -41, -11, 82, 27, finish.trim, 5);
    art.fillStyle(0x38464a).fillRoundedRect(-32, -8, 64, 19, 4);
    art.fillStyle(finish.floor).fillRoundedRect(-28, horizontal ? -4 : 2, 56, 6, 2);
    art.fillStyle(finish.wall).fillCircle(-33, 1, 3).fillCircle(33, 1, 3);
    art.setRotation(horizontal ? 0 : Math.PI / 2);
  }
  const text = outside ? 'Outside' : house[to].name;
  const y = horizontal ? (facing > 0 ? 34 : -45) : -53;
  const x = horizontal ? 0 : facing * 15;
  const caption = label(scene, x, y, text, 19, palette.cream, true);
  const bg = panel(scene, caption.width + 20, 29, palette.panel, outside ? 0xb4815d : palette.line, 7).setPosition(x, y);
  return scene.add.container(edge.x, edge.y, [art, bg, caption]);
}

const mapCells = {
  bedroom: { x: -43, y: 1, name: 'Bedroom' },
  bathroom: { x: 43, y: 1, name: 'Bath' },
  entrance: { x: -43, y: 37, name: 'Entrance' },
  kitchen: { x: 43, y: 37, name: 'Kitchen' },
};

export function houseMap(scene: Phaser.Scene): { view: Phaser.GameObjects.Container; highlight: (room: RoomId) => void } {
  const plate = panel(scene, 194, 135, palette.panel, palette.line, 13);
  const heading = label(scene, 0, -47, 'House map', 15, palette.muted, true);
  const paths = scene.add.graphics();
  paths.lineStyle(2, 0x8eaaa4).lineBetween(-17, 1, 17, 1).lineBetween(-43, 9, -43, 30)
    .lineBetween(-17, 37, 17, 37).lineBetween(-43, 48, -43, 58);
  paths.fillStyle(palette.amber).fillTriangle(-47, 55, -39, 55, -43, 61);
  const marker = panel(scene, 76, 25, palette.mint, palette.mint, 5);
  const cells = (Object.keys(mapCells) as RoomId[]).map(room => {
    const { x, y, name } = mapCells[room];
    return { room, bg: panel(scene, 74, 23, 0x344b54).setPosition(x, y), caption: label(scene, x, y, name, 13, palette.cream, true) };
  });
  return {
    view: scene.add.container(0, 0, [plate, heading, paths, ...cells.map(cell => cell.bg), marker, ...cells.map(cell => cell.caption)]),
    highlight(room) {
      const { x, y } = mapCells[room];
      marker.setPosition(x, y);
      for (const cell of cells) cell.caption.setColor(cell.room === room ? '#17252e' : '#ffebd6');
    },
  };
}

export function propArt(scene: Phaser.Scene, x: number, y: number, prop: EssentialItem | Activity | SetupTask): Graphics {
  if (prop === 'notebook') return notebookArt(scene, x, y);
  const art = scene.add.graphics({ x, y });
  switch (prop) {
    case 'hallTicket':
      outlined(art, -22, -14, 44, 28, 0xffe8b8, 3);
      art.lineStyle(2, 0x996b59).lineBetween(-15, -6, 14, -6).lineBetween(-15, 0, 7, 0);
      art.fillStyle(0xb87860).fillRoundedRect(-15, 5, 12, 5, 1);
      break;
    case 'pens':
      art.lineStyle(5, 0x476e85).lineBetween(-8, 12, -4, -12);
      art.lineStyle(5, 0xb66561).lineBetween(5, 12, 9, -12);
      art.lineStyle(2, 0xe8d6b6).lineBetween(-4, -12, -3, -17).lineBetween(9, -12, 10, -17);
      break;
    case 'idCard':
      outlined(art, -20, -12, 40, 24, 0xf1d8a3, 4);
      art.fillStyle(0x6c9386).fillRoundedRect(-15, -8, 12, 16, 2);
      art.fillStyle(0xf9e8c5).fillCircle(-9, -3, 2.7).fillEllipse(-9, 4, 7, 4);
      art.lineStyle(2, 0x9a755d).lineBetween(1, -4, 14, -4).lineBetween(1, 2, 11, 2);
      break;
    case 'backpack':
      art.lineStyle(3, palette.outline).strokeRoundedRect(-7, -23, 14, 14, 5);
      outlined(art, -20, -16, 40, 34, 0xa95f50, 8);
      outlined(art, -14, 1, 28, 14, 0xc28368, 4);
      art.lineStyle(2, 0xf2bb87).lineBetween(-9, -9, 10, -9).lineBetween(-7, 5, 7, 5);
      break;
    case 'shoes':
      outlined(art, -23, -10, 21, 13, 0x577b80, 5);
      outlined(art, 2, -10, 21, 13, 0x577b80, 5);
      art.fillStyle(palette.cream).fillRoundedRect(-22, 2, 20, 5, 2).fillRoundedRect(3, 2, 20, 5, 2);
      art.lineStyle(2, palette.amber).lineBetween(-16, -4, -8, -4).lineBetween(8, -4, 16, -4);
      break;
    case 'spareShoe':
      outlined(art, -14, -10, 28, 16, 0x577b80, 6);
      art.fillStyle(palette.cream).fillRoundedRect(-13, 3, 26, 5, 2);
      art.lineStyle(2, palette.amber).lineBetween(-7, -3, 4, -3);
      break;
    case 'clothes':
      outlined(art, -22, -2, 43, 16, 0x668e86, 4);
      outlined(art, -17, -12, 35, 15, 0xbf8170, 4);
      art.lineStyle(2, 0xf1ba9b).lineBetween(-10, -7, 10, -7);
      break;
    case 'hall-spill':
      outlined(art, -14, -10, 28, 20, 0x95bab0, 4);
      art.lineStyle(2, 0xe0ebe0).lineBetween(-8, -3, 7, -3).lineBetween(-8, 3, 4, 3);
      break;
    case 'laundry':
      outlined(art, -23, -11, 46, 28, 0xae805f, 5);
      art.fillStyle(0xa8b8aa).fillEllipse(-8, -13, 23, 12).fillEllipse(10, -13, 21, 10);
      art.lineStyle(2, 0xe7c39a).lineBetween(-15, 1, 15, 1).lineBetween(-15, 8, 15, 8);
      break;
    case 'toaster-jam':
      outlined(art, -25, -13, 50, 26, 0xbf7357, 8);
      outlined(art, -10, -24, 21, 18, 0x744630, 4);
      art.fillStyle(0xd79d64).fillRoundedRect(-6, -20, 13, 10, 2);
      art.lineStyle(2, 0xf3be84).lineBetween(-18, -18, -23, -25).lineBetween(19, -18, 24, -25);
      break;
    case 'phone':
      outlined(art, -10, -16, 20, 32, 0x4c5b6c, 5);
      art.fillStyle(0x84aca9).fillRoundedRect(-7, -11, 14, 19, 2);
      art.fillStyle(palette.cream).fillCircle(0, 11, 1.4);
      break;
    case 'brush':
      outlined(art, -10, 1, 20, 14, 0x709c90, 4);
      art.lineStyle(4, 0xf4e0bf).lineBetween(-3, 3, -5, -16);
      art.lineStyle(4, 0xb75f50).lineBetween(3, 4, 7, -11);
      break;
    case 'breakfast':
      outlined(art, -25, -13, 50, 26, 0xbf7357, 8);
      art.lineStyle(2, 0x513d38).lineBetween(-15, -8, 12, -8);
      art.fillStyle(0xe9bd87).fillCircle(14, 2, 3).fillRoundedRect(-20, 11, 40, 4, 2);
      break;
    case 'water':
      outlined(art, -10, -17, 20, 35, 0x83b7ae, 7);
      outlined(art, -6, -22, 12, 7, 0x557d79, 2);
      art.lineStyle(2, 0xcde3c9).lineBetween(-4, -9, -4, 9);
      break;
    case 'keys':
      art.lineStyle(3, 0x745847).strokeCircle(-5, -2, 7);
      art.lineStyle(3, 0xc49863).lineBetween(0, 2, 15, 9).lineBetween(11, 7, 10, 12);
      break;
  }
  return art;
}
