'use strict';

window.LittleMovesData = (function () {
  const EQUIPMENT_LABELS = {
    wall: 'Wall',
    dumbbells: 'Light dumbbells',
    band: 'Stretch band',
  };

  const MOVES = {
    SQ: {
      id: 'SQ',
      name: 'Squats',
      cue: 'Sit hips back, keep heels down, stand tall.',
      easier: 'Shallow squat',
      equipment: [],
      isFloor: false,
      view: 'side',
      cycleMs: 3600,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Start', t: 0.0 },
        { label: 'Lower', t: 0.5 },
      ],
    },
    WP: {
      id: 'WP',
      name: 'Wall push-ups',
      cue: 'Hands at chest height, bend elbows towards wall, press away with body straight.',
      easier: 'Stand closer',
      equipment: ['wall'],
      isFloor: false,
      view: 'side',
      cycleMs: 3600,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Start', t: 0.0 },
        { label: 'Bend in', t: 0.5 },
      ],
    },
    KR: {
      id: 'KR',
      name: 'Knee raises',
      cue: 'Alternate slow knee lifts with a tall torso.',
      easier: 'Lift lower',
      equipment: [],
      isFloor: false,
      view: 'front',
      cycleMs: 3200,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Left lift', t: 0.25 },
        { label: 'Right lift', t: 0.75 },
      ],
    },
    CR: {
      id: 'CR',
      name: 'Calf raises',
      cue: 'Rise onto balls of feet, lower heels slowly.',
      easier: 'Touch wall for balance',
      equipment: [],
      isFloor: false,
      view: 'side',
      cycleMs: 3200,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Flat feet', t: 0.0 },
        { label: 'Heels lifted', t: 0.5 },
      ],
    },
    CU: {
      id: 'CU',
      name: 'Dumbbell curls',
      cue: 'Keep elbows near ribs, curl light weights, lower slowly.',
      easier: 'Empty hands',
      equipment: ['dumbbells'],
      isFloor: false,
      view: 'front',
      cycleMs: 3600,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Lowered', t: 0.0 },
        { label: 'Curled', t: 0.5 },
      ],
    },
    BA: {
      id: 'BA',
      name: 'Band pull-aparts',
      cue: 'Hold band at chest height, open arms and return with control.',
      easier: 'Mimic without band',
      equipment: ['band'],
      isFloor: false,
      view: 'front',
      cycleMs: 3600,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Arms forward', t: 0.0 },
        { label: 'Band open', t: 0.5 },
      ],
    },
    GB: {
      id: 'GB',
      name: 'Glute bridges',
      cue: 'Lie on your back, knees bent, feet flat. Lift hips without arching, then lower.',
      easier: 'Small lift or standing glute squeeze',
      equipment: [],
      isFloor: true,
      view: 'side',
      cycleMs: 3800,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Hips down', t: 0.0 },
        { label: 'Hips lifted', t: 0.5 },
      ],
    },
    BM: {
      id: 'BM',
      name: 'Brisk march',
      cue: 'Step in place with a relaxed opposite arm swing.',
      easier: 'Slow steps',
      equipment: [],
      isFloor: false,
      view: 'front',
      cycleMs: 1600,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Left step', t: 0.25 },
        { label: 'Right step', t: 0.75 },
      ],
    },
    KE: {
      id: 'KE',
      name: 'Knee to elbow',
      cue: 'Bring opposite shoulder towards lifted knee with a small turn.',
      easier: 'Knee raises',
      equipment: [],
      isFloor: false,
      view: 'front',
      cycleMs: 3000,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Left side', t: 0.25 },
        { label: 'Right side', t: 0.75 },
      ],
    },
    SJ: {
      id: 'SJ',
      name: 'Step jacks',
      cue: 'Step one foot out as arms rise, return and switch. Keep one foot grounded.',
      easier: 'Arms below shoulders',
      equipment: [],
      isFloor: false,
      view: 'front',
      cycleMs: 2600,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Step right', t: 0.25 },
        { label: 'Step left', t: 0.75 },
      ],
    },
    HM: {
      id: 'HM',
      name: 'High-knee march',
      cue: 'March tall, lifting knees only as high as comfortable.',
      easier: 'Brisk march',
      equipment: [],
      isFloor: false,
      view: 'front',
      cycleMs: 1800,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Left knee up', t: 0.25 },
        { label: 'Right knee up', t: 0.75 },
      ],
    },
    GS: {
      id: 'GS',
      name: 'Goblet squats',
      cue: 'Hold one light dumbbell close to chest and sit back.',
      easier: 'Bodyweight squat',
      equipment: ['dumbbells'],
      isFloor: false,
      view: 'side',
      cycleMs: 3800,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Stand tall', t: 0.0 },
        { label: 'Sit back', t: 0.5 },
      ],
    },
    SP: {
      id: 'SP',
      name: 'Dumbbell press',
      cue: 'Press light weights from shoulders overhead without leaning back. Lower slowly.',
      easier: 'Empty hands, shorter reach',
      equipment: ['dumbbells'],
      isFloor: false,
      view: 'front',
      cycleMs: 3600,
      thumbT: 0.5,
      stillPoses: [
        { label: 'At shoulders', t: 0.0 },
        { label: 'Overhead', t: 0.5 },
      ],
    },
    FM: {
      id: 'FM',
      name: 'Fast march',
      cue: 'Quicker short steps with bent arms pumping opposite legs.',
      easier: 'Brisk march',
      equipment: [],
      isFloor: false,
      view: 'front',
      cycleMs: 1150,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Left step', t: 0.25 },
        { label: 'Right step', t: 0.75 },
      ],
    },
    BX: {
      id: 'BX',
      name: 'Shadow boxing',
      cue: 'Punch forward with empty hands, alternate, return to guard. Keep elbows soft.',
      easier: 'Shorter, slower punches',
      equipment: [],
      isFloor: false,
      view: 'front',
      cycleMs: 2000,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Left punch', t: 0.25 },
        { label: 'Right punch', t: 0.75 },
      ],
    },
    RL: {
      id: 'RL',
      name: 'Reverse lunges',
      cue: 'Step back, bend both knees slightly, return and switch sides.',
      easier: 'Backward toe taps',
      equipment: [],
      isFloor: false,
      view: 'side',
      cycleMs: 4200,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Stand tall', t: 0.0 },
        { label: 'Step back', t: 0.25 },
      ],
    },
    MC: {
      id: 'MC',
      name: 'Standing climbers',
      cue: 'Reach overhead and draw one elbow towards the same rising knee. Alternate.',
      easier: 'Low knee raises',
      equipment: [],
      isFloor: false,
      view: 'front',
      cycleMs: 2200,
      thumbT: 0.25,
      stillPoses: [
        { label: 'Left side', t: 0.25 },
        { label: 'Right side', t: 0.75 },
      ],
    },
    DL: {
      id: 'DL',
      name: 'Dumbbell Romanian deadlift',
      cue: 'Soft knees, hips back, weights near thighs, long spine. Stand tall.',
      easier: 'Unloaded hip hinge',
      equipment: ['dumbbells'],
      isFloor: false,
      view: 'side',
      cycleMs: 3800,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Stand tall', t: 0.0 },
        { label: 'Hip hinge', t: 0.5 },
      ],
    },
    RW: {
      id: 'RW',
      name: 'Dumbbell rows',
      cue: 'Hinge with long spine, pull elbows towards hips and lower weights.',
      easier: 'Unloaded standing elbow pulls',
      equipment: ['dumbbells'],
      isFloor: false,
      view: 'side',
      cycleMs: 3600,
      thumbT: 0.5,
      stillPoses: [
        { label: 'Arms long', t: 0.0 },
        { label: 'Elbows pulled', t: 0.5 },
      ],
    },
    SR: {
      id: 'SR',
      name: 'Squat and reach',
      cue: 'Sit back, stand fully, then reach upwards without jumping.',
      easier: 'Shallow squat',
      equipment: [],
      isFloor: false,
      view: 'side',
      cycleMs: 4000,
      thumbT: 0.75,
      stillPoses: [
        { label: 'Squat', t: 0.28 },
        { label: 'Reach up', t: 0.75 },
      ],
    },
  };

  const WARMUP_MOVE = {
    id: 'WU',
    animId: 'BM',
    name: 'Gentle marching',
    cue: 'Easy steps in place with a relaxed arm swing to warm up.',
    easier: 'Seated or slower steps',
    equipment: [],
    isFloor: false,
    cycleMs: 2400,
    stillPoses: [
      { label: 'Left step', t: 0.25 },
      { label: 'Right step', t: 0.75 },
    ],
  };

  const COOLDOWN_MOVE = {
    id: 'CD',
    animId: 'BM',
    name: 'Gradually slower steps',
    cue: 'Ease your steps down gradually and let your breathing settle.',
    easier: 'Gentle sway or stand tall',
    equipment: [],
    isFloor: false,
    cycleMs: 3200,
    stillPoses: [
      { label: 'Easy step', t: 0.25 },
      { label: 'Slow finish', t: 0.75 },
    ],
  };

  const DAYS = [
    { day: 1, title: 'Ease in', minutes: 6, effort: '3–4', workSec: 30, restSec: 30, moves: ['SQ', 'WP', 'KR', 'CR'], briskStepJacks: false },
    { day: 2, title: 'Gentle strength', minutes: 6, effort: '4', workSec: 30, restSec: 30, moves: ['CU', 'SQ', 'BA', 'GB'], briskStepJacks: false },
    { day: 3, title: 'Find a rhythm', minutes: 7, effort: '5', workSec: 35, restSec: 25, moves: ['BM', 'SQ', 'WP', 'KE', 'SJ'], briskStepJacks: false },
    { day: 4, title: 'Full body', minutes: 8, effort: '5–6', workSec: 40, restSec: 20, moves: ['HM', 'GS', 'SP', 'BA', 'SJ', 'GB'], briskStepJacks: false },
    { day: 5, title: 'Quick steps', minutes: 8, effort: '6', workSec: 40, restSec: 20, moves: ['FM', 'SQ', 'BX', 'RL', 'SJ', 'MC'], briskStepJacks: true },
    { day: 6, title: 'Lift and move', minutes: 9, effort: '6', workSec: 40, restSec: 20, moves: ['HM', 'DL', 'WP', 'RW', 'GS', 'SP', 'BX'], briskStepJacks: false },
    { day: 7, title: 'Finish the week', minutes: 9, effort: '6–7', workSec: 40, restSec: 20, moves: ['HM', 'SR', 'BX', 'RL', 'SJ', 'MC', 'FM'], briskStepJacks: true },
    { day: 8, title: 'Take it easy', minutes: 6, effort: '3–4', workSec: 30, restSec: 30, moves: ['BM', 'CR', 'KR', 'BA'], briskStepJacks: false },
    { day: 9, title: 'Steady strength', minutes: 8, effort: '5–6', workSec: 40, restSec: 20, moves: ['SQ', 'WP', 'DL', 'RW', 'CU', 'GB'], briskStepJacks: false },
    { day: 10, title: 'Pick up the pace', minutes: 8, effort: '5–6', workSec: 40, restSec: 20, moves: ['BM', 'SJ', 'BX', 'KE', 'MC', 'FM'], briskStepJacks: false },
    { day: 11, title: 'Light steps', minutes: 7, effort: '4', workSec: 35, restSec: 25, moves: ['BM', 'KR', 'CR', 'BA', 'SJ'], briskStepJacks: false },
    { day: 12, title: 'Strong and steady', minutes: 9, effort: '6', workSec: 40, restSec: 20, moves: ['BM', 'GS', 'RW', 'WP', 'DL', 'SP', 'GB'], briskStepJacks: false },
    { day: 13, title: 'Move with ease', minutes: 7, effort: '4–5', workSec: 35, restSec: 25, moves: ['BM', 'KE', 'SJ', 'CR', 'BX'], briskStepJacks: false },
    { day: 14, title: 'A little stronger', minutes: 9, effort: '6–7', workSec: 40, restSec: 20, moves: ['HM', 'SR', 'BX', 'RL', 'SJ', 'MC', 'FM'], briskStepJacks: true },
  ];

  function getDay(dayNumber) {
    return DAYS.find((d) => d.day === dayNumber) || DAYS[0];
  }

  function getMove(moveId) {
    return MOVES[moveId] || null;
  }

  function getDayEquipment(dayRecord) {
    const order = ['wall', 'dumbbells', 'band'];
    const found = new Set();
    for (const id of dayRecord.moves) {
      const m = MOVES[id];
      if (!m) continue;
      for (const eq of m.equipment) {
        found.add(eq);
      }
    }
    const list = order.filter((k) => found.has(k)).map((k) => EQUIPMENT_LABELS[k]);
    return list.length > 0 ? list : ['No equipment'];
  }

  function getMoveEquipmentLabel(move) {
    if (!move) return '';
    const labels = move.equipment.map((k) => EQUIPMENT_LABELS[k]);
    if (move.isFloor) labels.push('Floor');
    return labels.join(' · ');
  }

  function buildTransitionNote(prevMove, nextMove, isFinalRest) {
    const notes = [];
    if (isFinalRest) {
      if (prevMove && prevMove.isFloor) {
        return 'Floor transition: Roll to your side and stand up slowly for cool-down. Tap Pause for extra time.';
      }
      if (prevMove && prevMove.equipment.length > 0) {
        return 'Set equipment down safely and get ready for cool-down steps.';
      }
      return 'Catch your breath. Cool-down steps are next.';
    }

    if (!nextMove) return 'Take an easy breath before the next move.';

    if (nextMove.isFloor && (!prevMove || !prevMove.isFloor)) {
      notes.push('Floor transition: Come down onto your back, knees bent. Tap Pause for extra time.');
    } else if (prevMove && prevMove.isFloor && !nextMove.isFloor) {
      notes.push('Floor transition: Stand up slowly. Tap Pause for extra time.');
    }

    const prevEq = new Set(prevMove ? prevMove.equipment : []);
    const nextEq = new Set(nextMove.equipment);

    const added = [...nextEq].filter((e) => !prevEq.has(e));
    const removed = [...prevEq].filter((e) => !nextEq.has(e));

    if (added.includes('dumbbells')) {
      if (nextMove.id === 'GS') {
        notes.push('Equipment: Pick up one light dumbbell.');
      } else {
        notes.push('Equipment: Pick up light dumbbells.');
      }
    }
    if (added.includes('band')) {
      notes.push('Equipment: Hold your stretch band.');
    }
    if (added.includes('wall')) {
      notes.push('Equipment: Step over to a clear wall.');
    }

    if (added.length === 0 && removed.length > 0) {
      if (removed.includes('dumbbells')) {
        notes.push('Equipment: Set dumbbells down out of the way.');
      } else if (removed.includes('band')) {
        notes.push('Equipment: Set stretch band aside.');
      } else if (removed.includes('wall')) {
        notes.push('Step into clear floor space.');
      }
    }

    if (notes.length === 0) {
      return 'Shake out your arms and get ready for the next move.';
    }
    return notes.join(' ');
  }

  function buildDayPhases(dayRecord) {
    const phases = [];
    const totalMoves = dayRecord.moves.length;

    phases.push({
      index: 0,
      type: 'warmup',
      label: 'Warm-up',
      title: WARMUP_MOVE.name,
      durationSec: 60,
      moveId: 'WU',
      animId: WARMUP_MOVE.animId,
      cycleMs: WARMUP_MOVE.cycleMs,
      cue: WARMUP_MOVE.cue,
      easier: WARMUP_MOVE.easier,
      stillPoses: WARMUP_MOVE.stillPoses,
      briskOptional: false,
      transitionNote: null,
      moveNumber: 0,
      totalMoves,
    });

    dayRecord.moves.forEach((moveId, idx) => {
      const move = MOVES[moveId];
      if (!move) {
        throw new Error('Invalid move ID: ' + moveId);
      }
      const isBriskSJ = dayRecord.briskStepJacks && moveId === 'SJ';
      const nextMoveId = dayRecord.moves[idx + 1] || null;
      const nextMove = nextMoveId ? MOVES[nextMoveId] : null;
      const isFinalRest = idx === totalMoves - 1;

      phases.push({
        index: phases.length,
        type: 'work',
        label: 'Move ' + (idx + 1) + ' of ' + totalMoves,
        title: move.name,
        durationSec: dayRecord.workSec,
        moveId: move.id,
        animId: move.id,
        cycleMs: isBriskSJ ? 2000 : move.cycleMs,
        cue: isBriskSJ
          ? move.cue + ' Brisk pace is optional.'
          : move.cue,
        easier: move.easier,
        stillPoses: move.stillPoses,
        briskOptional: isBriskSJ,
        transitionNote: null,
        moveNumber: idx + 1,
        totalMoves,
      });

      phases.push({
        index: phases.length,
        type: 'rest',
        label: isFinalRest ? 'Rest · Next: Cool-down' : 'Rest · Next: Move ' + (idx + 2) + ' of ' + totalMoves,
        title: 'Rest',
        durationSec: dayRecord.restSec,
        moveId: isFinalRest ? 'CD' : nextMove.id,
        animId: isFinalRest ? COOLDOWN_MOVE.animId : nextMove.id,
        cycleMs: isFinalRest ? COOLDOWN_MOVE.cycleMs : nextMove.cycleMs,
        cue: buildTransitionNote(move, nextMove, isFinalRest),
        easier: isFinalRest ? COOLDOWN_MOVE.easier : nextMove.easier,
        stillPoses: isFinalRest ? COOLDOWN_MOVE.stillPoses : nextMove.stillPoses,
        previewTitle: isFinalRest ? 'Cool-down: ' + COOLDOWN_MOVE.name : 'Up next: ' + nextMove.name,
        previewEquipment: isFinalRest ? '' : getMoveEquipmentLabel(nextMove),
        isFinalRest,
        briskOptional: false,
        moveNumber: idx + 1,
        totalMoves,
      });
    });

    phases.push({
      index: phases.length,
      type: 'cooldown',
      label: 'Cool-down',
      title: COOLDOWN_MOVE.name,
      durationSec: 60,
      moveId: 'CD',
      animId: COOLDOWN_MOVE.animId,
      cycleMs: COOLDOWN_MOVE.cycleMs,
      cue: COOLDOWN_MOVE.cue,
      easier: COOLDOWN_MOVE.easier,
      stillPoses: COOLDOWN_MOVE.stillPoses,
      briskOptional: false,
      transitionNote: null,
      moveNumber: totalMoves,
      totalMoves,
    });

    return phases;
  }

  function getTotalSeconds(dayRecord) {
    return buildDayPhases(dayRecord).reduce((sum, p) => sum + p.durationSec, 0);
  }

  return {
    EQUIPMENT_LABELS,
    MOVES,
    WARMUP_MOVE,
    COOLDOWN_MOVE,
    DAYS,
    getDay,
    getMove,
    getDayEquipment,
    getMoveEquipmentLabel,
    buildDayPhases,
    getTotalSeconds,
  };
})();
