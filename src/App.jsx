import { useSectorGame } from "./hooks/useSectorGame";
import { SectorCanvas } from "./components/SectorCanvas";
import { TopTelemetryHud } from "./components/TopTelemetryHud";
import { UpgradeDock } from "./components/UpgradeDock";
//import { CodexDrawer } from "./components/CodexDrawer";
import { DrydockModal } from "./components/DrydockModal";
import { GameOverModal } from "./components/GameOverModal";
import { EntityCodexDrawer } from "./components/EntityCodexDrawer";

export default function App() {
  const { simRef, aiRef, meta, hud, muted, roundSummary, postMortem, actions } =
    useSectorGame();

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col justify-between overflow-hidden bg-slate-950 text-slate-100 select-none">
      <SectorCanvas simRef={simRef} aiRef={aiRef} aiEnabled={true} />

      <TopTelemetryHud
        hud={hud}
        meta={meta}
        muted={muted}
        onChangeDifficulty={actions.setDifficulty}
        onToggleMute={actions.toggleMute}
      />

      <EntityCodexDrawer killsByKind={hud.killsByKind} />

      <UpgradeDock hud={hud} onBuyUpgrade={actions.buyUpgrade} />

      {roundSummary && (
        <DrydockModal
          roundSummary={roundSummary}
          meta={meta}
          onUpgradeShip={actions.upgradeShip}
          onBuyPerm={actions.buyPermUpgrade}
          onBuyQuantumTech={actions.buyQuantumTech}
          onSelectHull={actions.selectHull}
          onPrestige={actions.prestige}
          onNextRound={actions.nextRound}
        />
      )}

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
