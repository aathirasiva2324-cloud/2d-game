// Main Entry Point, UI Wiring, Input Handling & Responsive Canvas Loop

(function () {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const sound = new SoundEngine();

  // Screens
  const screens = {
    menu: document.getElementById('menu-screen'),
    levels: document.getElementById('level-screen'),
    howto: document.getElementById('howto-screen'),
    settings: document.getElementById('settings-screen'),
    tutorial: document.getElementById('interactive-tutorial-panel'),
    pause: document.getElementById('pause-screen'),
    confirmRestart: document.getElementById('confirm-restart-screen'),
    gameover: document.getElementById('gameover-screen'),
    victory: document.getElementById('victory-screen'),
  };
  const hud = document.getElementById('hud');
  const BEST_SCORE_KEY = 'umbra_penumbra_best_score';

  function getBestScore() {
    try {
      return Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  function updateBestScore(score) {
    const prev = getBestScore();
    const best = Math.max(prev, score);
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(best));
    } catch {
      // ignore storage errors
    }
    const menuBest = document.getElementById('menu-best-score');
    if (menuBest) menuBest.textContent = best.toLocaleString();
    return best;
  }

  const TUTORIAL_STEPS = [
    {
      title: '1. What the Two Motors Do',
      body: 'The UMBRA CORE (Left) and PENUMBRA CORE (Right) stabilize the observatory dome. Both motors must stay healthy and powered to prevent circuit collapse.',
    },
    {
      title: '2. How the Potentiometer Slider Works',
      body: 'Control the central horizontal slider by dragging it with your mouse or pressing A / D or ← / → keys.',
    },
    {
      title: '3. How Power Is Distributed',
      body: 'Both motors share 100% of the circuit’s energy. Sliding Left channels more power to Umbra; sliding Right channels more power to Penumbra.',
    },
    {
      title: '4. What Energy Nodes Represent',
      body: 'Cyan (+) and Purple (−) energy nodes travel along the two horizontal rails between the motors, carrying charged plasma.',
    },
    {
      title: '5. Prevent Identical-Charge Collisions',
      body: 'Two identically charged nodes (+/+ or −/−) must NEVER touch on the same rail! Click any node (or press Space / W / S / ↑ / ↓) to switch its rail.',
    },
    {
      title: '6. How Moving Shadows Affect Gameplay',
      body: 'Dark Umbra and glowing purple Penumbra shadow bands sweep across the dome, shifting each motor’s required power. Keep your slider inside the glowing Target Zone!',
    },
    {
      title: '7. How to Win Each Level',
      body: 'Maintain circuit stability, protect motor health, and survive until the countdown timer reaches 00:00!',
    },
  ];
  let tutStepIndex = 0;

  // HUD Elements
  const healthBarFill = document.getElementById('health-bar-fill');
  const healthValue = document.getElementById('health-value');
  const hudLevelBadge = document.getElementById('hud-level-badge');
  const hudObjective = document.getElementById('hud-objective');
  const timerDisplay = document.getElementById('timer-display');
  const timerBarFill = document.getElementById('timer-bar-fill');
  const scoreValue = document.getElementById('score-value');
  const comboBadge = document.getElementById('combo-badge');
  const hudUmbraPct = document.getElementById('hud-umbra-pct');
  const hudPenumbraPct = document.getElementById('hud-penumbra-pct');
  const hudUmbraHp = document.getElementById('hud-umbra-hp');
  const hudPenumbraHp = document.getElementById('hud-penumbra-hp');
  const stabilityBarFill = document.getElementById('stability-bar-fill');
  const stabilityPct = document.getElementById('stability-pct');
  const stabilityStatus = document.getElementById('stability-status');
  const tutorialBanner = document.getElementById('tutorial-banner');
  const tutorialText = document.getElementById('tutorial-text');
  const warningBanner = document.getElementById('warning-banner');
  const warningText = document.getElementById('warning-text');
  const achievementToast = document.getElementById('achievement-toast');
  const achTitle = document.getElementById('ach-title');
  let achTimer = null;

  // Interactive tutorial elements
  const tutStepBadge = document.getElementById('tut-step-badge');
  const tutStepTitle = document.getElementById('tut-step-title');
  const tutStepBody = document.getElementById('tut-step-body');
  const tutDots = document.getElementById('tut-dots');
  const btnTutNext = document.getElementById('btn-tut-next');
  const btnTutSkip = document.getElementById('btn-tut-skip');

  // Volume elements
  const volumeInput = document.getElementById('setting-volume');
  const volumeVal = document.getElementById('volume-val');

  // Sound toggle labels
  const menuSoundLabel = document.getElementById('menu-sound-label');
  const hudSoundBtn = document.getElementById('hud-sound-btn');
  const btnPauseSound = document.getElementById('btn-pause-sound');
  const btnSettingsSound = document.getElementById('btn-settings-sound');
  const btnSettingsGlow = document.getElementById('btn-settings-glow');
  const sensitivityInput = document.getElementById('setting-sensitivity');
  const sensitivityVal = document.getElementById('sensitivity-val');

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function showScreen(name) {
    Object.values(screens).forEach((el) => el.classList.remove('active'));
    if (name && screens[name]) {
      screens[name].classList.add('active');
    }
  }

  function setHudVisible(visible) {
    if (visible) {
      hud.classList.remove('hidden');
      hud.setAttribute('aria-hidden', 'false');
    } else {
      hud.classList.add('hidden');
      hud.setAttribute('aria-hidden', 'true');
    }
  }

  function syncSoundUI() {
    const on = sound.enabled;
    menuSoundLabel.textContent = on ? '🔊 SOUND: ON' : '🔇 SOUND: OFF';
    hudSoundBtn.textContent = on ? '🔊' : '🔇';
    btnPauseSound.textContent = on ? '🔊 SOUND: ON' : '🔇 SOUND: OFF';
    btnSettingsSound.textContent = on ? 'ON' : 'OFF';
    btnSettingsSound.classList.toggle('on', on);
  }

  function toggleSound() {
    sound.setEnabled(!sound.enabled);
    syncSoundUI();
    if (sound.enabled) sound.playClick();
  }

  // Instantiate Game
  const game = new ShadowCircuitGame(canvas, sound, {
    onHudUpdate(data) {
      const hPct = Math.max(0, Math.min(100, Math.round(data.health)));
      healthBarFill.style.width = `${hPct}%`;
      healthValue.textContent = `${hPct}%`;

      if (hPct < 30) {
        healthBarFill.style.background = 'linear-gradient(90deg, #e11d48, #fb7185)';
      } else if (hPct < 60) {
        healthBarFill.style.background = 'linear-gradient(90deg, #d97706, #fbbf24)';
      } else {
        healthBarFill.style.background = 'linear-gradient(90deg, #06b6d4, #38bdf8, #818cf8)';
      }

      hudLevelBadge.textContent = data.levelBadge;
      if (data.objectiveText) hudObjective.textContent = data.objectiveText;
      timerDisplay.textContent = formatTime(data.timeLeft);
      const progress = ((data.duration - data.timeLeft) / data.duration) * 100;
      timerBarFill.style.width = `${Math.min(100, Math.max(0, progress))}%`;

      scoreValue.textContent = String(data.score).padStart(6, '0');
      comboBadge.textContent = `x${data.combo.toFixed(1)}`;

      hudUmbraPct.textContent = `${Math.round(data.umbraPower)}%`;
      hudPenumbraPct.textContent = `${Math.round(data.penumbraPower)}%`;
      hudUmbraHp.textContent = `${Math.round(data.umbraHealth)}%`;
      hudPenumbraHp.textContent = `${Math.round(data.penumbraHealth)}%`;
      stabilityBarFill.style.width = `${data.stabilityPct}%`;
      stabilityPct.textContent = `${data.stabilityPct}%`;

      if (data.tutorialText) {
        tutorialBanner.classList.remove('hidden');
        tutorialText.textContent = data.tutorialText;
      } else {
        tutorialBanner.classList.add('hidden');
      }

      if (data.warningText) {
        warningBanner.classList.remove('hidden');
        warningText.textContent = data.warningText;
      } else {
        warningBanner.classList.add('hidden');
      }

      stabilityStatus.className = `stability-tag ${data.status}`;
      stabilityStatus.textContent =
        data.status === 'stable'
          ? 'BALANCED'
          : data.status === 'warning'
          ? 'UNSTABLE'
          : 'CRITICAL';
    },

    onAchievement(title) {
      achTitle.textContent = title;
      achievementToast.classList.remove('hidden');
      if (achTimer) clearTimeout(achTimer);
      achTimer = setTimeout(() => {
        achievementToast.classList.add('hidden');
      }, 3200);
    },

    onGameOver(result) {
      setHudVisible(false);
      const best = updateBestScore(result.score);
      document.getElementById('gameover-reason').textContent = result.reason;
      document.getElementById('go-score').textContent = result.score.toLocaleString();
      document.getElementById('go-time').textContent = formatTime(result.survived);
      document.getElementById('go-best').textContent = best.toLocaleString();
      document.getElementById('go-rating').textContent = result.rating;
      showScreen('gameover');
    },

    onVictory(result) {
      setHudVisible(false);
      const best = updateBestScore(result.score);
      document.getElementById('vic-score').textContent = result.score.toLocaleString();
      document.getElementById('vic-health').textContent = `${result.health}%`;
      document.getElementById('vic-combo').textContent = `x${result.peakCombo.toFixed(1)}`;
      document.getElementById('vic-best').textContent = best.toLocaleString();
      document.getElementById('vic-rating').textContent = result.rating;

      const nextBtn = document.getElementById('btn-vic-next');
      if (result.level === 1) {
        nextBtn.classList.remove('hidden');
        document.getElementById('victory-subtitle').textContent =
          'Controlled Tutorial Room complete! Proceed to Level 2: Solar Shadow Survival.';
      } else {
        nextBtn.classList.add('hidden');
        document.getElementById('victory-subtitle').textContent =
          'Solar Shadow Survival mastered! Both Observatory Motors held in full harmony.';
      }
      showScreen('victory');
    },
  });

  function renderTutorialStep() {
    const step = TUTORIAL_STEPS[tutStepIndex];
    tutStepBadge.textContent = `GUIDE ${tutStepIndex + 1} / ${TUTORIAL_STEPS.length}`;
    tutStepTitle.textContent = step.title;
    tutStepBody.textContent = step.body;
    btnTutNext.textContent =
      tutStepIndex === TUTORIAL_STEPS.length - 1 ? 'START MISSION ▶' : 'CONTINUE →';

    tutDots.innerHTML = '';
    TUTORIAL_STEPS.forEach((_, idx) => {
      const dot = document.createElement('span');
      dot.className = `tut-dot${idx === tutStepIndex ? ' active' : ''}`;
      tutDots.appendChild(dot);
    });
  }

  function closeInteractiveTutorial() {
    game.tutorialPaused = false;
    showScreen(null);
  }

  function launchLevel(levelNum, showGuide = false) {
    showScreen(null);
    setHudVisible(true);
    game.startLevel(levelNum);
    if (levelNum === 1 && showGuide) {
      tutStepIndex = 0;
      game.tutorialPaused = true;
      renderTutorialStep();
      showScreen('tutorial');
    }
  }

  btnTutNext.addEventListener('click', () => {
    if (tutStepIndex < TUTORIAL_STEPS.length - 1) {
      tutStepIndex++;
      renderTutorialStep();
    } else {
      closeInteractiveTutorial();
    }
  });
  btnTutSkip.addEventListener('click', closeInteractiveTutorial);

  // Start menu background music on first user gesture
  function unlockAudioOnce() {
    sound.ensureContext();
    if (game.state === 'MENU') {
      sound.startMenuMusic();
    }
    window.removeEventListener('pointerdown', unlockAudioOnce);
    window.removeEventListener('keydown', unlockAudioOnce);
  }
  window.addEventListener('pointerdown', unlockAudioOnce);
  window.addEventListener('keydown', unlockAudioOnce);

  // ==================== BUTTON WIRING ====================
  document.getElementById('btn-play').addEventListener('click', () => launchLevel(1, true));
  document.getElementById('btn-levels').addEventListener('click', () => showScreen('levels'));
  document.getElementById('btn-howto').addEventListener('click', () => showScreen('howto'));
  document.getElementById('btn-settings').addEventListener('click', () => showScreen('settings'));
  document.getElementById('btn-menu-sound').addEventListener('click', toggleSound);

  document.querySelectorAll('.start-level-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lvl = Number(btn.getAttribute('data-level')) || 1;
      launchLevel(lvl, lvl === 1);
    });
  });

  document.getElementById('btn-levels-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-howto-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-settings-back').addEventListener('click', () => showScreen('menu'));

  btnSettingsSound.addEventListener('click', toggleSound);

  btnSettingsGlow.addEventListener('click', () => {
    const next = !game.highGlow;
    game.setHighGlow(next);
    btnSettingsGlow.textContent = next ? 'HIGH' : 'LOW';
    btnSettingsGlow.classList.toggle('on', next);
  });

  sensitivityInput.addEventListener('input', () => {
    const val = parseFloat(sensitivityInput.value);
    game.slider.sensitivity = val;
    sensitivityVal.textContent = `${val.toFixed(1)}x`;
  });

  volumeInput.addEventListener('input', () => {
    const val = parseFloat(volumeInput.value);
    sound.setVolume(val);
    volumeVal.textContent = `${Math.round(val * 100)}%`;
  });

  // HUD & Pause buttons
  hudSoundBtn.addEventListener('click', toggleSound);
  btnPauseSound.addEventListener('click', toggleSound);

  function triggerPause() {
    if (game.state === 'PLAYING') {
      game.pause();
      showScreen('pause');
    } else if (game.state === 'PAUSED') {
      game.resume();
      showScreen(null);
    }
  }

  document.getElementById('hud-pause-btn').addEventListener('click', triggerPause);
  document.getElementById('btn-resume').addEventListener('click', triggerPause);
  document.getElementById('btn-pause-restart').addEventListener('click', () => {
    showScreen('confirmRestart');
  });
  document.getElementById('btn-confirm-restart-yes').addEventListener('click', () => {
    launchLevel(game.currentLevel, false);
  });
  document.getElementById('btn-confirm-restart-no').addEventListener('click', () => {
    showScreen('pause');
  });
  document.getElementById('btn-pause-menu').addEventListener('click', () => {
    game.returnToMenu();
    setHudVisible(false);
    showScreen('menu');
    sound.startMenuMusic();
  });

  // Game Over & Victory buttons
  document.getElementById('btn-go-retry').addEventListener('click', () => {
    launchLevel(game.currentLevel, false);
  });
  document.getElementById('btn-go-menu').addEventListener('click', () => {
    game.returnToMenu();
    showScreen('menu');
    sound.startMenuMusic();
  });

  document.getElementById('btn-vic-next').addEventListener('click', () => {
    launchLevel(2, false);
  });
  document.getElementById('btn-vic-replay').addEventListener('click', () => {
    launchLevel(game.currentLevel, false);
  });
  document.getElementById('btn-vic-menu').addEventListener('click', () => {
    game.returnToMenu();
    showScreen('menu');
    sound.startMenuMusic();
  });

  // Attach hover/click sound to all buttons
  document.querySelectorAll('.sci-btn, .icon-btn, .toggle-pill').forEach((btn) => {
    btn.addEventListener('mouseenter', () => sound.playHover());
    btn.addEventListener('click', () => {
      if (btn.id !== 'btn-menu-sound' && btn.id !== 'hud-sound-btn' && btn.id !== 'btn-pause-sound' && btn.id !== 'btn-settings-sound') {
        sound.playClick();
      }
    });
  });

  // ==================== INPUT HANDLING ====================
  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (game.state !== 'PLAYING') return;
    sound.ensureContext();
    const { x, y } = getCanvasCoords(e);
    if (game.rails.handlePointerDown(x, y, canvas.clientWidth, canvas.clientHeight)) {
      sound.playClick();
      return;
    }
    if (game.slider.handlePointerDown(x, y, canvas.clientWidth, canvas.clientHeight)) {
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (game.state !== 'PLAYING') {
      canvas.style.cursor = 'default';
      return;
    }
    const { x, y } = getCanvasCoords(e);
    const nodeHovered = game.rails.handlePointerMove(x, y, canvas.clientWidth, canvas.clientHeight);
    game.slider.handlePointerMove(x, y, canvas.clientWidth, canvas.clientHeight);
    canvas.style.cursor = game.slider.isDragging
      ? 'grabbing'
      : nodeHovered
      ? 'pointer'
      : game.slider.isHovered
      ? 'grab'
      : 'default';
  });

  window.addEventListener('pointerup', () => {
    game.slider.handlePointerUp();
    if (game.state === 'PLAYING') {
      canvas.style.cursor = game.slider.isHovered ? 'grab' : 'default';
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      game.slider.setKey('left', true);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      game.slider.setKey('right', true);
    } else if (
      (e.code === 'Space' || e.code === 'KeyW' || e.code === 'KeyS' || e.code === 'ArrowUp' || e.code === 'ArrowDown') &&
      game.state === 'PLAYING'
    ) {
      e.preventDefault();
      if (game.rails.toggleNearestNode()) {
        sound.playClick();
      }
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (game.state === 'PLAYING' || game.state === 'PAUSED') {
        triggerPause();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      game.slider.setKey('left', false);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      game.slider.setKey('right', false);
    }
  });

  // ==================== RESPONSIVE RESIZE & LOOP ====================
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  syncSoundUI();
  updateBestScore(0);

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    game.update(dt);
    game.draw();

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
