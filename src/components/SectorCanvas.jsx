import { useEffect, useRef } from "react";

const STARFIELD = Array.from({ length: 34 }, (_, i) => ({
  nx: ((i * 73) % 100) / 100,
  ny: ((i * 137) % 100) / 100,
  size: i % 5 === 0 ? 1.6 : 1.0,
  alpha: 0.14 + (i % 4) * 0.08,
}));

export function SectorCanvas({ simRef, aiRef, aiEnabled = true }) {
  const canvasRef = useRef(null);
  const activeTargetIdRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const syncBounds = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(200, Math.floor(rect.height));

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      simRef.current?.setBounds(width, height);
    };

    syncBounds();
    const observer = new ResizeObserver(syncBounds);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      const ai = aiRef.current;

      if (
        sim &&
        !sim.gameOver &&
        !sim.shipDying &&
        !sim.roundComplete &&
        !sim.roundExitPhase
      ) {
        if (aiEnabled && ai) {
          const snapshot = sim.getSensorSnapshot();
          const cmd = ai.think(snapshot, dt);
          activeTargetIdRef.current = ai.lockedTarget?.id ?? null;
          sim.applyCommand(cmd, dt);
        } else {
          activeTargetIdRef.current = null;
        }
      } else {
        activeTargetIdRef.current = null;
      }

      if (sim) {
        sim.step(dt);
        renderArena(ctx, sim, activeTargetIdRef.current);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [aiEnabled]);

  const handlePointerDown = (e) => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // Scale pointer coordinates into exact simulation coordinates
    const x = ((e.clientX - rect.left) / rect.width) * sim.width;
    const y = ((e.clientY - rect.top) / rect.height) * sim.height;

    if (sim.collectSupplyPodAt(x, y) || sim.collectSalvageAt(x, y)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      className="block h-full w-full touch-manipulation select-none cursor-pointer"
    />
  );
}

function drawPlayerShipAndShield(ctx, sim, { cx, cy, scale, isRedAlert }) {
  const rawShieldRatio = Math.max(
    0,
    sim.shield / Math.max(1, sim.getMaxShield())
  );
  // Meteor Shower is non-lethal: render shield ring as all-or-none
  const shieldRatio = isRedAlert
    ? rawShieldRatio > 0
      ? 1
      : 0
    : rawShieldRatio;
  const shipRadius = 17 * scale;
  const shipX = cx + (sim.roundExitOffsetX || 0);
  const shipY = cy + (sim.roundExitOffsetY || 0);
  const isDeparting = sim.roundExitPhase === "DEPART";

  if (!sim.roundExitPhase && shieldRatio > 0) {
    ctx.strokeStyle =
      sim.hitFlash > 0.1
        ? "#f43f5e"
        : !isRedAlert && rawShieldRatio < 0.3
        ? "rgba(244, 63, 94, 0.7)"
        : isRedAlert
        ? "rgba(252, 165, 165, 0.65)"
        : "rgba(34, 211, 238, 0.5)";
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(
      shipX,
      shipY,
      shipRadius,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * shieldRatio
    );
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.rotate(sim.turretAngle + (sim.shipSpinAngle || 0));

  if (isDeparting) {
    ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
    ctx.beginPath();
    ctx.moveTo(-6 * scale, 0);
    ctx.lineTo(-22 * scale, -5.5 * scale);
    ctx.lineTo(-22 * scale, 5.5 * scale);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = isRedAlert ? "#fca5a5" : "#22d3ee";
  ctx.shadowColor = isRedAlert ? "#ef4444" : "#22d3ee";
  ctx.shadowBlur = 8;
  ctx.lineWidth = 1.6 * scale;
  ctx.beginPath();
  ctx.moveTo(12 * scale, 0);
  ctx.lineTo(-8 * scale, -7.5 * scale);
  ctx.lineTo(-4.5 * scale, 0);
  ctx.lineTo(-8 * scale, 7.5 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#a5f3fc";
  ctx.beginPath();
  ctx.arc(2 * scale, 0, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.shadowBlur = 0;
}

function renderArena(ctx, sim, lockedTargetId) {
  if (!sim || !sim.width || !sim.height) return;

  const w = sim.width;
  const h = sim.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = Math.max(0.6, Math.min(1.0, Math.min(w, h) / 640));
  const maxR = Math.min(w, h) * 0.47;
  const nowSec = performance.now() * 0.001;
  const isRedAlert = Boolean(sim.isBonusMeteorRound);

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Subtle radial backdrop glow (switches to deep crimson during Red Alert Meteor Shower)
  const bgGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR * 1.15);
  if (isRedAlert) {
    bgGrad.addColorStop(0, "rgba(185, 28, 28, 0.28)");
    bgGrad.addColorStop(0.65, "rgba(42, 6, 12, 0.94)");
    bgGrad.addColorStop(1, "rgba(24, 3, 7, 1)");
  } else {
    bgGrad.addColorStop(0, "rgba(14, 116, 144, 0.12)");
    bgGrad.addColorStop(0.65, "rgba(2, 6, 23, 0.92)");
    bgGrad.addColorStop(1, "rgba(2, 6, 23, 1)");
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Screen shake
  if (sim.screenShake > 0.2) {
    const sx = (Math.random() - 0.5) * sim.screenShake * scale;
    const sy = (Math.random() - 0.5) * sim.screenShake * scale;
    ctx.translate(sx, sy);
  }

  // Twinkling starfield dust
  for (const s of STARFIELD) {
    const twinkle = 0.7 + 0.3 * Math.sin(nowSec * 2.2 + s.nx * 19);
    ctx.fillStyle = isRedAlert
      ? `rgba(254, 202, 202, ${s.alpha * twinkle})`
      : `rgba(186, 230, 253, ${s.alpha * twinkle})`;
    ctx.fillRect(s.nx * w, s.ny * h, s.size, s.size);
  }

  // Radar rings & crosshairs (Red Alert turns rings crimson)
  ctx.strokeStyle = isRedAlert
    ? "rgba(248, 113, 113, 0.34)"
    : "rgba(34, 211, 238, 0.11)";
  ctx.lineWidth = isRedAlert ? 1.25 : 1;
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (maxR * i) / 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, h);
  ctx.moveTo(0, cy);
  ctx.lineTo(w, cy);
  ctx.stroke();

  // Shockwaves
  for (const sw of sim.shockwaves) {
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Tesla arcs with forked glow
  for (const arc of sim.teslaArcs) {
    ctx.strokeStyle = "#a5f3fc";
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.moveTo(arc.x1, arc.y1);
    const midX = (arc.x1 + arc.x2) / 2 + (Math.random() - 0.5) * 14 * scale;
    const midY = (arc.y1 + arc.y2) / 2 + (Math.random() - 0.5) * 14 * scale;
    ctx.lineTo(midX, midY);
    ctx.lineTo(arc.x2, arc.y2);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  // Player railgun bolts with glowing core
  for (const b of sim.projectiles) {
    const ang = Math.atan2(b.vy, b.vx);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(ang);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-5 * scale, -1.4 * scale, 10 * scale, 2.8 * scale);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(-2 * scale, -0.7 * scale, 6 * scale, 1.4 * scale);
    ctx.restore();
  }

  // Two-stage Heat-seeking missiles (cruise vs terminal booster flare)
  for (const m of sim.missiles) {
    const ang = Math.atan2(m.vy, m.vx);
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(ang);

    if (m.boosting) {
      ctx.fillStyle = "rgba(249, 115, 22, 0.85)";
      ctx.beginPath();
      ctx.moveTo(-4 * scale, 0);
      ctx.lineTo(-15 * scale, -3.4 * scale);
      ctx.lineTo(-15 * scale, 3.4 * scale);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.moveTo(-4 * scale, 0);
      ctx.lineTo(-9 * scale, -1.5 * scale);
      ctx.lineTo(-9 * scale, 1.5 * scale);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(251, 191, 36, 0.45)";
      ctx.beginPath();
      ctx.moveTo(-4 * scale, 0);
      ctx.lineTo(-8.5 * scale, -1.8 * scale);
      ctx.lineTo(-8.5 * scale, 1.8 * scale);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = m.boosting ? "#ffffff" : "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(5.8 * scale, 0);
    ctx.lineTo(-4 * scale, -2.5 * scale);
    ctx.lineTo(-2.5 * scale, 0);
    ctx.lineTo(-4 * scale, 2.5 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Patriot anti-ballistic interceptors
  for (const pm of sim.patriotMissiles || []) {
    const ang = Math.atan2(pm.vy, pm.vx);
    ctx.save();
    ctx.translate(pm.x, pm.y);
    ctx.rotate(ang);
    ctx.fillStyle = "#e0f2fe";
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(5.5 * scale, 0);
    ctx.lineTo(-4 * scale, -2 * scale);
    ctx.lineTo(-2.5 * scale, 0);
    ctx.lineTo(-4 * scale, 2 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.shadowBlur = 0;

  // Enemy plasma bolts with hot core
  for (const eb of sim.enemyBolts) {
    ctx.fillStyle = "rgba(244, 63, 94, 0.35)";
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffe4e6";
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, 2.1 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Threats, Supply Pods, Salvage & Target-Lock Brackets
  for (const ent of sim.entities) {
    ctx.save();
    ctx.translate(ent.x, ent.y);

    // Tappable Drift Supply Pod (pulsing beacon + "TAP" tag)
    if (ent.kind === "SUPPLY_POD") {
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 6.5 + ent.id);
      ctx.strokeStyle = ent.color;
      ctx.globalAlpha = 0.35 + pulse * 0.45;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, ent.radius + (4 + pulse * 6) * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.rotate(ent.rot);
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeStyle = ent.color;
      ctx.lineWidth = 2 * scale;
      const r = ent.radius * 0.82;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ent.color;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.font = `800 ${Math.max(
        8,
        Math.round(9 * scale)
      )}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.fillStyle = ent.color;
      ctx.fillText("TAP", ent.x, ent.y - ent.radius - 6 * scale);
      continue;
    }

    // Tactical corner brackets on active AI target
    if (ent.id === lockedTargetId) {
      const r = ent.radius + 5 * scale;
      const bLen = 4.5 * scale;
      ctx.strokeStyle = isRedAlert
        ? "rgba(254, 202, 202, 0.9)"
        : "rgba(103, 232, 249, 0.9)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r, -r + bLen);
      ctx.lineTo(-r, -r);
      ctx.lineTo(-r + bLen, -r);
      ctx.moveTo(r - bLen, -r);
      ctx.lineTo(r, -r);
      ctx.lineTo(r, -r + bLen);
      ctx.moveTo(r, r - bLen);
      ctx.lineTo(r, r);
      ctx.lineTo(r - bLen, r);
      ctx.moveTo(-r + bLen, r);
      ctx.lineTo(-r, r);
      ctx.lineTo(-r, r - bLen);
      ctx.stroke();
    }

    // Ablative armor halo on armored targets
    if (ent.armored) {
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 1.2 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, ent.radius + 2.5 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    const heading =
      ent.kind === "PIRATE" || ent.kind === "COMET" || ent.kind === "DART"
        ? Math.hypot(ent.vx || 0, ent.vy || 0) > 1
          ? Math.atan2(ent.vy, ent.vx)
          : ent.rot
        : ent.rot;

    ctx.rotate(heading);
    ctx.strokeStyle = ent.flash > 0.2 ? "#ffffff" : ent.color;
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    ctx.lineWidth = (ent.kind === "DREADNOUGHT" ? 2.2 : 1.5) * scale;

    if (ent.kind === "ASTEROID" && ent.shapeOffsets) {
      const pts = ent.shapeOffsets.length;
      ctx.beginPath();
      for (let i = 0; i < pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const rad = ent.radius * ent.shapeOffsets[i];
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (ent.kind === "COMET") {
      // Coma / tail streak behind the diamond core
      ctx.fillStyle = ent.color;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-ent.radius * 1.65, -ent.radius * 0.28);
      ctx.lineTo(-ent.radius * 1.65, ent.radius * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Elongated diamond core aligned with flight heading
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.beginPath();
      ctx.moveTo(ent.radius * 1.2, 0);
      ctx.lineTo(0, -ent.radius * 0.55);
      ctx.lineTo(-ent.radius * 0.95, 0);
      ctx.lineTo(0, ent.radius * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (ent.kind === "PIRATE" || ent.kind === "DART") {
      ctx.fillStyle = ent.color;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(-ent.radius * 0.5, 0);
      ctx.lineTo(-ent.radius * 1.45, -ent.radius * 0.35);
      ctx.lineTo(-ent.radius * 1.45, ent.radius * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.beginPath();
      ctx.moveTo(ent.radius, 0);
      ctx.lineTo(-ent.radius * 0.75, -ent.radius * 0.65);
      ctx.lineTo(-ent.radius * 0.4, 0);
      ctx.lineTo(-ent.radius * 0.75, ent.radius * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (ent.kind === "SALVAGE") {
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 6.5 + ent.id);
      ctx.strokeStyle = ent.color;
      ctx.globalAlpha = 0.35 + pulse * 0.45;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, ent.radius + (4 + pulse * 6) * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const s = ent.radius * 0.68;
      ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.strokeRect(-s, -s, s * 2, s * 2);
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(0, 0, ent.radius * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.font = `800 ${Math.max(
        8,
        Math.round(9 * scale)
      )}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.fillStyle = ent.color;
      ctx.fillText("TAP", ent.x, ent.y - ent.radius - 6 * scale);
      continue;
    } else if (ent.kind === "MINE") {
      ctx.beginPath();
      ctx.arc(0, 0, ent.radius * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(
          Math.cos(a) * ent.radius * 0.75,
          Math.sin(a) * ent.radius * 0.75
        );
        ctx.lineTo(
          Math.cos(a) * ent.radius * 1.08,
          Math.sin(a) * ent.radius * 1.08
        );
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, ent.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // HP bar for damaged multi-hit targets
    if (ent.hp < ent.maxHp && ent.maxHp > 35) {
      const bw = ent.radius * 1.6;
      const pct = Math.max(0, ent.hp / ent.maxHp);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(ent.x - bw / 2, ent.y - ent.radius - 7 * scale, bw, 2.5);
      ctx.fillStyle = ent.color;
      ctx.fillRect(
        ent.x - bw / 2,
        ent.y - ent.radius - 7 * scale,
        bw * pct,
        2.5
      );
    }
  }

  // Particles
  for (const p of sim.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Hull breakup shards during ship destruction
  if (sim.shipDying && Array.isArray(sim.shipDebris)) {
    for (const d of sim.shipDebris) {
      if (d.alpha <= 0) continue;
      ctx.save();
      ctx.globalAlpha = d.alpha;
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1.6 * scale;
      const s = d.size * scale;
      ctx.beginPath();
      ctx.moveTo(s, 0);
      ctx.lineTo(-s * 0.7, -s * 0.55);
      ctx.lineTo(-s * 0.4, s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // Player Shield Ring & Turret Ship (hidden while breaking apart or after game over)
  if (!sim.gameOver && !sim.shipDying) {
    drawPlayerShipAndShield(ctx, sim, { cx, cy, scale, isRedAlert });
  }

  // Red Alert "METEOR SHOWER!" Warning Dialog Overlay
  if (isRedAlert && sim.bonusBannerTimer > 0) {
    const boxW = Math.min(w * 0.84, 290);
    const boxH = 54 * scale;
    ctx.save();
    ctx.fillStyle = "rgba(69, 10, 10, 0.92)";
    ctx.strokeStyle = "rgba(248, 113, 113, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - boxW / 2, cy - 86 * scale, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = `900 ${Math.max(
      13,
      Math.round(16 * scale)
    )}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#fecaca";
    ctx.fillText("⚠ METEOR SHOWER! ⚠", cx, cy - 62 * scale);

    ctx.font = `700 ${Math.max(
      9,
      Math.round(10 * scale)
    )}px ui-monospace, monospace`;
    ctx.fillStyle = "#fca5a5";
    ctx.fillText(
      "RED ALERT • BONUS CREDITS • NO HULL DAMAGE",
      cx,
      cy - 44 * scale
    );
    ctx.restore();
  }

  // Floating popups
  const fontSize = Math.max(9, Math.round(11 * scale));
  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "center";
  for (const ft of sim.floatingTexts) {
    ctx.globalAlpha = Math.min(1, ft.life * 1.4);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
