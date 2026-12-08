import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { OutcomeModal, PauseModal, RewardedAdModal, ShopModal } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { SoundEngine } from './game/audio';
import { BlackGrimoireEngine } from './game/engine';
import { triggerInterstitialHook } from './game/monetization';
import {
  buyOrEquipOutfit,
  buyOrEquipSword,
  loadSaveData,
  persistSaveData,
  purchaseUpgrade,
} from './game/progression';
import type {
  GamePhase,
  HudSnapshot,
  OutfitId,
  RewardType,
  RunResult,
  SaveData,
  StageId,
  SwordId,
  UpgradeLevels,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  hp: 120,
  maxHp: 120,
  rage: 25,
  blackFormActive: false,
  blackFormRemaining: 0,
  wave: 1,
  totalWaves: 3,
  enemiesRemaining: 0,
  score: 0,
  runGold: 0,
  comboCount: 1,
  parryCooldown: 0,
  dashCooldown: 0,
  zoneCooldown: 0,
  parryFlashTimer: 0,
  bossActive: false,
  bossNameAr: '',
  bossHp: 0,
  bossMaxHp: 1,
  reviveUsed: false,
  bannerText: '',
  bannerTimer: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<BlackGrimoireEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [phase, setPhase] = useState<GamePhase>('title');
  const phaseRef = useRef<GamePhase>('title');
  phaseRef.current = phase;

  const [selectedStage, setSelectedStage] = useState<StageId>(save.highestStageReached);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [pendingAd, setPendingAd] = useState<RewardType | null>(null);

  const commitSave = useCallback((next: SaveData) => {
    setSave(next);
    saveRef.current = next;
    persistSaveData(next);
    engineRef.current?.updateSaveData(next);
  }, []);

  // Mount Three.js engine once outside React HUD re-renders
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const sound = new SoundEngine();
    sound.setMuted(saveRef.current.muted);
    soundRef.current = sound;

    const engine = new BlackGrimoireEngine(mount, saveRef.current, sound, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onRunEnd: (result) => {
        setRunResult(result);
        const cur = saveRef.current;
        const nextHighest =
          result.victory && result.stageId >= cur.highestStageReached && result.stageId < 2
            ? ((result.stageId + 1) as StageId)
            : cur.highestStageReached;
        const nextSave: SaveData = {
          ...cur,
          gold: cur.gold + result.goldEarned,
          xp: cur.xp + result.xpEarned,
          bestScore: Math.max(cur.bestScore, result.score),
          highestStageReached: nextHighest,
        };
        commitSave(nextSave);
        if (result.victory) {
          triggerInterstitialHook(result.stageId);
        }
      },
    });
    engineRef.current = engine;
    document.body.dataset.state = 'title';

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startStage(saveRef.current.highestStageReached, false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [commitSave]);

  const handleStartStage = useCallback(
    (stageToPlay: StageId) => {
      setShopOpen(false);
      setRunResult(null);
      setSelectedStage(stageToPlay);
      engineRef.current?.startStage(stageToPlay);
    },
    [],
  );

  // Enter / Space starts from Title screen; M toggles mute
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        const nextMuted = !saveRef.current.muted;
        soundRef.current?.setMuted(nextMuted);
        commitSave({ ...saveRef.current, muted: nextMuted });
        return;
      }
      if (phaseRef.current === 'title' && !shopOpen && !pendingAd) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartStage(selectedStage);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commitSave, handleStartStage, pendingAd, selectedStage, shopOpen]);

  const handleSelectStage = (stageId: StageId) => {
    soundRef.current?.playUiClick();
    setSelectedStage(stageId);
    engineRef.current?.previewStage(stageId);
  };

  const handleToggleMute = () => {
    const nextMuted = !save.muted;
    soundRef.current?.setMuted(nextMuted);
    commitSave({ ...save, muted: nextMuted });
  };

  const handleUpgrade = (kind: keyof UpgradeLevels) => {
    const res = purchaseUpgrade(save, kind);
    if (res.ok) {
      soundRef.current?.playUiClick();
      commitSave(res.save);
    }
  };

  const handleBuyOrEquipSword = (swordId: SwordId) => {
    const res = buyOrEquipSword(save, swordId);
    if (res.ok) {
      soundRef.current?.playUiClick();
      commitSave(res.save);
    }
  };

  const handleBuyOrEquipOutfit = (outfitId: OutfitId) => {
    const res = buyOrEquipOutfit(save, outfitId);
    if (res.ok) {
      soundRef.current?.playUiClick();
      commitSave(res.save);
    }
  };

  const handleAdComplete = useCallback(() => {
    if (!pendingAd) return;
    soundRef.current?.playVictory();
    if (pendingAd === 'shop_coins') {
      commitSave({ ...saveRef.current, gold: saveRef.current.gold + 150 });
    } else if (pendingAd === 'double_gold' && runResult && !runResult.goldDoubled) {
      commitSave({ ...saveRef.current, gold: saveRef.current.gold + runResult.goldEarned });
      setRunResult({
        ...runResult,
        goldEarned: runResult.goldEarned * 2,
        goldDoubled: true,
      });
    } else if (pendingAd === 'free_revive') {
      setRunResult(null);
      engineRef.current?.revivePlayer();
    }
    setPendingAd(null);
  }, [commitSave, pendingAd, runResult]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0e0b14]" data-testid="game-root">
      {/* Isolated Three.js Canvas Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" data-testid="webgl-mount" />

      {phase === 'title' && (
        <TitleScreen
          save={save}
          selectedStage={selectedStage}
          onSelectStage={handleSelectStage}
          onStart={() => handleStartStage(selectedStage)}
          onOpenShop={() => {
            soundRef.current?.playUiClick();
            setShopOpen(true);
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && (
        <GameHud
          hud={hud}
          xp={save.xp}
          muted={save.muted}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pause()}
          onRestart={() => handleStartStage(selectedStage)}
          onTouchMove={(nx, ny) => engineRef.current?.setTouchMove(nx, ny)}
          onTouchAction={(act) => engineRef.current?.triggerTouchAction(act)}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.resume()}
          onRestart={() => handleStartStage(selectedStage)}
          onExitToTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {phase === 'gameover' && runResult && (
        <OutcomeModal
          result={runResult}
          onPlayAgain={() => handleStartStage(runResult.stageId)}
          onNextStage={() => handleStartStage(Math.min(2, runResult.stageId + 1) as StageId)}
          onOpenShop={() => setShopOpen(true)}
          onExitToTitle={() => {
            setRunResult(null);
            engineRef.current?.returnToTitle();
          }}
          onWatchAd={(type) => setPendingAd(type)}
        />
      )}

      {shopOpen && (
        <ShopModal
          save={save}
          onClose={() => setShopOpen(false)}
          onUpgrade={handleUpgrade}
          onBuyOrEquipSword={handleBuyOrEquipSword}
          onBuyOrEquipOutfit={handleBuyOrEquipOutfit}
          onWatchCoinsAd={() => setPendingAd('shop_coins')}
        />
      )}

      {pendingAd && (
        <RewardedAdModal
          rewardType={pendingAd}
          onComplete={handleAdComplete}
          onCancel={() => setPendingAd(null)}
        />
      )}
    </main>
  );
}
