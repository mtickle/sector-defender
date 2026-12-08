import { useSectorGame } from "./hooks/useSectorGame";
import { SectorCanvas } from "./components/SectorCanvas";
import { TopTelemetryHud } from "./components/TopTelemetryHud";
import { UpgradeDock } from "./components/UpgradeDock";
import { EntityCodexDrawer } from "./components/EntityCodexDrawer";
import { DrydockModal } from "./components/DrydockModal";
import { GameOverModal } from "./components/GameOverModal";
import { useState } from "react";
import { HelpModal } from "./components/HelpModal";

export default function App() {
  const { simRef, aiRef, meta, hud, muted, roundSummary, postMortem, actions } =
    useSectorGame();
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col justify-between overflow-hidden bg-slate-950 text-slate-100 select-none">
      <TopTelemetryHud
        hud={hud}
        meta={meta}
        muted={muted}
        onChangeDifficulty={actions.setDifficulty}
        onToggleMute={actions.toggleMute}
        onNewGame={actions.newGame}
        onOpenHelp={() => setShowHelp(true)}
      />

      {/* Framed 1:1 Square Playfield */}
      <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center p-2">
        <div
          className={`relative flex aspect-square max-h-full max-w-full items-center justify-center overflow-hidden rounded-2xl border bg-slate-950/90 transition-colors ${
            hud.isBonusMeteorRound
              ? "border-rose-500/75 shadow-[0_0_35px_rgba(244,63,94,0.28)]"
              : "border-cyan-500/35 shadow-[0_0_30px_rgba(6,182,212,0.12)]"
          }`}
        >
          <SectorCanvas simRef={simRef} aiRef={aiRef} aiEnabled={true} />
          <EntityCodexDrawer killsByKind={hud.killsByKind} />
        </div>
      </main>

      <UpgradeDock hud={hud} onBuyUpgrade={actions.buyUpgrade} />

      {roundSummary && (
        <DrydockModal
          roundSummary={roundSummary}
          meta={meta}
          onUpgradeShip={actions.upgradeShip}
          onBuyPerm={actions.buyPermUpgrade}
          onBuyWeaponUpgrade={actions.buyWeaponUpgrade}
          onBuyQuantumTech={actions.buyQuantumTech}
          onSelectHull={actions.selectHull}
          onPrestige={actions.prestige}
          onNextRound={actions.nextRound}
        />
      )}

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

      {postMortem && (
        <GameOverModal
          postMortem={postMortem}
          meta={meta}
          onRetry={actions.retryRound}
          onPrestige={actions.prestige}
        />
      )}
    </div>
  );
}
