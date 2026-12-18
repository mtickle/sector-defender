import { useSectorGame } from "./hooks/useSectorGame";
import { SectorCanvas } from "./components/SectorCanvas";
import { TopTelemetryHud } from "./components/TopTelemetryHud";
import { UpgradeDock } from "./components/UpgradeDock";
import { EntityCodexDrawer } from "./components/EntityCodexDrawer";
import { DrydockModal } from "./components/DrydockModal";
import { GameOverModal } from "./components/GameOverModal";
import { useState } from "react";
import { HelpModal } from "./components/HelpModal";
import { ErrorBoundary } from "./components/ErrorBoundary";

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
    actions,
  } = useSectorGame();
  const [showHelp, setShowHelp] = useState(false);

  const handleToggleHelp = (nextOpen) => {
    setShowHelp(nextOpen);
    actions.setPaused(nextOpen);
  };

  const HUD_MODES = ["std", "vivid", "max"];
  const HUD_STORAGE_KEY = "sector_defender_hud_intensity_v1";
  const [hudIntensity, setHudIntensity] = useState(() => {
    try {
      const saved = localStorage.getItem(HUD_STORAGE_KEY);
      return HUD_MODES.includes(saved) ? saved : "vivid";
    } catch {
      return "vivid";
    }
  });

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

      {/* Framed 1:1 Square Playfield */}
      {/* Full-Height Playfield */}
      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-2xl flex-1 items-center justify-center px-2 py-1.5 sm:px-3 sm:py-2">
        <div
          className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border bg-slate-950/90 transition-colors ${
            hud.isBonusMeteorRound
              ? "border-rose-500/75 shadow-[0_0_35px_rgba(244,63,94,0.28)]"
              : "border-cyan-500/35 shadow-[0_0_30px_rgba(6,182,212,0.12)]"
          }`}
        >
          {/* Top-right: Low Shield Alert */}
          {!hud.isBonusMeteorRound &&
            !hud.gameOver &&
            hud.maxShield > 0 &&
            hud.shield / hud.maxShield < 0.4 && (
              <div className="pointer-events-none absolute top-2 right-2 z-10 animate-pulse rounded-md border border-rose-400/70 bg-rose-950/90 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-rose-200 backdrop-blur-sm sm:top-2.5 sm:right-2.5">
                SHIELDS LOW
              </div>
            )}
          {/* Bottom-left: Prestige Rank */}
          <div className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-md border border-amber-400/35 bg-slate-950/80 px-2 py-0.5 font-mono text-xs font-bold text-amber-300 backdrop-blur-sm sm:bottom-2.5 sm:left-2.5">
            P:{meta.prestigeCount ?? 0}
          </div>

          {/* Bottom-right: Active Mutator */}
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
