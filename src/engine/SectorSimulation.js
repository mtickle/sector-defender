import {
  HULL_PROFILES,
  loadMeta,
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

export class SectorSimulation {
  constructor(audio, meta = loadMeta()) {
    this.audio = audio;
    this.meta = meta;
    this.width = 800;
    this.height = 800;
    this.nextId = 1;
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
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
  }

  getDifficulty() {
    return getDifficultyTuning(this.meta?.difficulty ?? 5);
  }

  getPendingQuantumCores() {
    const fromCr = Math.floor(Math.pow(this.runCreditsEarned / 140, 0.78));
    const fromRounds = Math.max(
      0,
      (this.round - 1) * 2 + (this.roundComplete ? 2 : 0)
    );
    return fromCr + fromRounds;
  }

  getLifetimeKillsSnapshot() {
    return { ...this.lifetimeKillsByKind };
  }

  startRound(roundNumber = 1, meta = this.meta, preserveLoadout = true) {
    this.meta = meta;
    this.round = roundNumber;
    this.isBossRound = roundNumber % 5 === 0;
    this.bossSpawned = false;
    this.bossDefeated = false;

    const diff = this.getDifficulty();
    const quotaScale = 1 + Math.max(0, diff.level - 5) * 0.08;
    const baseTarget = this.isBossRound
      ? 12 + roundNumber * 4
      : 15 +
        (roundNumber - 1) * 8 +
        Math.floor(Math.pow(roundNumber - 1, 1.4) * 4);

    this.roundKillTarget = Math.round(baseTarget * quotaScale);
    this.roundKills = 0;
    this.roundComplete = false;
    this.spawningHalted = false;
    this.mopUpTimer = 0;
    this.victoryDelayTimer = 0;

    const hull =
      HULL_PROFILES[meta?.selectedHull || "VANGUARD"] || HULL_PROFILES.VANGUARD;
    const shipLvl = meta?.shipLevel || 1;
    const perm = meta?.permanentUpgrades || {};

    this.hullProfile = hull;
    this.mutator = rollRoundMutator(roundNumber);

    if (!preserveLoadout || !this.upgrades) {
      this.score = 0;
      this.runCreditsEarned = 0;
      this.credits = (shipLvl - 1) * 35 + (perm.startingCr || 0) * 50;
      this.upgrades = {
        fireRate: Math.floor((shipLvl - 1) / 3),
        damage: Math.floor((shipLvl - 1) / 2),
        turnSpeed: Math.floor((shipLvl - 1) / 3),
        shield: 0,
        multiGun: hull.bonuses.multiGun,
        missiles: hull.bonuses.missiles,
        tesla: hull.bonuses.tesla,
        patriot: hull.bonuses.patriot || 0,
      };
      this.shield = this.getMaxShield();
    } else {
      if (typeof this.upgrades.patriot !== "number") {
        this.upgrades.patriot = hull.bonuses.patriot || 0;
      }
      const repair = this.gameOver
        ? this.getMaxShield()
        : Math.round(this.getMaxShield() * 0.35);
      this.shield = Math.min(
        this.getMaxShield(),
        Math.max(this.shield, 0) + repair
      );
    }

    this.combo = 1.0;
    this.comboTimer = 0;
    this.spawnTimer = 0.5;
    this.turretAngle = -Math.PI / 2;
    this.barrelToggle = 1;
    this.fireCooldown = 0;
    this.missileCooldown = 1.2;
    this.teslaCooldown = 1.0;
    this.patriotCooldown = 0.6;
    this.empCooldown = 0;
    this.empMaxCooldown = 14;
    this.hitFlash = 0;
    this.hitAngle = 0;
    this.screenShake = 0;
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
  }

  getFireRate() {
    const lvl = this.upgrades.fireRate;
    const mult = this.hullProfile?.bonuses?.fireRateMult || 1.0;
    return (4.5 + 9.5 * (1 - Math.exp(-0.12 * lvl))) * mult;
  }

  getDamage() {
    const lvl = this.upgrades.damage;
    const { damageMult } = getPrestigeMultipliers(this.meta?.quantumCores || 0);
    const raw = 24 + lvl * 11 + Math.pow(lvl, 1.35) * 2.2;
    return Math.round(raw * damageMult);
  }

  getTurnSpeed() {
    const lvl = this.upgrades.turnSpeed;
    return 4.8 + lvl * 1.45;
  }

  getMaxShield() {
    const lvl = this.upgrades.shield;
    const shipLvl = this.meta?.shipLevel || 1;
    const permArmor = (this.meta?.permanentUpgrades?.chassisArmor || 0) * 25;
    const mult = this.hullProfile?.bonuses?.shieldMult || 1.0;
    return Math.round((100 + (shipLvl - 1) * 20 + permArmor + lvl * 35) * mult);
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
    const base = BASE_MAX_LEVELS[key] ?? 99;
    if (
      key === "multiGun" ||
      key === "missiles" ||
      key === "tesla" ||
      key === "patriot"
    ) {
      return base;
    }
    const shipBonus = Math.max(0, (this.meta?.shipLevel || 1) - 1) * 2;
    const prestigeBonus = (this.meta?.prestigeCount || 0) * 3;
    return base + shipBonus + prestigeBonus;
  }

  isMaxed(key) {
    return (this.upgrades[key] || 0) >= this.getMaxLevel(key);
  }

  getUpgradeCost(key) {
    const base = {
      fireRate: 60,
      damage: 65,
      turnSpeed: 50,
      shield: 55,
      multiGun: 180,
      missiles: 160,
      tesla: 150,
      patriot: 170,
    }[key];
    const mult =
      key === "multiGun" ||
      key === "missiles" ||
      key === "tesla" ||
      key === "patriot"
        ? 1.85
        : 1.44;
    const lvl = this.upgrades[key] || 0;
    return Math.round(base * Math.pow(mult, lvl));
  }
  buyUpgrade(key, silent = false) {
    if (
      this.gameOver ||
      this.roundComplete ||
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
      this.shield = Math.min(this.getMaxShield(), this.shield + 45);
    }
    if (key === "missiles" && this.upgrades.missiles === 1) {
      this.missileCooldown = 0.2;
    }
    if (key === "tesla" && this.upgrades.tesla === 1) {
      this.teslaCooldown = 0.2;
    }
    if (key === "patriot" && this.upgrades.patriot === 1) {
      this.patriotCooldown = 0.15;
    }

    if (!silent) {
      this.audio?.playUpgrade();
      this._spawnFloatingText(
        this.width / 2,
        this.height / 2 - 40,
        `${key.toUpperCase()} LV ${this.upgrades[key]}`,
        "#34d399"
      );
    }
    return true;
  }

  applyCommand({ aimAngle, fire, triggerEmp }, dt) {
    if (this.gameOver || this.roundComplete) return;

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

  step(dt) {
    const clampedDt = Math.min(dt, 0.05);

    if (this.fireCooldown > 0) this.fireCooldown -= clampedDt;
    if (this.empCooldown > 0) this.empCooldown -= clampedDt;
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

    if (this.gameOver || this.roundComplete) {
      if (this.gameOver) this.destroyTimer += clampedDt;
      return;
    }

    // Auto-Quartermaster Quantum Tech
    if (
      (this.meta?.quantumTech?.autoUpgrader || 0) > 0 &&
      this.meta?.autoBuyEnabled !== false
    ) {
      const priorityKeys = [
        "multiGun",
        "missiles",
        "patriot",
        "tesla",
        "damage",
        "fireRate",
        "shield",
        "turnSpeed",
      ];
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
          0.65,
          (3.1 - this.upgrades.missiles * 0.35) * cooldownMult
        );
      }
    }

    // Autonomous Patriot Anti-Ballistic Battery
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

    // Autonomous Point-Defense Tesla Coil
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

    // Clean-Field Victory Check with Mop-Up Failsafe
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
        this.victoryDelayTimer += clampedDt;
        if (this.victoryDelayTimer >= 0.55) {
          this._completeRound();
        }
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
      1 + (this.meta?.permanentUpgrades?.gemMagnet || 0) * 0.1;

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
        kills: Math.floor(this.roundKills),
        target: this.roundKillTarget,
        score: this.score,
        gemsEarned,
        pendingCores: this.getPendingQuantumCores(),
      });
    }
  }

  _damageShip(amount, angle) {
    if (this.gameOver || this.roundComplete) return;
    this.shield = Math.max(0, this.shield - amount);
    this.hitFlash = 1;
    this.hitAngle = angle;
    this.screenShake = Math.min(16, 6 + amount * 0.25);
    this.combo = 1.0;
    this.comboTimer = 0;

    if (this.shield <= 0) {
      this.gameOver = true;
      this.destroyTimer = 0;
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
      if (this.onGameOver) this.onGameOver(this.getPostMortem());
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
      gameOver: this.gameOver,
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
    const roundPct = Math.min(
      100,
      Math.round((this.roundKills / Math.max(1, this.roundKillTarget)) * 100)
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
      roundKills: Math.min(this.roundKillTarget, Math.floor(this.roundKills)),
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
          cost: this.getUpgradeCost("multiGun"),
          stat: gunLabels[this.upgrades.multiGun],
        },
        missiles: {
          level: this.upgrades.missiles,
          maxLevel: this.getMaxLevel("missiles"),
          maxed: this.isMaxed("missiles"),
          cost: this.getUpgradeCost("missiles"),
          stat: this.upgrades.missiles === 0 ? "OFFLINE" : `${totalPods} PODS`,
        },
        tesla: {
          level: this.upgrades.tesla,
          maxLevel: this.getMaxLevel("tesla"),
          maxed: this.isMaxed("tesla"),
          cost: this.getUpgradeCost("tesla"),
          stat: this.upgrades.tesla === 0 ? "OFFLINE" : `${teslaTargets}x ARC`,
        },
        patriot: {
          level: this.upgrades.patriot || 0,
          maxLevel: this.getMaxLevel("patriot"),
          maxed: this.isMaxed("patriot"),
          cost: this.getUpgradeCost("patriot"),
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
