import { CHALLENGE_TARGET_SCORE, FRUITS, RankInfo, WORLD_HEIGHT, WORLD_WIDTH } from '../config/fruits';

export type GameMode = 'challenge' | 'endless';
export type SeedMode = 'daily' | 'random';

export interface HudCallbacks {
  onRestart: () => void;
  onToggleMode: () => void;
  onToggleSeedMode: () => void;
  onToggleSound: () => boolean;
}

export class GameHUD {
  private scoreCurrentEl: HTMLElement;
  private scoreTargetEl: HTMLElement;
  private progressFillEl: HTMLElement;
  private dropsLabelEl: HTMLElement;
  private dropsCountEl: HTMLElement;
  private modeBtn: HTMLButtonElement;
  private seedBtn: HTMLButtonElement;
  private soundBtn: HTMLButtonElement;
  private nextImg: HTMLImageElement;
  private fxOverlay: HTMLElement;
  private resultsBar: HTMLElement;
  private evoItems: HTMLElement[] = [];

  private helpModal: HTMLElement;
  private resultsModal: HTMLElement;
  private resultsTitleEl: HTMLElement;
  private resultsSubtitleEl: HTMLElement;
  private rankBannerEl: HTMLElement;
  private rankGradeEl: HTMLElement;
  private rankLabelEl: HTMLElement;
  private rankBestDropsEl: HTMLElement;
  private statScoreEl: HTMLElement;
  private statBestEl: HTMLElement;
  private statDropsEl: HTMLElement;
  private statMaxFruitImg: HTMLImageElement;
  private statMaxFruitName: HTMLElement;

  private iconUrls: string[];

  constructor(iconUrls: string[], callbacks: HudCallbacks) {
    this.iconUrls = iconUrls;

    this.scoreCurrentEl = document.getElementById('score-current')!;
    this.scoreTargetEl = document.getElementById('score-target')!;
    this.progressFillEl = document.getElementById('progress-fill')!;
    this.dropsLabelEl = document.getElementById('drops-label')!;
    this.dropsCountEl = document.getElementById('drops-count')!;
    this.modeBtn = document.getElementById('btn-mode') as HTMLButtonElement;
    this.seedBtn = document.getElementById('btn-seed') as HTMLButtonElement;
    this.soundBtn = document.getElementById('btn-sound') as HTMLButtonElement;
    this.nextImg = document.getElementById('next-fruit-img') as HTMLImageElement;
    this.fxOverlay = document.getElementById('fx-overlay')!;
    this.resultsBar = document.getElementById('results-bar')!;

    this.helpModal = document.getElementById('modal-help')!;
    this.resultsModal = document.getElementById('modal-results')!;
    this.resultsTitleEl = document.getElementById('results-title')!;
    this.resultsSubtitleEl = document.getElementById('results-subtitle')!;
    this.rankBannerEl = document.getElementById('results-rank-banner')!;
    this.rankGradeEl = document.getElementById('rank-grade')!;
    this.rankLabelEl = document.getElementById('rank-label')!;
    this.rankBestDropsEl = document.getElementById('rank-best-drops')!;
    this.statScoreEl = document.getElementById('stat-score')!;
    this.statBestEl = document.getElementById('stat-best')!;
    this.statDropsEl = document.getElementById('stat-drops')!;
    this.statMaxFruitImg = document.getElementById('stat-max-fruit-img') as HTMLImageElement;
    this.statMaxFruitName = document.getElementById('stat-max-fruit-name')!;

    this.buildEvolutionBar();

    document.getElementById('btn-restart')!.addEventListener('click', callbacks.onRestart);
    this.modeBtn.addEventListener('click', callbacks.onToggleMode);
    this.seedBtn.addEventListener('click', callbacks.onToggleSeedMode);
    this.soundBtn.addEventListener('click', () => {
      const enabled = callbacks.onToggleSound();
      this.soundBtn.textContent = enabled ? '🔊' : '🔇';
    });

    document.getElementById('btn-help')!.addEventListener('click', () => {
      this.helpModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-help')!.addEventListener('click', () => {
      this.helpModal.classList.add('hidden');
    });
    this.helpModal.addEventListener('click', (e) => {
      if (e.target === this.helpModal) this.helpModal.classList.add('hidden');
    });

    document.getElementById('btn-view-results')!.addEventListener('click', () => {
      this.resultsModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-results')!.addEventListener('click', () => {
      this.resultsModal.classList.add('hidden');
    });
    this.resultsModal.addEventListener('click', (e) => {
      if (e.target === this.resultsModal) this.resultsModal.classList.add('hidden');
    });
    document.getElementById('btn-play-again')!.addEventListener('click', () => {
      this.resultsModal.classList.add('hidden');
      callbacks.onRestart();
    });
  }

  private buildEvolutionBar(): void {
    const list = document.getElementById('evolution-list')!;
    list.innerHTML = '';
    this.evoItems = [];

    FRUITS.forEach((spec, idx) => {
      const item = document.createElement('div');
      item.className = 'evo-item';
      item.title = `Lv.${idx + 1} ${spec.name}`;
      const img = document.createElement('img');
      img.src = this.iconUrls[idx];
      img.alt = spec.name;
      item.appendChild(img);
      list.appendChild(item);
      this.evoItems.push(item);
    });
  }

  public updateScore(score: number, mode: GameMode, bestScore: number): void {
    this.scoreCurrentEl.textContent = String(score);

    let target: number;
    if (mode === 'challenge') {
      target = CHALLENGE_TARGET_SCORE;
      this.scoreTargetEl.textContent = `/ ${target}`;
    } else {
      const milestones = [200, 500, 1000, 2000, 5000];
      target = milestones.find((m) => score < m) ?? Math.ceil((score + 1) / 1000) * 1000;
      this.scoreTargetEl.textContent = bestScore > 0 ? `/ BEST ${Math.max(bestScore, score)}` : `/ ${target}`;
    }

    const pct = Math.max(0, Math.min(100, (score / target) * 100));
    this.progressFillEl.style.width = `${pct}%`;
  }

  public updateDrops(mode: GameMode, dropsUsed: number, dropsLeft: number): void {
    if (mode === 'challenge') {
      this.dropsLabelEl.textContent = 'Drops left';
      this.dropsCountEl.textContent = String(Math.max(0, dropsLeft));
      this.modeBtn.textContent = 'Challenge';
    } else {
      this.dropsLabelEl.textContent = 'Drops';
      this.dropsCountEl.textContent = String(dropsUsed);
      this.modeBtn.textContent = 'Endless';
    }
  }

  public updateSeedMode(seedMode: SeedMode, todayKey: string): void {
    const isDaily = seedMode === 'daily';
    this.seedBtn.textContent = isDaily ? 'Daily' : 'Random';
    this.seedBtn.classList.toggle('active-daily', isDaily);
    this.seedBtn.title = isDaily
      ? `每日固定序列 (${todayKey})，点击切换随机`
      : '每局全新随机序列，点击切换每日固定';
  }

  public updateNextFruit(level: number): void {
    this.nextImg.src = this.iconUrls[level];
    this.nextImg.alt = FRUITS[level].name;
  }

  public updateEvolutionHighlight(maxLevelReached: number): void {
    this.evoItems.forEach((el, idx) => {
      el.classList.toggle('unlocked', idx <= maxLevelReached);
      el.classList.toggle('highest', idx === maxLevelReached);
    });
  }

  public spawnScorePopup(worldX: number, worldY: number, points: number, color: string): void {
    const popup = document.createElement('div');
    popup.className = 'score-popup';
    popup.textContent = `+${points}`;
    popup.style.color = color;

    const leftPct = ((worldX + WORLD_WIDTH / 2) / WORLD_WIDTH) * 100;
    const topPct = ((WORLD_HEIGHT / 2 - worldY) / WORLD_HEIGHT) * 100;
    popup.style.left = `${leftPct}%`;
    popup.style.top = `${topPct}%`;

    this.fxOverlay.appendChild(popup);
    window.setTimeout(() => popup.remove(), 750);
  }

  public hideResults(): void {
    this.resultsBar.classList.add('hidden');
    this.resultsModal.classList.add('hidden');
  }

  public showResults(params: {
    victory: boolean;
    reasonText: string;
    score: number;
    bestScore: number;
    dropsUsed: number;
    maxLevelReached: number;
    rank?: RankInfo | null;
    bestClearDrops?: number | null;
  }): void {
    this.resultsTitleEl.textContent = params.victory ? '🎉 挑战成功！' : '游戏结束';
    this.resultsSubtitleEl.textContent = params.reasonText;
    this.statScoreEl.textContent = String(params.score);
    this.statBestEl.textContent = String(params.bestScore);
    this.statDropsEl.textContent = String(params.dropsUsed);

    if (params.victory && params.rank) {
      this.rankBannerEl.classList.remove('hidden');
      this.rankGradeEl.textContent = params.rank.grade;
      this.rankGradeEl.style.color = params.rank.color;
      this.rankLabelEl.textContent = `${params.rank.label} · ${params.dropsUsed} 步通关`;
      this.rankBestDropsEl.textContent = params.bestClearDrops
        ? `历史最少通关步数：${params.bestClearDrops} 步`
        : `首次通关纪录：${params.dropsUsed} 步`;
    } else {
      this.rankBannerEl.classList.add('hidden');
    }

    const spec = FRUITS[params.maxLevelReached] ?? FRUITS[0];
    this.statMaxFruitImg.src = this.iconUrls[spec.level];
    this.statMaxFruitName.textContent = spec.name;

    this.resultsBar.classList.remove('hidden');
    this.resultsModal.classList.remove('hidden');
  }
}
