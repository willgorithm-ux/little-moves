'use strict';

window.LittleMovesAnim = (function () {
  const FLOOR_Y = 196;

  // Consistent palette for Little Moves
  const C = {
    ink: '#103D28',
    cream: '#FFF9EC',
    sage: '#E9EFCE',
    sageDark: '#D2DEB0',
    coral: '#FF804C',
    top: '#D9623B',
    topDark: '#B84A27',
    leggings: '#235B40',
    leggingsBack: '#17402C',
    skin: '#E6AE8C',
    skinBack: '#CE926F',
    hair: '#222126',
    shoe: '#FFFFFF',
    shoeSole: '#D7DFC6',
    weight: '#284B3B',
    weightCap: '#103D28',
    band: '#FF804C',
    wall: '#F1EBD6',
    wallLine: '#C6CEB4',
    mat: '#C9D8A5',
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOut(t) {
    const x = clamp(t, 0, 1);
    return 0.5 - 0.5 * Math.cos(Math.PI * x);
  }

  // Smooth ping-pong 0 -> 1 -> 0 over t in [0, 1)
  function pingPong(t) {
    const p = ((t % 1) + 1) % 1;
    return 0.5 - 0.5 * Math.cos(Math.PI * 2 * p);
  }

  // Two-sided pulse: returns { left: 0..1, right: 0..1 }
  function altPulse(t) {
    const p = ((t % 1) + 1) % 1;
    if (p < 0.5) {
      return { left: 0.5 - 0.5 * Math.cos(Math.PI * 4 * p), right: 0 };
    }
    return { left: 0, right: 0.5 - 0.5 * Math.cos(Math.PI * 4 * (p - 0.5)) };
  }

  // Exact 2-bone IK solver keeping limb lengths strictly constant (zero stretching)
  function solveIK(ax, ay, bx, by, len1, len2, bendSign) {
    const dx = bx - ax;
    const dy = by - ay;
    const rawDist = Math.hypot(dx, dy);
    const maxDist = len1 + len2 - 0.05;
    const minDist = Math.abs(len1 - len2) + 0.05;
    const dist = clamp(rawDist, minDist, maxDist);
    const ux = rawDist > 0.001 ? dx / rawDist : 0;
    const uy = rawDist > 0.001 ? dy / rawDist : 1;
    const a = (len1 * len1 - len2 * len2 + dist * dist) / (2 * dist);
    const hSq = Math.max(0, len1 * len1 - a * a);
    const h = Math.sqrt(hSq);
    const mx = ax + a * ux;
    const my = ay + a * uy;
    return {
      x: mx - bendSign * h * uy,
      y: my + bendSign * h * ux,
    };
  }

  function ptFromAngle(x, y, len, deg) {
    const rad = (deg * Math.PI) / 180;
    return { x: x + Math.cos(rad) * len, y: y + Math.sin(rad) * len };
  }

  function f(n) {
    return Number(n.toFixed(1));
  }

  function drawLine(a, b, color, width) {
    return `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  }

  function drawShoeSide(ankle, heelLift, facing) {
    const dir = facing || 1;
    const ax = ankle.x;
    const ay = ankle.y;
    // White trainer with rounded toe & crisp sole
    const rot = heelLift ? -heelLift * 24 * dir : 0;
    return `<g transform="translate(${f(ax)},${f(ay)}) rotate(${f(rot)})">
      <path d="M ${-5 * dir} 1 L ${12 * dir} 1 Q ${16 * dir} 1 ${16 * dir} 6 L ${16 * dir} 9 L ${-6 * dir} 9 Q ${-7 * dir} 5 ${-5 * dir} 1 Z" fill="${C.shoe}" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="${-6 * dir}" y1="8.5" x2="${15.5 * dir}" y2="8.5" stroke="${C.shoeSole}" stroke-width="2" stroke-linecap="round"/>
    </g>`;
  }

  function drawShoeFront(ankle, sideSign) {
    const ax = ankle.x;
    const ay = ankle.y;
    const sx = sideSign || 1;
    return `<g transform="translate(${f(ax)},${f(ay)})">
      <path d="M ${-6} 1 Q 0 -1 ${6} 1 L ${7 + sx * 2} 8 Q 0 10 ${-7 + sx * 2} 8 Z" fill="${C.shoe}" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="${-6 + sx * 1.5}" y1="8.5" x2="${6 + sx * 1.5}" y2="8.5" stroke="${C.shoeSole}" stroke-width="1.8" stroke-linecap="round"/>
    </g>`;
  }

  function drawDumbbell(hand, angleDeg) {
    const a = angleDeg || 0;
    return `<g transform="translate(${f(hand.x)},${f(hand.y)}) rotate(${f(a)})">
      <line x1="-8" y1="0" x2="8" y2="0" stroke="${C.weight}" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="-12" y="-5" width="5" height="10" rx="2" fill="${C.weightCap}"/>
      <rect x="7" y="-5" width="5" height="10" rx="2" fill="${C.weightCap}"/>
    </g>`;
  }

  function drawHand(hand, color) {
    return `<circle cx="${f(hand.x)}" cy="${f(hand.y)}" r="4.2" fill="${color || C.skin}"/>`;
  }

  function drawHeadSide(neck, torsoAngleDeg, facing) {
    const dir = facing || 1;
    const rad = ((torsoAngleDeg - 90) * Math.PI) / 180;
    const hx = neck.x + Math.cos(rad) * 12;
    const hy = neck.y + Math.sin(rad) * 12;
    const bunX = hx - dir * 10 * Math.cos((torsoAngleDeg * Math.PI) / 180) + Math.cos(rad) * 6;
    const bunY = hy - dir * 10 * Math.sin((torsoAngleDeg * Math.PI) / 180) + Math.sin(rad) * 6;
    return `<g>
      <circle cx="${f(bunX)}" cy="${f(bunY)}" r="6.8" fill="${C.hair}"/>
      <circle cx="${f(hx)}" cy="${f(hy)}" r="11.2" fill="${C.skin}"/>
      <path d="M ${f(hx - 11.2 * dir)} ${f(hy + 1)} A 11.2 11.2 0 0 ${dir > 0 ? 1 : 0} ${f(hx + 6 * dir)} ${f(hy - 9.5)} Q ${f(hx - 2 * dir)} ${f(hy - 2)} ${f(hx - 11.2 * dir)} ${f(hy + 1)} Z" fill="${C.hair}"/>
      <circle cx="${f(hx + 5.5 * dir)}" cy="${f(hy - 0.5)}" r="1.3" fill="${C.ink}"/>
      <path d="M ${f(hx + 5 * dir)} ${f(hy + 4)} Q ${f(hx + 7.5 * dir)} ${f(hy + 5)} ${f(hx + 8.5 * dir)} ${f(hy + 3.5)}" fill="none" stroke="${C.ink}" stroke-width="1.3" stroke-linecap="round"/>
    </g>`;
  }

  function drawHeadFront(neck, tiltDeg) {
    const t = tiltDeg || 0;
    const rad = ((t - 90) * Math.PI) / 180;
    const hx = neck.x + Math.cos(rad) * 13;
    const hy = neck.y + Math.sin(rad) * 13;
    const bunX = hx + Math.cos(rad) * 11.5;
    const bunY = hy + Math.sin(rad) * 11.5;
    return `<g>
      <circle cx="${f(bunX)}" cy="${f(bunY)}" r="6.8" fill="${C.hair}"/>
      <circle cx="${f(hx)}" cy="${f(hy)}" r="11.2" fill="${C.skin}"/>
      <path d="M ${f(hx - 11)} ${f(hy - 2)} A 11.2 11.2 0 0 1 ${f(hx + 11)} ${f(hy - 2)} Q ${f(hx)} ${f(hy - 7)} ${f(hx - 11)} ${f(hy - 2)} Z" fill="${C.hair}"/>
      <circle cx="${f(hx - 3.8)}" cy="${f(hy + 0.2)}" r="1.25" fill="${C.ink}"/>
      <circle cx="${f(hx + 3.8)}" cy="${f(hy + 0.2)}" r="1.25" fill="${C.ink}"/>
      <path d="M ${f(hx - 3)} ${f(hy + 4.3)} Q ${f(hx)} ${f(hy + 6.4)} ${f(hx + 3)} ${f(hy + 4.3)}" fill="none" stroke="${C.ink}" stroke-width="1.3" stroke-linecap="round"/>
    </g>`;
  }

  function drawTorsoSide(hip, shoulder) {
    const dx = shoulder.x - hip.x;
    const dy = shoulder.y - hip.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const p1 = { x: hip.x + nx * 7.5, y: hip.y + ny * 7.5 };
    const p2 = { x: hip.x - nx * 7.5, y: hip.y - ny * 7.5 };
    const p3 = { x: shoulder.x - nx * 9.5, y: shoulder.y - ny * 9.5 };
    const p4 = { x: shoulder.x + nx * 9.5, y: shoulder.y + ny * 9.5 };
    return `<polygon points="${f(p1.x)},${f(p1.y)} ${f(p2.x)},${f(p2.y)} ${f(p3.x)},${f(p3.y)} ${f(p4.x)},${f(p4.y)}" fill="${C.top}" stroke="${C.top}" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="${f(hip.x)}" cy="${f(hip.y)}" r="8.2" fill="${C.leggings}"/>`;
  }

  function drawTorsoFront(hipL, hipR, shL, shR) {
    return `<path d="M ${f(shL.x)} ${f(shL.y)} L ${f(shR.x)} ${f(shR.y)} L ${f(hipR.x)} ${f(hipR.y)} L ${f(hipL.x)} ${f(hipL.y)} Z" fill="${C.top}" stroke="${C.top}" stroke-width="7" stroke-linejoin="round"/>
      <line x1="${f(hipL.x)}" y1="${f(hipL.y + 3)}" x2="${f(hipR.x)}" y2="${f(hipR.y + 3)}" stroke="${C.leggings}" stroke-width="11" stroke-linecap="round"/>`;
  }

  function floorAndShadow(cx, rx) {
    return `<line x1="22" y1="${FLOOR_Y}" x2="218" y2="${FLOOR_Y}" stroke="${C.sageDark}" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="${f(cx)}" cy="${FLOOR_Y + 2}" rx="${f(rx)}" ry="4" fill="${C.sageDark}" opacity="0.65"/>`;
  }

  // Limb constants
  const THIGH = 38;
  const SHIN = 36;
  const TORSO = 40;
  const UARM = 25;
  const FARM = 23;

  // Renderers for all 20 moves
  function renderSideSquat(t, opts) {
    const o = opts || {};
    const p = o.phase != null ? o.phase : pingPong(t);
    const footX = 122;
    const footY = FLOOR_Y - 10;
    const ankleF = { x: footX + 2, y: footY };
    const ankleB = { x: footX - 4, y: footY };

    const hip = {
      x: lerp(118, 92, p),
      y: lerp(114, 144, p),
    };
    const torsoAngle = lerp(5, 28, p);
    const sh = ptFromAngle(hip.x, hip.y, TORSO, torsoAngle - 90);
    const neck = ptFromAngle(sh.x, sh.y, 4, torsoAngle - 90);

    const kneeF = solveIK(hip.x, hip.y, ankleF.x, ankleF.y, THIGH, SHIN, -1);
    const kneeB = solveIK(hip.x - 3, hip.y, ankleB.x, ankleB.y, THIGH, SHIN, -1);

    let armBack = '';
    let armFront = '';
    if (o.goblet) {
      const hand = { x: sh.x + 17, y: sh.y + 13 };
      const elbow = solveIK(sh.x, sh.y, hand.x, hand.y, UARM, FARM, 1);
      armBack = drawLine(sh, { x: elbow.x - 3, y: elbow.y + 2 }, C.skinBack, 7);
      armFront = drawLine(sh, elbow, C.skin, 7.5) + drawLine(elbow, hand, C.skin, 6.8) + drawDumbbell(hand, 82) + drawHand(hand);
    } else if (o.reach) {
      // Squat and reach: p1 = squat (0..0.5), p2 = reach up (0.5..1)
      const q = ((t % 1) + 1) % 1;
      const reachP = q >= 0.5 ? 0.5 - 0.5 * Math.cos(Math.PI * 2 * ((q - 0.5) * 2)) : 0;
      // Continuous arc from resting side pose (sh.x + 5, sh.y + 42) to overhead reach with zero snap
      const restAngle = Math.atan2(42, 5) * (180 / Math.PI);
      const restLen = Math.hypot(5, 42);
      const handF = q >= 0.5
        ? ptFromAngle(sh.x, sh.y, lerp(restLen, 46, reachP), lerp(restAngle, -82, reachP))
        : { x: lerp(sh.x + 5, sh.x + 42, p), y: lerp(sh.y + 42, sh.y + 8, p) };
      const elbowF = solveIK(sh.x, sh.y, handF.x, handF.y, UARM, FARM, 1);
      const handB = { x: handF.x - 5, y: handF.y - 2 };
      const elbowB = solveIK(sh.x - 2, sh.y, handB.x, handB.y, UARM, FARM, 1);
      armBack = drawLine(sh, elbowB, C.skinBack, 6.8) + drawLine(elbowB, handB, C.skinBack, 6.2) + drawHand(handB, C.skinBack);
      armFront = drawLine(sh, elbowF, C.skin, 7.5) + drawLine(elbowF, handF, C.skin, 6.8) + drawHand(handF);
    } else {
      const handF = { x: lerp(sh.x + 5, sh.x + 42, p), y: lerp(sh.y + 42, sh.y + 8, p) };
      const elbowF = solveIK(sh.x, sh.y, handF.x, handF.y, UARM, FARM, 1);
      const handB = { x: handF.x - 5, y: handF.y + 2 };
      const elbowB = solveIK(sh.x - 2, sh.y, handB.x, handB.y, UARM, FARM, 1);
      armBack = drawLine(sh, elbowB, C.skinBack, 6.8) + drawLine(elbowB, handB, C.skinBack, 6.2) + drawHand(handB, C.skinBack);
      armFront = drawLine(sh, elbowF, C.skin, 7.5) + drawLine(elbowF, handF, C.skin, 6.8) + drawHand(handF);
    }

    return [
      floorAndShadow(118, 34),
      armBack,
      drawLine({ x: hip.x - 3, y: hip.y }, kneeB, C.leggingsBack, 11),
      drawLine(kneeB, ankleB, C.leggingsBack, 9.5),
      drawShoeSide(ankleB, 0, 1),
      drawTorsoSide(hip, sh),
      drawHeadSide(neck, torsoAngle, 1),
      drawLine(hip, kneeF, C.leggings, 11.5),
      drawLine(kneeF, ankleF, C.leggings, 10),
      drawShoeSide(ankleF, 0, 1),
      armFront,
    ].join('');
  }

  function renderWP(t) {
    const p = pingPong(t);
    const wallX = 184;
    const ankle = { x: 92, y: FLOOR_Y - 10 };
    // Straight body pivots forward around planted balls of feet, keeping head and face clear of wall at max lean
    const bodyLean = lerp(21.5, 31, p);
    const rad = ((bodyLean - 90) * Math.PI) / 180;
    const knee = { x: ankle.x + Math.cos(rad) * SHIN, y: ankle.y + Math.sin(rad) * SHIN };
    const hip = { x: ankle.x + Math.cos(rad) * (SHIN + THIGH), y: ankle.y + Math.sin(rad) * (SHIN + THIGH) };
    const sh = { x: hip.x + Math.cos(rad) * TORSO, y: hip.y + Math.sin(rad) * TORSO };
    const neck = { x: sh.x + Math.cos(rad) * 5, y: sh.y + Math.sin(rad) * 5 };

    // Hands fixed on wall at chest height
    const hand = { x: wallX - 4, y: 92 };
    const elbow = solveIK(sh.x, sh.y, hand.x, hand.y, UARM, FARM, 1);

    const wallMarkup = `
      <rect x="${wallX}" y="18" width="36" height="${FLOOR_Y - 18}" fill="${C.wall}" rx="3"/>
      <line x1="${wallX}" y1="18" x2="${wallX}" y2="${FLOOR_Y}" stroke="${C.wallLine}" stroke-width="2.5"/>
      <rect x="${wallX}" y="${FLOOR_Y - 16}" width="36" height="16" fill="${C.sage}"/>
    `;

    return [
      wallMarkup,
      floorAndShadow(102, 32),
      drawLine({ x: hip.x - 3, y: hip.y + 1 }, { x: ankle.x - 4, y: ankle.y }, C.leggingsBack, 10),
      drawShoeSide({ x: ankle.x - 4, y: ankle.y }, p * 0.4, 1),
      drawTorsoSide(hip, sh),
      drawHeadSide(neck, bodyLean, 1),
      drawLine(hip, knee, C.leggings, 11.5),
      drawLine(knee, ankle, C.leggings, 10),
      drawShoeSide(ankle, p * 0.4, 1),
      drawLine(sh, elbow, C.skin, 7.5),
      drawLine(elbow, hand, C.skin, 6.8),
      drawHand(hand),
    ].join('');
  }

  function renderCR(t) {
    const p = pingPong(t);
    const baseY = FLOOR_Y - 10;
    const baseFX = 120;
    const baseBX = 114;

    // Rotate both shoes clockwise about fixed ball/toe contact on the floor
    // so toes stay planted on FLOOR_Y while heels, ankles, and body rise together.
    const ballLocalX = 15.5;
    const ballLocalY = 9;
    const heelAngleDeg = lerp(0, 38, p);
    const rad = (heelAngleDeg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);

    const shiftX = ballLocalX * (1 - cosA) + ballLocalY * sinA;
    const shiftY = ballLocalY * (1 - cosA) - ballLocalX * sinA;

    const ankleF = { x: baseFX + shiftX, y: baseY + shiftY };
    const ankleB = { x: baseBX + shiftX, y: baseY + shiftY };
    const hip = { x: 118 + shiftX, y: 114 + shiftY };
    const sh = { x: 119 + shiftX, y: 74 + shiftY };
    const neck = { x: 119 + shiftX, y: 69 + shiftY };
    const kneeF = { x: 120 + shiftX, y: 150 + shiftY };
    const kneeB = { x: 115 + shiftX, y: 150 + shiftY };
    const elbowF = { x: 116 + shiftX, y: 98 + shiftY };
    const handF = { x: 124 + shiftX, y: 118 + shiftY };

    function drawPlantedShoe(baseX) {
      const ballX = baseX + ballLocalX;
      const ballY = baseY + ballLocalY;
      return `<g transform="translate(${f(ballX)},${f(ballY)}) rotate(${f(heelAngleDeg)}) translate(${f(-ballLocalX)},${f(-ballLocalY)})">
        <path d="M -5 1 L 12 1 Q 16 1 16 6 L 16 9 L -6 9 Q -7 5 -5 1 Z" fill="${C.shoe}" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/>
        <line x1="-6" y1="8.5" x2="15.5" y2="8.5" stroke="${C.shoeSole}" stroke-width="2" stroke-linecap="round"/>
      </g>`;
    }

    return [
      floorAndShadow(lerp(120, 128, p), lerp(28, 19, p)),
      drawLine(hip, kneeB, C.leggingsBack, 10.5),
      drawLine(kneeB, ankleB, C.leggingsBack, 9),
      drawPlantedShoe(baseBX),
      drawTorsoSide(hip, sh),
      drawHeadSide(neck, 2, 1),
      drawLine(hip, kneeF, C.leggings, 11.5),
      drawLine(kneeF, ankleF, C.leggings, 10),
      drawPlantedShoe(baseFX),
      drawLine(sh, elbowF, C.skin, 7.2),
      drawLine(elbowF, handF, C.skin, 6.5),
      drawHand(handF),
    ].join('');
  }

  function renderGB(t) {
    const p = pingPong(t);
    const matY = FLOOR_Y - 4;
    // Supine side view: head left, feet right
    const sh = { x: 76, y: matY - 10 };
    const neck = { x: 66, y: matY - 11 };
    const head = { x: 54, y: matY - 12 };
    const bun = { x: 40, y: matY - 13 };
    const ankle = { x: 176, y: matY - 10 };
    const ankleB = { x: 170, y: matY - 10 };

    // Hip rises linearly along shoulder-to-knee line (no lumbar over-arch)
    const hip = {
      x: lerp(116, 119, p),
      y: lerp(matY - 9, matY - 38, p),
    };
    const knee = solveIK(hip.x, hip.y, ankle.x, ankle.y, THIGH, SHIN, -1);
    const kneeB = solveIK(hip.x - 3, hip.y + 1, ankleB.x, ankleB.y, THIGH, SHIN, -1);

    // Arms resting gently flat on mat alongside torso
    const elbow = { x: 100, y: matY - 6 };
    const hand = { x: 124, y: matY - 5 };

    const matMarkup = `
      <line x1="20" y1="${FLOOR_Y}" x2="220" y2="${FLOOR_Y}" stroke="${C.sageDark}" stroke-width="2" stroke-linecap="round"/>
      <rect x="28" y="${matY}" width="184" height="5" rx="2.5" fill="${C.mat}"/>
    `;

    const headMarkup = `
      <circle cx="${f(bun.x)}" cy="${f(bun.y)}" r="6.5" fill="${C.hair}"/>
      <circle cx="${f(head.x)}" cy="${f(head.y)}" r="10.5" fill="${C.skin}"/>
      <path d="M ${f(head.x - 10)} ${f(head.y + 3)} A 10.5 10.5 0 0 1 ${f(head.x + 2)} ${f(head.y - 10)} Q ${f(head.x - 4)} ${f(head.y - 2)} ${f(head.x - 10)} ${f(head.y + 3)} Z" fill="${C.hair}"/>
      <circle cx="${f(head.x + 4)}" cy="${f(head.y - 4.5)}" r="1.2" fill="${C.ink}"/>
    `;

    return [
      matMarkup,
      drawLine({ x: hip.x - 3, y: hip.y }, kneeB, C.leggingsBack, 10.5),
      drawLine(kneeB, ankleB, C.leggingsBack, 9.5),
      drawShoeSide(ankleB, 0, 1),
      drawTorsoSide(hip, sh),
      drawLine(sh, neck, C.skin, 6),
      headMarkup,
      drawLine(hip, knee, C.leggings, 11.5),
      drawLine(knee, ankle, C.leggings, 10),
      drawShoeSide(ankle, 0, 1),
      drawLine(sh, elbow, C.skin, 7),
      drawLine(elbow, hand, C.skin, 6.4),
      drawHand(hand),
    ].join('');
  }

  function renderRL(t) {
    // Alternating reverse lunges in side view: 0..0.5 back leg steps back, 0.5..1 front leg steps back
    const { left: p1, right: p2 } = altPulse(t);
    const p = Math.max(p1, p2);
    const frontStepsBack = p2 > 0;
    const plantedX = 128;
    const footY = FLOOR_Y - 10;

    const hip = {
      x: lerp(122, 108, p),
      y: lerp(114, 134, p),
    };
    const torsoAngle = lerp(4, 10, p);
    const sh = ptFromAngle(hip.x, hip.y, TORSO, torsoAngle - 90);
    const neck = ptFromAngle(sh.x, sh.y, 4, torsoAngle - 90);

    const plantedAnkle = { x: plantedX, y: footY };
    const movingAnkle = { x: lerp(plantedX - 4, 72, p), y: footY - (p > 0.05 && p < 0.95 ? 3 : 0) };

    const ankleF = frontStepsBack ? movingAnkle : plantedAnkle;
    const ankleB = frontStepsBack ? plantedAnkle : movingAnkle;

    const kneeF = solveIK(hip.x, hip.y, ankleF.x, ankleF.y, THIGH, SHIN, -1);
    const kneeB = solveIK(hip.x - 2, hip.y, ankleB.x, ankleB.y, THIGH, SHIN, -1);

    const elbowF = { x: lerp(sh.x - 2, sh.x - 10, p), y: sh.y + 22 };
    const handF = { x: lerp(sh.x + 8, sh.x + 14, p), y: lerp(sh.y + 40, sh.y + 28, p) };

    return [
      floorAndShadow(lerp(124, 104, p), lerp(30, 44, p)),
      drawLine(hip, kneeB, C.leggingsBack, 11),
      drawLine(kneeB, ankleB, C.leggingsBack, 9.5),
      drawShoeSide(ankleB, frontStepsBack ? 0 : p * 0.7, 1),
      drawTorsoSide(hip, sh),
      drawHeadSide(neck, torsoAngle, 1),
      drawLine(hip, kneeF, C.leggings, 11.5),
      drawLine(kneeF, ankleF, C.leggings, 10),
      drawShoeSide(ankleF, frontStepsBack ? p * 0.7 : 0, 1),
      drawLine(sh, elbowF, C.skin, 7.2),
      drawLine(elbowF, handF, C.skin, 6.6),
      drawHand(handF),
    ].join('');
  }

  function renderDL(t) {
    const p = pingPong(t);
    const ankleF = { x: 122, y: FLOOR_Y - 10 };
    const ankleB = { x: 116, y: FLOOR_Y - 10 };
    // Soft knees, hips push back, long straight spine
    const hip = { x: lerp(118, 94, p), y: lerp(114, 119, p) };
    const torsoAngle = lerp(5, 58, p);
    const sh = ptFromAngle(hip.x, hip.y, TORSO, torsoAngle - 90);
    const neck = ptFromAngle(sh.x, sh.y, 4, torsoAngle - 90);

    const kneeF = solveIK(hip.x, hip.y, ankleF.x, ankleF.y, THIGH, SHIN, -1);
    const kneeB = solveIK(hip.x - 3, hip.y, ankleB.x, ankleB.y, THIGH, SHIN, -1);

    // Arms hang vertically keeping weights near thighs/shins
    const handF = { x: lerp(sh.x + 6, sh.x + 2, p), y: sh.y + 45 };
    const elbowF = solveIK(sh.x, sh.y, handF.x, handF.y, UARM, FARM, 1);

    return [
      floorAndShadow(118, 34),
      drawLine({ x: hip.x - 3, y: hip.y }, kneeB, C.leggingsBack, 11),
      drawLine(kneeB, ankleB, C.leggingsBack, 9.5),
      drawShoeSide(ankleB, 0, 1),
      drawTorsoSide(hip, sh),
      drawHeadSide(neck, torsoAngle, 1),
      drawLine(hip, kneeF, C.leggings, 11.5),
      drawLine(kneeF, ankleF, C.leggings, 10),
      drawShoeSide(ankleF, 0, 1),
      drawLine(sh, elbowF, C.skin, 7.5),
      drawLine(elbowF, handF, C.skin, 6.8),
      drawDumbbell(handF, 0),
      drawHand(handF),
    ].join('');
  }

  function renderRW(t) {
    const p = pingPong(t);
    const ankleF = { x: 122, y: FLOOR_Y - 10 };
    const ankleB = { x: 116, y: FLOOR_Y - 10 };
    // Steady hinged position with long spine
    const hip = { x: 98, y: 120 };
    const torsoAngle = 46;
    const sh = ptFromAngle(hip.x, hip.y, TORSO, torsoAngle - 90);
    const neck = ptFromAngle(sh.x, sh.y, 4, torsoAngle - 90);

    const kneeF = solveIK(hip.x, hip.y, ankleF.x, ankleF.y, THIGH, SHIN, -1);
    const kneeB = solveIK(hip.x - 3, hip.y, ankleB.x, ankleB.y, THIGH, SHIN, -1);

    // Pull elbows towards hips
    const handF = {
      x: lerp(sh.x + 5, hip.x + 12, p),
      y: lerp(sh.y + 44, hip.y + 4, p),
    };
    const elbowF = solveIK(sh.x, sh.y, handF.x, handF.y, UARM, FARM, 1);

    const handB = { x: handF.x - 5, y: handF.y - 2 };
    const elbowB = solveIK(sh.x - 3, sh.y, handB.x, handB.y, UARM, FARM, 1);

    return [
      floorAndShadow(118, 34),
      drawLine(sh, elbowB, C.skinBack, 6.8),
      drawLine(elbowB, handB, C.skinBack, 6.2),
      drawDumbbell(handB, 0),
      drawLine({ x: hip.x - 3, y: hip.y }, kneeB, C.leggingsBack, 11),
      drawLine(kneeB, ankleB, C.leggingsBack, 9.5),
      drawShoeSide(ankleB, 0, 1),
      drawTorsoSide(hip, sh),
      drawHeadSide(neck, torsoAngle, 1),
      drawLine(hip, kneeF, C.leggings, 11.5),
      drawLine(kneeF, ankleF, C.leggings, 10),
      drawShoeSide(ankleF, 0, 1),
      drawLine(sh, elbowF, C.skin, 7.5),
      drawLine(elbowF, handF, C.skin, 6.8),
      drawDumbbell(handF, 0),
      drawHand(handF),
    ].join('');
  }

  function renderSR(t) {
    const q = ((t % 1) + 1) % 1;
    // 0..0.5 squat down and stand up; 0.5..1 reach up and return
    const squatP = q < 0.5 ? 0.5 - 0.5 * Math.cos(Math.PI * 2 * (q * 2)) : 0;
    return renderSideSquat(t, { phase: squatP, reach: true });
  }

  // Front-view helper for standing moves
  function frontBase(cx, hipDrop) {
    const yOff = hipDrop || 0;
    return {
      hipL: { x: cx - 10, y: 114 + yOff },
      hipR: { x: cx + 10, y: 114 + yOff },
      shL: { x: cx - 14, y: 74 + yOff },
      shR: { x: cx + 14, y: 74 + yOff },
      neck: { x: cx, y: 71 + yOff },
    };
  }

  function renderMarchVariant(t, cfg) {
    const { left: lP, right: rP } = altPulse(t);
    const cx = 120;
    const bounce = -Math.max(lP, rP) * (cfg.bounce || 2);
    const b = frontBase(cx, bounce);
    const footY = FLOOR_Y - 10;

    // Legs: planted foot stays fixed at footY; lifted leg bends cleanly with constant length
    const ankleL = { x: cx - 12, y: footY - lP * cfg.kneeLift };
    const kneeL = {
      x: cx - 13 - lP * 4,
      y: lerp(150 + bounce, 150 + bounce - cfg.kneeLift * 0.9, lP),
    };
    const ankleR = { x: cx + 12, y: footY - rP * cfg.kneeLift };
    const kneeR = {
      x: cx + 13 + rP * 4,
      y: lerp(150 + bounce, 150 + bounce - cfg.kneeLift * 0.9, rP),
    };

    // Opposite arm swing (when left knee lifts, right arm swings forward/up)
    const swingR = lP - rP * 0.5;
    const swingL = rP - lP * 0.5;
    const elbowL = { x: b.shL.x - 9, y: b.shL.y + 22 - swingL * cfg.armSwing * 0.4 };
    const handL = { x: b.shL.x - 10 + swingL * 6, y: b.shL.y + (cfg.bentArms ? 28 : 40) - swingL * cfg.armSwing };

    const elbowR = { x: b.shR.x + 9, y: b.shR.y + 22 - swingR * cfg.armSwing * 0.4 };
    const handR = { x: b.shR.x + 10 - swingR * 6, y: b.shR.y + (cfg.bentArms ? 28 : 40) - swingR * cfg.armSwing };

    return [
      floorAndShadow(cx, 30),
      drawLine(b.hipL, kneeL, C.leggings, 11),
      drawLine(kneeL, ankleL, C.leggings, 9.5),
      drawShoeFront(ankleL, -1),
      drawLine(b.hipR, kneeR, C.leggings, 11),
      drawLine(kneeR, ankleR, C.leggings, 9.5),
      drawShoeFront(ankleR, 1),
      drawTorsoFront(b.hipL, b.hipR, b.shL, b.shR),
      drawHeadFront(b.neck, (rP - lP) * 2),
      drawLine(b.shL, elbowL, C.skin, 7.2),
      drawLine(elbowL, handL, C.skin, 6.6),
      drawHand(handL),
      drawLine(b.shR, elbowR, C.skin, 7.2),
      drawLine(elbowR, handR, C.skin, 6.6),
      drawHand(handR),
    ].join('');
  }

  function renderKR(t) {
    const { left: lP, right: rP } = altPulse(t);
    const cx = 120;
    const b = frontBase(cx, 0);
    const footY = FLOOR_Y - 10;

    const ankleL = { x: cx - 12, y: footY - lP * 34 };
    const kneeL = { x: cx - 14, y: lerp(150, 116, lP) };
    const ankleR = { x: cx + 12, y: footY - rP * 34 };
    const kneeR = { x: cx + 14, y: lerp(150, 116, rP) };

    // Hands relaxed near waist/sides for balance
    const elbowL = { x: b.shL.x - 10, y: b.shL.y + 20 };
    const handL = { x: b.shL.x - 8, y: b.shL.y + 36 - rP * 8 };
    const elbowR = { x: b.shR.x + 10, y: b.shR.y + 20 };
    const handR = { x: b.shR.x + 8, y: b.shR.y + 36 - lP * 8 };

    return [
      floorAndShadow(cx, 28),
      drawLine(b.hipL, kneeL, C.leggings, 11),
      drawLine(kneeL, ankleL, C.leggings, 9.5),
      drawShoeFront(ankleL, -1),
      drawLine(b.hipR, kneeR, C.leggings, 11),
      drawLine(kneeR, ankleR, C.leggings, 9.5),
      drawShoeFront(ankleR, 1),
      drawTorsoFront(b.hipL, b.hipR, b.shL, b.shR),
      drawHeadFront(b.neck, 0),
      drawLine(b.shL, elbowL, C.skin, 7.2),
      drawLine(elbowL, handL, C.skin, 6.6),
      drawHand(handL),
      drawLine(b.shR, elbowR, C.skin, 7.2),
      drawLine(elbowR, handR, C.skin, 6.6),
      drawHand(handR),
    ].join('');
  }

  function renderCU(t) {
    const p = pingPong(t);
    const cx = 120;
    const b = frontBase(cx, 0);
    const footY = FLOOR_Y - 10;

    // Elbows stay pinned near ribs
    const elbowL = { x: b.shL.x - 5, y: b.shL.y + 25 };
    const elbowR = { x: b.shR.x + 5, y: b.shR.y + 25 };
    const handL = ptFromAngle(elbowL.x, elbowL.y, FARM, lerp(92, -62, p));
    const handR = ptFromAngle(elbowR.x, elbowR.y, FARM, lerp(88, 242, p));

    return [
      floorAndShadow(cx, 30),
      drawLine(b.hipL, { x: cx - 12, y: 150 }, C.leggings, 11),
      drawLine({ x: cx - 12, y: 150 }, { x: cx - 13, y: footY }, C.leggings, 9.5),
      drawShoeFront({ x: cx - 13, y: footY }, -1),
      drawLine(b.hipR, { x: cx + 12, y: 150 }, C.leggings, 11),
      drawLine({ x: cx + 12, y: 150 }, { x: cx + 13, y: footY }, C.leggings, 9.5),
      drawShoeFront({ x: cx + 13, y: footY }, 1),
      drawTorsoFront(b.hipL, b.hipR, b.shL, b.shR),
      drawHeadFront(b.neck, 0),
      drawLine(b.shL, elbowL, C.skin, 7.4),
      drawLine(elbowL, handL, C.skin, 6.8),
      drawDumbbell(handL, 0),
      drawHand(handL),
      drawLine(b.shR, elbowR, C.skin, 7.4),
      drawLine(elbowR, handR, C.skin, 6.8),
      drawDumbbell(handR, 0),
      drawHand(handR),
    ].join('');
  }

  function renderBA(t) {
    const p = pingPong(t);
    const cx = 120;
    const b = frontBase(cx, 0);
    const footY = FLOOR_Y - 10;

    // Arms open smoothly at chest height
    const spread = lerp(18, 62, p);
    const handL = { x: cx - spread, y: b.shL.y + 8 };
    const handR = { x: cx + spread, y: b.shR.y + 8 };
    const elbowL = { x: lerp(b.shL.x - 10, b.shL.x - 26, p), y: b.shL.y + 11 };
    const elbowR = { x: lerp(b.shR.x + 10, b.shR.x + 26, p), y: b.shR.y + 11 };

    // Stretch band with realistic slight slack at start and taut thin line when pulled
    const sag = lerp(5, 0, p);
    const bandWidth = lerp(5.2, 3.2, p);
    const bandPath = `M ${f(handL.x - 5)} ${f(handL.y)} Q ${cx} ${f(handL.y + sag)} ${f(handR.x + 5)} ${f(handR.y)}`;

    return [
      floorAndShadow(cx, 30),
      drawLine(b.hipL, { x: cx - 12, y: 150 }, C.leggings, 11),
      drawLine({ x: cx - 12, y: 150 }, { x: cx - 13, y: footY }, C.leggings, 9.5),
      drawShoeFront({ x: cx - 13, y: footY }, -1),
      drawLine(b.hipR, { x: cx + 12, y: 150 }, C.leggings, 11),
      drawLine({ x: cx + 12, y: 150 }, { x: cx + 13, y: footY }, C.leggings, 9.5),
      drawShoeFront({ x: cx + 13, y: footY }, 1),
      drawTorsoFront(b.hipL, b.hipR, b.shL, b.shR),
      drawHeadFront(b.neck, 0),
      drawLine(b.shL, elbowL, C.skin, 7.2),
      drawLine(elbowL, handL, C.skin, 6.6),
      drawLine(b.shR, elbowR, C.skin, 7.2),
      drawLine(elbowR, handR, C.skin, 6.6),
      `<path d="${bandPath}" fill="none" stroke="${C.cream}" stroke-width="${f(bandWidth + 3)}" stroke-linecap="round"/>`,
      `<path d="${bandPath}" fill="none" stroke="${C.band}" stroke-width="${f(bandWidth)}" stroke-linecap="round"/>`,
      drawHand(handL),
      drawHand(handR),
    ].join('');
  }

  function renderKE(t) {
    const { left: lP, right: rP } = altPulse(t);
    const cx = 120;
    const turn = (lP - rP) * 5;
    const b = frontBase(cx, 0);
    const footY = FLOOR_Y - 10;

    // Left knee rises towards right elbow, then right knee rises towards left elbow
    const ankleL = { x: cx - 11 + lP * 6, y: footY - lP * 34 };
    const kneeL = { x: cx - 12 + lP * 11, y: lerp(150, 114, lP) };
    const ankleR = { x: cx + 11 - rP * 6, y: footY - rP * 34 };
    const kneeR = { x: cx + 12 - rP * 11, y: lerp(150, 114, rP) };

    // Hands lightly behind ears / near temples, opposite elbow turns towards knee
    const elbowL = {
      x: lerp(b.shL.x - 17, cx + 4, rP),
      y: lerp(b.shL.y - 4, 102, rP),
    };
    const handL = { x: lerp(b.shL.x - 5, cx + 10, rP), y: lerp(b.shL.y - 16, 86, rP) };

    const elbowR = {
      x: lerp(b.shR.x + 17, cx - 4, lP),
      y: lerp(b.shR.y - 4, 102, lP),
    };
    const handR = { x: lerp(b.shR.x + 5, cx - 10, lP), y: lerp(b.shR.y - 16, 86, lP) };

    return [
      floorAndShadow(cx, 28),
      drawLine(b.hipL, kneeL, C.leggings, 11),
      drawLine(kneeL, ankleL, C.leggings, 9.5),
      drawShoeFront(ankleL, -1),
      drawLine(b.hipR, kneeR, C.leggings, 11),
      drawLine(kneeR, ankleR, C.leggings, 9.5),
      drawShoeFront(ankleR, 1),
      drawTorsoFront(b.hipL, b.hipR, { x: b.shL.x + turn * 0.4, y: b.shL.y + rP * 4 }, { x: b.shR.x + turn * 0.4, y: b.shR.y + lP * 4 }),
      drawHeadFront(b.neck, turn),
      drawLine(b.shL, elbowL, C.skin, 7.2),
      drawLine(elbowL, handL, C.skin, 6.5),
      drawHand(handL),
      drawLine(b.shR, elbowR, C.skin, 7.2),
      drawLine(elbowR, handR, C.skin, 6.5),
      drawHand(handR),
    ].join('');
  }

  function renderSJ(t) {
    // Step right foot out while left stays grounded, arms rise overhead; return; step left out
    const { left: stepR, right: stepL } = altPulse(t);
    const armP = Math.max(stepR, stepL);
    const cx = 120;
    const b = frontBase(cx, 0);
    const footY = FLOOR_Y - 10;

    const ankleL = { x: cx - 12 - stepL * 32, y: footY };
    const ankleR = { x: cx + 12 + stepR * 32, y: footY };
    const kneeL = { x: lerp(b.hipL.x, ankleL.x, 0.5), y: 150 };
    const kneeR = { x: lerp(b.hipR.x, ankleR.x, 0.5), y: 150 };

    // Arms sweep smoothly out and overhead
    const armAngleL = lerp(102, -120, armP);
    const armAngleR = lerp(78, -60, armP);
    const elbowL = ptFromAngle(b.shL.x, b.shL.y, UARM, armAngleL);
    const handL = ptFromAngle(elbowL.x, elbowL.y, FARM, armAngleL + lerp(0, 14, armP));
    const elbowR = ptFromAngle(b.shR.x, b.shR.y, UARM, armAngleR);
    const handR = ptFromAngle(elbowR.x, elbowR.y, FARM, armAngleR - lerp(0, 14, armP));

    return [
      floorAndShadow(cx + (stepR - stepL) * 14, lerp(28, 44, armP)),
      drawLine(b.hipL, kneeL, C.leggings, 11),
      drawLine(kneeL, ankleL, C.leggings, 9.5),
      drawShoeFront(ankleL, -1),
      drawLine(b.hipR, kneeR, C.leggings, 11),
      drawLine(kneeR, ankleR, C.leggings, 9.5),
      drawShoeFront(ankleR, 1),
      drawTorsoFront(b.hipL, b.hipR, b.shL, b.shR),
      drawHeadFront(b.neck, 0),
      drawLine(b.shL, elbowL, C.skin, 7.2),
      drawLine(elbowL, handL, C.skin, 6.6),
      drawHand(handL),
      drawLine(b.shR, elbowR, C.skin, 7.2),
      drawLine(elbowR, handR, C.skin, 6.6),
      drawHand(handR),
    ].join('');
  }

  function renderSP(t) {
    const p = pingPong(t);
    const cx = 120;
    const b = frontBase(cx, 0);
    const footY = FLOOR_Y - 10;

    // Press dumbbells from shoulders straight overhead without leaning back
    const handL = { x: lerp(b.shL.x - 14, b.shL.x - 4, p), y: lerp(b.shL.y - 6, b.shL.y - 44, p) };
    const handR = { x: lerp(b.shR.x + 14, b.shR.x + 4, p), y: lerp(b.shR.y - 6, b.shR.y - 44, p) };
    const elbowL = solveIK(b.shL.x, b.shL.y, handL.x, handL.y, UARM, FARM, -1);
    const elbowR = solveIK(b.shR.x, b.shR.y, handR.x, handR.y, UARM, FARM, 1);

    return [
      floorAndShadow(cx, 30),
      drawLine(b.hipL, { x: cx - 12, y: 150 }, C.leggings, 11),
      drawLine({ x: cx - 12, y: 150 }, { x: cx - 13, y: footY }, C.leggings, 9.5),
      drawShoeFront({ x: cx - 13, y: footY }, -1),
      drawLine(b.hipR, { x: cx + 12, y: 150 }, C.leggings, 11),
      drawLine({ x: cx + 12, y: 150 }, { x: cx + 13, y: footY }, C.leggings, 9.5),
      drawShoeFront({ x: cx + 13, y: footY }, 1),
      drawTorsoFront(b.hipL, b.hipR, b.shL, b.shR),
      drawHeadFront(b.neck, 0),
      drawLine(b.shL, elbowL, C.skin, 7.4),
      drawLine(elbowL, handL, C.skin, 6.8),
      drawDumbbell(handL, 0),
      drawHand(handL),
      drawLine(b.shR, elbowR, C.skin, 7.4),
      drawLine(elbowR, handR, C.skin, 6.8),
      drawDumbbell(handR, 0),
      drawHand(handR),
    ].join('');
  }

  function renderBX(t) {
    const { left: pL, right: pR } = altPulse(t);
    const cx = 120;
    const shift = (pL - pR) * 4;
    const b = frontBase(cx + shift * 0.4, 3);
    const footY = FLOOR_Y - 10;

    // Athletic slight split stance, planted feet fixed
    const ankleL = { x: cx - 18, y: footY };
    const ankleR = { x: cx + 18, y: footY };
    const kneeL = { x: cx - 17, y: 151 };
    const kneeR = { x: cx + 17, y: 151 };

    // Guard -> soft-elbow punch forward/across -> return to guard
    const handL = { x: lerp(b.shL.x + 2, b.shL.x - 24, pL), y: lerp(b.shL.y + 4, b.shL.y - 4, pL) };
    const elbowL = { x: lerp(b.shL.x - 10, b.shL.x - 18, pL), y: lerp(b.shL.y + 20, b.shL.y + 4, pL) };

    const handR = { x: lerp(b.shR.x - 2, b.shR.x + 24, pR), y: lerp(b.shR.y + 4, b.shR.y - 4, pR) };
    const elbowR = { x: lerp(b.shR.x + 10, b.shR.x + 18, pR), y: lerp(b.shR.y + 20, b.shR.y + 4, pR) };

    return [
      floorAndShadow(cx, 36),
      drawLine(b.hipL, kneeL, C.leggings, 11),
      drawLine(kneeL, ankleL, C.leggings, 9.5),
      drawShoeFront(ankleL, -1),
      drawLine(b.hipR, kneeR, C.leggings, 11),
      drawLine(kneeR, ankleR, C.leggings, 9.5),
      drawShoeFront(ankleR, 1),
      drawTorsoFront(b.hipL, b.hipR, b.shL, b.shR),
      drawHeadFront(b.neck, shift * 0.7),
      drawLine(b.shL, elbowL, C.skin, 7.2),
      drawLine(elbowL, handL, C.skin, 6.8),
      `<circle cx="${f(handL.x)}" cy="${f(handL.y)}" r="5" fill="${C.skin}" stroke="${C.ink}" stroke-width="1"/>`,
      drawLine(b.shR, elbowR, C.skin, 7.2),
      drawLine(elbowR, handR, C.skin, 6.8),
      `<circle cx="${f(handR.x)}" cy="${f(handR.y)}" r="5" fill="${C.skin}" stroke="${C.ink}" stroke-width="1"/>`,
    ].join('');
  }

  function renderMC(t) {
    // Standing climbers: reach overhead and draw one elbow towards the SAME rising knee
    const { left: lP, right: rP } = altPulse(t);
    const cx = 120;
    const b = frontBase(cx, 0);
    const footY = FLOOR_Y - 10;

    const ankleL = { x: cx - 12, y: footY - lP * 32 };
    const kneeL = { x: cx - 16, y: lerp(150, 116, lP) };
    const ankleR = { x: cx + 12, y: footY - rP * 32 };
    const kneeR = { x: cx + 16, y: lerp(150, 116, rP) };

    // Left arm reaches high when right knee lifts, pulls down to same-side knee when left knee lifts
    const handL = { x: lerp(b.shL.x - 10, b.shL.x - 12, lP), y: lerp(b.shL.y - 40, b.shL.y + 8, lP) };
    const elbowL = solveIK(b.shL.x, b.shL.y, handL.x, handL.y, UARM, FARM, -1);

    const handR = { x: lerp(b.shR.x + 10, b.shR.x + 12, rP), y: lerp(b.shR.y - 40, b.shR.y + 8, rP) };
    const elbowR = solveIK(b.shR.x, b.shR.y, handR.x, handR.y, UARM, FARM, 1);

    return [
      floorAndShadow(cx, 28),
      drawLine(b.hipL, kneeL, C.leggings, 11),
      drawLine(kneeL, ankleL, C.leggings, 9.5),
      drawShoeFront(ankleL, -1),
      drawLine(b.hipR, kneeR, C.leggings, 11),
      drawLine(kneeR, ankleR, C.leggings, 9.5),
      drawShoeFront(ankleR, 1),
      drawTorsoFront(b.hipL, b.hipR, b.shL, b.shR),
      drawHeadFront(b.neck, 0),
      drawLine(b.shL, elbowL, C.skin, 7.2),
      drawLine(elbowL, handL, C.skin, 6.6),
      drawHand(handL),
      drawLine(b.shR, elbowR, C.skin, 7.2),
      drawLine(elbowR, handR, C.skin, 6.6),
      drawHand(handR),
    ].join('');
  }

  const RENDERERS = {
    SQ: (t) => renderSideSquat(t, {}),
    WP: renderWP,
    KR: renderKR,
    CR: renderCR,
    CU: renderCU,
    BA: renderBA,
    GB: renderGB,
    BM: (t) => renderMarchVariant(t, { kneeLift: 24, armSwing: 18, bounce: 1.5, bentArms: false }),
    KE: renderKE,
    SJ: renderSJ,
    HM: (t) => renderMarchVariant(t, { kneeLift: 36, armSwing: 20, bounce: 2, bentArms: true }),
    GS: (t) => renderSideSquat(t, { goblet: true }),
    SP: renderSP,
    FM: (t) => renderMarchVariant(t, { kneeLift: 17, armSwing: 22, bounce: 2, bentArms: true }),
    BX: renderBX,
    RL: renderRL,
    MC: renderMC,
    DL: renderDL,
    RW: renderRW,
    SR: renderSR,
  };

  function renderFrameInner(animId, t) {
    const fn = RENDERERS[animId] || RENDERERS.BM;
    return fn(((t % 1) + 1) % 1);
  }

  function renderMoveSVG(animId, t, options) {
    const opts = options || {};
    const cls = opts.className ? ` class="${opts.className}"` : '';
    const aria = opts.ariaLabel
      ? ` role="img" aria-label="${opts.ariaLabel.replace(/"/g, '&quot;')}"`
      : ' aria-hidden="true"';
    return `<svg${cls} viewBox="0 0 240 220" width="240" height="220" xmlns="http://www.w3.org/2000/svg"${aria}>${renderFrameInner(animId, t)}</svg>`;
  }

  function renderSproutMark() {
    return `<svg class="sprout-mark" viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#E9EFCE"/>
      <path d="M18 28 C18 21, 18 16, 18 13" stroke="#103D28" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <path d="M18 18 C11 18, 8 13, 9 9 C14 9, 18 12, 18 18 Z" fill="#103D28"/>
      <path d="M18 15 C24 15, 27 11, 27 7 C22 7, 18 10, 18 15 Z" fill="#FF804C"/>
      <path d="M12 28 Q18 25.5 24 28" stroke="#103D28" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    </svg>`;
  }

  function renderBannerSVG(dayRecord) {
    // Wide illustrated banner: warm sun, leafy hills, subtle paper feel, clearly marching character
    const heroMoveId = 'BM';
    const poseT = 0.25;
    const figureInner = renderFrameInner(heroMoveId, poseT).replace(
      /<line x1="22" y1="196"[^>]*\/>/,
      ''
    );
    const sunX = 358 - ((dayRecord ? dayRecord.day : 1) % 3) * 14;
    return `<svg class="banner-svg" viewBox="0 0 440 168" width="440" height="168" role="img" aria-label="Illustrated scene with hills, sun, and a person marching">
      <defs>
        <linearGradient id="lmSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F7F1DA"/>
          <stop offset="100%" stop-color="#E9EFCE"/>
        </linearGradient>
      </defs>
      <rect width="440" height="168" fill="url(#lmSky)"/>
      <circle cx="${sunX}" cy="44" r="24" fill="#FF804C" opacity="0.9"/>
      <circle cx="${sunX}" cy="44" r="32" fill="#FF804C" opacity="0.18"/>
      <!-- Soft distant hill -->
      <path d="M0 116 Q110 74 228 112 T440 96 L440 168 L0 168 Z" fill="#DCE6BC"/>
      <!-- Foreground sage hill -->
      <path d="M0 132 Q140 104 280 128 T440 120 L440 168 L0 168 Z" fill="#C9D8A2"/>
      <!-- Botanical leaves left -->
      <g opacity="0.88">
        <path d="M26 146 Q40 112 52 94" stroke="#103D28" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <path d="M36 124 C20 122 18 106 32 106 C38 112 38 118 36 124 Z" fill="#235B40"/>
        <path d="M44 110 C56 106 64 94 52 90 C44 94 42 102 44 110 Z" fill="#103D28"/>
        <path d="M24 146 C12 138 14 124 28 128 C30 136 28 142 24 146 Z" fill="#235B40"/>
      </g>
      <!-- Botanical leaves right -->
      <g opacity="0.85">
        <path d="M408 148 Q396 118 386 102" stroke="#103D28" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M398 126 C414 124 416 110 402 110 C396 116 396 122 398 126 Z" fill="#235B40"/>
        <path d="M392 114 C378 112 374 98 388 96 C394 102 394 108 392 114 Z" fill="#103D28"/>
      </g>
      <!-- Subtle ground path -->
      <ellipse cx="220" cy="154" rx="102" ry="11" fill="#FFF9EC" opacity="0.62"/>
      <!-- Character rendered in exact same style, large clear silhouette -->
      <g transform="translate(112, -20) scale(0.9)">
        ${figureInner}
      </g>
    </svg>`;
  }

  function renderStillPosesHTML(animId, stillPoses, moveName) {
    const poses = stillPoses || [
      { label: 'Start', t: 0.0 },
      { label: 'Midpoint', t: 0.5 },
    ];
    return `<div class="still-poses-grid">
      ${poses
        .map(
          (pose, idx) => `
        <figure class="still-pose-card">
          ${renderMoveSVG(animId, pose.t, {
            className: 'still-pose-svg',
            ariaLabel: moveName + ' — ' + pose.label,
          })}
          <figcaption class="still-pose-label">${idx + 1}. ${pose.label}</figcaption>
        </figure>`
        )
        .join('')}
    </div>`;
  }

  // Lightweight single-stage animation controller (ensures ONLY the open/active visual animates)
  function createStageController(containerEl) {
    let rafId = null;
    let animId = 'BM';
    let cycleMs = 3000;
    let paused = false;
    let reduced = false;
    let stillPoses = null;
    let moveName = '';
    let phaseStart = 0;
    let pausedElapsed = 0;
    let svgEl = null;

    function stopRaf() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function paintStatic(t) {
      if (!svgEl) {
        containerEl.innerHTML = renderMoveSVG(animId, t, {
          className: 'stage-svg',
          ariaLabel: moveName,
        });
        svgEl = containerEl.querySelector('svg');
      } else {
        svgEl.innerHTML = renderFrameInner(animId, t);
      }
    }

    function tick(now) {
      if (paused || reduced) {
        rafId = null;
        return;
      }
      const elapsed = now - phaseStart;
      const t = (elapsed % cycleMs) / cycleMs;
      paintStatic(t);
      rafId = requestAnimationFrame(tick);
    }

    function setMove(opts) {
      stopRaf();
      animId = opts.animId || 'BM';
      cycleMs = opts.cycleMs || 3000;
      stillPoses = opts.stillPoses || null;
      moveName = opts.moveName || '';
      reduced = Boolean(opts.reduced);
      paused = Boolean(opts.paused);
      pausedElapsed = 0;
      svgEl = null;

      if (reduced) {
        containerEl.innerHTML = renderStillPosesHTML(animId, stillPoses, moveName);
        return;
      }
      paintStatic(0);
      if (!paused) {
        phaseStart = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    function setReduced(isReduced) {
      if (reduced === Boolean(isReduced)) return;
      reduced = Boolean(isReduced);
      stopRaf();
      svgEl = null;
      if (reduced) {
        containerEl.innerHTML = renderStillPosesHTML(animId, stillPoses, moveName);
      } else {
        paintStatic((pausedElapsed % cycleMs) / cycleMs);
        if (!paused) {
          phaseStart = performance.now() - pausedElapsed;
          rafId = requestAnimationFrame(tick);
        }
      }
    }

    function setPaused(isPaused) {
      const next = Boolean(isPaused);
      if (paused === next) return;
      paused = next;
      if (reduced) return;
      if (paused) {
        pausedElapsed = performance.now() - phaseStart;
        stopRaf();
      } else {
        phaseStart = performance.now() - pausedElapsed;
        stopRaf();
        rafId = requestAnimationFrame(tick);
      }
    }

    function replay() {
      pausedElapsed = 0;
      paused = false;
      if (reduced) {
        reduced = false;
        svgEl = null;
      }
      stopRaf();
      paintStatic(0);
      phaseStart = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    function destroy() {
      stopRaf();
      svgEl = null;
      containerEl.innerHTML = '';
    }

    return {
      setMove,
      setReduced,
      setPaused,
      replay,
      destroy,
      isPaused: () => paused,
      isReduced: () => reduced,
    };
  }

  return {
    renderFrameInner,
    renderMoveSVG,
    renderSproutMark,
    renderBannerSVG,
    renderStillPosesHTML,
    createStageController,
    RENDERERS,
  };
})();
