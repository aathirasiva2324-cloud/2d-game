// Dual Animated Motor Systems (UMBRA & PENUMBRA)

class MotorSystem {
  /**
   * @param {'left'|'right'} side
   * @param {string} name
   * @param {string} primaryColor
   * @param {string} glowColor
   */
  constructor(side, name, primaryColor, glowColor) {
    this.side = side;
    this.name = name;
    this.primaryColor = primaryColor;
    this.glowColor = glowColor;

    this.powerPct = 50;      // 0..100 received power
    this.targetPct = 50;     // 0..100 required power
    this.motorHealth = 100;  // 0..100 individual motor health
    this.angleOuter = 0;
    this.angleInner = 0;
    this.stability = 1;      // 1 = stable, 0 = critical
    this.status = 'STABLE';  // 'STABLE' | 'WARNING' | 'CRITICAL'
    this.sparks = [];
    this.highGlow = true;
    this.pulsePhase = 0;
  }

  update(dt, powerPct, targetPct) {
    this.powerPct = powerPct;
    this.targetPct = targetPct;
    this.pulsePhase += dt * 4;

    // Spin speed scales directly with received power
    const normalizedPower = this.powerPct / 100;
    const baseSpeed = 0.6 + normalizedPower * 6.5;
    const dir = this.side === 'left' ? 1 : -1;
    this.angleOuter += dir * baseSpeed * dt;
    this.angleInner -= dir * (baseSpeed * 1.45) * dt;

    // Calculate stability based on deviation from target demand
    const diff = Math.abs(this.powerPct - this.targetPct);
    if (diff <= 11) {
      this.status = 'STABLE';
      this.stability = 1;
    } else if (diff <= 21) {
      this.status = 'WARNING';
      this.stability = 0.5;
    } else {
      this.status = 'CRITICAL';
      this.stability = 0;
    }

    // Spawn warning sparks when unstable
    if (this.status !== 'STABLE') {
      const spawnChance = this.status === 'CRITICAL' ? 0.55 : 0.2;
      if (Math.random() < spawnChance) {
        const a = Math.random() * Math.PI * 2;
        const speed = 45 + Math.random() * 95;
        this.sparks.push({
          x: Math.cos(a) * 18,
          y: Math.sin(a) * 18,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 20,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          color: this.status === 'CRITICAL' ? '#fb7185' : '#fbbf24',
        });
      }
    }

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 120 * dt;
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }
  }

  getPosition(w, h) {
    const x = this.side === 'left' ? w * 0.145 : w * 0.855;
    const y = h * 0.55;
    const radius = Math.min(w * 0.082, h * 0.125, 76);
    return { x, y, radius };
  }

  draw(ctx, w, h) {
    const { x, y, radius } = this.getPosition(w, h);
    ctx.save();
    ctx.translate(x, y);

    // Status-based aura color
    let activeColor = this.primaryColor;
    let activeGlow = this.glowColor;
    if (this.status === 'WARNING') {
      activeColor = '#fbbf24';
      activeGlow = 'rgba(251, 191, 36, 0.75)';
    } else if (this.status === 'CRITICAL') {
      activeColor = '#f43f5e';
      activeGlow = 'rgba(244, 63, 94, 0.85)';
    }

    // 1. Housing pedestal / mounting bracket
    ctx.fillStyle = 'rgba(10, 18, 42, 0.9)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-radius * 1.15, -radius * 1.15, radius * 2.3, radius * 2.45, 16);
    ctx.fill();
    ctx.stroke();

    // 2. Warning pulse ring when unstable
    if (this.status !== 'STABLE') {
      const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase * (this.status === 'CRITICAL' ? 2.5 : 1.3));
      ctx.strokeStyle = activeColor;
      ctx.globalAlpha = 0.25 + pulse * 0.55;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius * (1.08 + pulse * 0.12), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 3. Outer rotating stator ring with teeth
    ctx.save();
    ctx.rotate(this.angleOuter);
    if (this.highGlow) {
      ctx.shadowBlur = 14;
      ctx.shadowColor = activeGlow;
    }
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
    ctx.stroke();

    // Gear teeth / coils around outer ring
    const teeth = 12;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = activeColor;
      ctx.fillRect(radius * 0.84, -3, radius * 0.14, 6);
      ctx.restore();
    }
    ctx.restore();

    // 4. Inner counter-rotating turbine blades
    ctx.save();
    ctx.rotate(this.angleInner);
    const blades = 6;
    for (let i = 0; i < blades; i++) {
      ctx.save();
      ctx.rotate((i / blades) * Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(226, 232, 240, 0.85)' : activeColor;
      ctx.beginPath();
      ctx.moveTo(radius * 0.18, -3);
      ctx.lineTo(radius * 0.66, -7);
      ctx.lineTo(radius * 0.72, 2);
      ctx.lineTo(radius * 0.18, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 5. Glowing Energy Core Indicator
    const coreScale = 0.26 + (this.powerPct / 100) * 0.14;
    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * coreScale * 1.6);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.45, activeColor);
    coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * coreScale * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // 6. Sparks
    for (const s of this.sparks) {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Motor Name & Power Percentage Display
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 ${Math.max(10, Math.round(radius * 0.18))}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(this.name, 0, -radius * 1.3);

    // Power % badge below motor
    ctx.fillStyle = activeColor;
    ctx.font = `800 ${Math.max(15, Math.round(radius * 0.3))}px Consolas, monospace`;
    ctx.fillText(`${Math.round(this.powerPct)}%`, 0, radius * 1.48);

    // Target demand hint
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = `600 ${Math.max(10, Math.round(radius * 0.16))}px Consolas, monospace`;
    ctx.fillText(`REQ ${Math.round(this.targetPct)}%`, 0, radius * 1.72);

    // Individual Motor Health Bar
    const barW = radius * 1.7;
    const barH = 6;
    const barY = radius * 1.86;
    ctx.fillStyle = 'rgba(3, 6, 15, 0.94)';
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-barW / 2, barY, barW, barH, 3);
    ctx.fill();
    ctx.stroke();

    const hpFrac = Math.max(0, Math.min(1, this.motorHealth / 100));
    ctx.fillStyle = hpFrac > 0.55 ? '#34d399' : hpFrac > 0.28 ? '#fbbf24' : '#fb7185';
    ctx.beginPath();
    ctx.roundRect(-barW / 2, barY, barW * hpFrac, barH, 3);
    ctx.fill();

    // Warning label
    if (this.status !== 'STABLE') {
      ctx.fillStyle = activeColor;
      ctx.font = `800 ${Math.max(9, Math.round(radius * 0.16))}px "Segoe UI", sans-serif`;
      ctx.fillText(
        this.status === 'CRITICAL' ? '⚠ CRITICAL' : '⚠ UNSTABLE',
        0,
        -radius * 1.54
      );
    }

    ctx.restore();
  }
}

window.MotorSystem = MotorSystem;
