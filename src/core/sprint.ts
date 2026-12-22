export const courseLength = 4250;
export const obstacles = [610, 1160, 1690, 2280, 2870, 3390, 3840] as const;

export class SprintCourse {
  distance = 0;
  height = 0;
  stumbleMs = 0;
  private velocity = 0;
  private nextObstacle = 0;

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
    if (this.nextObstacle === obstacles.length || this.distance < obstacles[this.nextObstacle] - 19) return false;
    this.nextObstacle++;
    if (this.height >= 25) return false;
    this.stumbleMs = 670;
    return true;
  }
}
