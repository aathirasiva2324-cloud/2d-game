// Interactive Umbra–Penumbra Potentiometer Slider

class PotentiometerSlider {
  constructor() {
    this.pos = 0.5;          // Smoothed 0..1 position (0 = 100% Umbra, 1 = 100% Penumbra)
    this.targetPos = 0.5;    // Input target 0..1
    this.isDragging = false;
    this.isHovered = false;
    this.sensitivity = 1.0;
    this.highGlow = true;

    // Keys state
    this.keys = {
      left: false,
      right: false,
    };

    // Visual pulse state
    this.energyOffset = 0;
  }

  reset() {
    this.pos = 0.5;
    this.targetPos = 0.5;
    this.isDragging = false;
  }

  /**
   * Compute horizontal rail geometry in canvas coordinates
   */
  getGeometry(w, h) {
    const leftX = w * 0.255;
    const rightX = w * 0.745;
    const y = h * 0.55;
    const length = rightX - leftX;
    const handleX = leftX + this.pos * length;
    const handleRadius = Math.min(24, Math.max(17, w * 0.02));
    return { leftX, rightX, y, length, handleX, handleRadius };
  }

  setKey(dir, pressed) {
    this.keys[dir] = pressed;
  }

  handlePointerDown(px, py, w, h) {
    const g = this.getGeometry(w, h);
    const distToHandle = Math.hypot(px - g.handleX, py - g.y);
    const onRail = px >= g.leftX - 20 && px <= g.rightX + 20 && Math.abs(py - g.y) <= 34;

    if (distToHandle <= g.handleRadius + 16 || onRail) {
      this.isDragging = true;
      this.updateFromPointerX(px, g);
      return true;
    }
    return false;
  }

  handlePointerMove(px, py, w, h) {
    const g = this.getGeometry(w, h);
    const distToHandle = Math.hypot(px - g.handleX, py - g.y);
    this.isHovered = distToHandle <= g.handleRadius + 12;

    if (this.isDragging) {
      this.updateFromPointerX(px, g);
    }
  }

  handlePointerUp() {
    this.isDragging = false;
  }

  updateFromPointerX(px, g) {
    const clamped = Math.max(0, Math.min(1, (px - g.leftX) / g.length));
    this.targetPos = clamped;
  }

  update(dt) {
    this.energyOffset = (this.energyOffset + dt * 90) % 40;

    // Keyboard movement (Arrow keys & A/D)
    const moveSpeed = 0.75 * this.sensitivity;
    if (this.keys.left) {
      this.targetPos = Math.max(0, this.targetPos - moveSpeed * dt);
    }
    if (this.keys.right) {
      this.targetPos = Math.min(1, this.targetPos + moveSpeed * dt);
    }

    // Clamp target strictly within [0, 1]
    this.targetPos = Math.max(0, Math.min(1, this.targetPos));

    // Smooth interpolation for fluid arcade feel
    const lerpFactor = Math.min(1, dt * 18);
    this.pos += (this.targetPos - this.pos) * lerpFactor;
    this.pos = Math.max(0, Math.min(1, this.pos));
  }

  getUmbraPower() {
    return (1 - this.pos) * 100;
  }

  getPenumbraPower() {
    return this.pos * 100;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {number} optimalPos - 0..1 target center
   * @param {number} tolerance - 0..1 half-width of balanced zone
   * @param {boolean} isBalanced
   */
  draw(ctx, w, h, optimalPos, tolerance, isBalanced) {
    const g = this.getGeometry(w, h);
    ctx.save();

    // 1. Horizontal Energy Rail Base Track
    ctx.fillStyle = 'rgba(10, 18, 40, 0.92)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(g.leftX - 8, g.y - 10, g.length + 16, 20, 10);
    ctx.fill();
    ctx.stroke();

    // 2. Power Flow Beams from Handle to Left & Right Motors
    const leftBeamGrad = ctx.createLinearGradient(g.leftX, g.y, g.handleX, g.y);
    leftBeamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
    leftBeamGrad.addColorStop(1, 'rgba(103, 232, 249, 0.35)');
    ctx.fillStyle = leftBeamGrad;
    ctx.fillRect(g.leftX, g.y - 4, Math.max(0, g.handleX - g.leftX), 8);

    const rightBeamGrad = ctx.createLinearGradient(g.handleX, g.y, g.rightX, g.y);
    rightBeamGrad.addColorStop(0, 'rgba(192, 132, 252, 0.35)');
    rightBeamGrad.addColorStop(1, 'rgba(168, 85, 247, 0.85)');
    ctx.fillStyle = rightBeamGrad;
    ctx.fillRect(g.handleX, g.y - 4, Math.max(0, g.rightX - g.handleX), 8);

    // 3. Optimal Balance Zone (Sweet Spot) on the Rail
    const optStart = Math.max(0, optimalPos - tolerance);
    const optEnd = Math.min(1, optimalPos + tolerance);
    const optX = g.leftX + optStart * g.length;
    const optW = (optEnd - optStart) * g.length;

    ctx.save();
    if (this.highGlow) {
      ctx.shadowBlur = isBalanced ? 18 : 10;
      ctx.shadowColor = isBalanced ? '#10b981' : '#38bdf8';
    }
    ctx.fillStyle = isBalanced ? 'rgba(16, 185, 129, 0.35)' : 'rgba(56, 189, 248, 0.2)';
    ctx.strokeStyle = isBalanced ? '#34d399' : '#67e8f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(optX, g.y - 16, optW, 32, 8);
    ctx.fill();
    ctx.stroke();

    // Optimal zone center marker tick
    const optCenterX = g.leftX + optimalPos * g.length;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(optCenterX, g.y - 20);
    ctx.lineTo(optCenterX, g.y - 12);
    ctx.moveTo(optCenterX, g.y + 12);
    ctx.lineTo(optCenterX, g.y + 20);
    ctx.stroke();
    ctx.restore();

    // 4. Rail tick marks (every 10%)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const tx = g.leftX + (i / 10) * g.length;
      ctx.beginPath();
      ctx.moveTo(tx, g.y - 5);
      ctx.lineTo(tx, g.y + 5);
      ctx.stroke();
    }

    // 5. Potentiometer Slider Handle
    ctx.save();
    ctx.translate(g.handleX, g.y);

    const handleColor = isBalanced ? '#34d399' : '#38bdf8';
    if (this.highGlow) {
      ctx.shadowBlur = this.isDragging || this.isHovered ? 24 : 14;
      ctx.shadowColor = handleColor;
    }

    // Outer knob ring
    ctx.fillStyle = '#091128';
    ctx.strokeStyle = handleColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, g.handleRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner glowing core
    const innerGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, g.handleRadius * 0.7);
    innerGrad.addColorStop(0, '#ffffff');
    innerGrad.addColorStop(0.55, handleColor);
    innerGrad.addColorStop(1, 'rgba(15, 23, 42, 0.9)');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(0, 0, g.handleRadius * 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Real-time split readout above handle
    const uPct = Math.round(this.getUmbraPower());
    const pPct = Math.round(this.getPenumbraPower());
    ctx.shadowBlur = 0;
    ctx.fillStyle = isBalanced ? '#6ee7b7' : '#e2e8f0';
    ctx.font = '700 12px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${uPct}% ◀  ▶ ${pPct}%`, 0, -g.handleRadius - 12);

    if (isBalanced) {
      ctx.fillStyle = '#34d399';
      ctx.font = '800 10px "Segoe UI", sans-serif';
      ctx.fillText('● HARMONY LOCKED', 0, g.handleRadius + 18);
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.font = '600 10px "Segoe UI", sans-serif';
      ctx.fillText('DRAG OR A / D / ← →', 0, g.handleRadius + 18);
    }

    ctx.restore();
    ctx.restore();
  }
}

window.PotentiometerSlider = PotentiometerSlider;
