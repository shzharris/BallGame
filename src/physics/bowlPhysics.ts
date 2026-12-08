import {
  BOWL_ARC_CENTER_Y,
  BOWL_ARC_RX,
  BOWL_ARC_RY,
  BOWL_HALF_WIDTH,
  DOUBLE_WATERMELON_BONUS,
  FRUITS,
  MAX_FRUIT_LEVEL,
  OVERFLOW_GRACE_SECONDS,
  OVERFLOW_LIMIT_SECONDS,
  WARNING_LINE_Y
} from '../config/fruits';

export interface FruitBody {
  id: number;
  level: number;
  radius: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  mass: number;
  invMass: number;
  invInertia: number;
  hasCollided: boolean;
  settledTimer: number;
  spawnAnim: number; // 0..1 pop-in animation
  merged: boolean;
}

export interface MergeEvent {
  x: number;
  y: number;
  newLevel: number; // -1 when two max-level watermelons vanish
  points: number;
  color: string;
}

export interface StepResult {
  merges: MergeEvent[];
  hardImpactIntensity: number; // 0..1 for subtle drop thud SFX
  isWarning: boolean;
  warningProgress: number; // 0..1
  overflowed: boolean;
}

const GRAVITY = -1480; // px/s^2 downward (+y is up)
const SUBSTEPS = 8;
const RESTITUTION = 0.16;
const FRICTION_WALL = 0.42;
const FRICTION_FRUIT = 0.34;
const LINEAR_DAMPING = 0.9992;
const ANGULAR_DAMPING = 0.996;
const POS_CORRECTION_SLOP = 0.15;
const POS_CORRECTION_PERCENT = 0.78;

export class BowlPhysics {
  public bodies: FruitBody[] = [];
  public overflowTimer = 0;
  private nextId = 1;

  public reset(): void {
    this.bodies = [];
    this.overflowTimer = 0;
    this.nextId = 1;
  }

  public spawnFruit(level: number, x: number, y: number, fromMerge = false): FruitBody {
    const spec = FRUITS[level];
    const r = spec.radius;
    // Mass proportional to area
    const mass = (r * r) / 400;
    const inertia = 0.5 * mass * r * r;

    const body: FruitBody = {
      id: this.nextId++,
      level,
      radius: r,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: fromMerge ? (Math.random() - 0.5) * 0.25 : 0,
      omega: 0,
      mass,
      invMass: 1 / mass,
      invInertia: 1 / inertia,
      hasCollided: fromMerge,
      settledTimer: fromMerge ? OVERFLOW_GRACE_SECONDS * 0.5 : 0,
      spawnAnim: fromMerge ? 0.01 : 1,
      merged: false
    };

    this.bodies.push(body);
    return body;
  }

  public clampAimX(x: number, level: number): number {
    const r = FRUITS[level].radius;
    const limit = BOWL_HALF_WIDTH - r - 2;
    return Math.max(-limit, Math.min(limit, x));
  }

  public getBowlBottomYAtX(x: number): number {
    const clampedX = Math.max(-BOWL_ARC_RX, Math.min(BOWL_ARC_RX, x));
    const ratio = clampedX / BOWL_ARC_RX;
    const underRoot = Math.max(0, 1 - ratio * ratio);
    return BOWL_ARC_CENTER_Y - BOWL_ARC_RY * Math.sqrt(underRoot);
  }

  public isAllSettled(): boolean {
    for (const b of this.bodies) {
      const speedSq = b.vx * b.vx + b.vy * b.vy;
      if (!b.hasCollided || speedSq > 450 || Math.abs(b.omega) > 0.6) {
        return false;
      }
    }
    return true;
  }

  public step(dt: number): StepResult {
    const clampedDt = Math.min(dt, 1 / 30);
    const subDt = clampedDt / SUBSTEPS;
    const merges: MergeEvent[] = [];
    let hardImpactIntensity = 0;

    for (let s = 0; s < SUBSTEPS; s++) {
      // 1. Integrate velocities & positions
      for (const b of this.bodies) {
        b.vy += GRAVITY * subDt;
        b.vx *= LINEAR_DAMPING;
        b.vy *= LINEAR_DAMPING;
        b.omega *= ANGULAR_DAMPING;

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.omega * subDt;

        if (b.hasCollided) {
          b.settledTimer += subDt;
        }
        if (b.spawnAnim < 1) {
          b.spawnAnim = Math.min(1, b.spawnAnim + subDt * 6.5);
        }
      }

      // 2. Circle vs Circle collisions & merge detection
      const mergePairs: Array<[FruitBody, FruitBody]> = [];
      const count = this.bodies.length;

      for (let i = 0; i < count; i++) {
        const a = this.bodies[i];
        if (a.merged) continue;

        for (let j = i + 1; j < count; j++) {
          const b = this.bodies[j];
          if (b.merged) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.radius + b.radius;
          const distSq = dx * dx + dy * dy;

          if (distSq < minDist * minDist) {
            if (a.level === b.level) {
              a.merged = true;
              b.merged = true;
              mergePairs.push([a, b]);
              continue;
            }

            const impact = this.resolveCirclePair(a, b, dx, dy, distSq, minDist);
            if (impact > hardImpactIntensity) {
              hardImpactIntensity = impact;
            }
          }
        }
      }

      // 3. Process merges from this substep
      if (mergePairs.length > 0) {
        this.bodies = this.bodies.filter((b) => !b.merged);

        for (const [a, b] of mergePairs) {
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;

          if (a.level >= MAX_FRUIT_LEVEL) {
            merges.push({
              x: mx,
              y: my,
              newLevel: -1,
              points: DOUBLE_WATERMELON_BONUS,
              color: FRUITS[MAX_FRUIT_LEVEL].colorLight
            });
          } else {
            const newLevel = a.level + 1;
            const spawned = this.spawnFruit(newLevel, mx, my, true);
            spawned.vx = (a.vx + b.vx) * 0.35;
            spawned.vy = Math.max((a.vy + b.vy) * 0.35, 35);
            spawned.omega = (a.omega + b.omega) * 0.35;

            // Keep newly spawned larger fruit safely inside the bowl
            this.resolveBowlCollision(spawned);

            // Gentle radial pop impulse to nearby neighbors
            this.applyMergePopImpulse(spawned);

            merges.push({
              x: spawned.x,
              y: spawned.y,
              newLevel,
              points: FRUITS[newLevel].score,
              color: FRUITS[newLevel].colorLight
            });
          }
        }
      }

      // 4. Circle vs Bowl wall & elliptical arc floor collisions
      for (const b of this.bodies) {
        const wallImpact = this.resolveBowlCollision(b);
        if (wallImpact > hardImpactIntensity) {
          hardImpactIntensity = wallImpact;
        }
      }
    }

    // 5. Overflow detection (fruits above horizontal dashed line after grace period)
    let anyOverflowing = false;
    for (const b of this.bodies) {
      if (b.hasCollided && b.settledTimer >= OVERFLOW_GRACE_SECONDS) {
        if (b.y + b.radius > WARNING_LINE_Y + 2) {
          anyOverflowing = true;
          break;
        }
      }
    }

    if (anyOverflowing) {
      this.overflowTimer += clampedDt;
    } else {
      this.overflowTimer = Math.max(0, this.overflowTimer - clampedDt * 2.2);
    }

    const warningProgress = Math.min(1, this.overflowTimer / OVERFLOW_LIMIT_SECONDS);

    return {
      merges,
      hardImpactIntensity,
      isWarning: this.overflowTimer > 0.08,
      warningProgress,
      overflowed: this.overflowTimer >= OVERFLOW_LIMIT_SECONDS
    };
  }

  private applyMergePopImpulse(centerFruit: FruitBody): void {
    const reach = centerFruit.radius * 1.9;
    for (const other of this.bodies) {
      if (other.id === centerFruit.id) continue;
      const dx = other.x - centerFruit.x;
      const dy = other.y - centerFruit.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < reach + other.radius) {
        const falloff = 1 - dist / (reach + other.radius);
        const strength = 95 * falloff;
        other.vx += (dx / dist) * strength;
        other.vy += (dy / dist) * strength * 0.7;
      }
    }
  }

  private resolveCirclePair(
    a: FruitBody,
    b: FruitBody,
    dx: number,
    dy: number,
    distSq: number,
    minDist: number
  ): number {
    let dist = Math.sqrt(distSq);
    let nx: number;
    let ny: number;

    if (dist < 0.0001) {
      nx = 0;
      ny = 1;
      dist = 0.0001;
    } else {
      nx = dx / dist;
      ny = dy / dist;
    }

    a.hasCollided = true;
    b.hasCollided = true;

    const overlap = minDist - dist;
    const totalInvMass = a.invMass + b.invMass;

    // Positional separation
    if (overlap > POS_CORRECTION_SLOP) {
      const correction = ((overlap - POS_CORRECTION_SLOP) / totalInvMass) * POS_CORRECTION_PERCENT;
      a.x -= nx * correction * a.invMass;
      a.y -= ny * correction * a.invMass;
      b.x += nx * correction * b.invMass;
      b.y += ny * correction * b.invMass;
    }

    // Contact vectors from each center
    const rax = nx * a.radius;
    const ray = ny * a.radius;
    const rbx = -nx * b.radius;
    const rby = -ny * b.radius;

    // Relative velocity at contact point (b - a)
    const vax = a.vx - a.omega * ray;
    const vay = a.vy + a.omega * rax;
    const vbx = b.vx - b.omega * rby;
    const vby = b.vy + b.omega * rbx;

    const rvx = vbx - vax;
    const rvy = vby - vay;

    const velAlongNormal = rvx * nx + rvy * ny;
    if (velAlongNormal > 0) {
      return 0;
    }

    const e = Math.abs(velAlongNormal) < 45 ? 0 : RESTITUTION;
    const jn = (-(1 + e) * velAlongNormal) / totalInvMass;

    const ix = jn * nx;
    const iy = jn * ny;
    a.vx -= ix * a.invMass;
    a.vy -= iy * a.invMass;
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;

    // Tangential Coulomb friction for realistic rolling between fruits
    const tx = -ny;
    const ty = nx;
    const vt = rvx * tx + rvy * ty;
    const raCrossT = rax * ty - ray * tx;
    const rbCrossT = rbx * ty - rby * tx;
    const denomT =
      totalInvMass +
      raCrossT * raCrossT * a.invInertia +
      rbCrossT * rbCrossT * b.invInertia;

    let jt = -vt / denomT;
    const maxFriction = jn * FRICTION_FRUIT;
    jt = Math.max(-maxFriction, Math.min(maxFriction, jt));

    const ftx = jt * tx;
    const fty = jt * ty;

    a.vx -= ftx * a.invMass;
    a.vy -= fty * a.invMass;
    a.omega -= (rax * fty - ray * ftx) * a.invInertia;

    b.vx += ftx * b.invMass;
    b.vy += fty * b.invMass;
    b.omega += (rbx * fty - rby * ftx) * b.invInertia;

    return Math.min(1, Math.max(0, (-velAlongNormal - 120) / 550));
  }

  private resolveBowlCollision(b: FruitBody): number {
    let impact = 0;

    // 1. Upper vertical side walls (y >= BOWL_ARC_CENTER_Y)
    if (b.y >= BOWL_ARC_CENTER_Y) {
      if (b.x - b.radius < -BOWL_HALF_WIDTH) {
        const pen = -BOWL_HALF_WIDTH - (b.x - b.radius);
        b.x += pen;
        impact = Math.max(impact, this.applyStaticContactImpulse(b, 1, 0));
      } else if (b.x + b.radius > BOWL_HALF_WIDTH) {
        const pen = b.x + b.radius - BOWL_HALF_WIDTH;
        b.x -= pen;
        impact = Math.max(impact, this.applyStaticContactImpulse(b, -1, 0));
      }
      return impact;
    }

    // 2. Lower elliptical bowl arc: E(t) = (a*cos(t), y0 + b*sin(t)), t in [-PI, 0]
    const a = BOWL_ARC_RX;
    const ry = BOWL_ARC_RY;
    const y0 = BOWL_ARC_CENTER_Y;
    const px = b.x;
    const py = b.y - y0; // <= 0

    // Initial angle guess on lower semi-ellipse
    let t = Math.atan2(py / ry, px / a);
    if (t > 0) {
      t = px >= 0 ? 0 : -Math.PI;
    }

    // 6-iteration Newton-Raphson for exact closest point on ellipse
    for (let iter = 0; iter < 6; iter++) {
      const cosT = Math.cos(t);
      const sinT = Math.sin(t);
      const ex = a * cosT;
      const ey = ry * sinT;
      const dex = -a * sinT;
      const dey = ry * cosT;

      const f = (ex - px) * dex + (ey - py) * dey;
      const df = dex * dex + dey * dey + (ex - px) * (-ex) + (ey - py) * (-ey);
      if (Math.abs(df) < 1e-6) break;

      const step = f / df;
      t -= Math.max(-0.5, Math.min(0.5, step));
      if (t > 0) t = 0;
      if (t < -Math.PI) t = -Math.PI;
    }

    const cosT = Math.cos(t);
    const sinT = Math.sin(t);
    const closestX = a * cosT;
    const closestY = y0 + ry * sinT;

    // Exact inward unit normal of the ellipse at t
    const rawNx = -ry * cosT;
    const rawNy = -a * sinT;
    const normLen = Math.hypot(rawNx, rawNy) || 1;
    const nx = rawNx / normLen;
    const ny = rawNy / normLen;

    // Signed distance from ellipse boundary along inward normal
    const signedDist = (b.x - closestX) * nx + (b.y - closestY) * ny;

    if (signedDist < b.radius) {
      const pen = b.radius - signedDist;
      b.x += nx * pen;
      b.y += ny * pen;
      impact = Math.max(impact, this.applyStaticContactImpulse(b, nx, ny));
    }

    return impact;
  }

  private applyStaticContactImpulse(b: FruitBody, nx: number, ny: number): number {
    b.hasCollided = true;

    const rx = -nx * b.radius;
    const ry = -ny * b.radius;

    // Velocity at contact point
    const vcx = b.vx - b.omega * ry;
    const vcy = b.vy + b.omega * rx;

    const vn = vcx * nx + vcy * ny;
    if (vn >= 0) {
      return 0;
    }

    const e = Math.abs(vn) < 55 ? 0 : RESTITUTION;
    const jn = (-(1 + e) * vn) / b.invMass;

    b.vx += jn * nx * b.invMass;
    b.vy += jn * ny * b.invMass;

    // Tangential friction -> drives natural rolling along the curved bowl
    const tx = -ny;
    const ty = nx;
    const vt = vcx * tx + vcy * ty;
    const rCrossT = rx * ty - ry * tx;
    const denomT = b.invMass + rCrossT * rCrossT * b.invInertia;

    let jt = -vt / denomT;
    const maxFriction = jn * FRICTION_WALL;
    jt = Math.max(-maxFriction, Math.min(maxFriction, jt));

    const ftx = jt * tx;
    const fty = jt * ty;

    b.vx += ftx * b.invMass;
    b.vy += fty * b.invMass;
    b.omega += (rx * fty - ry * ftx) * b.invInertia;

    return Math.min(1, Math.max(0, (-vn - 140) / 550));
  }
}
