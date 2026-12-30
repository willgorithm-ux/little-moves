'use strict';

(function () {
  const Data = window.LittleMovesData;
  const Anim = window.LittleMovesAnim;

  const STORAGE_KEY = 'littleMoves.v1';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 56; // 351.858...

  // Storage abstraction with safe in-memory fallback
  let storageBlocked = false;
  let memoryStore = {
    version: 1,
    completedDays: [],
    prefs: {
      sound: false,
      motion: 'auto', // 'auto' | 'on' | 'off'
    },
  };

  function sanitizeState(raw) {
    const clean = {
      version: 1,
      completedDays: [],
      prefs: {
        sound: false,
        motion: 'auto',
      },
    };
    if (!raw || typeof raw !== 'object') return clean;
    if (Array.isArray(raw.completedDays)) {
      const valid = new Set();
      for (const n of raw.completedDays) {
        const num = Number(n);
        if (Number.isInteger(num) && num >= 1 && num <= 14) {
          valid.add(num);
        }
      }
      clean.completedDays = [...valid].sort((a, b) => a - b);
    }
    if (raw.prefs && typeof raw.prefs === 'object') {
      clean.prefs.sound = Boolean(raw.prefs.sound);
      if (raw.prefs.motion === 'on' || raw.prefs.motion === 'off' || raw.prefs.motion === 'auto') {
        clean.prefs.motion = raw.prefs.motion;
      }
    }
    return clean;
  }

  function loadStore() {
    try {
      const str = window.localStorage.getItem(STORAGE_KEY);
      // Probe writeability without clobbering existing data
      if (str === null) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryStore));
      } else {
        memoryStore = sanitizeState(JSON.parse(str));
      }
      storageBlocked = false;
    } catch (_) {
      storageBlocked = true;
    }
    return memoryStore;
  }

  function saveStore() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryStore));
      storageBlocked = false;
    } catch (_) {
      storageBlocked = true;
    }
    updateStorageNote();
  }

  function isDayComplete(dayNum) {
    return memoryStore.completedDays.includes(dayNum);
  }

  function markDayComplete(dayNum) {
    if (!memoryStore.completedDays.includes(dayNum)) {
      memoryStore.completedDays.push(dayNum);
      memoryStore.completedDays.sort((a, b) => a - b);
      saveStore();
    }
  }

  function clearAllProgress() {
    memoryStore.completedDays = [];
    saveStore();
  }

  function getFirstUnfinishedDay() {
    for (let d = 1; d <= 14; d++) {
      if (!isDayComplete(d)) return d;
    }
    return 14;
  }

  // Motion preference respecting prefers-reduced-motion
  const reducedMotionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function isReducedMotionEffective() {
    if (memoryStore.prefs.motion === 'off') return true;
    if (memoryStore.prefs.motion === 'on') return false;
    return Boolean(reducedMotionMQ && reducedMotionMQ.matches);
  }

  function toggleMotionPref() {
    const currentlyReduced = isReducedMotionEffective();
    memoryStore.prefs.motion = currentlyReduced ? 'on' : 'off';
    saveStore();
    syncPreferenceButtons();
    if (playerStage && appState.view === 'player') {
      playerStage.setReduced(isReducedMotionEffective());
      updateStillPlayButton();
    }
  }

  function toggleSoundPref() {
    memoryStore.prefs.sound = !memoryStore.prefs.sound;
    saveStore();
    syncPreferenceButtons();
    if (memoryStore.prefs.sound) {
      playChime('gentle');
    }
  }

  // Gentle local Web Audio transition chime (off by default)
  let audioCtx = null;

  function playChime(kind) {
    if (!memoryStore.prefs.sound) return;
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) {
        audioCtx = new AudioContextCtor();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      const now = audioCtx.currentTime;
      const notes = kind === 'finish' ? [523.25, 659.25, 783.99] : kind === 'rest' ? [523.25, 440] : [440, 587.33];
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.12);
        gain.gain.setValueAtTime(0.001, now + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.32);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.35);
      });
    } catch (_) {
      // Never block session on audio error
    }
  }

  // Screen-reader phase announcer (phase changes ONLY)
  const srAnnouncer = document.getElementById('sr-announcer');
  let lastAnnouncement = '';

  function announce(text) {
    if (!srAnnouncer || !text) return;
    if (text === lastAnnouncement) {
      srAnnouncer.textContent = '';
      setTimeout(() => {
        srAnnouncer.textContent = text;
      }, 30);
    } else {
      lastAnnouncement = text;
      srAnnouncer.textContent = text;
    }
  }

  // App state
  const appState = {
    view: 'overview', // 'overview' | 'player' | 'finish'
    selectedDay: 1,
    visibleWeek: 1, // 1 (days 1-7) or 2 (days 8-14)
    sheetOpen: false,
    sheetMoveId: null,
    sheetReturnFocusEl: null,
    sheetSavedScrollY: 0,
    activeModal: null, // 'exit' | 'reset' | null
    modalReturnFocusEl: null,
  };

  // Player engine state
  const session = {
    dayRecord: null,
    phases: [],
    phaseIndex: 0,
    phaseEndAt: 0,
    remainingMs: 0,
    lastTickAt: 0,
    wasBlurred: false,
    paused: false,
    pausedWhileAway: false,
    hadSkippedPhases: false,
    rafId: null,
    lastDisplayedSec: -1,
    active: false,
    transitionLock: false,
  };

  // DOM references
  const el = {
    viewOverview: document.getElementById('view-overview'),
    viewPlayer: document.getElementById('view-player'),
    viewFinish: document.getElementById('view-finish'),
    brandSprout: document.getElementById('brand-sprout'),
    headerDayCounter: document.getElementById('header-day-counter'),
    btnWeekPrev: document.getElementById('btn-week-prev'),
    btnWeekNext: document.getElementById('btn-week-next'),
    weekLabel: document.getElementById('week-label'),
    dayStrip: document.getElementById('day-strip'),
    dayKicker: document.getElementById('day-kicker'),
    dayDoneBadge: document.getElementById('day-done-badge'),
    dayTitle: document.getElementById('day-title'),
    metaTime: document.getElementById('meta-time'),
    metaEffort: document.getElementById('meta-effort'),
    metaEquipment: document.getElementById('meta-equipment'),
    dayBanner: document.getElementById('day-banner'),
    intervalSummary: document.getElementById('interval-summary'),
    briskNote: document.getElementById('brisk-note'),
    moveList: document.getElementById('move-list'),
    btnStartSession: document.getElementById('btn-start-session'),
    btnPrefMotion: document.getElementById('btn-pref-motion'),
    prefMotionText: document.getElementById('pref-motion-text'),
    btnPrefSound: document.getElementById('btn-pref-sound'),
    prefSoundText: document.getElementById('pref-sound-text'),
    btnResetProgress: document.getElementById('btn-reset-progress'),
    storageFallbackNote: document.getElementById('storage-fallback-note'),

    // Player
    btnPlayerExit: document.getElementById('btn-player-exit'),
    btnPlayerMotion: document.getElementById('btn-player-motion'),
    playerMotionLabel: document.getElementById('player-motion-label'),
    btnPlayerSound: document.getElementById('btn-player-sound'),
    playerSoundLabel: document.getElementById('player-sound-label'),
    iconSoundWaves: document.getElementById('icon-sound-waves'),
    iconSoundMute: document.getElementById('icon-sound-mute'),
    playerPhaseLabel: document.getElementById('player-phase-label'),
    playerDayTag: document.getElementById('player-day-tag'),
    playerSegments: document.getElementById('player-segments'),
    playerAwayBanner: document.getElementById('player-away-banner'),
    playerMoveTitle: document.getElementById('player-move-title'),
    playerPreviewChip: document.getElementById('player-preview-chip'),
    playerStage: document.getElementById('player-stage'),
    btnStagePlayStill: document.getElementById('btn-stage-play-still'),
    playerCue: document.getElementById('player-cue'),
    ringProgress: document.getElementById('ring-progress'),
    timerDigits: document.getElementById('timer-digits'),
    playerNextText: document.getElementById('player-next-text'),
    btnPlayerPrev: document.getElementById('btn-player-prev'),
    btnPlayerToggle: document.getElementById('btn-player-toggle'),
    btnPlayerNext: document.getElementById('btn-player-next'),

    // Finish
    finishHeading: document.getElementById('finish-heading'),
    finishSubtitle: document.getElementById('finish-subtitle'),
    finishMinutes: document.getElementById('finish-minutes'),
    finishCount: document.getElementById('finish-count'),
    finishMilestoneNote: document.getElementById('finish-milestone-note'),
    finishSkippedNote: document.getElementById('finish-skipped-note'),
    finishActionsNormal: document.getElementById('finish-actions-normal'),
    finishActionsSkipped: document.getElementById('finish-actions-skipped'),
    btnFinishReturn: document.getElementById('btn-finish-return'),
    btnFinishReplay: document.getElementById('btn-finish-replay'),
    btnFinishMarkComplete: document.getElementById('btn-finish-mark-complete'),
    btnFinishDiscard: document.getElementById('btn-finish-discard'),
    btnFinishReplaySkipped: document.getElementById('btn-finish-replay-skipped'),

    // Move Sheet
    sheetBackdrop: document.getElementById('move-sheet-backdrop'),
    sheetDialog: document.getElementById('move-sheet'),
    sheetTitle: document.getElementById('sheet-title'),
    sheetStage: document.getElementById('sheet-stage'),
    sheetCue: document.getElementById('sheet-cue'),
    sheetEasierText: document.getElementById('sheet-easier-text'),
    sheetEquipmentRow: document.getElementById('sheet-equipment-row'),
    sheetEquipmentText: document.getElementById('sheet-equipment-text'),
    btnSheetCloseX: document.getElementById('btn-sheet-close-x'),
    btnSheetPlayPause: document.getElementById('btn-sheet-playpause'),
    btnSheetReplay: document.getElementById('btn-sheet-replay'),
    btnSheetClose: document.getElementById('btn-sheet-close'),

    // Exit Modal
    exitBackdrop: document.getElementById('exit-modal-backdrop'),
    exitModal: document.getElementById('exit-modal'),
    btnExitResume: document.getElementById('btn-exit-resume'),
    btnExitEnd: document.getElementById('btn-exit-end'),

    // Reset Modal
    resetBackdrop: document.getElementById('reset-modal-backdrop'),
    resetModal: document.getElementById('reset-modal'),
    btnResetCancel: document.getElementById('btn-reset-cancel'),
    btnResetConfirm: document.getElementById('btn-reset-confirm'),
  };

  const sheetStage = Anim.createStageController(el.sheetStage);
  const playerStage = Anim.createStageController(el.playerStage);

  function updateStorageNote() {
    el.storageFallbackNote.hidden = !storageBlocked;
  }

  function syncPreferenceButtons() {
    const reduced = isReducedMotionEffective();
    const soundOn = memoryStore.prefs.sound;

    el.btnPrefMotion.setAttribute('aria-pressed', String(!reduced));
    el.prefMotionText.textContent = reduced ? 'Motion: Still poses' : 'Motion: On';

    el.btnPrefSound.setAttribute('aria-pressed', String(soundOn));
    el.prefSoundText.textContent = soundOn ? 'Chime: On' : 'Chime: Off';

    el.btnPlayerMotion.setAttribute('aria-pressed', String(!reduced));
    el.playerMotionLabel.textContent = reduced ? 'Stills' : 'Motion';

    el.btnPlayerSound.setAttribute('aria-pressed', String(soundOn));
    el.playerSoundLabel.textContent = soundOn ? 'On' : 'Off';
    el.iconSoundWaves.hidden = !soundOn;
    el.iconSoundMute.hidden = soundOn;
  }

  function updateStillPlayButton() {
    if (appState.view !== 'player') return;
    el.btnStagePlayStill.hidden = !isReducedMotionEffective();
  }

  function switchView(nextView) {
    appState.view = nextView;
    document.body.setAttribute('data-view', nextView);
    el.viewOverview.hidden = nextView !== 'overview';
    el.viewPlayer.hidden = nextView !== 'player';
    el.viewFinish.hidden = nextView !== 'finish';
    if (nextView !== 'player') {
      playerStage.destroy();
    }
    window.scrollTo(0, 0);
  }

  // =============================
  // STATE 1: DAY OVERVIEW RENDER
  // =============================
  function renderDayStrip() {
    const startDay = appState.visibleWeek === 1 ? 1 : 8;
    const endDay = startDay + 6;
    el.weekLabel.textContent = `Week ${appState.visibleWeek} · Days ${startDay}–${endDay}`;
    el.btnWeekPrev.disabled = appState.visibleWeek === 1;
    el.btnWeekNext.disabled = appState.visibleWeek === 2;

    const fragment = document.createDocumentFragment();
    for (let d = startDay; d <= endDay; d++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day-btn';
      const done = isDayComplete(d);
      const selected = d === appState.selectedDay;
      if (selected) btn.classList.add('is-selected');
      if (done) btn.classList.add('is-completed');

      btn.setAttribute('data-day', String(d));
      btn.setAttribute('aria-pressed', String(selected));
      btn.setAttribute(
        'aria-label',
        `Day ${d}${done ? ', completed' : ''}${selected ? ', selected' : ''}`
      );

      btn.innerHTML = `<span>${d}</span>${
        done
          ? `<span class="day-tick" aria-hidden="true">
              <svg width="10" height="10" viewBox="0 0 14 14">
                <path d="M2.5 7.4 L5.7 10.6 L11.5 3.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </span>`
          : ''
      }`;

      btn.addEventListener('click', () => {
        appState.selectedDay = d;
        renderOverview();
      });
      fragment.appendChild(btn);
    }
    el.dayStrip.innerHTML = '';
    el.dayStrip.appendChild(fragment);
  }

  function formatEffortText(effort) {
    const raw = String(effort || '').trim();
    const nums = raw.match(/\d+(?:\.\d+)?/g);
    const maxEffort = nums ? Math.max(...nums.map(Number)) : NaN;
    if (Number.isFinite(maxEffort) && maxEffort <= 4) {
      return `Easy (${raw}/10)`;
    }
    return `Effort ${raw} / 10`;
  }

  function getOverviewEquipmentText(dayRecord) {
    const wallLabel = Data.EQUIPMENT_LABELS.wall;
    const items = Data.getDayEquipment(dayRecord).filter(
      (label) => label !== wallLabel && label !== 'No equipment'
    );
    return items.length > 0 ? items.join(', ') : 'No equipment';
  }

  function formatMoveRowTag(move) {
    if (!move) return '';
    const labels = move.equipment.map((k) =>
      k === 'wall' ? 'Setup: Clear wall' : Data.EQUIPMENT_LABELS[k]
    );
    if (move.isFloor) labels.push('Floor');
    return labels.join(' · ');
  }

  function formatSheetSetupText(move) {
    if (!move) return '';
    const labels = move.equipment.map((k) =>
      k === 'wall' ? 'Clear wall' : Data.EQUIPMENT_LABELS[k]
    );
    if (move.isFloor) labels.push('Floor');
    return labels.join(' · ');
  }

  function renderOverview() {
    const dayRecord = Data.getDay(appState.selectedDay);
    const done = isDayComplete(dayRecord.day);

    el.headerDayCounter.textContent = `Day ${dayRecord.day} of 14`;
    el.dayKicker.textContent = `Day ${dayRecord.day}`;
    el.dayDoneBadge.hidden = !done;
    el.dayTitle.textContent = dayRecord.title;
    el.metaTime.textContent = `${dayRecord.minutes} min`;
    el.metaEffort.textContent = formatEffortText(dayRecord.effort);
    el.metaEquipment.textContent = getOverviewEquipmentText(dayRecord);

    el.dayBanner.innerHTML = Anim.renderBannerSVG(dayRecord);

    el.intervalSummary.textContent = `${dayRecord.moves.length} moves · ${dayRecord.workSec}s work / ${dayRecord.restSec}s rest`;
    el.briskNote.hidden = !dayRecord.briskStepJacks;

    const listFrag = document.createDocumentFragment();
    dayRecord.moves.forEach((moveId, idx) => {
      const move = Data.getMove(moveId);
      if (!move) return;
      const isBriskSJ = dayRecord.briskStepJacks && moveId === 'SJ';
      const rowTag = formatMoveRowTag(move);

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'move-row-btn';
      btn.setAttribute('data-move-id', move.id);
      btn.setAttribute(
        'aria-label',
        `${idx + 1}. ${move.name}.${rowTag ? ` ${rowTag}.` : ''} Tap to preview demonstration.`
      );

      btn.innerHTML = `
        <span class="move-thumb" aria-hidden="true">
          ${Anim.renderMoveSVG(move.id, move.thumbT)}
        </span>
        <span class="move-row-body">
          <span class="move-row-name">${move.name}</span>
          <span class="move-row-sub">${isBriskSJ ? 'Brisk pace optional · ' : ''}${move.easier}</span>
          ${rowTag ? `<span class="move-row-tag">${rowTag}</span>` : ''}
        </span>
        <span class="move-row-chevron" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 20 20">
            <path d="M7.5 4.5 L13 10 L7.5 15.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
      `;

      btn.addEventListener('click', () => {
        openMoveSheet(move.id, btn);
      });

      li.appendChild(btn);
      listFrag.appendChild(li);
    });

    el.moveList.innerHTML = '';
    el.moveList.appendChild(listFrag);
    renderDayStrip();
    syncPreferenceButtons();
  }

  // =============================
  // STATE 2: MOVE BOTTOM SHEET
  // =============================
  function getFocusableElements(container) {
    return [...container.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')];
  }

  function openMoveSheet(moveId, triggerEl) {
    const move = Data.getMove(moveId);
    if (!move) return;

    appState.sheetSavedScrollY = window.scrollY;
    appState.sheetReturnFocusEl = triggerEl || document.activeElement;
    appState.sheetMoveId = moveId;
    appState.sheetOpen = true;

    const dayRecord = Data.getDay(appState.selectedDay);
    const isBriskSJ = dayRecord.briskStepJacks && moveId === 'SJ';
    const setupLabel = formatSheetSetupText(move);
    const reduced = isReducedMotionEffective();

    el.sheetTitle.textContent = move.name;
    el.sheetCue.textContent = isBriskSJ ? `${move.cue} Brisk pace is optional.` : move.cue;
    el.sheetEasierText.textContent = move.easier;

    if (setupLabel) {
      el.sheetEquipmentRow.hidden = false;
      el.sheetEquipmentText.textContent = setupLabel;
    } else {
      el.sheetEquipmentRow.hidden = true;
    }

    el.sheetBackdrop.hidden = false;
    el.sheetDialog.scrollTop = 0;
    document.body.classList.add('modal-open');

    sheetStage.setMove({
      animId: move.id,
      cycleMs: isBriskSJ ? 2000 : move.cycleMs,
      stillPoses: move.stillPoses,
      moveName: move.name,
      reduced,
      paused: false,
    });

    updateSheetPlayPauseLabel();
    try {
      el.btnSheetCloseX.focus({ preventScroll: true });
    } catch (_) {
      el.btnSheetCloseX.focus();
    }
  }

  function updateSheetPlayPauseLabel() {
    if (sheetStage.isReduced() || sheetStage.isPaused()) {
      el.btnSheetPlayPause.textContent = 'Play';
    } else {
      el.btnSheetPlayPause.textContent = 'Pause';
    }
  }

  function closeMoveSheet() {
    if (!appState.sheetOpen) return;
    appState.sheetOpen = false;
    appState.sheetMoveId = null;
    sheetStage.destroy();
    el.sheetBackdrop.hidden = true;
    document.body.classList.remove('modal-open');

    const savedY = appState.sheetSavedScrollY;
    const targetEl = appState.sheetReturnFocusEl;
    if (targetEl && typeof targetEl.focus === 'function') {
      try {
        targetEl.focus({ preventScroll: true });
      } catch (_) {
        targetEl.focus();
      }
    }
    window.scrollTo(0, savedY);
  }

  // =============================
  // STATE 3: ACTIVE SESSION PLAYER
  // =============================
  function stopSessionRaf() {
    if (session.rafId !== null) {
      cancelAnimationFrame(session.rafId);
      session.rafId = null;
    }
  }

  function startSession(dayNumber) {
    if (appState.sheetOpen) closeMoveSheet();
    stopSessionRaf();

    const dayRecord = Data.getDay(dayNumber);
    const phases = Data.buildDayPhases(dayRecord);

    session.dayRecord = dayRecord;
    session.phases = phases;
    session.phaseIndex = 0;
    session.paused = false;
    session.pausedWhileAway = false;
    session.hadSkippedPhases = false;
    session.lastDisplayedSec = -1;
    session.active = true;
    session.transitionLock = false;

    el.playerDayTag.textContent = `Day ${dayRecord.day} · ${dayRecord.title}`;
    buildSegmentsBar(phases.length);
    syncPreferenceButtons();
    switchView('player');
    enterPhase(0, false);
  }

  function buildSegmentsBar(count) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const seg = document.createElement('div');
      seg.className = 'seg-item';
      seg.innerHTML = '<div class="seg-fill"></div>';
      frag.appendChild(seg);
    }
    el.playerSegments.innerHTML = '';
    el.playerSegments.appendChild(frag);
  }

  function updateSegmentsVisual(activeIdx, phaseProgressRatio) {
    const items = el.playerSegments.children;
    const total = items.length;
    for (let i = 0; i < total; i++) {
      const item = items[i];
      const fill = item.firstElementChild;
      if (i < activeIdx) {
        item.classList.add('is-done');
        fill.style.width = '100%';
      } else if (i === activeIdx) {
        item.classList.remove('is-done');
        const pct = Math.max(0, Math.min(100, phaseProgressRatio * 100));
        fill.style.width = `${pct.toFixed(1)}%`;
      } else {
        item.classList.remove('is-done');
        fill.style.width = '0%';
      }
    }
    const overallPct = Math.round(((activeIdx + phaseProgressRatio) / Math.max(1, total)) * 100);
    el.playerSegments.setAttribute('aria-valuenow', String(overallPct));
  }

  function formatNextPhaseText(nextPhase) {
    if (!nextPhase) return 'Finish session';
    if (nextPhase.type === 'rest') {
      return `Rest (${nextPhase.durationSec}s)`;
    }
    if (nextPhase.type === 'cooldown') {
      return `Cool-down (${nextPhase.durationSec}s)`;
    }
    return `${nextPhase.title} (${nextPhase.durationSec}s)`;
  }

  function enterPhase(idx, playSound) {
    stopSessionRaf();
    if (idx < 0) idx = 0;
    if (idx >= session.phases.length) {
      finishSession();
      return;
    }

    session.phaseIndex = idx;
    const phase = session.phases[idx];
    const nextPhase = session.phases[idx + 1] || null;

    const now = performance.now();
    session.remainingMs = phase.durationSec * 1000;
    session.lastTickAt = now;
    session.phaseEndAt = now + session.remainingMs;
    session.lastDisplayedSec = -1;
    session.wasBlurred = false;
    session.paused = false;
    session.pausedWhileAway = false;
    el.playerAwayBanner.hidden = true;

    el.playerPhaseLabel.textContent = phase.label;
    el.playerMoveTitle.textContent = phase.title;
    el.playerCue.textContent = phase.cue;
    el.playerNextText.textContent = formatNextPhaseText(nextPhase);
    el.btnPlayerPrev.disabled = idx === 0;
    el.btnPlayerToggle.textContent = 'Pause';

    if (phase.type === 'rest' && phase.previewTitle) {
      el.playerPreviewChip.hidden = false;
      el.playerPreviewChip.textContent = phase.previewEquipment
        ? `${phase.previewTitle} · ${phase.previewEquipment}`
        : phase.previewTitle;
    } else if (phase.briskOptional) {
      el.playerPreviewChip.hidden = false;
      el.playerPreviewChip.textContent = 'Brisk pace optional';
    } else {
      el.playerPreviewChip.hidden = true;
    }

    // Prepare current visual (and next visual is instant local SVG)
    const reduced = isReducedMotionEffective();
    playerStage.setMove({
      animId: phase.animId,
      cycleMs: phase.cycleMs,
      stillPoses: phase.stillPoses,
      moveName: phase.type === 'rest' ? phase.previewTitle : phase.title,
      reduced,
      paused: false,
    });
    updateStillPlayButton();

    updateCountdownUI(session.remainingMs, phase.durationSec * 1000);
    updateSegmentsVisual(idx, 0);

    // Announce phase change ONLY (never per-second ticks)
    if (phase.type === 'rest') {
      announce(`Rest, ${phase.durationSec} seconds. ${phase.previewTitle}.`);
    } else if (phase.type === 'work') {
      announce(`${phase.label}: ${phase.title}, ${phase.durationSec} seconds.`);
    } else {
      announce(`${phase.label}: ${phase.title}, ${phase.durationSec} seconds.`);
    }

    if (playSound) {
      playChime(phase.type === 'rest' ? 'rest' : 'work');
    }

    session.rafId = requestAnimationFrame(tickSession);
  }

  function updateCountdownUI(remainingMs, totalMs) {
    const clampedMs = Math.max(0, remainingMs);
    const secs = Math.ceil(clampedMs / 1000);
    if (secs !== session.lastDisplayedSec) {
      session.lastDisplayedSec = secs;
      el.timerDigits.textContent = String(secs);
    }
    const elapsedRatio = 1 - clampedMs / Math.max(1, totalMs);
    const offset = RING_CIRCUMFERENCE * Math.max(0, Math.min(1, elapsedRatio));
    el.ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE.toFixed(2)}`;
    el.ringProgress.style.strokeDashoffset = `${offset.toFixed(2)}`;
    updateSegmentsVisual(session.phaseIndex, Math.max(0, Math.min(1, elapsedRatio)));
  }

  function tickSession() {
    if (!session.active || session.paused) {
      session.rafId = null;
      return;
    }
    if (document.hidden || document.visibilityState === 'hidden') {
      pauseSession(true);
      return;
    }
    const now = performance.now();
    const gapMs = now - session.lastTickAt;
    if ((session.wasBlurred && gapMs > 1500) || gapMs > 4000) {
      pauseSession(true);
      return;
    }
    if (session.wasBlurred && gapMs <= 1000 && typeof document.hasFocus === 'function' && document.hasFocus()) {
      session.wasBlurred = false;
    }
    const phase = session.phases[session.phaseIndex];
    const totalMs = phase.durationSec * 1000;
    const remainingMs = session.phaseEndAt - now;

    if (remainingMs <= 0) {
      session.remainingMs = 0;
      session.lastTickAt = now;
      updateCountdownUI(0, totalMs);
      session.rafId = null;
      const nextIdx = session.phaseIndex + 1;
      if (nextIdx >= session.phases.length) {
        finishSession();
      } else {
        enterPhase(nextIdx, true);
      }
      return;
    }

    session.lastTickAt = now;
    session.remainingMs = remainingMs;
    updateCountdownUI(remainingMs, totalMs);
    session.rafId = requestAnimationFrame(tickSession);
  }

  function pauseSession(dueToVisibility) {
    if (!session.active || session.paused) return;
    const now = performance.now();
    const phase = session.phases[session.phaseIndex];
    session.paused = true;
    const gapMs = now - session.lastTickAt;
    if (!dueToVisibility || gapMs <= 1000) {
      session.remainingMs = Math.max(0, session.phaseEndAt - now);
    }
    stopSessionRaf();
    if (phase) {
      updateCountdownUI(session.remainingMs, phase.durationSec * 1000);
    }
    playerStage.setPaused(true);
    el.btnPlayerToggle.textContent = 'Resume';

    if (dueToVisibility) {
      session.pausedWhileAway = true;
      el.playerAwayBanner.hidden = false;
    } else {
      announce('Session paused.');
    }
  }

  function resumeSession() {
    if (!session.active || !session.paused) return;
    const now = performance.now();
    session.paused = false;
    session.pausedWhileAway = false;
    session.wasBlurred = false;
    session.lastTickAt = now;
    el.playerAwayBanner.hidden = true;
    session.phaseEndAt = now + session.remainingMs;
    playerStage.setPaused(false);
    el.btnPlayerToggle.textContent = 'Pause';
    announce('Session resumed.');
    stopSessionRaf();
    session.rafId = requestAnimationFrame(tickSession);
  }

  function stepPhase(delta) {
    if (!session.active || session.transitionLock) return;
    session.transitionLock = true;
    if (delta > 0) {
      // Skipping forward before phase finishes naturally
      if (session.remainingMs > 1000) {
        session.hadSkippedPhases = true;
      }
      const nextIdx = session.phaseIndex + 1;
      if (nextIdx >= session.phases.length) {
        session.transitionLock = false;
        finishSession();
        return;
      }
      enterPhase(nextIdx, false);
    } else if (delta < 0) {
      const prevIdx = Math.max(0, session.phaseIndex - 1);
      enterPhase(prevIdx, false);
    }
    setTimeout(() => {
      session.transitionLock = false;
    }, 120);
  }

  function abandonSession() {
    stopSessionRaf();
    session.active = false;
    session.paused = false;
    closeModal();
    renderOverview();
    switchView('overview');
  }

  // =============================
  // STATE 4: FINISH SCREEN
  // =============================
  function finishSession() {
    stopSessionRaf();
    session.active = false;
    session.paused = false;

    const dayRecord = session.dayRecord;
    const skipped = session.hadSkippedPhases;

    if (!skipped) {
      markDayComplete(dayRecord.day);
    }

    playChime('finish');
    renderFinishScreen(dayRecord, skipped);
    switchView('finish');
    announce(`Day ${dayRecord.day} complete.`);
  }

  function renderFinishScreen(dayRecord, skipped) {
    const completedCount = memoryStore.completedDays.length;
    const remainingCount = 14 - completedCount;

    el.finishHeading.textContent = 'Day complete';
    el.finishSubtitle.textContent = `Day ${dayRecord.day} · ${dayRecord.title}`;
    el.finishMinutes.textContent = `${dayRecord.minutes} min`;
    el.finishCount.textContent = `${completedCount} / 14`;

    if (dayRecord.day === 14) {
      el.finishMilestoneNote.hidden = false;
      if (completedCount === 14) {
        el.finishMilestoneNote.textContent = '14 days complete. You can replay any session whenever you like.';
      } else {
        const dayWord = remainingCount === 1 ? 'day' : 'days';
        el.finishMilestoneNote.textContent = `${remainingCount} ${dayWord} remaining in the 14-day plan. Choose any unfinished day or replay a favourite.`;
      }
    } else if (completedCount === 14) {
      el.finishMilestoneNote.hidden = false;
      el.finishMilestoneNote.textContent = '14 days complete. You can replay any session whenever you like.';
    } else {
      el.finishMilestoneNote.hidden = true;
    }

    if (skipped) {
      el.finishSkippedNote.hidden = false;
      el.finishActionsNormal.hidden = true;
      el.finishActionsSkipped.hidden = false;
    } else {
      el.finishSkippedNote.hidden = true;
      el.finishActionsNormal.hidden = false;
      el.finishActionsSkipped.hidden = true;
    }
  }

  function returnToPlanAfterFinish() {
    const nextDay = getFirstUnfinishedDay();
    appState.selectedDay = nextDay;
    appState.visibleWeek = nextDay <= 7 ? 1 : 2;
    renderOverview();
    switchView('overview');
  }

  // =============================
  // DIALOG MODALS (EXIT & RESET)
  // =============================
  function openModal(type, triggerEl) {
    appState.activeModal = type;
    appState.modalReturnFocusEl = triggerEl || document.activeElement;
    document.body.classList.add('modal-open');

    if (type === 'exit') {
      el.exitBackdrop.hidden = false;
      el.btnExitResume.focus();
    } else if (type === 'reset') {
      el.resetBackdrop.hidden = false;
      el.btnResetCancel.focus();
    }
  }

  function closeModal() {
    const prev = appState.activeModal;
    if (!prev) return;
    appState.activeModal = null;
    el.exitBackdrop.hidden = true;
    el.resetBackdrop.hidden = true;
    if (!appState.sheetOpen) {
      document.body.classList.remove('modal-open');
    }
    const target = appState.modalReturnFocusEl;
    if (target && typeof target.focus === 'function' && !target.hidden) {
      target.focus();
    }
  }

  // Focus trap & Escape key handling for open dialogs/sheets
  document.addEventListener('keydown', (e) => {
    const activeContainer = appState.sheetOpen
      ? el.sheetDialog
      : appState.activeModal === 'exit'
      ? el.exitModal
      : appState.activeModal === 'reset'
      ? el.resetModal
      : null;

    if (!activeContainer) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      if (appState.sheetOpen) {
        closeMoveSheet();
      } else if (appState.activeModal === 'exit') {
        closeModal();
      } else if (appState.activeModal === 'reset') {
        closeModal();
      }
      return;
    }

    if (e.key === 'Tab') {
      const focusables = getFocusableElements(activeContainer);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Auto-pause on tab hidden, freeze, or lock screen; require Resume on return
  document.addEventListener('visibilitychange', () => {
    if ((document.hidden || document.visibilityState === 'hidden') && session.active && !session.paused) {
      pauseSession(true);
    }
  });

  document.addEventListener('freeze', () => {
    if (session.active && !session.paused) {
      pauseSession(true);
    }
  });

  window.addEventListener('blur', () => {
    if (session.active && !session.paused) {
      session.wasBlurred = true;
    }
  });

  window.addEventListener('pagehide', () => {
    if (session.active && !session.paused) {
      pauseSession(true);
    }
  });

  if (reducedMotionMQ && typeof reducedMotionMQ.addEventListener === 'function') {
    reducedMotionMQ.addEventListener('change', () => {
      syncPreferenceButtons();
      if (appState.view === 'player' && session.active) {
        playerStage.setReduced(isReducedMotionEffective());
        updateStillPlayButton();
      }
    });
  }

  // =============================
  // EVENT WIRING
  // =============================
  el.btnWeekPrev.addEventListener('click', () => {
    if (appState.visibleWeek > 1) {
      appState.visibleWeek = 1;
      renderDayStrip();
    }
  });

  el.btnWeekNext.addEventListener('click', () => {
    if (appState.visibleWeek < 2) {
      appState.visibleWeek = 2;
      renderDayStrip();
    }
  });

  el.btnStartSession.addEventListener('click', () => {
    startSession(appState.selectedDay);
  });

  el.btnPrefMotion.addEventListener('click', toggleMotionPref);
  el.btnPrefSound.addEventListener('click', toggleSoundPref);
  el.btnResetProgress.addEventListener('click', () => {
    openModal('reset', el.btnResetProgress);
  });

  // Move sheet controls
  el.btnSheetClose.addEventListener('click', closeMoveSheet);
  el.btnSheetCloseX.addEventListener('click', closeMoveSheet);
  el.sheetBackdrop.addEventListener('click', (e) => {
    if (e.target === el.sheetBackdrop) closeMoveSheet();
  });
  el.btnSheetPlayPause.addEventListener('click', () => {
    if (sheetStage.isReduced()) {
      sheetStage.setReduced(false);
      sheetStage.setPaused(false);
    } else {
      sheetStage.setPaused(!sheetStage.isPaused());
    }
    updateSheetPlayPauseLabel();
  });
  el.btnSheetReplay.addEventListener('click', () => {
    sheetStage.replay();
    updateSheetPlayPauseLabel();
  });

  // Player controls
  el.btnPlayerMotion.addEventListener('click', toggleMotionPref);
  el.btnPlayerSound.addEventListener('click', toggleSoundPref);
  el.btnStagePlayStill.addEventListener('click', () => {
    if (isReducedMotionEffective()) {
      toggleMotionPref();
    }
  });
  el.btnPlayerToggle.addEventListener('click', () => {
    if (session.paused) {
      resumeSession();
    } else {
      pauseSession(false);
    }
  });
  el.btnPlayerPrev.addEventListener('click', () => stepPhase(-1));
  el.btnPlayerNext.addEventListener('click', () => stepPhase(1));
  el.btnPlayerExit.addEventListener('click', () => {
    pauseSession(false);
    openModal('exit', el.btnPlayerExit);
  });

  // Exit modal controls
  el.btnExitResume.addEventListener('click', () => {
    closeModal();
    resumeSession();
  });
  el.btnExitEnd.addEventListener('click', abandonSession);
  el.exitBackdrop.addEventListener('click', (e) => {
    if (e.target === el.exitBackdrop) {
      closeModal();
    }
  });

  // Reset modal controls
  el.btnResetCancel.addEventListener('click', closeModal);
  el.btnResetConfirm.addEventListener('click', () => {
    clearAllProgress();
    closeModal();
    appState.selectedDay = 1;
    appState.visibleWeek = 1;
    renderOverview();
    announce('Saved progress cleared.');
  });
  el.resetBackdrop.addEventListener('click', (e) => {
    if (e.target === el.resetBackdrop) {
      closeModal();
    }
  });

  // Finish screen controls
  el.btnFinishReturn.addEventListener('click', returnToPlanAfterFinish);
  el.btnFinishReplay.addEventListener('click', () => {
    startSession(session.dayRecord.day);
  });
  el.btnFinishMarkComplete.addEventListener('click', () => {
    markDayComplete(session.dayRecord.day);
    renderFinishScreen(session.dayRecord, false);
    announce(`Day ${session.dayRecord.day} marked complete.`);
  });
  el.btnFinishDiscard.addEventListener('click', () => {
    renderOverview();
    switchView('overview');
  });
  el.btnFinishReplaySkipped.addEventListener('click', () => {
    startSession(session.dayRecord.day);
  });

  // =============================
  // INITIALIZE
  // =============================
  function init() {
    el.brandSprout.innerHTML = Anim.renderSproutMark();
    loadStore();
    updateStorageNote();
    const initialDay = getFirstUnfinishedDay();
    appState.selectedDay = initialDay;
    appState.visibleWeek = initialDay <= 7 ? 1 : 2;
    renderOverview();
    switchView('overview');
  }

  init();
})();
