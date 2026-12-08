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
export const WARNING_LINE_Y = 164; // Dashed horizontal overflow line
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
    radius: 20,
    score: 0,
    spawnWeight: 35,
    colorLight: '#ff7b72',
    colorMain: '#ef4444',
    colorDark: '#b91c1c',
    leafStyle: 'single'
  },
  {
    level: 1,
    id: 'strawberry',
    name: '草莓',
    radius: 27,
    score: 1,
    spawnWeight: 30,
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
    radius: 36,
    score: 3,
    spawnWeight: 20,
    colorLight: '#c084fc',
    colorMain: '#9333ea',
    colorDark: '#6b21a8',
    leafStyle: 'single'
  },
  {
    level: 3,
    id: 'kiwi',
    name: '青果',
    radius: 45,
    score: 6,
    spawnWeight: 15,
    colorLight: '#bef264',
    colorMain: '#84cc16',
    colorDark: '#4d7c0f',
    leafStyle: 'single'
  },
  {
    level: 4,
    id: 'orange',
    name: '橙子',
    radius: 56,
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
    radius: 68,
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
    radius: 80,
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
    radius: 93,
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
    radius: 107,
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
    radius: 122,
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
    radius: 138,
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

const TOTAL_SPAWN_WEIGHT = FRUITS.reduce((sum, f) => sum + f.spawnWeight, 0);

export function rollRandomSpawnLevel(): number {
  let r = Math.random() * TOTAL_SPAWN_WEIGHT;
  for (const fruit of FRUITS) {
    if (fruit.spawnWeight <= 0) continue;
    r -= fruit.spawnWeight;
    if (r <= 0) return fruit.level;
  }
  return 0;
}
