export interface FruitSpec {
  level: number; // 0 .. 10 (displays as Lv.1 .. Lv.11)
  id: string;
  name: string;
  radius: number; // Logical pixels in 600x560 world
  score: number; // Points awarded when CREATED by merging two (level - 1) fruits
  spawnWeight: number; // 0 = cannot be spawned directly
  colorLight: string;
  colorMain: string;
  colorDark: string;
  leafStyle: 'single' | 'strawberry' | 'pineapple' | 'watermelon';
  hasSeeds?: boolean;
  hasStripes?: boolean;
  hasMeshPattern?: boolean;
  blush?: boolean;
}

export const WORLD_WIDTH = 600;
export const WORLD_HEIGHT = 560;

// Bowl geometry in logical coordinates centered at (0, 0)
// x in [-300, 300], y in [-280, 280]
export const BOWL_HALF_WIDTH = 292;
export const BOWL_ARC_CENTER_Y = 16;
export const BOWL_ARC_RX = BOWL_HALF_WIDTH; // 292
export const BOWL_ARC_RY = 286; // Bottom at y = 16 - 286 = -270
export const WARNING_LINE_Y = 148; // Dashed horizontal overflow line
export const DROP_COOLDOWN_SECONDS = 0.45;
export const OVERFLOW_GRACE_SECONDS = 1.1; // New fruit grace after first collision
export const OVERFLOW_LIMIT_SECONDS = 1.25; // Must stay above line this long to trigger Game Over

export const CHALLENGE_TARGET_SCORE = 200;
export const CHALLENGE_MAX_DROPS = 50;
export const DOUBLE_WATERMELON_BONUS = 100;

export const FRUITS: FruitSpec[] = [
  {
    level: 0,
    id: 'cherry',
    name: '小红果',
    radius: 24,
    score: 0,
    spawnWeight: 3,
    colorLight: '#ff7b72',
    colorMain: '#ef4444',
    colorDark: '#b91c1c',
    leafStyle: 'single'
  },
  {
    level: 1,
    id: 'strawberry',
    name: '草莓',
    radius: 32,
    score: 1,
    spawnWeight: 3,
    colorLight: '#fb7185',
    colorMain: '#e11d48',
    colorDark: '#9f1239',
    leafStyle: 'strawberry',
    hasSeeds: true,
    blush: true
  },
  {
    level: 2,
    id: 'grape',
    name: '紫蓝莓',
    radius: 44,
    score: 3,
    spawnWeight: 2,
    colorLight: '#c084fc',
    colorMain: '#9333ea',
    colorDark: '#6b21a8',
    leafStyle: 'single'
  },
  {
    level: 3,
    id: 'kiwi',
    name: '青果',
    radius: 56,
    score: 6,
    spawnWeight: 2,
    colorLight: '#bef264',
    colorMain: '#84cc16',
    colorDark: '#4d7c0f',
    leafStyle: 'single'
  },
  {
    level: 4,
    id: 'orange',
    name: '橙子',
    radius: 70,
    score: 10,
    spawnWeight: 0,
    colorLight: '#fdba74',
    colorMain: '#f97316',
    colorDark: '#c2410c',
    leafStyle: 'single'
  },
  {
    level: 5,
    id: 'apple',
    name: '红苹果',
    radius: 88,
    score: 15,
    spawnWeight: 0,
    colorLight: '#f87171',
    colorMain: '#dc2626',
    colorDark: '#991b1b',
    leafStyle: 'single'
  },
  {
    level: 6,
    id: 'pear',
    name: '金黄果',
    radius: 106,
    score: 21,
    spawnWeight: 0,
    colorLight: '#fde047',
    colorMain: '#eab308',
    colorDark: '#a16207',
    leafStyle: 'single'
  },
  {
    level: 7,
    id: 'peach',
    name: '水蜜桃',
    radius: 122,
    score: 28,
    spawnWeight: 0,
    colorLight: '#fda4af',
    colorMain: '#fb7185',
    colorDark: '#be123c',
    leafStyle: 'single',
    blush: true
  },
  {
    level: 8,
    id: 'pineapple',
    name: '菠萝',
    radius: 138,
    score: 36,
    spawnWeight: 0,
    colorLight: '#fef08a',
    colorMain: '#facc15',
    colorDark: '#b45309',
    leafStyle: 'pineapple',
    hasMeshPattern: true
  },
  {
    level: 9,
    id: 'melon',
    name: '青蜜瓜',
    radius: 154,
    score: 45,
    spawnWeight: 0,
    colorLight: '#86efac',
    colorMain: '#4ade80',
    colorDark: '#15803d',
    leafStyle: 'single',
    hasMeshPattern: true
  },
  {
    level: 10,
    id: 'watermelon',
    name: '大西瓜',
    radius: 170,
    score: 55,
    spawnWeight: 0,
    colorLight: '#4ade80',
    colorMain: '#16a34a',
    colorDark: '#14532d',
    leafStyle: 'watermelon',
    hasStripes: true
  }
];

export const MAX_FRUIT_LEVEL = FRUITS.length - 1;

export interface RankInfo {
  grade: 'S+' | 'S' | 'A' | 'B' | 'C';
  label: string;
  color: string;
}

export function getChallengeRank(dropsUsed: number): RankInfo {
  if (dropsUsed <= 25) return { grade: 'S+', label: '神级布局', color: '#facc15' };
  if (dropsUsed <= 32) return { grade: 'S', label: '合成大师', color: '#fb923c' };
  if (dropsUsed <= 40) return { grade: 'A', label: '策略高手', color: '#2dd4bf' };
  if (dropsUsed <= 46) return { grade: 'B', label: '稳健通关', color: '#60a5fa' };
  return { grade: 'C', label: '压线过关', color: '#c084fc' };
}

export function getTodaySeedKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Seeded Tetris-style Bag Randomizer with progressive tier unlocking & strict no-adjacent-repeat.
 * - Stage 0 (start):           Lv.1 ~ Lv.3 (4x Lv.1, 3x Lv.2, 2x Lv.3)
 * - Stage 1 (unlocked Lv.4):   Lv.1 ~ Lv.4 (3x Lv.1, 3x Lv.2, 2x Lv.3, 2x Lv.4)
 * - Stage 2 (unlocked Lv.6):   Lv.1 ~ Lv.5 (3x Lv.1, 3x Lv.2, 2x Lv.3, 2x Lv.4, 1x Lv.5)
 */
const PROGRESSIVE_BAGS: number[][] = [
  [0, 0, 0, 0, 1, 1, 1, 2, 2],
  [0, 0, 0, 1, 1, 1, 2, 2, 3, 3],
  [0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4]
];

export class FruitBagRandomizer {
  private queue: number[] = [];
  private lastLevel: number | null = null;
  private unlockStage = 0;
  private rng: () => number = Math.random;

  public reset(seed?: number): void {
    this.queue = [];
    this.lastLevel = null;
    this.unlockStage = 0;
    this.rng = seed !== undefined ? createMulberry32(seed) : Math.random;
  }

  public syncMaxLevel(maxLevelReached: number): void {
    const targetStage = maxLevelReached >= 5 ? 2 : maxLevelReached >= 3 ? 1 : 0;
    if (targetStage > this.unlockStage) {
      const newlyUnlockedFruit = targetStage === 1 ? 3 : 4;
      this.unlockStage = targetStage;
      // Inject one copy of the newly unlocked fruit near the front of the queue so unlock is felt right away
      const insertPos = Math.min(this.queue.length, Math.floor(this.rng() * 2));
      this.queue.splice(insertPos, 0, newlyUnlockedFruit);
    }
  }

  private appendShuffledBag(): void {
    const bag = [...PROGRESSIVE_BAGS[this.unlockStage]];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    this.queue.push(...bag);
  }

  public next(): number {
    if (this.queue.length === 0) {
      this.appendShuffledBag();
    }

    let pickIdx = this.queue.findIndex((lvl) => lvl !== this.lastLevel);
    if (pickIdx === -1) {
      this.appendShuffledBag();
      pickIdx = this.queue.findIndex((lvl) => lvl !== this.lastLevel);
      if (pickIdx === -1) pickIdx = 0;
    }

    const [picked] = this.queue.splice(pickIdx, 1);
    this.lastLevel = picked;
    return picked;
  }
}
