(function () {
  'use strict';

  const ML_PER_KG = 35;
  const STORAGE_KEY = 'waterBalance';
  const GLASS_BOTTOM = 268;
  const GLASS_TOP = 20;
  const GLASS_USABLE = GLASS_BOTTOM - GLASS_TOP;

  function clampWeight(w) {
    const n = Number(w);
    if (Number.isNaN(n)) return 70;
    return Math.min(200, Math.max(30, Math.round(n)));
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.date !== todayKey()) {
          parsed.intake = 0;
          parsed.date = todayKey();
        }
        return {
          weight: clampWeight(parsed.weight != null ? parsed.weight : 70),
          glassMl: [200, 250, 300].indexOf(parsed.glassMl) !== -1 ? parsed.glassMl : 250,
          intake: Math.max(0, parsed.intake != null ? parsed.intake : 0),
          date: todayKey(),
        };
      }
    } catch (e) {
      /* ignore corrupt storage */
    }
    return { weight: 70, glassMl: 250, intake: 0, date: todayKey() };
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* private mode or quota */
    }
  }

  function dailyNorm(state) {
    return Math.round(state.weight * ML_PER_KG);
  }

  function progressPercent(state) {
    const norm = dailyNorm(state);
    if (norm <= 0) return 0;
    return Math.min(100, Math.round((state.intake / norm) * 100));
  }

  function buildWavePath(offsetY, amplitude) {
    const y = offsetY;
    const a = amplitude;
    return 'M -20 ' + y + ' Q 30 ' + (y - a) + ' 80 ' + y + ' T 180 ' + y + ' T 280 ' + y + ' L 280 280 L -20 280 Z';
  }

  function init() {
    const els = {
      weight: document.getElementById('weight'),
      currentMl: document.getElementById('current-ml'),
      targetMl: document.getElementById('target-ml'),
      progressText: document.getElementById('progress-text'),
      normHint: document.getElementById('norm-hint'),
      drinkBtn: document.getElementById('drink-btn'),
      drinkAmount: document.getElementById('drink-amount'),
      sizeBtns: document.querySelectorAll('.size-btn'),
      waterFill: document.querySelector('.water-fill'),
      wave1: document.querySelector('.water-wave-1'),
      wave2: document.querySelector('.water-wave-2'),
      glassWrapper: document.querySelector('.glass-wrapper'),
      pourOverlay: document.querySelector('.pour-overlay'),
    };

    if (!els.drinkBtn || !els.waterFill) {
      showBootError('Не удалось загрузить интерфейс. Проверьте, что index.html, styles.css и app.js лежат в одной папке.');
      return;
    }

    let state = loadState();

    function updateWaterVisual(animatePour) {
      const norm = dailyNorm(state);
      const ratio = norm > 0 ? Math.min(1, state.intake / norm) : 0;
      const fillHeight = ratio * GLASS_USABLE;
      const waterTop = GLASS_BOTTOM - fillHeight;
      const hasWater = state.intake > 0;

      els.waterFill.setAttribute('y', String(hasWater ? waterTop : GLASS_BOTTOM));
      els.waterFill.setAttribute('height', String(hasWater ? fillHeight + 12 : 0));

      const waveY = waterTop - 4;
      els.wave1.setAttribute('d', hasWater ? buildWavePath(waveY, 6) : buildWavePath(GLASS_BOTTOM, 0));
      els.wave2.setAttribute('d', hasWater ? buildWavePath(waveY + 3, 4) : buildWavePath(GLASS_BOTTOM, 0));

      els.glassWrapper.classList.toggle('complete', ratio >= 1);

      if (animatePour) {
        els.pourOverlay.classList.remove('active');
        void els.pourOverlay.offsetWidth;
        els.pourOverlay.classList.add('active');
        setTimeout(function () {
          els.pourOverlay.classList.remove('active');
        }, 1200);
      }
    }

    function updateUI(animatePour) {
      const norm = dailyNorm(state);
      const pct = progressPercent(state);

      els.weight.value = state.weight;
      els.currentMl.textContent = state.intake;
      els.targetMl.textContent = norm;
      els.drinkAmount.textContent = '+' + state.glassMl + ' мл';
      els.normHint.textContent = 'Норма: ~' + norm + ' мл в день (' + ML_PER_KG + ' мл на кг)';

      if (pct >= 100) {
        els.progressText.textContent = 'Норма выполнена!';
        els.progressText.classList.add('complete');
      } else {
        els.progressText.textContent = pct + '% от нормы';
        els.progressText.classList.remove('complete');
      }

      for (let i = 0; i < els.sizeBtns.length; i++) {
        const btn = els.sizeBtns[i];
        const ml = Number(btn.getAttribute('data-ml'));
        const active = ml === state.glassMl;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-checked', String(active));
      }

      updateWaterVisual(animatePour);
    }

    function drinkGlass() {
      state.intake += state.glassMl;
      saveState(state);

      els.currentMl.classList.remove('bump');
      void els.currentMl.offsetWidth;
      els.currentMl.classList.add('bump');

      els.drinkBtn.classList.add('pulse');
      setTimeout(function () {
        els.drinkBtn.classList.remove('pulse');
      }, 400);

      updateUI(true);
    }

    function onWeightChange() {
      state.weight = clampWeight(els.weight.value);
      els.weight.value = state.weight;
      saveState(state);
      updateUI(false);
    }

    function onSizeSelect(ml) {
      state.glassMl = ml;
      saveState(state);
      updateUI(false);
    }

    function checkMidnightReset() {
      if (state.date !== todayKey()) {
        state.date = todayKey();
        state.intake = 0;
        saveState(state);
        updateUI(false);
      }
    }

    els.drinkBtn.addEventListener('click', drinkGlass);
    els.weight.addEventListener('change', onWeightChange);
    els.weight.addEventListener('blur', onWeightChange);

    for (let i = 0; i < els.sizeBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          onSizeSelect(Number(btn.getAttribute('data-ml')));
        });
      })(els.sizeBtns[i]);
    }

    document.addEventListener('visibilitychange', checkMidnightReset);
    setInterval(checkMidnightReset, 60000);

    updateUI(false);
  }

  function showBootError(message) {
    var box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:1rem;z-index:9999;padding:1rem;background:#7f1d1d;color:#fff;border-radius:12px;font:600 14px/1.5 system-ui,sans-serif;';
    box.textContent = message;
    document.body.appendChild(box);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
