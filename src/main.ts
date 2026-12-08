import './style.css';
import {
  CHALLENGE_MAX_DROPS,
  CHALLENGE_TARGET_SCORE,
  DROP_COOLDOWN_SECONDS,
  FRUITS,
  FruitBagRandomizer,
  WARNING_LINE_Y,
  getChallengeRank,
  getTodaySeedKey,
  hashStringToSeed
} from './config/fruits';
import { SoundEffects } from './audio/sfx';
import { BowlPhysics } from './physics/bowlPhysics';
import { GameScene2D } from './render/scene2d';
import { createFruitAssets } from './textures/fruitTexture';
import { GameHUD, GameMode, SeedMode } from './ui/hud';

const BEST_SCORE_STORAGE_KEY = 'bowl_fruit_merge_best_v1';
const BEST_DROPS_STORAGE_KEY = 'bowl_fruit_merge_best_drops_v1';

class BowlFruitGame {
  private physics = new BowlPhysics();
  private sfx = new SoundEffects();
  private bag = new FruitBagRandomizer();
  private scene2d: GameScene2D;
  private hud: GameHUD;

  private mode: GameMode = 'challenge';
  private seedMode: SeedMode = 'daily';
  private score = 0;
  private bestScore = 0;
  private bestClearDrops: number | null = null;
  private dropsUsed = 0;
  private dropsLeft = CHALLENGE_MAX_DROPS;
  private maxLevelReached = 0;

  private currentLevel = 0;
  private nextLevel = 0;
  private aimX = 0;
  private dropCooldown = 0;

  private isGameOver = false;
  private waitingForFinalSettle = false;
  private finalSettleElapsed = 0;

  private isPointerDown = false;
  private lastFrameTime = performance.now();
  private elapsedTime = 0;
  private comboCount = 0;
  private lastMergeTime = -10;

  constructor() {
    this.bestScore = Number(localStorage.getItem(BEST_SCORE_STORAGE_KEY) || '0') || 0;
    const savedBestDrops = Number(localStorage.getItem(BEST_DROPS_STORAGE_KEY) || '0');
    this.bestClearDrops = savedBestDrops > 0 ? savedBestDrops : null;

    const assets = createFruitAssets();
    const mount = document.getElementById('canvas-mount')!;
    this.scene2d = new GameScene2D(mount, assets);

    this.hud = new GameHUD(assets.iconUrls, {
      onRestart: () => this.restart(),
      onToggleMode: () => {
        this.mode = this.mode === 'challenge' ? 'endless' : 'challenge';
        this.restart();
      },
      onToggleSeedMode: () => {
        this.seedMode = this.seedMode === 'daily' ? 'random' : 'daily';
        this.restart();
      },
      onToggleSound: () => {
        this.sfx.enabled = !this.sfx.enabled;
        return this.sfx.enabled;
      }
    });

    this.bindInputEvents();
    window.addEventListener('resize', () => this.scene2d.resize());

    this.restart();
    requestAnimationFrame((t) => this.loop(t));
  }

  private bindInputEvents(): void {
    const canvas = this.scene2d.domElement;

    const updateAimFromEvent = (clientX: number) => {
      const worldX = this.scene2d.clientToWorldX(clientX);
      this.aimX = this.physics.clampAimX(worldX, this.currentLevel);
    };

    canvas.addEventListener('pointerdown', (e) => {
      this.sfx.unlock();
      if (this.isGameOver || this.waitingForFinalSettle) return;
      this.isPointerDown = true;
      canvas.setPointerCapture(e.pointerId);
      updateAimFromEvent(e.clientX);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (this.isGameOver || this.waitingForFinalSettle) return;
      updateAimFromEvent(e.clientX);
    });

    canvas.addEventListener('pointerup', (e) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      if (this.isGameOver || this.waitingForFinalSettle) return;
      updateAimFromEvent(e.clientX);
      this.tryDropCurrentFruit();
    });

    canvas.addEventListener('pointercancel', () => {
      this.isPointerDown = false;
    });

    // Optional keyboard support (Left/Right/Space)
    window.addEventListener('keydown', (e) => {
      if (this.isGameOver || this.waitingForFinalSettle) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        this.aimX = this.physics.clampAimX(this.aimX - 24, this.currentLevel);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        this.aimX = this.physics.clampAimX(this.aimX + 24, this.currentLevel);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this.tryDropCurrentFruit();
      }
    });
  }

  private restart(): void {
    this.physics.reset();
    this.scene2d.clearAllFruits();
    this.hud.hideResults();

    this.score = 0;
    this.dropsUsed = 0;
    this.dropsLeft = CHALLENGE_MAX_DROPS;
    this.maxLevelReached = 0;
    this.dropCooldown = 0;
    this.isGameOver = false;
    this.waitingForFinalSettle = false;
    this.finalSettleElapsed = 0;
    this.comboCount = 0;
    this.lastMergeTime = -10;

    const todayKey = getTodaySeedKey();
    if (this.seedMode === 'daily') {
      this.bag.reset(hashStringToSeed(`bowl-fruit-merge-${todayKey}`));
    } else {
      this.bag.reset();
    }
    this.currentLevel = this.bag.next();
    this.nextLevel = this.bag.next();
    this.aimX = 0;

    this.hud.updateScore(this.score, this.mode, this.bestScore);
    this.hud.updateDrops(this.mode, this.dropsUsed, this.dropsLeft);
    this.hud.updateSeedMode(this.seedMode, todayKey);
    this.hud.updateNextFruit(this.nextLevel);
    this.hud.updateEvolutionHighlight(this.maxLevelReached);
  }

  private tryDropCurrentFruit(): void {
    if (this.dropCooldown > 0 || this.isGameOver || this.waitingForFinalSettle) return;
    if (this.mode === 'challenge' && this.dropsLeft <= 0) return;

    const r = FRUITS[this.currentLevel].radius;
    const dropX = this.physics.clampAimX(this.aimX, this.currentLevel);
    const dropY = WARNING_LINE_Y + 6 + r;

    this.physics.spawnFruit(this.currentLevel, dropX, dropY, false);
    this.sfx.playDrop();

    this.dropsUsed += 1;
    if (this.mode === 'challenge') {
      this.dropsLeft -= 1;
    }

    if (this.currentLevel > this.maxLevelReached) {
      this.maxLevelReached = this.currentLevel;
      this.hud.updateEvolutionHighlight(this.maxLevelReached);
    }

    this.hud.updateDrops(this.mode, this.dropsUsed, this.dropsLeft);

    if (this.mode === 'challenge' && this.dropsLeft <= 0) {
      this.waitingForFinalSettle = true;
      this.finalSettleElapsed = 0;
      return;
    }

    this.currentLevel = this.nextLevel;
    this.nextLevel = this.bag.next();
    this.aimX = this.physics.clampAimX(this.aimX, this.currentLevel);
    this.hud.updateNextFruit(this.nextLevel);
    this.dropCooldown = DROP_COOLDOWN_SECONDS;
  }

  private endGame(victory: boolean, reasonText: string): void {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.waitingForFinalSettle = false;

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(this.bestScore));
    }

    let rank = null;
    if (victory && this.mode === 'challenge') {
      rank = getChallengeRank(this.dropsUsed);
      if (this.bestClearDrops === null || this.dropsUsed < this.bestClearDrops) {
        this.bestClearDrops = this.dropsUsed;
        localStorage.setItem(BEST_DROPS_STORAGE_KEY, String(this.bestClearDrops));
      }
    }

    this.hud.updateScore(this.score, this.mode, this.bestScore);
    this.sfx.playGameOver(victory);

    this.hud.showResults({
      victory,
      reasonText,
      score: this.score,
      bestScore: this.bestScore,
      dropsUsed: this.dropsUsed,
      maxLevelReached: this.maxLevelReached,
      rank,
      bestClearDrops: this.bestClearDrops
    });
  }

  private loop(now: number): void {
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = now;
    this.elapsedTime += dt;

    if (!this.isGameOver) {
      if (this.dropCooldown > 0) {
        this.dropCooldown = Math.max(0, this.dropCooldown - dt);
      }

      const result = this.physics.step(dt);

      if (result.hardImpactIntensity > 0) {
        this.sfx.playThud(result.hardImpactIntensity);
      }

      if (result.merges.length > 0) {
        for (const m of result.merges) {
          this.score += m.points;
          if (m.newLevel > this.maxLevelReached) {
            this.maxLevelReached = m.newLevel;
            this.bag.syncMaxLevel(this.maxLevelReached);
            this.hud.updateEvolutionHighlight(this.maxLevelReached);
          }

          const burstRadius = m.newLevel >= 0 ? FRUITS[m.newLevel].radius : 90;
          this.scene2d.spawnMergeBurst(m.x, m.y, m.color, burstRadius);
          this.hud.spawnScorePopup(m.x, m.y, m.points, m.color);

          if (this.elapsedTime - this.lastMergeTime <= 0.95) {
            this.comboCount += 1;
          } else {
            this.comboCount = 1;
          }
          this.lastMergeTime = this.elapsedTime;
          this.sfx.playMerge(m.newLevel >= 0 ? m.newLevel : FRUITS.length - 1, this.comboCount);
        }

        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(this.bestScore));
        }
        this.hud.updateScore(this.score, this.mode, this.bestScore);
      }

      this.scene2d.updateWarningLine(result.isWarning, result.warningProgress, this.elapsedTime);

      if (result.overflowed) {
        this.endGame(false, '有水果堆积并超出了顶部水平警戒虚线');
      } else if (this.mode === 'challenge' && this.score >= CHALLENGE_TARGET_SCORE) {
        this.endGame(true, `恭喜在 ${this.dropsUsed} 步内达到 ${CHALLENGE_TARGET_SCORE} 目标分！`);
      } else if (this.waitingForFinalSettle) {
        this.finalSettleElapsed += dt;
        if (this.finalSettleElapsed > 0.7 && (this.physics.isAllSettled() || this.finalSettleElapsed > 3.5)) {
          this.endGame(false, `50 次投放已全部用完，最终得分 ${this.score} / ${CHALLENGE_TARGET_SCORE}`);
        }
      }
    }

    const showAim = !this.isGameOver && !this.waitingForFinalSettle && this.dropCooldown <= 0;
    const bowlBottomY = this.physics.getBowlBottomYAtX(this.aimX);
    this.scene2d.updateAimPreview(showAim, this.currentLevel, this.aimX, bowlBottomY);
    this.scene2d.syncFruits(this.physics.bodies, dt);
    this.scene2d.render();

    requestAnimationFrame((t) => this.loop(t));
  }
}

new BowlFruitGame();
