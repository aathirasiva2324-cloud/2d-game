// Interactive Dual Horizontal Energy Rail System & Charge Collision Detection

class EnergyRailSystem {
  constructor() {
    this.nodes = [];
    this.shockwaves = [];
    this.sparks = [];
    this.railFlash = [0, 0]; // Flash timer per rail (0 = upper, 1 = lower)
    this.spawnTimer = 2.2;
    this.highGlow = true;
    this.pulsePhase = 0;
  }

  reset() {
    this.nodes = [];
    this.shockwaves = [];
    this.sparks = [];
    this.railFlash = [0, 0];
    this.spawnTimer = 1.8;
  }

  /**
   * Compute geometry for the two horizontal rails connecting the motor stations
   */
  getGeometry(w, h) {
    const leftX = w * 0.22;
    const rightX = w * 0.78;
    const length = rightX - leftX;
    const centerY = h * 0.55;
    const offset = Math.min(62, Math.max(46, h * 0.085));
    return {
      leftX,
      rightX,
      length,
      railY: [centerY - offset, centerY + offset],
    };
  }

  spawnNode(speedScale = 1.0) {
    const rail = Math.random() > 0.5 ? 0 : 1;
    const dir = Math.random() > 0.5 ? 1 : -1;
    const charge = Math.random() > 0.5 ? 'UMBRA' : 'PENUMBRA';
    const baseSpeed = (0.095 + Math.random() * 0.045) * speedScale;

    this.nodes.push({
      id: Math.random().toString(36).slice(2),
      rail,
      visualRail: rail,
      t: dir === 1 ? 0.02 : 0.98,
      dir,
      speed: baseSpeed,
      charge, // 'UMBRA' (+) or 'PENUMBRA' (-)
      radius: 13,
      hovered: false,
    });
  }

  handlePointerMove(px, py, w, h) {
    const g = this.getGeometry(w, h);
    let anyHovered = false;
    for (const n of this.nodes) {
      const nx = g.leftX + n.t * g.length;
      const ny = g.railY[0] + (g.railY[1] - g.railY[0]) * n.visualRail;
      const dist = Math.hypot(px - nx, py - ny);
      n.hovered = dist <= n.radius + 12;
      if (n.hovered) anyHovered = true;
    }
    return anyHovered;
  }

  handlePointerDown(px, py, w, h) {
    const g = this.getGeometry(w, h);
    for (const n of this.nodes) {
      const nx = g.leftX + n.t * g.length;
      const ny = g.railY[0] + (g.railY[1] - g.railY[0]) * n.visualRail;
      const dist = Math.hypot(px - nx, py - ny);
      if (dist <= n.radius + 16) {
        n.rail = n.rail === 0 ? 1 : 0;
        return n;
      }
    }
    return null;
  }

  /**
   * Keyboard helper: toggles the most urgent identical-charge node, or nearest to center
   */
  toggleNearestNode() {
    if (this.nodes.length === 0) return false;

    // 1. Prioritize any node that shares a rail with an identical charge moving toward it
    for (let i = 0; i < this.nodes.length; i++) {
      for (let j = i + 1; j < this.nodes.length; j++) {
        const a = this.nodes[i];
        const b = this.nodes[j];
        if (a.rail === b.rail && a.charge === b.charge) {
          a.rail = a.rail === 0 ? 1 : 0;
          return true;
        }
      }
    }

    // 2. Otherwise flip node closest to center
    let best = this.nodes[0];
    let bestDist = Math.abs(best.t - 0.5);
    for (const n of this.nodes) {
      const d = Math.abs(n.t - 0.5);
      if (d < bestDist) {
        best = n;
        bestDist = d;
      }
    }
    best.rail = best.rail === 0 ? 1 : 0;
    return true;
  }

  /**
   * @returns {{ collisions: Array<{x:number, y:number, rail:number, charge:string}> }}
   */
  update(dt, w, h, spawnInterval, speedScale) {
    this.pulsePhase += dt * 6;
    const g = this.getGeometry(w, h);

    // Decay rail flashes
    this.railFlash[0] = Math.max(0, this.railFlash[0] - dt * 2.2);
    this.railFlash[1] = Math.max(0, this.railFlash[1] - dt * 2.2);

    // Spawn nodes
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnNode(speedScale);
      this.spawnTimer = spawnInterval;
    }

    // Move nodes & smooth rail transitions
    let clearedCount = 0;
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i];
      n.t += n.dir * n.speed * dt;
      n.visualRail += (n.rail - n.visualRail) * Math.min(1, dt * 16);

      if (n.t < 0 || n.t > 1) {
        clearedCount++;
        this.nodes.splice(i, 1);
      }
    }

    // Accurate collision detection on each rail
    const collisions = [];
    const toRemove = new Set();

    for (let i = 0; i < this.nodes.length; i++) {
      if (toRemove.has(i)) continue;
      for (let j = i + 1; j < this.nodes.length; j++) {
        if (toRemove.has(j)) continue;
        const a = this.nodes[i];
        const b = this.nodes[j];

        // Must be on the same rail and close vertically
        if (a.rail !== b.rail) continue;
        if (Math.abs(a.visualRail - b.visualRail) > 0.35) continue;

        const ax = g.leftX + a.t * g.length;
        const bx = g.leftX + b.t * g.length;
        const dist = Math.abs(ax - bx);

        if (dist <= a.radius + b.radius + 2 && a.charge === b.charge) {
          // Identical charge collision on same rail!
          const cx = (ax + bx) * 0.5;
          const cy = g.railY[a.rail];
          collisions.push({ x: cx, y: cy, rail: a.rail, charge: a.charge });
          this.railFlash[a.rail] = 1.0;
          this.shockwaves.push({
            x: cx,
            y: cy,
            radius: 10,
            maxRadius: 72,
            life: 0.45,
            maxLife: 0.45,
          });
          for (let k = 0; k < 14; k++) {
            const ang = (k / 14) * Math.PI * 2 + Math.random() * 0.4;
            const spd = 70 + Math.random() * 140;
            this.sparks.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 0.45 + Math.random() * 0.25,
              maxLife: 0.7,
            });
          }
          toRemove.add(i);
          toRemove.add(j);
        }
      }
    }

    // Remove collided nodes (descending index order)
    const indices = Array.from(toRemove).sort((a, b) => b - a);
    for (const idx of indices) {
      this.nodes.splice(idx, 1);
    }

    // Update shockwaves & collision sparks
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const prog = 1 - sw.life / sw.maxLife;
      sw.radius = 10 + prog * sw.maxRadius;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      sp.life -= dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }

    return { collisions, clearedCount };
  }

  draw(ctx, w, h) {
    const g = this.getGeometry(w, h);
    ctx.save();

    // 1. Draw the two horizontal energy rails
    for (let r = 0; r < 2; r++) {
      const ry = g.railY[r];
      const flash = this.railFlash[r];

      // Rail outer conduit
      ctx.strokeStyle =
        flash > 0.05
          ? `rgba(244, 63, 94, ${0.45 + flash * 0.55})`
          : r === 0
          ? 'rgba(56, 189, 248, 0.35)'
          : 'rgba(168, 85, 247, 0.35)';
      ctx.lineWidth = flash > 0.05 ? 6 : 4;
      ctx.beginPath();
      ctx.moveTo(g.leftX, ry);
      ctx.lineTo(g.rightX, ry);
      ctx.stroke();

      // Inner bright core line
      ctx.strokeStyle =
        flash > 0.05 ? '#fb7185' : r === 0 ? 'rgba(103, 232, 249, 0.6)' : 'rgba(192, 132, 252, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(g.leftX, ry);
      ctx.lineTo(g.rightX, ry);
      ctx.stroke();

      // Moving electrical-style energy arc segment traveling along each rail
      const arcProg = ((this.pulsePhase * 0.14 + r * 0.5) % 1);
      const arcStart = g.leftX + arcProg * (g.length - 70);
      ctx.save();
      ctx.strokeStyle = r === 0 ? '#a5f3fc' : '#e9d5ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(arcStart, ry);
      for (let s = 1; s <= 5; s++) {
        const sx = arcStart + s * 14;
        const sy = ry + (Math.sin(this.pulsePhase * 4 + s * 2.3 + r) * 5);
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();

      // Rail label (centered so it never overlaps motor housings)
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.font = '700 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(r === 0 ? 'RAIL A [UPPER]' : 'RAIL B [LOWER]', w * 0.5, ry - 9);
    }

    // 2. Proximity warning tether between identical-charge nodes on the same rail
    for (let i = 0; i < this.nodes.length; i++) {
      for (let j = i + 1; j < this.nodes.length; j++) {
        const a = this.nodes[i];
        const b = this.nodes[j];
        if (a.rail === b.rail && a.charge === b.charge) {
          const ax = g.leftX + a.t * g.length;
          const bx = g.leftX + b.t * g.length;
          const dist = Math.abs(ax - bx);
          if (dist < 170) {
            const ry = g.railY[a.rail];
            const alpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(this.pulsePhase * 2));
            ctx.save();
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = `rgba(251, 191, 36, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(ax, ry);
            ctx.lineTo(bx, ry);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // 3. Draw Energy Nodes
    for (const n of this.nodes) {
      const nx = g.leftX + n.t * g.length;
      const ny = g.railY[0] + (g.railY[1] - g.railY[0]) * n.visualRail;
      const isUmbra = n.charge === 'UMBRA';
      const color = isUmbra ? '#38bdf8' : '#c084fc';
      const coreColor = isUmbra ? '#e0f2fe' : '#f3e8ff';

      ctx.save();
      ctx.translate(nx, ny);
      if (this.highGlow) {
        ctx.shadowBlur = n.hovered ? 20 : 12;
        ctx.shadowColor = color;
      }

      // Outer ring
      ctx.fillStyle = '#091128';
      ctx.strokeStyle = n.hovered ? '#ffffff' : color;
      ctx.lineWidth = n.hovered ? 3 : 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, n.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner charge glow
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, n.radius * 0.8);
      grad.addColorStop(0, coreColor);
      grad.addColorStop(0.6, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, n.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();

      // Charge symbol (+ or -)
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#020617';
      ctx.font = '900 14px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isUmbra ? '+' : '−', 0, 0.5);

      ctx.restore();
    }

    // 4. Draw Collision Shockwaves & Sparks
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}

window.EnergyRailSystem = EnergyRailSystem;
