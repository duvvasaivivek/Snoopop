export const courseLength = 4250;
export const obstacles = [610, 1160, 1690, 2280, 2870, 3390, 3840] as const;
const detourObstacles = [545, 976, 1520, 2170, 2730, 3210, 3890, 4250] as const;

export class SprintCourse {
  distance = 0;
  height = 0;
  stumbleMs = 0;
  private velocity = 0;
  private nextObstacle = 0;
  readonly detour: boolean;
  readonly length: number;
  readonly obstacles: readonly number[];

  constructor(detour = false, chaos = false) {
    this.detour = detour;
    this.length = detour ? 4550 : courseLength;
    this.obstacles = chaos ? [470, 880, 1290, 1700, 2110, 2520, 2930, 3340, 3750, ...(detour ? [4160] : [])]
      : detour ? detourObstacles : obstacles;
  }

  jump(): boolean {
    if (this.height > 0 || this.velocity > 0) return false;
    this.velocity = 500;
    return true;
  }

  advance(elapsedMs: number, sprinting: boolean): boolean {
    const seconds = elapsedMs / 1000;
    const speed = this.stumbleMs > 0 ? 105 : sprinting ? 333 : 215;
    this.distance += speed * seconds;
    this.stumbleMs = Math.max(0, this.stumbleMs - elapsedMs);
    if (this.height > 0 || this.velocity > 0) {
      this.height = Math.max(0, this.height + this.velocity * seconds - 760 * seconds * seconds);
      this.velocity = this.height > 0 ? this.velocity - 1520 * seconds : 0;
    }
    if (this.nextObstacle === this.obstacles.length || this.distance < this.obstacles[this.nextObstacle] - 19) return false;
    this.nextObstacle++;
    if (this.height >= 25) return false;
    this.stumbleMs = 670;
    return true;
  }
}
