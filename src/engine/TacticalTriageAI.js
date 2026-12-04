export class TacticalTriageAI {
  constructor() {
    this.policy = "BALANCED"; // BALANCED | GREEDY | SURVIVAL
    this.lockedTarget = null;
    this.decisionTimer = 0;
    this.currentCommand = {
      aimAngle: -Math.PI / 2,
      fire: false,
      triggerEmp: false,
    };
  }

  setPolicy(policy) {
    this.policy = policy;
  }

  think(snapshot, dt) {
    if (snapshot.gameOver) {
      this.lockedTarget = null;
      return { aimAngle: snapshot.turretAngle, fire: false, triggerEmp: false };
    }

    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      this.decisionTimer = 1 / 30; // 30Hz tactical evaluation loop
      this._evaluate(snapshot);
    }

    return this.currentCommand;
  }

  _evaluate(snap) {
    const { cx, cy, threats, bulletSpeed, turretAngle, empReady, shieldRatio } =
      snap;
    if (!threats.length) {
      this.lockedTarget = null;
      this.currentCommand = {
        aimAngle: turretAngle,
        fire: false,
        triggerEmp: false,
      };
      return;
    }

    let bestTarget = null;
    let bestUtility = -Infinity;
    let closeThreats = 0;

    for (const t of threats) {
      const dx = t.x - cx;
      const dy = t.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = Math.hypot(t.vx, t.vy) || 1;
      const closingSpeed = -(dx * t.vx + dy * t.vy) / dist;
      const tti = closingSpeed > 5 ? dist / closingSpeed : 99;

      if (dist < 145 && t.kind !== "SALVAGE") {
        closeThreats += 1;
      }

      // Utility weights per active AI policy
      let valueWeight = t.points;
      let urgencyWeight = closingSpeed > 5 ? 1600 / Math.max(1.2, tti) : 40;

      if (this.policy === "GREEDY") {
        valueWeight *= t.kind === "SALVAGE" ? 3.2 : 1.7;
        urgencyWeight *= 0.65;
      } else if (this.policy === "SURVIVAL") {
        valueWeight *= 0.55;
        urgencyWeight *= 2.1;
      }

      // Bonus if shooting an EMP Mine will chain-detonate neighbors
      let chainBonus = 0;
      if (t.kind === "MINE") {
        for (const other of threats) {
          if (
            other.id !== t.id &&
            Math.hypot(other.x - t.x, other.y - t.y) < 115
          ) {
            chainBonus += 140;
          }
        }
      }

      const utility = valueWeight + urgencyWeight + chainBonus - dist * 0.28;
      if (utility > bestUtility) {
        bestUtility = utility;
        bestTarget = t;
      }
    }

    this.lockedTarget = bestTarget
      ? {
          id: bestTarget.id,
          label: bestTarget.label,
          points: bestTarget.points,
        }
      : null;

    const aimAngle = bestTarget
      ? this._interceptAngle(cx, cy, bestTarget, bulletSpeed)
      : turretAngle;

    let angleError = aimAngle - turretAngle;
    while (angleError > Math.PI) angleError -= Math.PI * 2;
    while (angleError < -Math.PI) angleError += Math.PI * 2;

    const triggerEmp =
      empReady &&
      (closeThreats >= 3 || (shieldRatio < 0.35 && closeThreats >= 2));

    this.currentCommand = {
      aimAngle,
      fire: Boolean(bestTarget) && Math.abs(angleError) < 0.24,
      triggerEmp,
    };
  }

  _interceptAngle(cx, cy, target, bulletSpeed) {
    const rx = target.x - cx;
    const ry = target.y - cy;
    const vx = target.vx;
    const vy = target.vy;

    const a = vx * vx + vy * vy - bulletSpeed * bulletSpeed;
    const b = 2 * (rx * vx + ry * vy);
    const c = rx * rx + ry * ry;

    let t = 0;
    if (Math.abs(a) < 1e-4) {
      t = b !== 0 ? -c / b : 0;
    } else {
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const sqrtD = Math.sqrt(disc);
        const t1 = (-b - sqrtD) / (2 * a);
        const t2 = (-b + sqrtD) / (2 * a);
        t = t1 > 0 && t2 > 0 ? Math.min(t1, t2) : Math.max(t1, t2);
      }
    }

    if (!Number.isFinite(t) || t <= 0 || t > 2.5) {
      return Math.atan2(ry, rx);
    }

    return Math.atan2(ry + vy * t, rx + vx * t);
  }
}
