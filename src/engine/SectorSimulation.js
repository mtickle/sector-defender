import {
  ECONOMY_RULES,
  SHIP_CHASSIS_CONFIG,
  TACTICAL_UPGRADES,
  PERM_UPGRADES,
  HULL_PROFILES,
  loadMeta,
  saveMeta,
  getTacticalUpgradeCost,
  getPrestigeMultipliers,
  getDifficultyTuning,
  createEmptyKillLedger,
} from "./MetaProgression";
import { BASE_MAX_LEVELS, rollRoundMutator } from "./EntityCatalog";
import {
  fireMainRailgun,
  launchSeekerSalvo,
  launchPatriotInterceptors,
  triggerTeslaArc,
  detonateEmpPulse,
  updateOrdnanceGuidance,
} from "./WeaponSystems";
import { updateWaveSpawning, updateEntitiesAndBolts } from "./WaveDirector";
import { resolveProjectileCollisions, killEntity } from "./CombatResolver";
import { formatCompact } from "../utils/formatters";

export class SectorSimulation {
  constructor(audio, meta = loadMeta()) {
    this.audio = audio;
    this.meta = meta;
    this.width = 800;
    this.height = 800;
    this.nextId = 1;
    this.paused = false;
    this.onRoundComplete = null;
    this.onGameOver = null;
    this.runCreditsEarned = 0;
    this.lifetimeKillsByKind = {
      ...createEmptyKillLedger(),
      ...(meta?.lifetimeKillsByKind || {}),
    };
    this.startRound(1, meta, false);
  }

  setBounds(width, height) {
    this.width = Math.max(280, width);
    this.height = Math.max(280, height);
  }

  getDifficulty() {
    return getDifficultyTuning(
      this.meta?.difficulty ?? ECONOMY_RULES.startingDifficulty
    );
  }

  getPendingQuantumCores() {
    const fromCr = Math.floor(
      Math.pow(
        this.runCreditsEarned / ECONOMY_RULES.coreCreditDivisor,
        ECONOMY_RULES.coreCreditExponent
      )
    );
    const fromRounds = Math.max(
      0,
      (this.round - 1) * ECONOMY_RULES.coresPerClearedRound +
        (this.roundComplete ? ECONOMY_RULES.coresPerClearedRound : 0)
    );
    return fromCr + fromRounds;
  }

  getLifetimeKillsSnapshot() {
    return { ...this.lifetimeKillsByKind };
  }

  syncPermanentWeapons(meta = this.meta) {
    this.meta = meta;
    const hull =
      HULL_PROFILES[meta?.selectedHull || "VANGUARD"] || HULL_PROFILES.VANGUARD;
    const permWeapons = meta?.weaponLevels || {};
    this.hullProfile = hull;

    if (!this.upgrades) return;
    this.upgrades.multiGun = Math.min(
      SHIP_CHASSIS_CONFIG.baseMaxLevels.multiGun ??
        BASE_MAX_LEVELS.multiGun ??
        3,
      (permWeapons.multiGun || 0) + (hull.bonuses.multiGun || 0)
    );
    this.upgrades.missiles = Math.min(
      SHIP_CHASSIS_CONFIG.baseMaxLevels.missiles ??
        BASE_MAX_LEVELS.missiles ??
        5,
      (permWeapons.missiles || 0) + (hull.bonuses.missiles || 0)
    );
    this.upgrades.tesla = Math.min(
      SHIP_CHASSIS_CONFIG.baseMaxLevels.tesla ?? BASE_MAX_LEVELS.tesla ?? 5,
      (permWeapons.tesla || 0) + (hull.bonuses.tesla || 0)
    );
    this.upgrades.patriot = Math.min(
      SHIP_CHASSIS_CONFIG.baseMaxLevels.patriot ?? BASE_MAX_LEVELS.patriot ?? 5,
      (permWeapons.patriot || 0) + (hull.bonuses.patriot || 0)
    );
  }

  collectSalvageAt(x, y) {
    if (
      this.paused ||
      this.gameOver ||
      this.shipDying ||
      this.roundComplete ||
      this.roundExitPhase
    ) {
      return false;
    }
    for (const ent of this.entities) {
      if (ent.dead || ent.kind !== "SALVAGE") continue;
      const tapRadius = (ent.radius || 15) + 32;
      if (Math.hypot(ent.x - x, ent.y - y) <= tapRadius) {
        ent.dead = true;
        this.audio?.playUpgrade();
        this.shockwaves.push({
          x: ent.x,
          y: ent.y,
          radius: 8,
          maxRadius: 72,
          alpha: 0.95,
          color: ent.color || "#fbbf24",
        });
        this._spawnParticles(ent.x, ent.y, ent.color || "#fbbf24", 18);

        if (this.stats?.killsByKind && "SALVAGE" in this.stats.killsByKind) {
          this.stats.killsByKind.SALVAGE += 1;
        }
        if (this.lifetimeKillsByKind) {
          this.lifetimeKillsByKind.SALVAGE =
            (this.lifetimeKillsByKind.SALVAGE || 0) + 1;
        }

        const { creditMult } = getPrestigeMultipliers(
          this.meta?.quantumCores || 0
        );
        const cr = Math.round(
          (ent.credits || 0) * (1 + (this.round - 1) * 0.08) * creditMult * 0.65
        );
        this.credits += cr;
        this.runCreditsEarned += cr;
        this.stats.creditsEarned += cr;

        const minPct = 0.05;
        const maxPct = 0.15;
        const rollPct = minPct + Math.random() * (maxPct - minPct);
        const heal = Math.max(5, Math.round(this.getMaxShield() * rollPct));
        const beforeShield = this.shield;
        this.shield = Math.min(this.getMaxShield(), this.shield + heal);
        const actualHeal = Math.round(this.shield - beforeShield);

        if (this.meta) {
          this.meta.gems = (this.meta.gems || 0) + 1;
          saveMeta(this.meta);
        }

        const shieldLabel = actualHeal > 0 ? ` • +${actualHeal} SHD` : "";
        this._spawnFloatingText(
          ent.x,
          ent.y - 10,
          `+1 GEM • +${formatCompact(cr)} CR${shieldLabel}`,
          "#fbbf24"
        );
        return true;
      }
    }
    return false;
  }

  collectSupplyPodAt(x, y) {
    if (
      this.paused ||
      this.gameOver ||
      this.shipDying ||
      this.roundComplete ||
      this.roundExitPhase
    ) {
      return false;
    }
    for (const ent of this.entities) {
      if (ent.dead || ent.kind !== "SUPPLY_POD") continue;
      const tapRadius = (ent.radius || 14) + 32;
      if (Math.hypot(ent.x - x, ent.y - y) <= tapRadius) {
        ent.dead = true;
        this.audio?.playUpgrade();
        this.shockwaves.push({
          x: ent.x,
          y: ent.y,
          radius: 8,
          maxRadius: 72,
          alpha: 0.95,
          color: ent.color,
        });
        this._spawnParticles(ent.x, ent.y, ent.color, 20);

        if (this.lifetimeKillsByKind) {
          this.lifetimeKillsByKind.SUPPLY_POD =
            (this.lifetimeKillsByKind.SUPPLY_POD || 0) + 1;
        }

        if (ent.rewardType === "GEMS") {
          if (this.meta) {
            this.meta.gems = (this.meta.gems || 0) + ent.rewardAmount;
            saveMeta(this.meta);
          }
          this._spawnFloatingText(
            ent.x,
            ent.y - 8,
            `+${formatCompact(ent.rewardAmount)} GEMS!`,
            "#e879f9"
          );
        } else {
          this.credits += ent.rewardAmount;
          this.runCreditsEarned += ent.rewardAmount;
          this.stats.creditsEarned += ent.rewardAmount;
          this._spawnFloatingText(
            ent.x,
            ent.y - 8,
            `+${formatCompact(ent.rewardAmount)} CR!`,
            "#34d399"
          );
        }
        return true;
      }
    }
    return false;
  }

  startRound(roundNumber = 1, meta = this.meta, preserveLoadout = true) {
    this.meta = meta;
    this.round = roundNumber;

    // Periodic Red Alert Credit-Only Meteor Shower
    const interval = ECONOMY_RULES.bonusMeteorRoundInterval || 5;
    this.isBonusMeteorRound = roundNumber % interval === 0;
    this.bonusDuration = ECONOMY_RULES.bonusMeteorDurationSeconds || 10.0;
    this.bonusTimer = this.isBonusMeteorRound ? this.bonusDuration : 0;
    this.bonusBannerTimer = this.isBonusMeteorRound ? 3.5 : 0;

    // Boss Dreadnoughts appear on rounds 3, 8, 13...
    this.isBossRound =
      !this.isBonusMeteorRound && roundNumber >= 3 && roundNumber % 5 === 3;
    this.bossSpawned = false;
    this.bossDefeated = false;

    const diff = this.getDifficulty();
    const quotaScale = 1 + Math.max(0, diff.level - 5) * 0.08;
    const baseTarget = this.isBossRound
      ? 12 + roundNumber * 4
      : 15 +
        (roundNumber - 1) * 8 +
        Math.floor(Math.pow(roundNumber - 1, 1.4) * 4);

    this.roundKillTarget = this.isBonusMeteorRound
      ? 0
      : Math.round(baseTarget * quotaScale);
    this.roundKills = 0;
    this.roundComplete = false;
    this.spawningHalted = false;
    this.mopUpTimer = 0;
    this.victoryDelayTimer = 0;

    // Victory & destruction animation state
    this.roundExitPhase = null; // null | "PAUSE" | "DEPART" | "AFTER_PAUSE"
    this.roundExitTimer = 0;
    this.shipSpinAngle = 0;
    this.shipExitAngle = -Math.PI / 2;
    this.shipExitSpeed = 0;
    this.shipExitOffsetX = 0;
    this.shipExitOffsetY = 0;

    this.shipDying = false;
    this.shipDeathTimer = 0;
    this.shipDebris = [];

    const hull =
      HULL_PROFILES[meta?.selectedHull || "VANGUARD"] || HULL_PROFILES.VANGUARD;
    const shipLvl = meta?.shipLevel || 1;
    const perm = meta?.permanentUpgrades || {};

    this.hullProfile = hull;
    this.mutator = this.isBonusMeteorRound
      ? {
          id: "RED_ALERT_BONUS",
          name: "RED ALERT • METEOR SHOWER",
          desc: `${this.bonusDuration}s non-lethal meteor storm for bonus Credits!`,
        }
      : rollRoundMutator(roundNumber);

    if (!preserveLoadout || !this.upgrades) {
      this.score = 0;
      this.runCreditsEarned = 0;
      this.credits =
        (shipLvl - 1) * SHIP_CHASSIS_CONFIG.startingCreditsPerLevel +
        (perm.startingCr || 0) * PERM_UPGRADES.startingCr.creditsPerRank;
      this.upgrades = {
        fireRate: Math.floor((shipLvl - 1) / 3),
        damage: Math.floor((shipLvl - 1) / 2),
        turnSpeed: Math.floor((shipLvl - 1) / 3),
        shield: 0,
        multiGun: 0,
        missiles: 0,
        tesla: 0,
        patriot: 0,
      };
      this.syncPermanentWeapons(meta);
      this.shield = this.getMaxShield();
    } else {
      this.syncPermanentWeapons(meta);
      const repair = this.gameOver
        ? this.getMaxShield()
        : Math.round(this.getMaxShield() * 0.35);
      this.shield = Math.min(
        this.getMaxShield(),
        Math.max(this.shield, 0) + repair
      );
    }

    this.supplyPodsSpawned = 0;
    this.supplyPodTimer = 4.5 + Math.random() * 5.5;

    this.combo = 1.0;
    this.comboTimer = 0;
    this.spawnTimer = this.isBonusMeteorRound ? 0.25 : 0.5;
    this.turretAngle = -Math.PI / 2;
    this.barrelToggle = 1;
    this.fireCooldown = 0;
    this.missileCooldown = 1.1;
    this.teslaCooldown = 1.0;
    this.patriotCooldown = 0.6;
    this.empCooldown = 0;
    this.empMaxCooldown = ECONOMY_RULES.empCooldownSeconds || 14;
    this.hitFlash = 0;
    this.hitAngle = 0;
    this.screenShake = this.isBonusMeteorRound ? 8 : 0;
    this.gameOver = false;
    this.destroyTimer = 0;

    this.entities = [];
    this.projectiles = [];
    this.missiles = [];
    this.patriotMissiles = [];
    this.teslaArcs = [];
    this.enemyBolts = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];

    this.stats = {
      kills: 0,
      highValueKills: 0,
      shotsFired: 0,
      shotsHit: 0,
      creditsEarned: 0,
      killsByKind: createEmptyKillLedger(),
    };

    if (this.isBonusMeteorRound) {
      this.audio?.playEmp();
    }
  }

  getFireRate() {
    const lvl = this.upgrades.fireRate;
    const mult = this.hullProfile?.bonuses?.fireRateMult || 1.0;
    return (4.5 + 9.5 * (1 - Math.exp(-0.12 * lvl))) * mult;
  }

  getDamage() {
    const lvl = this.upgrades.damage;
    const { damageMult } = getPrestigeMultipliers(this.meta?.quantumCores || 0);
    const raw = 18 + lvl * 10 + Math.pow(lvl, 1.32) * 2.0;
    return Math.round(raw * damageMult);
  }

  getTurnSpeed() {
    const lvl = this.upgrades.turnSpeed;
    return 4.8 + lvl * 1.45;
  }

  getMaxShield() {
    const lvl = this.upgrades.shield;
    const shipLvl = this.meta?.shipLevel || 1;
    const permArmor =
      (this.meta?.permanentUpgrades?.chassisArmor || 0) *
      PERM_UPGRADES.chassisArmor.shieldPerRank;
    const mult = this.hullProfile?.bonuses?.shieldMult || 1.0;
    return Math.round(
      (100 +
        (shipLvl - 1) * SHIP_CHASSIS_CONFIG.shieldPerLevel +
        permArmor +
        lvl * 35) *
        mult
    );
  }

  getBulletSpeed() {
    return 620 + this.upgrades.damage * 14;
  }

  getPatriotSalvoSize() {
    const lvl = this.upgrades.patriot || 0;
    if (lvl <= 0) return 0;
    const prestigeBonus = Math.floor((this.meta?.prestigeCount || 0) / 2);
    const techBonus = (this.meta?.quantumTech?.auxPatriot || 0) * 2;
    return lvl + prestigeBonus + techBonus;
  }

  getMaxLevel(key) {
    const base =
      SHIP_CHASSIS_CONFIG.baseMaxLevels[key] ?? BASE_MAX_LEVELS[key] ?? 99;
    if (
      key === "multiGun" ||
      key === "missiles" ||
      key === "tesla" ||
      key === "patriot"
    ) {
      return base;
    }
    const shipBonus =
      Math.max(0, (this.meta?.shipLevel || 1) - 1) *
      SHIP_CHASSIS_CONFIG.tacticalCapBonusPerLevel;
    const prestigeBonus =
      (this.meta?.prestigeCount || 0) *
      SHIP_CHASSIS_CONFIG.prestigeCapBonusPerRank;
    return base + shipBonus + prestigeBonus;
  }

  isMaxed(key) {
    return (this.upgrades[key] || 0) >= this.getMaxLevel(key);
  }

  getUpgradeCost(key) {
    return getTacticalUpgradeCost(key, this.upgrades[key] || 0);
  }

  buyUpgrade(key, silent = false) {
    if (!(key in TACTICAL_UPGRADES)) {
      return false;
    }

    if (
      this.gameOver ||
      this.shipDying ||
      this.roundComplete ||
      this.roundExitPhase ||
      !(key in this.upgrades) ||
      this.isMaxed(key)
    ) {
      return false;
    }
    const cost = this.getUpgradeCost(key);
    if (this.credits < cost) return false;

    this.credits -= cost;
    this.upgrades[key] += 1;

    if (key === "shield") {
      this.shield = Math.min(
        this.getMaxShield(),
        this.shield + (TACTICAL_UPGRADES.shield.healOnBuy || 45)
      );
    }

    if (!silent) {
      this.audio?.playUpgrade();
      this._spawnFloatingText(
        this.width / 2,
        this.height / 2 - 40,
        `${TACTICAL_UPGRADES[key].title} LV ${this.upgrades[key]}`,
        "#34d399"
      );
    }
    return true;
  }

  applyCommand({ aimAngle, fire, triggerEmp }, dt) {
    if (
      this.paused ||
      this.gameOver ||
      this.shipDying ||
      this.roundComplete ||
      this.roundExitPhase
    ) {
      return;
    }

    if (typeof aimAngle === "number" && Number.isFinite(aimAngle)) {
      let diff = aimAngle - this.turretAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxStep = this.getTurnSpeed() * dt;
      if (Math.abs(diff) <= maxStep) {
        this.turretAngle = aimAngle;
      } else {
        this.turretAngle += Math.sign(diff) * maxStep;
      }
    }

    if (fire && this.fireCooldown <= 0) {
      fireMainRailgun(this);
      this.fireCooldown = 1 / this.getFireRate();
    }

    if (triggerEmp && this.empCooldown <= 0) {
      detonateEmpPulse(this, (ent, award) => killEntity(this, ent, award));
    }
  }

  _beginRoundExitSequence() {
    if (
      this.roundExitPhase ||
      this.roundComplete ||
      this.gameOver ||
      this.shipDying
    ) {
      return;
    }
    this.roundExitPhase = "PAUSE";
    this.roundExitTimer = 0;
    this.shipSpinAngle = 0;
    this.shipExitAngle = Math.random() * Math.PI * 2;
    this.shipExitSpeed = 0;
    this.shipExitOffsetX = 0;
    this.shipExitOffsetY = 0;
    this.entities = [];
    this.projectiles = [];
    this.missiles = [];
    this.patriotMissiles = [];
    this.enemyBolts = [];
  }

  _updateRoundExitSequence(dt) {
    this.roundExitTimer += dt;

    if (this.roundExitPhase === "PAUSE") {
      // ~1.0s beat after the last target clears
      if (this.roundExitTimer >= 1.0) {
        this.roundExitPhase = "DEPART";
        this.roundExitTimer = 0;
        this.shipExitSpeed = 140;
      }
      return;
    }

    if (this.roundExitPhase === "DEPART") {
      // Phase A (first 0.45s): brisk victory spin in place
      if (this.roundExitTimer < 0.45) {
        this.shipSpinAngle += dt * 18;
      } else {
        // Phase B: point nose cleanly along exit vector and boost off-screen
        this.shipSpinAngle = this.shipExitAngle - this.turretAngle;
        this.shipExitSpeed = Math.min(1450, this.shipExitSpeed + dt * 2200);
      }

      this.shipExitOffsetX +=
        Math.cos(this.shipExitAngle) * this.shipExitSpeed * dt;
      this.shipExitOffsetY +=
        Math.sin(this.shipExitAngle) * this.shipExitSpeed * dt;

      const margin = Math.max(this.width, this.height) * 0.6;
      if (Math.hypot(this.shipExitOffsetX, this.shipExitOffsetY) >= margin) {
        this.roundExitPhase = "AFTER_PAUSE";
        this.roundExitTimer = 0;
      }
      return;
    }

    if (this.roundExitPhase === "AFTER_PAUSE") {
      // ~1.0s quiet beat off-screen before opening Drydock
      if (this.roundExitTimer >= 1.0) {
        this.roundExitPhase = null;
        this._completeRound();
      }
    }
  }

  _updateShipDeathSequence(dt) {
    this.shipDeathTimer += dt;

    for (const d of this.shipDebris) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.96;
      d.vy *= 0.96;
      d.rot += d.rotSpeed * dt;
      if (this.shipDeathTimer > 0.45) {
        d.alpha = Math.max(0, d.alpha - dt * 0.85);
      }
    }

    // ~0.45s breakup + ~1.0s moment of silence before game-over modal
    if (this.shipDeathTimer >= 1.45 && !this.gameOver) {
      this.shipDying = false;
      this.gameOver = true;
      this.destroyTimer = 0;
      if (this.onGameOver) {
        this.onGameOver(this.getPostMortem());
      }
    }
  }

  step(dt) {
    if (this.paused) return;
    const clampedDt = Math.min(dt, 0.05);

    if (this.fireCooldown > 0) this.fireCooldown -= clampedDt;
    if (this.empCooldown > 0) this.empCooldown -= clampedDt;
    if (this.bonusBannerTimer > 0) {
      this.bonusBannerTimer = Math.max(0, this.bonusBannerTimer - clampedDt);
    }
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - clampedDt * 2.5);
    }
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - clampedDt * 28);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) this.combo = 1.0;
    }

    this._updateEffects(clampedDt);

    if (this.shipDying) {
      this._updateShipDeathSequence(clampedDt);
      return;
    }

    if (this.roundExitPhase) {
      this._updateRoundExitSequence(clampedDt);
      return;
    }

    if (this.gameOver || this.roundComplete) {
      if (this.gameOver) this.destroyTimer += clampedDt;
      return;
    }

    // Auto-Quartermaster Quantum Tech (buys the 4 tactical Credit upgrades)
    if (
      (this.meta?.quantumTech?.autoUpgrader || 0) > 0 &&
      this.meta?.autoBuyEnabled !== false
    ) {
      const priorityKeys = ["damage", "fireRate", "shield", "turnSpeed"];
      for (const key of priorityKeys) {
        if (!this.isMaxed(key) && this.credits >= this.getUpgradeCost(key)) {
          this.buyUpgrade(key, true);
          break;
        }
      }
    }

    // Autonomous Heat-Seeking Missile Pods
    if (this.upgrades.missiles > 0) {
      this.missileCooldown -= clampedDt;
      const hasVisibleTargets = this.entities.some(
        (e) =>
          !e.dead &&
          e.kind !== "SUPPLY_POD" &&
          e.kind !== "SALVAGE" &&
          e.x >= 0 &&
          e.x <= this.width &&
          e.y >= 0 &&
          e.y <= this.height
      );
      if (this.missileCooldown <= 0 && hasVisibleTargets) {
        launchSeekerSalvo(this);
        const cooldownMult = Math.pow(
          0.88,
          this.meta?.quantumTech?.auxMissiles || 0
        );
        this.missileCooldown = Math.max(
          0.75,
          (3.2 - this.upgrades.missiles * 0.34) * cooldownMult
        );
      }
    }

    // Autonomous Interceptor Anti-Ballistic Battery
    if ((this.upgrades.patriot || 0) > 0) {
      this.patriotCooldown -= clampedDt;
      if (this.patriotCooldown <= 0 && this.enemyBolts.length > 0) {
        launchPatriotInterceptors(this);
        this.patriotCooldown = Math.max(
          0.32,
          1.05 - this.upgrades.patriot * 0.14
        );
      }
    }

    // Autonomous Point-Defense Electric Arc Coil
    if (this.upgrades.tesla > 0) {
      this.teslaCooldown -= clampedDt;
      if (this.teslaCooldown <= 0 && this.entities.length > 0) {
        triggerTeslaArc(this, (ent, award) => killEntity(this, ent, award));
        this.teslaCooldown = Math.max(0.55, 1.55 - this.upgrades.tesla * 0.22);
      }
    }

    updateWaveSpawning(this, clampedDt);
    updateOrdnanceGuidance(this, clampedDt);
    updateEntitiesAndBolts(this, clampedDt);
    resolveProjectileCollisions(this);

    // Single-pass sweep
    this.projectiles = this.projectiles.filter((b) => !b.dead);
    this.missiles = this.missiles.filter((m) => !m.dead);
    this.patriotMissiles = this.patriotMissiles.filter((pm) => !pm.dead);
    this.enemyBolts = this.enemyBolts.filter((eb) => !eb.dead);
    this.entities = this.entities.filter((e) => !e.dead);

    // Bonus Meteor Shower completion check (same victory spin-and-launch)
    if (this.isBonusMeteorRound) {
      if (this.bonusTimer <= 0 && !this.roundComplete && !this.gameOver) {
        this._beginRoundExitSequence();
      }
      return;
    }

    // Standard Wave Clean-Field Victory Check with Mop-Up Failsafe
    const bossClearedOk = !this.isBossRound || this.bossDefeated;
    if (
      this.roundKills >= this.roundKillTarget &&
      bossClearedOk &&
      !this.roundComplete &&
      !this.gameOver
    ) {
      this.mopUpTimer += clampedDt;

      if (this.mopUpTimer >= 2.5 && this.entities.length > 0) {
        this.entities = [];
      }

      if (this.entities.length === 0) {
        this._beginRoundExitSequence();
      }
    }
  }

  _completeRound() {
    if (this.roundComplete || this.gameOver) return;
    this.roundComplete = true;
    this.enemyBolts = [];
    this.patriotMissiles = [];
    this.audio?.playLevelUp();

    const diff = this.getDifficulty();
    const baseGems = 6 + this.round * 4;
    const triageBonus = Math.round(
      (this.stats.highValueKills / Math.max(1, this.stats.kills)) * 6
    );
    const unspentCrBonus = Math.floor(this.credits / 180);
    const bossMult = this.isBossRound ? 2.0 : 1.0;
    const mutatorMult = this.mutator?.id === "PIRATE_SURGE" ? 1.25 : 1.0;
    const gemMagnetMult =
      1 +
      (this.meta?.permanentUpgrades?.gemMagnet || 0) *
        PERM_UPGRADES.gemMagnet.gemBonusPerRank;

    const gemsEarned = Math.max(
      5,
      Math.round(
        (baseGems + triageBonus + unspentCrBonus) *
          bossMult *
          mutatorMult *
          gemMagnetMult *
          diff.gemBonusMult
      )
    );

    if (this.onRoundComplete) {
      this.onRoundComplete({
        round: this.round,
        kills: this.isBonusMeteorRound
          ? this.stats.kills
          : Math.floor(this.roundKills),
        target: this.roundKillTarget,
        score: this.score,
        gemsEarned,
        pendingCores: this.getPendingQuantumCores(),
      });
    }
  }

  _damageShip(amount, angle) {
    if (
      this.gameOver ||
      this.shipDying ||
      this.roundComplete ||
      this.roundExitPhase ||
      this.isBonusMeteorRound
    ) {
      return;
    }
    this.shield = Math.max(0, this.shield - amount);
    this.hitFlash = 1;
    this.hitAngle = angle;
    this.screenShake = Math.min(16, 6 + amount * 0.25);
    this.combo = 1.0;
    this.comboTimer = 0;

    if (this.shield <= 0) {
      this.shipDying = true;
      this.shipDeathTimer = 0;
      const cx = this.width / 2;
      const cy = this.height / 2;
      this.audio?.playExplosion(true);
      this._spawnParticles(cx, cy, "#f43f5e", 42);
      this._spawnParticles(cx, cy, "#fbbf24", 28);
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 12,
        maxRadius: Math.min(this.width, this.height) * 0.45,
        alpha: 1,
        color: "#f43f5e",
      });

      // Hull breakup shards
      const shardCount = 8;
      this.shipDebris = Array.from({ length: shardCount }, (_, i) => {
        const ang =
          (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const spd = 75 + Math.random() * 145;
        return {
          x: cx + Math.cos(ang) * 4,
          y: cy + Math.sin(ang) * 4,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          rot: ang,
          rotSpeed: (Math.random() - 0.5) * 10,
          size: 7 + Math.random() * 5,
          color: i % 2 === 0 ? "#22d3ee" : "#f43f5e",
          alpha: 1,
        };
      });
    }
  }

  _spawnParticles(x, y, color, count) {
    if (this.particles.length > 260) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 180;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 1.5 + Math.random() * 2.5,
        color,
      });
    }
  }

  _spawnFloatingText(x, y, text, color) {
    if (this.floatingTexts.length > 14) this.floatingTexts.shift();
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.9,
    });
  }

  _updateEffects(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.95;
      p.vy *= 0.95;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 26 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);

    for (const sw of this.shockwaves) {
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 8);
      sw.alpha -= dt * 2.1;
    }
    this.shockwaves = this.shockwaves.filter((sw) => sw.alpha > 0);

    for (const arc of this.teslaArcs) {
      arc.life -= dt;
    }
    this.teslaArcs = this.teslaArcs.filter((arc) => arc.life > 0);

    for (const ent of this.entities) {
      if (ent.flash > 0) ent.flash = Math.max(0, ent.flash - dt * 6);
    }
  }

  getSensorSnapshot() {
    const inset = 16;
    const visibleThreats = this.entities.filter(
      (e) =>
        !e.dead &&
        e.kind !== "SUPPLY_POD" &&
        e.kind !== "SALVAGE" &&
        e.x >= inset &&
        e.x <= this.width - inset &&
        e.y >= inset &&
        e.y <= this.height - inset
    );

    const inboundMap = new Map();
    for (const m of this.missiles) {
      if (m.dead || !m.targetId) continue;
      const prev = inboundMap.get(m.targetId) || { count: 0, damage: 0 };
      prev.count += 1;
      prev.damage += m.damage;
      inboundMap.set(m.targetId, prev);
    }

    return Object.freeze({
      width: this.width,
      height: this.height,
      cx: this.width / 2,
      cy: this.height / 2,
      arenaRadius: Math.min(this.width, this.height) * 0.5,
      turretAngle: this.turretAngle,
      bulletSpeed: this.getBulletSpeed(),
      shieldRatio: this.shield / Math.max(1, this.getMaxShield()),
      empReady: this.empCooldown <= 0,
      gameOver: this.gameOver || this.shipDying,
      threats: Object.freeze(
        visibleThreats.map((e) => {
          const inbound = inboundMap.get(e.id) || { count: 0, damage: 0 };
          return Object.freeze({
            id: e.id,
            kind: e.kind,
            label: e.label,
            points: e.points,
            x: e.x,
            y: e.y,
            vx: e.vx,
            vy: e.vy,
            radius: e.radius,
            hp: e.hp,
            inboundMissiles: inbound.count,
            inboundMissileDamage: inbound.damage,
          });
        })
      ),
    });
  }

  getHudState() {
    const roundPct = this.isBonusMeteorRound
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round((this.bonusTimer / this.bonusDuration) * 100)
          )
        )
      : Math.min(
          100,
          Math.round(
            (this.roundKills / Math.max(1, this.roundKillTarget)) * 100
          )
        );
    const gunLabels = ["ALT-1", "TWIN-2", "QUAD-4", "PENTA-5"];
    const patriotSalvo = this.getPatriotSalvoSize();
    const totalPods =
      Math.min(this.upgrades.missiles, 4) +
      (this.meta?.quantumTech?.auxMissiles || 0);
    const teslaTargets =
      this.upgrades.tesla + (this.meta?.quantumTech?.teslaChain || 0) * 2;

    return {
      score: this.score,
      credits: this.credits,
      combo: this.combo,
      shield: Math.round(this.shield),
      maxShield: this.getMaxShield(),
      round: this.round,
      isBonusMeteorRound: this.isBonusMeteorRound,
      bonusTimer: Math.max(0, +this.bonusTimer.toFixed(1)),
      roundKills: this.isBonusMeteorRound
        ? this.stats.kills
        : Math.min(this.roundKillTarget, Math.floor(this.roundKills)),
      roundKillTarget: this.roundKillTarget,
      roundPct,
      mutator: this.mutator,
      pendingCores: this.getPendingQuantumCores(),
      killsByKind: { ...this.lifetimeKillsByKind },
      empReady: this.empCooldown <= 0,
      empCooldown: Math.max(0, +this.empCooldown.toFixed(1)),
      gameOver: this.gameOver,
      roundComplete: this.roundComplete,
      upgrades: {
        fireRate: {
          level: this.upgrades.fireRate,
          maxLevel: this.getMaxLevel("fireRate"),
          maxed: this.isMaxed("fireRate"),
          cost: this.getUpgradeCost("fireRate"),
          stat: `${this.getFireRate().toFixed(1)}/s`,
        },
        damage: {
          level: this.upgrades.damage,
          maxLevel: this.getMaxLevel("damage"),
          maxed: this.isMaxed("damage"),
          cost: this.getUpgradeCost("damage"),
          stat: `${this.getDamage()} DMG`,
        },
        turnSpeed: {
          level: this.upgrades.turnSpeed,
          maxLevel: this.getMaxLevel("turnSpeed"),
          maxed: this.isMaxed("turnSpeed"),
          cost: this.getUpgradeCost("turnSpeed"),
          stat: `${this.getTurnSpeed().toFixed(1)} r/s`,
        },
        shield: {
          level: this.upgrades.shield,
          maxLevel: this.getMaxLevel("shield"),
          maxed: this.isMaxed("shield"),
          cost: this.getUpgradeCost("shield"),
          stat: `${this.getMaxShield()} MAX`,
        },
        multiGun: {
          level: this.upgrades.multiGun,
          maxLevel: this.getMaxLevel("multiGun"),
          maxed: this.isMaxed("multiGun"),
          stat: gunLabels[this.upgrades.multiGun],
        },
        missiles: {
          level: this.upgrades.missiles,
          maxLevel: this.getMaxLevel("missiles"),
          maxed: this.isMaxed("missiles"),
          stat: this.upgrades.missiles === 0 ? "OFFLINE" : `${totalPods} PODS`,
        },
        tesla: {
          level: this.upgrades.tesla,
          maxLevel: this.getMaxLevel("tesla"),
          maxed: this.isMaxed("tesla"),
          stat: this.upgrades.tesla === 0 ? "OFFLINE" : `${teslaTargets}x ARC`,
        },
        patriot: {
          level: this.upgrades.patriot || 0,
          maxLevel: this.getMaxLevel("patriot"),
          maxed: this.isMaxed("patriot"),
          stat:
            (this.upgrades.patriot || 0) === 0
              ? "OFFLINE"
              : `${patriotSalvo} INT`,
        },
      },
    };
  }

  getPostMortem() {
    const accuracy =
      this.stats.shotsFired > 0
        ? Math.round((this.stats.shotsHit / this.stats.shotsFired) * 100)
        : 0;
    const triageRatio =
      this.stats.kills > 0
        ? Math.round((this.stats.highValueKills / this.stats.kills) * 100)
        : 0;
    return {
      score: this.score,
      round: this.round,
      kills: this.stats.kills,
      highValueKills: this.stats.highValueKills,
      triageRatio,
      accuracy,
      creditsEarned: this.stats.creditsEarned,
      pendingCores: this.getPendingQuantumCores(),
    };
  }
}
