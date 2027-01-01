import { useMemo, useRef } from "react";
import {
  HULL_PROFILES,
  getPrestigeMultipliers,
  getShipLevelUpCost,
} from "../engine/MetaProgression";
import { buildDrydockJumpLinks } from "./drydock/drydockConfig";
import { DrydockHeader } from "./drydock/DrydockHeader";
import { DrydockNav } from "./drydock/DrydockNav";
import { DrydockSections } from "./drydock/DrydockSections";
import { DrydockFooter } from "./drydock/DrydockFooter";

export function DrydockModal({
  roundSummary,
  postMortem,
  meta,
  credits = 0,
  killsByKind = {},
  recommendedUpgrade = null,
  onUpgradeShip,
  onBuyPerm,
  onBuyWeaponUpgrade,
  onBuyQuantumTech,
  onExchangeCurrency,
  onSelectHull,
  onPrestige,
  onNextRound,
  onRetry,
  onNewGame,
  onClose,
}) {
  const refs = {
    weapons: useRef(null),
    chassis: useRef(null),
    cores: useRef(null),
    market: useRef(null),
    codex: useRef(null),
  };

  const isLossMode = Boolean(postMortem);
  const activeRound = postMortem?.round ?? roundSummary?.round ?? 1;
  const currentHull = HULL_PROFILES[meta.selectedHull || "VANGUARD"];
  const coresBank = meta.quantumCores || 0;
  const pendingCores =
    postMortem?.pendingCores ?? roundSummary?.pendingCores ?? 0;
  const shipCost = getShipLevelUpCost(meta.shipLevel);
  const { damageMult, creditMult } = getPrestigeMultipliers(coresBank);

  const jumpLinks = useMemo(
    () =>
      buildDrydockJumpLinks({
        meta,
        credits,
        coresBank,
        shipCost,
        currentHull,
        refs,
      }),
    [meta, credits, coresBank, shipCost, currentHull]
  );

  const scrollToSection = (sectionRef) => {
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-2xl border border-cyan-500/40 bg-slate-900/95 p-4 shadow-2xl">
        <DrydockHeader
          isLossMode={isLossMode}
          activeRound={activeRound}
          roundSummary={roundSummary}
          gems={meta.gems}
          coresBank={coresBank}
          credits={credits}
        />

        <DrydockNav links={jumpLinks} onSelect={scrollToSection} />

        <div className="mt-3 min-w-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto pr-2 font-mono [scrollbar-color:rgba(34,211,238,0.35)_transparent] [scrollbar-width:thin]">
          <DrydockSections
            refs={refs}
            meta={meta}
            credits={credits}
            coresBank={coresBank}
            shipCost={shipCost}
            currentHull={currentHull}
            damageMult={damageMult}
            creditMult={creditMult}
            killsByKind={killsByKind}
            recommendedUpgrade={recommendedUpgrade}
            onUpgradeShip={onUpgradeShip}
            onBuyPerm={onBuyPerm}
            onBuyWeaponUpgrade={onBuyWeaponUpgrade}
            onBuyQuantumTech={onBuyQuantumTech}
            onExchangeCurrency={onExchangeCurrency}
            onSelectHull={onSelectHull}
          />
        </div>

        <DrydockFooter
          isLossMode={isLossMode}
          activeRound={activeRound}
          pendingCores={pendingCores}
          recommendedUpgrade={recommendedUpgrade}
          onPrestige={onPrestige}
          onNextRound={onNextRound}
          onRetry={onRetry}
          onNewGame={onNewGame}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
