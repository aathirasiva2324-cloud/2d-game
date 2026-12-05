// Core 2D Survival Game Engine for UMBRA–PENUMBRA: Shadow Circuit

const LEVEL_CONFIGS = {
  1: {
    id: 1,
    badge: 'LEVEL 01 // CONTROLLED TUTORIAL ROOM',
    title: 'Controlled Tutorial Room',
    duration: 60,
    baseTolerance: 0.125,
    shadowSpeed: 0.24,
    surgeEnabled: false,
    orbInterval: 12,
    drainRate: 8,
    nodeInterval: 3.6,
    nodeSpeed: 0.72,
    secondaryShadow: false,
  },
  2: {
    id: 2,
    badge: 'LEVEL 02 // SOLAR SHADOW SURVIVAL',
    title: 'Solar Shadow Survival',
    duration: 90,
    baseTolerance: 0.09,
    shadowSpeed: 0.54,
    surgeEnabled: true,
    orbInterval: 9,
    drainRate: 14,
    nodeInterval: 2.35,
    nodeSpeed: 1.08,
    secondaryShadow: true,
  },
};

class ShadowCircuitGame {
  constructor(canvas, soundEngine, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = soundEngine;
    this.callbacks = callbacks;

    this.bg = new ObservatoryBackground();
    this.leftMotor = new MotorSystem('left', 'UMBRA CORE', '#38bdf8', 'rgba(56, 189, 248, 0.75)');
    this.rightMotor = new MotorSystem('right', 'PENUMBRA CORE', '#a855f7', 'rgba(168, 85, 247, 0.75)');
    this.rails = new EnergyRailSystem();
    this.slider = new PotentiometerSlider();

    this.state = 'MENU'; // 'MENU' | 'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'VICTORY'
    this.currentLevel = 1;
    this.config = LEVEL_CONFIGS[1];

    // Gameplay metrics
    this.elapsed = 0;
    this.timeLeft = 60;
    this.health = 100;
    this.score = 0;
    this.combo = 1.0;
    this.peakCombo = 1.0;
    this.balanceTimer = 0;
    this.wasBalanced = false;

    // Dynamic shadow & surge state
    this.shadowPos = 0.5;
    this.secondaryShadowPos = null;
    this.optimalPos = 0.5;
    this.tolerance = 0.12;
    this.surgeActive = false;
    this.surgeTimer = 0;
    this.nextSurgeIn = 12;
    this.surgeOffset = 0;

    // Warning & Achievement state
    this.warningText = '';
    this.warningTimer = 0;
    this.collisionCount = 0;
    this.unlockedAchievements = new Set();

    // Collectible stabilizer orbs along the rail
    this.orbs = [];
    this.orbTimer = 6;

    // Floating canvas feedback texts & victory burst particles
    this.popups = [];
    this.victoryParticles = [];
    this.shakeTime = 0;
    this.transitionAlpha = 0;
    this.lastSliderSoundPos = 0.5;
    this.tutorialPaused = false;
    this.highGlow = true;
  }

  setHighGlow(enabled) {
    this.highGlow = enabled;
    this.bg.highGlow = enabled;
    this.leftMotor.highGlow = enabled;
    this.rightMotor.highGlow = enabled;
    this.rails.highGlow = enabled;
    this.slider.highGlow = enabled;
  }

  startLevel(levelNum) {
    this.currentLevel = levelNum === 2 ? 2 : 1;
    this.config = LEVEL_CONFIGS[this.currentLevel];

    this.elapsed = 0;
    this.timeLeft = this.config.duration;
    this.health = 100;
    this.leftMotor.motorHealth = 100;
    this.rightMotor.motorHealth = 100;
    this.score = 0;
    this.combo = 1.0;
    this.peakCombo = 1.0;
    this.balanceTimer = 0;
    this.wasBalanced = true;

    this.shadowPos = 0.5;
    this.secondaryShadowPos = this.config.secondaryShadow ? 0.25 : null;
    this.optimalPos = 0.5;
    this.tolerance = this.config.baseTolerance;
    this.surgeActive = false;
    this.surgeTimer = 0;
    this.nextSurgeIn = 11;
    this.surgeOffset = 0;

    this.warningText = '';
    this.warningTimer = 0;
    this.collisionCount = 0;
    this.unlockedAchievements = new Set();
    this.orbs = [];
    this.orbTimer = 6;
    this.popups = [];
    this.victoryParticles = [];
    this.shakeTime = 0;

    this.rails.reset();
    this.slider.reset();
    this.lastSliderSoundPos = 0.5;
    this.transitionAlpha = 1.0;
    this.tutorialPaused = false;
    this.state = 'PLAYING';
    this.sound.stopMenuMusic();
    this.sound.playMotorActivate();
    this.pushHudSnapshot(0, true, false);
  }

  pause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
    }
  }

  resume() {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
    }
  }

  returnToMenu() {
    this.state = 'MENU';
    this.orbs = [];
    this.popups = [];
    this.victoryParticles = [];
    this.rails.reset();
    this.slider.reset();
  }

  triggerWarning(message, duration = 2.4) {
    this.warningText = message;
    this.warningTimer = duration;
  }

  addPopup(text, x, y, color = '#67e8f9') {
    this.popups.push({
      text,
      x,
      y,
      vy: -38,
      life: 1.25,
      maxLife: 1.25,
      color,
    });
  }

  spawnVictoryBurst() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    for (let i = 0; i < 65; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 240;
      this.victoryParticles.push({
        x: w * 0.5,
        y: h * 0.5,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        radius: 2.5 + Math.random() * 3,
        life: 1.8 + Math.random() * 0.9,
        maxLife: 2.7,
        color: i % 3 === 0 ? '#34d399' : i % 2 === 0 ? '#38bdf8' : '#c084fc',
      });
    }
  }

  getTutorialMessage() {
    if (this.currentLevel !== 1) return null;
    if (this.elapsed < 11) {
      return 'Step 1: UMBRA (Left) & PENUMBRA (Right) motors share circuit power. Drag the Slider or press A/D or ←/→.';
    }
    if (this.elapsed < 23) {
      return 'Step 2: Keep the Slider inside the glowing Target Zone as the solar shadow drifts across the dome.';
    }
    if (this.elapsed < 38) {
      return 'Step 3: Two horizontal Energy Rails carry Cyan (+) and Purple (−) nodes. Identical charges must NEVER touch on the same rail!';
    }
    if (this.elapsed < 50) {
      return 'Step 4: Click any moving node (or press Space / W / S / ↑ / ↓) to switch its rail before identical charges collide.';
    }
    return 'Final Step: Maintain circuit stability until 00:00 to complete the Controlled Tutorial Room!';
  }

  unlockAchievement(id, title) {
    if (this.unlockedAchievements.has(id)) return;
    this.unlockedAchievements.add(id);
    if (this.callbacks.onAchievement) {
      this.callbacks.onAchievement(title);
    }
  }

  getPerformanceRating(isVictory) {
    if (!isVictory) {
      return this.elapsed >= this.config.duration * 0.65 ? 'C' : 'D';
    }
    if (this.health >= 90 && this.peakCombo >= 2.5) return 'S';
    if (this.health >= 70) return 'A';
    return 'B';
  }

  pushHudSnapshot(diff, isBalanced, isWarning) {
    if (!this.callbacks.onHudUpdate) return;
    const stabilityPct = Math.max(0, Math.min(100, Math.round((1 - diff / (this.tolerance * 2.4)) * 100)));
    this.callbacks.onHudUpdate({
      health: this.health,
      umbraHealth: this.leftMotor.motorHealth,
      penumbraHealth: this.rightMotor.motorHealth,
      timeLeft: this.timeLeft,
      duration: this.config.duration,
      score: Math.round(this.score),
      combo: this.combo,
      umbraPower: this.slider.getUmbraPower(),
      penumbraPower: this.slider.getPenumbraPower(),
      stabilityPct,
      status: isBalanced ? 'stable' : isWarning ? 'warning' : 'critical',
      levelBadge: this.config.badge,
      objectiveText:
        this.currentLevel === 1
          ? 'OBJ: Balance both motors & keep identical charges apart (60s)'
          : 'OBJ: Survive Solar Shadow waves & fast rail surges (90s)',
      tutorialText: this.getTutorialMessage(),
      warningText: this.warningTimer > 0 ? this.warningText : null,
    });
  }

  update(dt) {
    // Freeze everything cleanly when paused
    if (this.state === 'PAUSED') {
      return;
    }

    // Always animate background in menu/victory/playing
    this.bg.update(dt);

    // Animate victory burst particles
    for (let i = this.victoryParticles.length - 1; i >= 0; i--) {
      const vp = this.victoryParticles[i];
      vp.x += vp.vx * dt;
      vp.y += vp.vy * dt;
      vp.vx *= 0.985;
      vp.vy *= 0.985;
      vp.life -= dt;
      if (vp.life <= 0) this.victoryParticles.splice(i, 1);
    }

    if (this.state === 'MENU') {
      const t = this.bg.time;
      this.shadowPos = 0.5 + 0.35 * Math.sin(t * 0.35);
      this.secondaryShadowPos = null;
      this.leftMotor.update(dt, 50, 50);
      this.rightMotor.update(dt, 50, 50);
      return;
    }

    // Fade out level transition overlay smoothly
    if (this.transitionAlpha > 0) {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 2.1);
    }

    if (this.state !== 'PLAYING' || this.tutorialPaused) {
      return;
    }

    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.config.duration - this.elapsed);

    // Check Victory
    if (this.timeLeft <= 0) {
      const integrityBonus = Math.round(this.health * 15);
      const levelBonus = this.currentLevel === 2 ? 1000 : 500;
      this.score += integrityBonus + levelBonus;
      if (this.health >= 90) {
        this.unlockAchievement('iron', 'Iron Observatory (≥90% Integrity)');
      }
      if (this.currentLevel === 2) {
        this.unlockAchievement('shadow_master', 'Shadow Master (Level 2 Cleared)');
      }
      this.state = 'VICTORY';
      this.spawnVictoryBurst();
      if (this.currentLevel === 1) {
        this.sound.playLevelComplete();
      } else {
        this.sound.playVictory();
      }
      if (this.callbacks.onVictory) {
        this.callbacks.onVictory({
          level: this.currentLevel,
          score: Math.round(this.score),
          health: Math.round(this.health),
          peakCombo: this.peakCombo,
          rating: this.getPerformanceRating(true),
        });
      }
      return;
    }

    // Adaptive Difficulty Progression (gradual scaling 0..1 over survival duration)
    const progressFrac = Math.min(1, this.elapsed / this.config.duration);
    const difficultyBoost = this.currentLevel === 2 ? 1 + progressFrac * 0.55 : 1 + progressFrac * 0.2;
    const adaptiveTolerance = this.config.baseTolerance * (1 - progressFrac * (this.currentLevel === 2 ? 0.25 : 0.14));
    if (!this.surgeActive) {
      this.tolerance = adaptiveTolerance;
    }

    // 1. Update Moving Umbra & Penumbra Shadow Zones (with dynamic direction changes)
    const s = this.config.shadowSpeed * (this.currentLevel === 2 ? 1 + progressFrac * 0.38 : 1 + progressFrac * 0.12);
    const dirFlip = this.currentLevel === 2 && progressFrac > 0.5 ? -1 : 1;
    if (this.currentLevel === 1) {
      this.shadowPos = 0.5 + 0.28 * Math.sin(this.elapsed * s);
      this.secondaryShadowPos = null;
    } else {
      this.shadowPos =
        0.5 +
        dirFlip * 0.28 * Math.sin(this.elapsed * s) +
        0.14 * Math.sin(this.elapsed * s * 2.25 + 1.1);
      this.secondaryShadowPos = 0.5 + 0.36 * Math.cos(this.elapsed * s * 0.9 * dirFlip);
    }
    this.shadowPos = Math.max(0.08, Math.min(0.92, this.shadowPos));

    // 2. Circuit Surge events (Level 2) with shorter intervals over time
    if (this.config.surgeEnabled) {
      if (this.surgeActive) {
        this.surgeTimer -= dt;
        if (this.surgeTimer <= 0) {
          this.surgeActive = false;
          this.surgeOffset = 0;
          this.tolerance = adaptiveTolerance;
          this.nextSurgeIn = Math.max(5.5, (10 - progressFrac * 4) + Math.random() * 2.5);
        }
      } else {
        this.nextSurgeIn -= dt;
        if (this.nextSurgeIn <= 0) {
          this.surgeActive = true;
          this.surgeTimer = 5.0;
          this.surgeOffset = (Math.random() > 0.5 ? 1 : -1) * (0.13 + progressFrac * 0.04);
          this.tolerance = adaptiveTolerance * 0.85;
          this.triggerWarning('⚡ SOLAR SHADOW SURGE! ADJUST POTENTIOMETER!', 2.5);
          this.sound.playWarning();
        }
      }
    }

    // Optimal slider position responds directly to shadow position + surge
    this.optimalPos = Math.max(0.12, Math.min(0.88, this.shadowPos + this.surgeOffset));

    // 3. Update Slider & Motors
    this.slider.update(dt);
    if (Math.abs(this.slider.pos - this.lastSliderSoundPos) > 0.035) {
      this.sound.playSliderMove(this.slider.pos);
      this.lastSliderSoundPos = this.slider.pos;
    }
    const umbraPower = this.slider.getUmbraPower();
    const penumbraPower = this.slider.getPenumbraPower();

    const targetUmbra = (1 - this.optimalPos) * 100;
    const targetPenumbra = this.optimalPos * 100;

    this.leftMotor.update(dt, umbraPower, targetUmbra);
    this.rightMotor.update(dt, penumbraPower, targetPenumbra);

    // 4. Update Dual Horizontal Energy Rails & Charge Collisions
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const nodeInterval = Math.max(1.35, this.config.nodeInterval / difficultyBoost);
    const nodeSpeed = this.config.nodeSpeed * difficultyBoost;
    const railResult = this.rails.update(dt, w, h, nodeInterval, nodeSpeed);

    if (railResult.clearedCount > 0) {
      this.score += railResult.clearedCount * 60 * this.combo;
    }
    if (this.elapsed >= 30 && this.collisionCount === 0) {
      this.unlockAchievement('guardian', 'Circuit Guardian (30s Collision-Free)');
    }

    if (railResult.collisions.length > 0) {
      this.collisionCount += railResult.collisions.length;
      for (const col of railResult.collisions) {
        this.health = Math.max(0, this.health - 12);
        this.leftMotor.motorHealth = Math.max(0, this.leftMotor.motorHealth - 10);
        this.rightMotor.motorHealth = Math.max(0, this.rightMotor.motorHealth - 10);
        this.combo = 1.0;
        this.balanceTimer = 0;
        this.shakeTime = 0.26;
        this.sound.playCollision();
        this.triggerWarning('⚠ CHARGE COLLISION! IDENTICAL NODES TOUCHED ON SAME RAIL!', 2.6);
        this.addPopup('⚠ CHARGE COLLISION -12%', col.x, col.y - 24, '#fb7185');
      }
    }

    // 5. Evaluate Power Balance, Motor Health & Integrity
    const diff = Math.abs(this.slider.pos - this.optimalPos);
    const isBalanced = diff <= this.tolerance;
    const isWarning = diff > this.tolerance && diff <= this.tolerance * 1.9;
    const isCritical = diff > this.tolerance * 1.9;

    if (isBalanced) {
      this.balanceTimer += dt;
      if (!this.wasBalanced) {
        this.sound.playBalanceLock();
      }
      this.combo = Math.min(4.0, 1.0 + Math.floor(this.balanceTimer / 2.5) * 0.5);
      this.peakCombo = Math.max(this.peakCombo, this.combo);
      if (this.combo >= 2.5) {
        this.unlockAchievement('harmony', 'Harmony Adept (x2.5 Multiplier)');
      }
      this.score += 120 * this.combo * dt;
      this.health = Math.min(100, this.health + 1.2 * dt);
      this.leftMotor.motorHealth = Math.min(100, this.leftMotor.motorHealth + 2.0 * dt);
      this.rightMotor.motorHealth = Math.min(100, this.rightMotor.motorHealth + 2.0 * dt);
    } else if (isWarning) {
      this.balanceTimer = Math.max(0, this.balanceTimer - dt * 1.5);
      this.score += 30 * dt;
      this.health -= this.config.drainRate * 0.3 * dt;
      this.leftMotor.motorHealth -= this.config.drainRate * 0.35 * dt;
      this.rightMotor.motorHealth -= this.config.drainRate * 0.35 * dt;
    } else if (isCritical) {
      this.balanceTimer = 0;
      this.combo = 1.0;
      this.health -= this.config.drainRate * dt;
      this.leftMotor.motorHealth -= this.config.drainRate * 0.9 * dt;
      this.rightMotor.motorHealth -= this.config.drainRate * 0.9 * dt;
      this.shakeTime = Math.max(this.shakeTime, 0.1);
      this.sound.playWarning();
      if (this.warningTimer <= 0) {
        this.triggerWarning('⚠ POWER IMBALANCE! ALIGN POTENTIOMETER WITH TARGET ZONE!', 1.5);
      }
    }
    this.wasBalanced = isBalanced;

    if (this.warningTimer > 0) {
      this.warningTimer = Math.max(0, this.warningTimer - dt);
    }

    // 6. Stabilizer Orbs on the Central Control Rail
    this.orbTimer -= dt;
    if (this.orbTimer <= 0) {
      this.orbTimer = this.config.orbInterval;
      this.orbs.push({
        pos: 0.15 + Math.random() * 0.7,
        life: 6.5,
        pulse: 0,
      });
    }

    const railG = this.slider.getGeometry(w, h);
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.life -= dt;
      orb.pulse += dt * 5;
      if (Math.abs(this.slider.pos - orb.pos) <= 0.045) {
        this.score += Math.round(250 * this.combo);
        this.health = Math.min(100, this.health + 8);
        this.leftMotor.motorHealth = Math.min(100, this.leftMotor.motorHealth + 8);
        this.rightMotor.motorHealth = Math.min(100, this.rightMotor.motorHealth + 8);
        this.sound.playOrbCollect();
        const ox = railG.leftX + orb.pos * railG.length;
        this.addPopup('+250 STABILIZED', ox, railG.y - 38, '#34d399');
        this.orbs.splice(i, 1);
      } else if (orb.life <= 0) {
        this.orbs.splice(i, 1);
      }
    }

    // 7. Update floating popups & screen shake
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // 8. Check Game Over
    if (this.health <= 0 || this.leftMotor.motorHealth <= 0 || this.rightMotor.motorHealth <= 0) {
      this.health = Math.max(0, this.health);
      this.state = 'GAMEOVER';
      this.sound.playGameOver();
      if (this.callbacks.onGameOver) {
        const reason =
          this.leftMotor.motorHealth <= 0
            ? 'Umbra Core suffered critical failure.'
            : this.rightMotor.motorHealth <= 0
            ? 'Penumbra Core suffered critical failure.'
            : 'Observatory integrity collapsed under shadow circuit instability.';
        this.callbacks.onGameOver({
          score: Math.round(this.score),
          survived: this.elapsed,
          reason,
          rating: this.getPerformanceRating(false),
        });
      }
      return;
    }

    // 9. Push HUD updates
    this.pushHudSnapshot(diff, isBalanced, isWarning);
  }

  draw() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const ctx = this.ctx;

    ctx.save();
    if (this.shakeTime > 0 && this.state === 'PLAYING') {
      const mag = 5;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Background Observatory Dome + Umbra/Penumbra Shadow Bands
    const shadowIntensity = this.currentLevel === 2 ? 0.78 : 0.52;
    this.bg.draw(ctx, w, h, this.shadowPos, shadowIntensity, this.secondaryShadowPos);

    // 2. Dual Horizontal Energy Rails & Moving Charge Nodes
    this.rails.draw(ctx, w, h);

    // 3. Central Potentiometer Slider
    const diff = Math.abs(this.slider.pos - this.optimalPos);
    const isBalanced = diff <= this.tolerance;
    this.slider.draw(ctx, w, h, this.optimalPos, this.tolerance, isBalanced);

    // 4. Stabilizer Orbs
    if (this.state === 'PLAYING') {
      this.drawOrbs(ctx, w, h);
    }

    // 5. Left (UMBRA) and Right (PENUMBRA) Motors
    this.leftMotor.draw(ctx, w, h);
    this.rightMotor.draw(ctx, w, h);

    // 6. Surge Alert Banner & Red Danger Vignette
    if (this.state === 'PLAYING') {
      if (this.surgeActive) {
        ctx.save();
        ctx.fillStyle = 'rgba(168, 85, 247, 0.24)';
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.8)';
        ctx.lineWidth = 1.5;
        const bw = 250;
        const bx = w * 0.5 - bw * 0.5;
        const by = h * 0.25;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, 30, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e9d5ff';
        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚡ SURGE ACTIVE (${this.surgeTimer.toFixed(1)}s)`, w * 0.5, by + 19);
        ctx.restore();
      }

      if (this.health < 35) {
        const pulse = 0.14 + 0.1 * Math.sin(this.bg.time * 8);
        ctx.fillStyle = `rgba(244, 63, 94, ${pulse.toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // 7. Floating Popups & Victory Particles
    for (const p of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.font = '800 14px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    for (const vp of this.victoryParticles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, vp.life / vp.maxLife);
      ctx.fillStyle = vp.color;
      ctx.beginPath();
      ctx.arc(vp.x, vp.y, vp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Smooth Level Transition Fade-In
    if (this.transitionAlpha > 0.01) {
      ctx.fillStyle = `rgba(3, 7, 20, ${this.transitionAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  drawOrbs(ctx, w, h) {
    const g = this.slider.getGeometry(w, h);
    for (const orb of this.orbs) {
      const ox = g.leftX + orb.pos * g.length;
      const oy = g.y;
      const r = 10 + Math.sin(orb.pulse) * 2;

      ctx.save();
      if (this.highGlow) {
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#34d399';
      }
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

window.ShadowCircuitGame = ShadowCircuitGame;
