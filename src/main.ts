import Phaser from 'phaser';
import { bindSoundPlayback } from './game/audio';
import { AlarmScene, NightScene, PrologueScene } from './game/bedtime';
import { MorningScene } from './game/morning';
import { MenuScene, ResultsScene } from './game/screens';
import { SprintScene } from './game/sprint';
import { PagesScene } from './game/pages';
import { LANDSCAPE, PORTRAIT, RENDER_SCALE } from './game/viewport';
import './style.css';

const orientation = matchMedia('(max-aspect-ratio: 1/1)');
const stage = orientation.matches ? PORTRAIT : LANDSCAPE;

const game = new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'game',
  backgroundColor: '#17252e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: stage.width * RENDER_SCALE,
    height: stage.height * RENDER_SCALE,
  },
  input: { activePointers: 3 },
  scene: [MenuScene, PagesScene, PrologueScene, NightScene, AlarmScene, MorningScene, SprintScene, ResultsScene],
});

const resize = () => {
  const stage = orientation.matches ? PORTRAIT : LANDSCAPE;
  game.scale.setGameSize(stage.width * RENDER_SCALE, stage.height * RENDER_SCALE);
};

orientation.addEventListener('change', resize);
game.events.once(Phaser.Core.Events.DESTROY, () => orientation.removeEventListener('change', resize));
game.events.once(Phaser.Core.Events.DESTROY, bindSoundPlayback());
