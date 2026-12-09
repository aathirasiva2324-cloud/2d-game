// 2D Sci-Fi Observatory Dome Background & Atmospheric Effects

class ObservatoryBackground {
  constructor() {
    this.stars = [];
    this.particles = [];
    this.circuitPulses = [];
    this.time = 0;
    this.highGlow = true;
    this.initEntities(130, 42);
  }

  initEntities(starCount, particleCount) {
    this.stars = [];
    for (let i = 0; i < starCount; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.78,
        size: Math.random() * 1.9 + 0.5,
        twinkleSpeed: Math.random() * 2.2 + 0.8,
        phase: Math.random() * Math.PI * 2,
        hue: Math.random() > 0.75 ? '195' : Math.random() > 0.5 ? '265' : '215',
      });
    }

    this.particles = [];
    for (let i = 0; i < particleCount; i++) {
      this.particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.012,
        vy: -Math.random() * 0.018 - 0.004,
        radius: Math.random() * 2.2 + 0.8,
        alpha: Math.random() * 0.45 + 0.15,
        color: Math.random() > 0.5 ? 'rgba(103, 232, 249,' : 'rgba(192, 132, 252,',
      });
    }

    this.circuitPulses = [];
    for (let i = 0; i < 8; i++) {
      this.circuitPulses.push({
        t: Math.random(),
        speed: 0.18 + Math.random() * 0.22,
        side: i % 2 === 0 ? -1 : 1,
        lane: i % 4,
      });
    }
  }

  update(dt) {
    this.time += dt;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < -0.02) {
        p.y = 1.02;
        p.x = Math.random();
      }
      if (p.x < 0) p.x = 1;
      if (p.x > 1) p.x = 0;
    }

    for (const pulse of this.circuitPulses) {
      pulse.t = (pulse.t + pulse.speed * dt) % 1;
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {number} shadowPos - normalized 0..1 position of the solar shadow across the dome
   * @param {number} shadowIntensity - 0..1 intensity of eclipse shadow
   */
  draw(ctx, w, h, shadowPos = 0.5, shadowIntensity = 0.55, secondaryPos = null) {
    // 1. Cleaner, higher-contrast obsidian space sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#02040a');
    skyGrad.addColorStop(0.5, '#050a18');
    skyGrad.addColorStop(1, '#081126');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Nebula glow clouds (blue, purple, cyan)
    this.drawNebula(ctx, w, h);

    // 3. Animated stars
    this.drawStars(ctx, w, h);

    // 4. Celestial Eclipse / Solar Shadow Disc in upper dome
    this.drawEclipseBody(ctx, w, h, shadowPos);

    // 5. Observatory Dome Ribbing & Glass Arches
    this.drawObservatoryDome(ctx, w, h);

    // 6. Glowing Energy Circuits on walls & conduits
    this.drawEnergyCircuits(ctx, w, h);

    // 7. Moving Solar Shadow Sweep across the observatory
    this.drawSolarShadowSweep(ctx, w, h, shadowPos, shadowIntensity, secondaryPos);

    // 8. Futuristic Observatory Balcony (lower foreground)
    this.drawBalcony(ctx, w, h);

    // 9. Floating ambient energy particles
    this.drawParticles(ctx, w, h);
  }

  drawNebula(ctx, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const n1 = ctx.createRadialGradient(w * 0.25, h * 0.28, 10, w * 0.25, h * 0.28, w * 0.42);
    n1.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    n1.addColorStop(0.5, 'rgba(37, 99, 235, 0.04)');
    n1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = n1;
    ctx.fillRect(0, 0, w, h);

    const n2 = ctx.createRadialGradient(w * 0.76, h * 0.32, 10, w * 0.76, h * 0.32, w * 0.45);
    n2.addColorStop(0, 'rgba(168, 85, 247, 0.14)');
    n2.addColorStop(0.5, 'rgba(91, 33, 182, 0.06)');
    n2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = n2;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  }

  drawStars(ctx, w, h) {
    for (const s of this.stars) {
      const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * s.twinkleSpeed + s.phase));
      ctx.fillStyle = `hsla(${s.hue}, 90%, 82%, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawEclipseBody(ctx, w, h, shadowPos) {
    const sunX = w * 0.5;
    const sunY = h * 0.22;
    const radius = Math.min(w, h) * 0.085;

    ctx.save();
    // Corona glow
    const corona = ctx.createRadialGradient(sunX, sunY, radius * 0.7, sunX, sunY, radius * 2.8);
    corona.addColorStop(0, 'rgba(103, 232, 249, 0.35)');
    corona.addColorStop(0.45, 'rgba(168, 85, 247, 0.16)');
    corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(sunX, sunY, radius * 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Solar disc
    const sunGrad = ctx.createRadialGradient(sunX - radius * 0.2, sunY - radius * 0.2, 2, sunX, sunY, radius);
    sunGrad.addColorStop(0, '#e0f2fe');
    sunGrad.addColorStop(0.65, '#38bdf8');
    sunGrad.addColorStop(1, '#7c3aed');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, radius, 0, Math.PI * 2);
    ctx.fill();

    // Moving Moon / Umbral Disc creating the eclipse
    const offset = (shadowPos - 0.5) * radius * 2.3;
    const moonX = sunX + offset;
    const moonY = sunY + Math.sin(this.time * 0.7) * 3;
    ctx.fillStyle = '#030613';
    ctx.beginPath();
    ctx.arc(moonX, moonY, radius * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // Rim highlight on umbral disc
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  drawObservatoryDome(ctx, w, h) {
    ctx.save();
    const cx = w * 0.5;
    const domeTop = h * 0.04;
    const domeBottom = h * 0.79;

    // Outer dome arch frame
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, domeBottom, w * 0.47, domeBottom - domeTop, 0, Math.PI, 0);
    ctx.stroke();

    // Inner curved structural ribs
    const ribFractions = [0.22, 0.36, 0.47];
    ribFractions.forEach((frac, idx) => {
      ctx.strokeStyle = idx === 1 ? 'rgba(168, 85, 247, 0.16)' : 'rgba(56, 189, 248, 0.13)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, domeBottom, w * frac, (domeBottom - domeTop) * (0.65 + idx * 0.15), 0, Math.PI, 0);
      ctx.stroke();
    });

    // Horizontal latitude rings on dome glass
    [0.24, 0.42, 0.6].forEach((yf) => {
      const y = h * yf;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w * 0.06, y);
      ctx.quadraticCurveTo(cx, y - h * 0.04, w * 0.94, y);
      ctx.stroke();
    });

    // Side structural pillars
    ctx.fillStyle = 'rgba(8, 15, 36, 0.85)';
    ctx.fillRect(0, 0, w * 0.045, h * 0.82);
    ctx.fillRect(w * 0.955, 0, w * 0.045, h * 0.82);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.045, 0);
    ctx.lineTo(w * 0.045, h * 0.82);
    ctx.moveTo(w * 0.955, 0);
    ctx.lineTo(w * 0.955, h * 0.82);
    ctx.stroke();

    ctx.restore();
  }

  drawEnergyCircuits(ctx, w, h) {
    ctx.save();
    const railY = h * 0.56;
    const leftMotorX = w * 0.15;
    const rightMotorX = w * 0.85;

    // Upper & lower circuit trace lines
    const traces = [
      { y1: h * 0.34, y2: h * 0.42, color: 'rgba(56, 189, 248, 0.28)' },
      { y1: h * 0.71, y2: h * 0.65, color: 'rgba(168, 85, 247, 0.28)' },
    ];

    traces.forEach((tr) => {
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 2;
      // Left trace
      ctx.beginPath();
      ctx.moveTo(w * 0.045, tr.y1);
      ctx.lineTo(w * 0.11, tr.y1);
      ctx.lineTo(leftMotorX, tr.y2);
      ctx.stroke();

      // Right trace
      ctx.beginPath();
      ctx.moveTo(w * 0.955, tr.y1);
      ctx.lineTo(w * 0.89, tr.y1);
      ctx.lineTo(rightMotorX, tr.y2);
      ctx.stroke();
    });

    // Animated circuit pulses traveling toward center
    if (this.highGlow) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#38bdf8';
    }
    for (const p of this.circuitPulses) {
      const yBase = p.lane < 2 ? h * 0.76 + p.lane * 14 : railY + (p.lane - 2) * 18;
      const startX = p.side < 0 ? w * 0.05 : w * 0.95;
      const endX = w * 0.5;
      const px = startX + (endX - startX) * p.t;

      ctx.fillStyle = p.side < 0 ? '#67e8f9' : '#c084fc';
      ctx.beginPath();
      ctx.arc(px, yBase, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSolarShadowSweep(ctx, w, h, shadowPos, intensity, secondaryPos = null) {
    ctx.save();
    const beamX = w * (0.12 + shadowPos * 0.76);
    const umbraW = w * 0.14;
    const penumbraW = w * 0.34;

    // 1. Softer purple Penumbra outer shadow band
    const penGrad = ctx.createLinearGradient(beamX - penumbraW, 0, beamX + penumbraW, 0);
    penGrad.addColorStop(0, 'rgba(88, 28, 135, 0)');
    penGrad.addColorStop(0.25, `rgba(126, 34, 206, ${(0.22 * intensity).toFixed(2)})`);
    penGrad.addColorStop(0.5, `rgba(59, 7, 100, ${(0.36 * intensity).toFixed(2)})`);
    penGrad.addColorStop(0.75, `rgba(126, 34, 206, ${(0.22 * intensity).toFixed(2)})`);
    penGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = penGrad;
    ctx.fillRect(0, 0, w, h * 0.8);

    // 2. Darker Umbra inner eclipse band
    const umbraGrad = ctx.createLinearGradient(beamX - umbraW, 0, beamX + umbraW, 0);
    umbraGrad.addColorStop(0, 'rgba(2, 4, 14, 0)');
    umbraGrad.addColorStop(0.3, `rgba(2, 4, 15, ${(0.62 * intensity).toFixed(2)})`);
    umbraGrad.addColorStop(0.5, `rgba(1, 2, 10, ${(0.82 * intensity).toFixed(2)})`);
    umbraGrad.addColorStop(0.7, `rgba(2, 4, 15, ${(0.62 * intensity).toFixed(2)})`);
    umbraGrad.addColorStop(1, 'rgba(2, 4, 14, 0)');
    ctx.fillStyle = umbraGrad;
    ctx.fillRect(0, 0, w, h * 0.8);

    // 3. Secondary drifting Penumbra wave (Level 2)
    if (secondaryPos !== null) {
      const secX = w * (0.12 + secondaryPos * 0.76);
      const secW = w * 0.24;
      const secGrad = ctx.createLinearGradient(secX - secW, 0, secX + secW, 0);
      secGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
      secGrad.addColorStop(0.5, `rgba(168, 85, 247, ${(0.24 * intensity).toFixed(2)})`);
      secGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = secGrad;
      ctx.fillRect(0, 0, w, h * 0.8);
    }

    // 4. Subtle violet penumbra glow edge
    ctx.globalCompositeOperation = 'lighter';
    const edgeGrad = ctx.createRadialGradient(beamX, h * 0.42, 12, beamX, h * 0.42, penumbraW * 0.95);
    edgeGrad.addColorStop(0, 'rgba(168, 85, 247, 0.11)');
    edgeGrad.addColorStop(0.55, 'rgba(192, 132, 252, 0.06)');
    edgeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, w, h * 0.8);

    ctx.restore();
  }

  drawBalcony(ctx, w, h) {
    ctx.save();
    const deckY = h * 0.79;

    // Balcony deck surface
    const deckGrad = ctx.createLinearGradient(0, deckY, 0, h);
    deckGrad.addColorStop(0, '#0c1533');
    deckGrad.addColorStop(0.3, '#070d22');
    deckGrad.addColorStop(1, '#030612');
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.moveTo(0, deckY + 14);
    ctx.lineTo(w * 0.14, deckY);
    ctx.lineTo(w * 0.86, deckY);
    ctx.lineTo(w, deckY + 14);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Perspective floor grid lines (2D)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    const cols = 10;
    for (let i = 0; i <= cols; i++) {
      const topX = w * (0.14 + (0.72 * i) / cols);
      const botX = w * (i / cols);
      ctx.beginPath();
      ctx.moveTo(topX, deckY);
      ctx.lineTo(botX, h);
      ctx.stroke();
    }

    // Glowing safety railing
    if (this.highGlow) {
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#38bdf8';
    }
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, deckY - 12);
    ctx.lineTo(w * 0.14, deckY - 24);
    ctx.lineTo(w * 0.86, deckY - 24);
    ctx.lineTo(w, deckY - 12);
    ctx.stroke();

    // Railing stanchions
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 3;
    for (let i = 1; i < 8; i++) {
      const rx = w * (0.14 + (0.72 * i) / 8);
      ctx.beginPath();
      ctx.moveTo(rx, deckY - 24);
      ctx.lineTo(rx, deckY);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawParticles(ctx, w, h) {
    ctx.save();
    for (const p of this.particles) {
      ctx.fillStyle = `${p.color}${p.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

window.ObservatoryBackground = ObservatoryBackground;
