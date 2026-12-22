import Phaser from 'phaser';
import { MorningScene } from './game/morning';
import { MenuScene, ResultsScene } from './game/screens';
import { HEIGHT, WIDTH } from './game/visuals';
import './style.css';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#17252e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: WIDTH,
    height: HEIGHT,
  },
  input: { activePointers: 3 },
  scene: [MenuScene, MorningScene, ResultsScene],
});
