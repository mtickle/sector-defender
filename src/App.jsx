import { useSectorGame } from "./hooks/useSectorGame";
import { SectorCanvas } from "./components/SectorCanvas";
import { TopTelemetryHud } from "./components/TopTelemetryHud";
import { UpgradeDock } from "./components/UpgradeDock";
import { DrydockModal } from "./components/DrydockModal";
import { PostMortemModal } from "./components/PostMortemModal";
import { EntityCodexDrawer } from "./components/EntityCodexDrawer";

export default function App() {
  const {
    simRef,
    aiRef,
    meta,
    hud,
    aiEnabled,
    policy,
    muted,
    roundSummary,
    postMortem,
    actions,
  } = useSectorGame();

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#050811] text-slate-100">
      <div className="absolute inset-0 z-0">
        <SectorCanvas
          simRef={simRef}
          aiRef={aiRef}
          aiEnabled={aiEnabled}
          lockedTarget={aiRef.current?.lockedTarget}
        />
      </div>

      <TopTelemetryHud
        hud={hud}
        meta={meta}
        aiEnabled={aiEnabled}
        policy={policy}
        muted={muted}
        onToggleAi={actions.toggleAi}
        onSelectPolicy={actions.setPolicy}
        onChangeDifficulty={actions.setDifficulty}
        onTriggerEmp={actions.triggerEmp}
        onToggleMute={actions.toggleMute}
      />

      <EntityCodexDrawer killsByKind={hud.killsByKind} />

      <div className="flex-1" />

      <UpgradeDock hud={hud} onBuyUpgrade={actions.buyUpgrade} />

      {roundSummary && (
        <DrydockModal
          roundSummary={roundSummary}
          meta={meta}
          onUpgradeShip={actions.upgradeShip}
          onBuyPerm={actions.buyPermUpgrade}
          onSelectHull={actions.selectHull}
          onPrestige={actions.prestige}
          onNextRound={actions.nextRound}
        />
      )}

      <PostMortemModal
        postMortem={postMortem}
        gems={meta.gems}
        onRetryRound={actions.retryRound}
        onPrestige={actions.prestige}
      />
    </div>
  );
}
