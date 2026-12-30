import { useEffect, useState } from "react";
import { useSectorGame } from "./hooks/useSectorGame";
import { SectorCanvas } from "./components/SectorCanvas";
import { TopTelemetryHud } from "./components/TopTelemetryHud";
import { UpgradeDock } from "./components/UpgradeDock";
import { EntityCodexDrawer } from "./components/EntityCodexDrawer";
import { DrydockModal } from "./components/DrydockModal";
import { GameOverModal } from "./components/GameOverModal";
import { HelpModal } from "./components/HelpModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { musicController } from "@audio/MusicController";

const HUD_MODES = ["std", "vivid", "max"];
const HUD_STORAGE_KEY = "sector_defender_hud_intensity_v1";

function SectorDefenderShell() {
  const {
    simRef,
    aiRef,
    meta,
    hud,
    muted,
    roundSummary,
    postMortem,
    drydockOpen,
    autoLaunchSec,
    autoLaunchPaused,
    setAutoLaunchPaused,
    recommendedUpgrade,
    actions,
  } = useSectorGame();

  const isMeteorStorm = Boolean(hud?.isBonusMeteorRound ?? hud?.isMeteorStorm);
  const [started, setStarted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const [hudIntensity, setHudIntensity] = useState(() => {
    try {
      const saved = localStorage.getItem(HUD_STORAGE_KEY);
      return HUD_MODES.includes(saved) ? saved : "vivid";
    } catch {
      return "vivid";
    }
  });

  useEffect(() => {
    const onFirstGesture = () => {
      musicController.unlock();
    };

    window.addEventListener("pointerdown", onFirstGesture, { once: true });
    window.addEventListener("keydown", onFirstGesture, { once: true });

    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, []);

  useEffect(() => {
    musicController.setMode({
      isDrydock: Boolean(drydockOpen),
      isMeteorStorm,
      round: hud?.round ?? 1,
    });
  }, [drydockOpen, isMeteorStorm, hud?.round]);

  const handleToggleHelp = (nextOpen) => {
    setShowHelp(nextOpen);
    actions.setPaused(nextOpen);
  };

  const cycleHudIntensity = () => {
    setHudIntensity((prev) => {
      const next = HUD_MODES[(HUD_MODES.indexOf(prev) + 1) % HUD_MODES.length];
      try {
        localStorage.setItem(HUD_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota / privacy errors
      }
      return next;
    });
  };

  return (
    <div
      data-hud-intensity={hudIntensity}
      className="hud-vivid relative flex h-dvh w-screen flex-col justify-between overflow-hidden bg-slate-950 text-slate-100 select-none"
    >
      {!started && (
        <button
          type="button"
          onClick={() => {
            musicController.unlock();
            actions.setPaused(false);
            setStarted(true);
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-slate-950/95 px-6 text-center backdrop-blur-sm"
        >
          <div className="relative border-x-2 border-cyan-400/60 px-8 py-5 shadow-[0_0_40px_rgba(6,182,212,0.16)]">
            <div className="font-mono text-4xl font-black tracking-[0.22em] text-transparent bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 bg-clip-text drop-shadow-[0_0_18px_rgba(251,146,60,0.35)] sm:text-6xl">
              SECTOR
            </div>
            <div className="font-mono text-4xl font-black tracking-[0.22em] text-transparent bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 bg-clip-text drop-shadow-[0_0_18px_rgba(251,146,60,0.35)] sm:text-6xl">
              DEFENDER
            </div>
          </div>

          <span className="animate-pulse rounded-md border border-cyan-400/50 bg-cyan-950/70 px-6 py-2 font-mono text-xs font-bold tracking-[0.28em] text-cyan-200">
            CLICK TO BEGIN
          </span>
        </button>
      )}
      <TopTelemetryHud
        hud={hud}
        meta={meta}
        muted={muted}
        hudIntensity={hudIntensity}
        onCycleHudIntensity={cycleHudIntensity}
        onToggleMute={actions.toggleMute}
        onNewGame={actions.newGame}
        onOpenHelp={() => handleToggleHelp(true)}
      />

      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-2xl flex-1 items-center justify-center px-2 py-1.5 sm:px-3 sm:py-2">
        <div
          className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border bg-slate-950/90 transition-colors ${
            hud.isBonusMeteorRound
              ? "border-rose-500/75 shadow-[0_0_35px_rgba(244,63,94,0.28)]"
              : "border-cyan-500/35 shadow-[0_0_30px_rgba(6,182,212,0.12)]"
          }`}
        >
          {!hud.isBonusMeteorRound &&
            !hud.gameOver &&
            hud.maxShield > 0 &&
            hud.shield / hud.maxShield < 0.4 && (
              <div className="pointer-events-none absolute top-2 right-2 z-10 animate-pulse rounded-md border border-rose-400/70 bg-rose-950/90 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-rose-200 backdrop-blur-sm sm:top-2.5 sm:right-2.5">
                SHIELDS LOW
              </div>
            )}
          <div className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-md border border-amber-400/35 bg-slate-950/80 px-2 py-0.5 font-mono text-xs font-bold text-amber-300 backdrop-blur-sm sm:bottom-2.5 sm:left-2.5">
            P:{meta.prestigeCount ?? 0}
          </div>

          {hud.mutator && hud.mutator.id !== "STANDARD" && (
            <div
              title={hud.mutator.desc}
              className={`pointer-events-none absolute right-2 bottom-2 z-10 rounded-md border px-2 py-0.5 font-mono text-xs font-bold tracking-tight backdrop-blur-sm sm:right-2.5 sm:bottom-2.5 ${
                hud.isBonusMeteorRound
                  ? "animate-pulse border-rose-400/60 bg-rose-950/85 text-rose-200"
                  : "border-indigo-400/40 bg-slate-950/85 text-indigo-300"
              }`}
            >
              {hud.mutator.name}
            </div>
          )}
          <SectorCanvas simRef={simRef} aiRef={aiRef} aiEnabled={true} />
          <EntityCodexDrawer killsByKind={hud.killsByKind} />
        </div>
      </main>

      <UpgradeDock hud={hud} onBuyUpgrade={actions.buyUpgrade} />

      {drydockOpen && roundSummary && (
        <DrydockModal
          autoLaunchSec={autoLaunchSec}
          autoLaunchPaused={autoLaunchPaused}
          onToggleAutoLaunch={() => setAutoLaunchPaused((prev) => !prev)}
          recommendedUpgrade={recommendedUpgrade}
          roundSummary={roundSummary}
          postMortem={postMortem}
          meta={meta}
          credits={hud.credits || 0}
          onUpgradeShip={actions.upgradeShip}
          onBuyPerm={actions.buyPermUpgrade}
          onBuyWeaponUpgrade={actions.buyWeaponUpgrade}
          onBuyQuantumTech={actions.buyQuantumTech}
          onExchangeCurrency={actions.exchangeCurrency}
          onSelectHull={actions.selectHull}
          onPrestige={actions.prestige}
          onNextRound={actions.nextRound}
          onRetry={actions.retryRound}
          onNewGame={actions.newGame}
          onClose={actions.closeDrydock}
        />
      )}

      {showHelp && <HelpModal onClose={() => handleToggleHelp(false)} />}

      {postMortem && !drydockOpen && (
        <GameOverModal
          postMortem={postMortem}
          meta={meta}
          onRetry={actions.retryRound}
          onPrestige={actions.prestige}
          onOpenDrydock={() => actions.openDrydock(postMortem.round)}
          onNewGame={actions.newGame}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SectorDefenderShell />
    </ErrorBoundary>
  );
}
