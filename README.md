# Sector Defender

An autonomous-first arcade space defense and incremental progression game built with React, Vite, Tailwind CSS, and HTML5 Canvas. Defend a central starfighter turret against escalating waves of celestial hazards and pirate raiders, manage real-time tactical upgrades with in-run Credits, and invest Gems and Quantum Cores in permanent Drydock refits across Prestige cycles.

---

## Core Gameplay Loop

1. **Tactical Wave Defense (In-Run):** Your turret locks onto visible threats inside the radar perimeter while you manage real-time **Credits (`CR`)** across four core upgrades (`Fire Rate`, `Damage`, `Turn Speed`, `Shield Cap`), tap drifting **Supply Pods** for instant bonuses, and trigger **EMP Pulses** in emergencies.
2. **Round Completion & Drydock Refit:** Meeting a round's destruction quota clears the sector (including **Dreadnought** boss encounters every 5th round and non-lethal **Red Alert Meteor Showers**) and awards persistent **Gems**. Between rounds—or after a hull breach—you can visit the **Sector Drydock** to upgrade heavy weapons, level up your chassis, switch hulls, unlock Quantum Lab automation, or swap currencies in the Market.
3. **Prestige Reset:** Bank accumulated **Quantum Cores** to reset your round back to Round 1 with permanent compounding multipliers to Credit earnings and base weapon damage.

---

## Getting Started

```bash
# Install dependencies
npm install

# Start the local development server
npm run dev

# Build for production
npm run build
```

---

## Project Architecture & File Inventory

The codebase separates headless simulation logic (`src/engine/`) from React state orchestration (`src/hooks/`) and presentation (`src/components/`).

### Root & Entry
| File | Purpose |
| :--- | :--- |
| `src/App.jsx` | Top-level layout shell wrapped in `<ErrorBoundary>`. Coordinates the telemetry HUD, full-height playfield container, upgrade dock, and modal lifecycle (`DrydockModal`, `GameOverModal`, `HelpModal`). |
| `src/main.jsx` | Vite/React DOM mount point and global stylesheet entry. |

### Simulation & Game Engine (`src/engine/`)
| File | Purpose |
| :--- | :--- |
| `GameBalanceConfig.js` | **Single source of truth** for currencies, economy rules, ship chassis scaling, tactical/permanent/weapon/quantum upgrade tables, hull profiles, difficulty curves, and marketplace exchange rates. |
| `SectorSimulation.js` | Core frame-by-frame simulation loop (`step(dt)`). Tracks ship state, shields, round progression, bonus meteor rounds, particle/shockwave effects, and delegates combat, spawning, and weapons to modular systems. |
| `WaveDirector.js` | Controls round kill quotas, end-of-round wave tapering, enemy template selection, Dreadnought boss warp-in/jank movement, enemy firing, and off-screen cleanup. |
| `CombatResolver.js` | Resolves railgun and seeker collisions, splash damage, asteroid splitting, `MIRV_CARRIER` splits into `DART` warheads, EMP mine chain reactions, and kill payouts. |
| `WeaponSystems.js` | Handles main railgun firing patterns (`multiGun` tiers), heat-seeking missile salvos and guidance, Patriot anti-ballistic interceptors, Tesla chain-lightning arcs, and EMP pulse detonation. |
| `TacticalTriageAI.js` | Autonomous turret targeting and lead-prediction AI with priority weighting, shoot-and-scoot missile handoffs, and viewport cease-fire boundaries. |
| `EntityCatalog.js` | Defines enemy and pickup archetypes (`ASTEROID`, `COMET`, `MINE`, `PIRATE`, `SALVAGE`, `SUPPLY_POD`, `MIRV_CARRIER`, `DART`, `DREADNOUGHT`) and procedural asteroid polygon shapes. |
| `MetaProgression.js` | Re-exports balance tables from `GameBalanceConfig.js`, manages `localStorage` persistence (`loadMeta`, `saveMeta`, `resetMeta`), and computes upgrade costs, prestige multipliers, and difficulty modifiers. |
| `AudioSynth.js` | Web Audio API procedural sound synthesizer for railgun shots, explosions, upgrades, level-ups, and mute toggling. |

### State Hook & Utilities (`src/hooks/`, `src/utils/`)
| File | Purpose |
| :--- | :--- |
| `src/hooks/useSectorGame.js` | Bridges `SectorSimulation` with React state (`hud`, `meta`, `roundSummary`, `postMortem`, `drydockOpen`) and exposes all player actions (`buyUpgrade`, `upgradeShip`, `buyWeaponUpgrade`, `buyQuantumTech`, `exchangeCurrency`, `prestige`, etc.). |
| `src/utils/formatters.js` | Number formatting helpers (such as `formatCompact` for `K` / `M` / `B` / `T` currency and score readouts). |

### UI Components (`src/components/`)
| File | Purpose |
| :--- | :--- |
| `SectorCanvas.jsx` | HTML5 `<canvas>` renderer for the radar sweep, starfield, ship hulls, shield rings, projectiles, seeker lock indicators, shockwaves, and pointer/tap handling for manual aiming and Supply Pod collection. |
| `TopTelemetryHud.jsx` | Compact top status bar displaying Score, Credits, Gems, Cores, Combo multiplier, Difficulty selector (`0–20`), Help trigger, Mute toggle, and New Game reset. |
| `UpgradeDock.jsx` | Bottom 2×2 real-time Credit upgrade deck (`Fire Rate`, `Damage`, `Turn Speed`, `Shield Cap`) with live affordability highlights. |
| `DrydockModal.jsx` | Four-tab refit hub (`ARMORY`, `CHASSIS`, `CORE LAB`, `MARKET`) supporting both round-clear victory deployment and post-mortem recovery exits, plus Prestige Reset. |
| `GameOverModal.jsx` | Hull breach post-mortem summary showing combat stats (kills, credits, railgun accuracy, triage efficiency) with shortcuts to Drydock, Retry Round, Prestige, or New Game. |
| `EntityCodexDrawer.jsx` | Collapsible radar codex drawer displaying target types and lifetime/run destruction counts. |
| `HelpModal.jsx` | In-game Field Manual explaining controls, currencies, Supply Pods, Red Alert Meteor Showers, and Prestige rules. |
| `ErrorBoundary.jsx` | React render error boundary providing recovery and reload actions if an unexpected UI exception occurs. |

---

## Tuning Guide: `GameBalanceConfig.js`

Almost all numerical game balance lives in `src/engine/GameBalanceConfig.js`. Because `MetaProgression.js` and `SectorSimulation.js` read directly from these exports, you can tune progression pacing without touching simulation logic.

### 1. Economy & Prestige Multipliers (`ECONOMY_RULES`)
Controls storage keys, starting difficulty, and how strongly banked Quantum Cores scale subsequent runs:
- `storageKey`: `localStorage` key for persistent meta saves. Bump this version string if you ever make breaking changes to the saved `meta` schema.
- `startingDifficulty` / `maxDifficulty`: Default difficulty (`0–20` scale) and ceiling.
- `prestigeDamageBonusPerCore`: Additive damage multiplier per banked Quantum Core (e.g., `0.025` = `+2.5%` damage per Core).
- `prestigeCreditBonusPerCore`: Additive Credit earning multiplier per banked Quantum Core (e.g., `0.05` = `+5%` CR per Core).

### 2. In-Run Tactical Upgrades (`TACTICAL_UPGRADES`)
Defines the 4 Credit-based upgrades in `UpgradeDock.jsx` (`fireRate`, `damage`, `turnSpeed`, `shield`):
- `baseCost`: Initial Credit cost at level 0.
- `costMult`: Exponential cost growth per level (`Math.round(baseCost * Math.pow(costMult, level))`). Lowering this lets players max out stats earlier in a round; raising it creates tighter mid-round spending choices.

### 3. Ship Chassis & Permanent Gem Upgrades (`SHIP_CHASSIS_CONFIG`, `PERM_UPGRADES`, `HULL_PROFILES`)
- `SHIP_CHASSIS_CONFIG`: Governs `baseCost` and `costMult` for Ship Chassis level-ups (`getShipLevelUpCost`), which raise baseline shield capacity, starting Credits, and tactical upgrade level caps.
- `PERM_UPGRADES`: Governs permanent Gem sinks (`chassisArmor`, `startingCr`, `gemMagnet`) using `baseCost`, `costMult`, and per-rank effect steps.
- `HULL_PROFILES`: Defines selectable ship hulls (`VANGUARD`, etc.), their stat trade-offs, and unlock requirements.

### 4. Heavy Weapons & Quantum Lab (`WEAPON_ARMORY`, `QUANTUM_TECH`)
- `WEAPON_ARMORY`: Controls permanent weapon tiers (`multiGun`, `missiles`, `patriot`, `tesla`). Each entry specifies `maxRank` and an explicit `tiers` array of `{ gems, cores }` costs—making it easy to gate high tiers behind both currencies.
- `QUANTUM_TECH`: Controls Core Lab upgrades (`auxMissiles`, `auxPatriot`, `teslaChain`, `autoUpgrader`) using `baseCost`, `costMult`, and `maxRank`.

### 5. Marketplace Exchanges (`MARKETPLACE_EXCHANGES`)
Defines currency-to-currency swaps rendered in `DrydockModal`'s `MARKET` tab:
- `giveCredits` / `giveGems`: Input costs deducted from live run Credits (`sim.credits`) and/or persistent Gems (`meta.gems`).
- `receiveGems` / `receiveCores`: Output amounts credited immediately upon purchase.
- **Note on testing changes:** Existing `localStorage` saves retain previously unlocked ranks, Gems, and Cores. To test fresh early-game pacing after editing `GameBalanceConfig.js`, use **New Game** in-app or clear `ECONOMY_RULES.storageKey` in browser DevTools.
