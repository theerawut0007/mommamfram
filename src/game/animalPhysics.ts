import * as THREE from 'three';

/**
 * Shared articulated rig stored on `mesh.userData.animalRig` by `models.ts`.
 * Every sub-group is pivoted at its true anatomical joint so rotation looks grounded & natural.
 */
export interface AnimalRig {
  bodyGroup?: THREE.Group;
  headPivot?: THREE.Group;
  tailPivot?: THREE.Group;
  ears?: THREE.Group[]; // [left, right]
  wings?: THREE.Group[]; // [left, right]
  legs?: THREE.Group[]; // [L, R] for bipeds OR [FL, FR, BL, BR] for quadrupeds
  fins?: THREE.Group[]; // [left, right] pectoral fins for fish
  eyelids?: THREE.Mesh[]; // [left, right] upper eyelids for blinking & sleeping
  tongue?: THREE.Mesh; // panting pink tongue for dogs
  chest?: THREE.Mesh; // subtle ribcage breathing mesh
  baseBodyY?: number;
  baseTailRotX?: number;
  baseHeadRotX?: number;
  baseHeadY?: number;
}

export type AnimalBehavior =
  | 'idle'
  | 'wander'
  | 'graze'
  | 'rest'
  | 'beg'
  | 'happy_hop'
  | 'swim'
  | 'sniff'
  | 'sit'
  | 'stretch';

export interface AnimalActorState {
  mesh: THREE.Group;
  kind: string; // 'chicken' | 'cow' | 'sheep' | 'pig' | 'turkey' | 'fish' | 'dog' | 'cat'
  // Physics kinematics (local to pen/item group)
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseY: number;
  yaw: number;
  yawVel: number;
  pitch: number;
  roll: number;
  // Second-order squash & stretch spring
  squashY: number;
  squashVel: number;
  // Grounded gait & breathing cycles
  gaitPhase: number;
  breathPhase: number;
  // Behavioral AI state machine
  state: AnimalBehavior;
  stateTimer: number;
  targetX: number;
  targetZ: number;
  excitedTimer: number; // boosts tail wag, hop energy, speed after feed/pet/collect
  peckPhase: number;
  earTwitchTimer: number;
  earTwitchSide: number;
  earTwitchAmt: number;
  blinkTimer: number;
  blinkAmt: number;
  // Species tuning
  radius: number;
  maxSpeed: number;
  turnSpeed: number;
  jumpVel: number;
  swimMinX?: number;
  swimMaxX?: number;
  swimMinZ?: number;
  swimMaxZ?: number;
  // Base shadow scale
  shadowDisc?: THREE.Mesh;
  // Optional world-space roaming stuck-detector
  stuckTimer?: number;
}

export interface RoamSolidRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PenBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY: number;
}

interface SpeciesProfile {
  radius: number;
  maxSpeed: number;
  turnSpeed: number;
  accel: number;
  jumpVel: number;
  strideFreq: number;
  legAmp: number;
  bobAmp: number;
  bankFactor: number;
  tailFreq: number;
  tailAmp: number;
}

const SPECIES: Record<string, SpeciesProfile> = {
  chicken: {
    radius: 0.28,
    maxSpeed: 0.92,
    turnSpeed: 7.5,
    accel: 4.8,
    jumpVel: 2.8,
    strideFreq: 13.5,
    legAmp: 0.62,
    bobAmp: 0.032,
    bankFactor: 0.14,
    tailFreq: 6.0,
    tailAmp: 0.18,
  },
  cow: {
    radius: 0.56,
    maxSpeed: 0.48,
    turnSpeed: 2.6,
    accel: 1.9,
    jumpVel: 1.95,
    strideFreq: 6.8,
    legAmp: 0.36,
    bobAmp: 0.022,
    bankFactor: 0.09,
    tailFreq: 2.6,
    tailAmp: 0.34,
  },
  sheep: {
    radius: 0.44,
    maxSpeed: 0.68,
    turnSpeed: 4.4,
    accel: 3.1,
    jumpVel: 2.95,
    strideFreq: 9.2,
    legAmp: 0.48,
    bobAmp: 0.038,
    bankFactor: 0.12,
    tailFreq: 5.5,
    tailAmp: 0.2,
  },
  pig: {
    radius: 0.44,
    maxSpeed: 0.62,
    turnSpeed: 4.0,
    accel: 2.9,
    jumpVel: 2.25,
    strideFreq: 10.2,
    legAmp: 0.44,
    bobAmp: 0.028,
    bankFactor: 0.11,
    tailFreq: 10.5,
    tailAmp: 0.32,
  },
  turkey: {
    radius: 0.34,
    maxSpeed: 0.72,
    turnSpeed: 4.8,
    accel: 3.2,
    jumpVel: 2.55,
    strideFreq: 9.5,
    legAmp: 0.48,
    bobAmp: 0.03,
    bankFactor: 0.13,
    tailFreq: 3.2,
    tailAmp: 0.22,
  },
  fish: {
    radius: 0.22,
    maxSpeed: 0.78,
    turnSpeed: 3.8,
    accel: 2.2,
    jumpVel: 1.5,
    strideFreq: 12.0,
    legAmp: 0.0,
    bobAmp: 0.02,
    bankFactor: 0.26,
    tailFreq: 10.0,
    tailAmp: 0.56,
  },
  dog: {
    radius: 0.34,
    maxSpeed: 1.55,
    turnSpeed: 6.4,
    accel: 4.8,
    jumpVel: 3.35,
    strideFreq: 11.2,
    legAmp: 0.56,
    bobAmp: 0.04,
    bankFactor: 0.16,
    tailFreq: 11.5,
    tailAmp: 0.55,
  },
  shiba: {
    radius: 0.32,
    maxSpeed: 1.68,
    turnSpeed: 7.4,
    accel: 5.4,
    jumpVel: 3.65,
    strideFreq: 12.2,
    legAmp: 0.58,
    bobAmp: 0.042,
    bankFactor: 0.18,
    tailFreq: 12.5,
    tailAmp: 0.42,
  },
  cat: {
    radius: 0.28,
    maxSpeed: 1.18,
    turnSpeed: 6.0,
    accel: 4.0,
    jumpVel: 3.45,
    strideFreq: 9.8,
    legAmp: 0.48,
    bobAmp: 0.026,
    bankFactor: 0.15,
    tailFreq: 3.6,
    tailAmp: 0.38,
  },
  persian: {
    radius: 0.30,
    maxSpeed: 0.92,
    turnSpeed: 4.8,
    accel: 3.2,
    jumpVel: 2.95,
    strideFreq: 9.2,
    legAmp: 0.42,
    bobAmp: 0.022,
    bankFactor: 0.12,
    tailFreq: 2.8,
    tailAmp: 0.34,
  },
};

function getProfile(kind: string): SpeciesProfile {
  return SPECIES[kind] || SPECIES.chicken;
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function findShadowDisc(mesh: THREE.Group): THREE.Mesh | undefined {
  for (const ch of mesh.children) {
    if (ch.userData.isShadowDisc && (ch as THREE.Mesh).isMesh) {
      return ch as THREE.Mesh;
    }
  }
  return undefined;
}

export function createAnimalActorState(
  mesh: THREE.Group,
  kind: string,
  x: number,
  y: number,
  z: number,
  phase: number
): AnimalActorState {
  const prof = getProfile(kind);
  const startYaw = (phase * 1.7) % (Math.PI * 2);
  return {
    mesh,
    kind,
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    baseY: y,
    yaw: startYaw,
    yawVel: 0,
    pitch: 0,
    roll: 0,
    squashY: 1,
    squashVel: 0,
    gaitPhase: phase * 1.9,
    breathPhase: phase * 1.3,
    state: kind === 'fish' ? 'swim' : phase % 2 > 1 ? 'wander' : 'idle',
    stateTimer: 0.8 + (phase % 2.4),
    targetX: x,
    targetZ: z,
    excitedTimer: 0,
    peckPhase: 0,
    earTwitchTimer: 1.5 + (phase % 3),
    earTwitchSide: 0,
    earTwitchAmt: 0,
    blinkTimer: 1.8 + (phase % 3.5),
    blinkAmt: 0,
    radius: prof.radius,
    maxSpeed: prof.maxSpeed,
    turnSpeed: prof.turnSpeed,
    jumpVel: prof.jumpVel,
    shadowDisc: findShadowDisc(mesh),
    stuckTimer: 0,
  };
}

function pickRandomTarget(bounds: PenBounds, radius: number, fallbackX: number, fallbackZ: number): [number, number] {
  const minX = bounds.minX + radius;
  const maxX = bounds.maxX - radius;
  const minZ = bounds.minZ + radius;
  const maxZ = bounds.maxZ - radius;
  if (minX >= maxX || minZ >= maxZ) return [fallbackX, fallbackZ];
  return [minX + Math.random() * (maxX - minX), minZ + Math.random() * (maxZ - minZ)];
}

export function triggerActorImpulse(
  actors: AnimalActorState[],
  impulse: 'feed' | 'collect' | 'pet' | 'tap',
  targetX?: number,
  targetZ?: number
) {
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    const prof = getProfile(a.kind);
    if (a.kind === 'fish') {
      // Quick startled/happy dart burst in water
      const ang = Math.random() * Math.PI * 2;
      a.vx += Math.cos(ang) * 0.65;
      a.vz += Math.sin(ang) * 0.65;
      a.excitedTimer = Math.max(a.excitedTimer, 2.2);
      continue;
    }
    if (impulse === 'collect') {
      a.vy = Math.max(a.vy, prof.jumpVel * (0.9 + Math.random() * 0.25));
      a.squashVel = 4.2;
      a.excitedTimer = 2.8;
      a.state = 'happy_hop';
      a.stateTimer = 1.6;
    } else if (impulse === 'feed') {
      a.vy = Math.max(a.vy, prof.jumpVel * 0.62);
      a.squashVel = 3.0;
      a.excitedTimer = 3.2;
      if (targetX !== undefined && targetZ !== undefined) {
        a.targetX = targetX + (Math.random() - 0.5) * 0.65;
        a.targetZ = targetZ + (Math.random() - 0.5) * 0.5;
        a.state = 'wander';
        a.stateTimer = 2.4;
      }
    } else if (impulse === 'pet') {
      a.vy = Math.max(a.vy, prof.jumpVel * 1.05);
      a.squashVel = 5.0;
      a.excitedTimer = 4.2;
      a.yawVel += (Math.random() > 0.5 ? 1 : -1) * 3.8;
      a.state = 'happy_hop';
      a.stateTimer = 1.4;
    } else {
      a.vy = Math.max(a.vy, prof.jumpVel * 0.5);
      a.squashVel = 2.5;
      a.excitedTimer = 1.4;
    }
  }
}

export interface ActorStatusHint {
  isHungry?: boolean;
  isReady?: boolean;
}

const GRAVITY = -14.8;

/**
 * Steps full physical simulation for a group of animals sharing a pen (or a single pet).
 * Zero heap allocation inside the loop.
 */
export function stepAnimalGroupPhysics(
  actors: AnimalActorState[],
  bounds: PenBounds,
  dtRaw: number,
  elapsed: number,
  statuses?: ActorStatusHint[],
  overrideTargetMesh?: THREE.Group
) {
  const dt = Math.min(dtRaw, 0.05);
  const count = actors.length;

  for (let i = 0; i < count; i++) {
    const a = actors[i];
    const prof = getProfile(a.kind);
    const status = statuses?.[i];
    const isHungry = !!status?.isHungry;
    const isReady = !!status?.isReady;
    const isFish = a.kind === 'fish';

    a.breathPhase += dt * (isHungry ? 4.2 : 2.1);
    if (a.excitedTimer > 0) a.excitedTimer = Math.max(0, a.excitedTimer - dt);

    // ------------------------------------------------------------------
    // 1. BEHAVIORAL AI STATE MACHINE (species personalities + needs!)
    // ------------------------------------------------------------------
    a.stateTimer -= dt;
    if (a.stateTimer <= 0) {
      if (isFish) {
        const [tx, tz] = pickRandomTarget(bounds, a.radius, a.x, a.z);
        a.targetX = tx;
        a.targetZ = tz;
        a.state = 'swim';
        a.stateTimer = 1.4 + Math.random() * 2.2;
      } else if (isReady && Math.random() < 0.6) {
        a.state = 'happy_hop';
        a.stateTimer = 1.1 + Math.random() * 1.1;
        if (Math.abs(a.y - a.baseY) < 0.02) {
          a.vy = prof.jumpVel * (0.72 + Math.random() * 0.25);
          a.squashVel = 3.2;
        }
      } else if (isHungry) {
        // Hungry animals pace actively & look eagerly toward the front trough
        const [tx, tz] = pickRandomTarget(bounds, a.radius, a.x, a.z);
        a.targetX = tx;
        a.targetZ = Math.min(bounds.maxZ - a.radius, tz + 0.35);
        a.state = Math.random() < 0.72 ? 'beg' : 'wander';
        a.stateTimer = 1.2 + Math.random() * 1.3;
      } else {
        const r = Math.random();
        if (r < 0.44) {
          const [tx, tz] = pickRandomTarget(bounds, a.radius, a.x, a.z);
          a.targetX = tx;
          a.targetZ = tz;
          a.state = 'wander';
          a.stateTimer = 2.0 + Math.random() * 2.8;
        } else if (r < 0.74 && a.kind !== 'cat') {
          a.state = 'graze';
          a.stateTimer = 2.2 + Math.random() * 2.6;
        } else if (r < 0.88) {
          a.state = 'idle';
          a.stateTimer = 1.5 + Math.random() * 2.2;
        } else {
          a.state = 'rest';
          a.stateTimer = 2.6 + Math.random() * 2.5;
        }
      }
    }

    // ------------------------------------------------------------------
    // 2. STEERING FORCES (Goal + Boids Separation + Soft Fence Repulsion)
    // ------------------------------------------------------------------
    let fx = 0;
    let fz = 0;

    // A) Goal seeking
    const dxT = a.targetX - a.x;
    const dzT = a.targetZ - a.z;
    const distT = Math.hypot(dxT, dzT);

    let desiredSpeed = 0;
    if (a.state === 'swim') {
      const glideBurst = 0.58 + 0.48 * Math.max(0, Math.sin(elapsed * 2.1 + a.breathPhase));
      desiredSpeed = prof.maxSpeed * glideBurst * (a.excitedTimer > 0 ? 1.5 : 1.0);
      if (distT < 0.25) {
        const [tx, tz] = pickRandomTarget(bounds, a.radius, a.x, a.z);
        a.targetX = tx;
        a.targetZ = tz;
      }
    } else if (a.state === 'wander' || a.state === 'beg') {
      if (distT > 0.14) {
        const arrive = Math.min(1, distT / 0.55);
        desiredSpeed =
          prof.maxSpeed *
          arrive *
          (a.state === 'beg' ? 1.15 : 0.85) *
          (a.excitedTimer > 0 ? 1.32 : 1.0);
      } else {
        a.state = isHungry ? 'beg' : 'idle';
        a.stateTimer = Math.min(a.stateTimer, 0.9);
      }
    } else if (a.state === 'happy_hop') {
      if (Math.abs(a.y - a.baseY) < 0.015 && Math.random() < dt * 2.8) {
        a.vy = prof.jumpVel * (0.68 + Math.random() * 0.28);
        a.squashVel = 3.2;
      }
      if (distT > 0.18) {
        desiredSpeed = prof.maxSpeed * 0.55;
      }
    }

    if (desiredSpeed > 0.001 && distT > 0.001) {
      const dvx = (dxT / distT) * desiredSpeed - a.vx;
      const dvz = (dzT / distT) * desiredSpeed - a.vz;
      fx += dvx * prof.accel;
      fz += dvz * prof.accel;
    } else {
      // Natural friction damping to smooth halt (zero sliding!)
      const drag = isFish ? 1.6 : 5.4;
      fx -= a.vx * drag;
      fz -= a.vz * drag;
    }

    // B) Boids separation & gentle sheep flocking cohesion
    if (count > 1) {
      let sepX = 0;
      let sepZ = 0;
      let cohX = 0;
      let cohZ = 0;
      let cohN = 0;
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const b = actors[j];
        const rx = a.x - b.x;
        const rz = a.z - b.z;
        const d2 = rx * rx + rz * rz;
        const minSep = (a.radius + b.radius) * 1.05;
        if (d2 > 0.00001 && d2 < minSep * minSep) {
          const d = Math.sqrt(d2);
          const push = ((minSep - d) / minSep) * (isFish ? 2.4 : 4.2);
          sepX += (rx / d) * push;
          sepZ += (rz / d) * push;
        }
        if (a.kind === 'sheep' && d2 > 0.3 && d2 < 2.2) {
          cohX += b.x;
          cohZ += b.z;
          cohN++;
        }
      }
      fx += sepX;
      fz += sepZ;
      if (cohN > 0 && a.state === 'wander') {
        fx += (cohX / cohN - a.x) * 0.45;
        fz += (cohZ / cohN - a.z) * 0.45;
      }
    }

    // C) Soft boundary wall-avoidance steering inside pen / pond rim
    const pad = a.radius + 0.14;
    if (a.x < bounds.minX + pad) fx += (bounds.minX + pad - a.x) * 8.5;
    if (a.x > bounds.maxX - pad) fx -= (a.x - (bounds.maxX - pad)) * 8.5;
    if (a.z < bounds.minZ + pad) fz += (bounds.minZ + pad - a.z) * 8.5;
    if (a.z > bounds.maxZ - pad) fz -= (a.z - (bounds.maxZ - pad)) * 8.5;

    // Integrate horizontal velocity + clamp speed
    a.vx += fx * dt;
    a.vz += fz * dt;
    const hardMax = prof.maxSpeed * (a.excitedTimer > 0 ? 1.55 : 1.25);
    let speed = Math.hypot(a.vx, a.vz);
    if (speed > hardMax) {
      const k = hardMax / speed;
      a.vx *= k;
      a.vz *= k;
      speed = hardMax;
    }

    a.x += a.vx * dt;
    a.z += a.vz * dt;

    // Hard elastic fence clamp (guarantees zero clipping through fences or stone rims!)
    const hardMinX = bounds.minX + a.radius * 0.65;
    const hardMaxX = bounds.maxX - a.radius * 0.65;
    const hardMinZ = bounds.minZ + a.radius * 0.65;
    const hardMaxZ = bounds.maxZ - a.radius * 0.65;
    if (a.x < hardMinX) {
      a.x = hardMinX;
      a.vx = Math.abs(a.vx) * 0.45;
    } else if (a.x > hardMaxX) {
      a.x = hardMaxX;
      a.vx = -Math.abs(a.vx) * 0.45;
    }
    if (a.z < hardMinZ) {
      a.z = hardMinZ;
      a.vz = Math.abs(a.vz) * 0.45;
    } else if (a.z > hardMaxZ) {
      a.z = hardMaxZ;
      a.vz = -Math.abs(a.vz) * 0.45;
    }

    // ------------------------------------------------------------------
    // 3. VERTICAL GRAVITY, JUMPING, SOFT LANDING & SQUASH-STRETCH SPRING
    // ------------------------------------------------------------------
    const prevVy = a.vy;
    if (isFish) {
      // Gentle underwater buoyancy bobbing
      const targetY = a.baseY + Math.sin(elapsed * 1.45 + a.breathPhase) * 0.028;
      a.y = THREE.MathUtils.lerp(a.y, targetY, 1 - Math.exp(-3.5 * dt));
      a.vy = (targetY - a.y) * 3.5;
    } else {
      const wasAirborne = a.y > a.baseY + 0.008;
      a.vy += GRAVITY * dt;
      a.y += a.vy * dt;
      if (a.y <= a.baseY) {
        a.y = a.baseY;
        if (wasAirborne && prevVy < -0.55) {
          // Physical landing compression proportional to impact speed!
          a.squashVel -= Math.min(6.5, Math.abs(prevVy) * 1.45);
        }
        a.vy = 0;
      }
    }

    // Harmonic spring for squash & stretch volume preservation
    const springK = 140;
    const dampC = 11.5;
    const accSq = (1.0 - a.squashY) * springK - a.squashVel * dampC;
    a.squashVel += accSq * dt;
    a.squashY = THREE.MathUtils.clamp(a.squashY + a.squashVel * dt, 0.72, 1.32);

    // ------------------------------------------------------------------
    // 4. SMOOTH ANGULAR STEERING, TURN BANKING & PITCH
    // ------------------------------------------------------------------
    if (speed > 0.045) {
      const targetYaw = Math.atan2(a.vx, a.vz);
      const diff = wrapAngle(targetYaw - a.yaw);
      const yawAcc = diff * prof.turnSpeed * 3.4 - a.yawVel * (prof.turnSpeed * 1.1);
      a.yawVel += yawAcc * dt;
      a.yaw = wrapAngle(a.yaw + a.yawVel * dt);
    } else {
      a.yawVel *= Math.exp(-6.0 * dt);
      a.yaw = wrapAngle(a.yaw + a.yawVel * dt);
    }

    // Centrifugal banking into turns + subtle pitch from vertical velocity / resting
    const targetRoll = THREE.MathUtils.clamp(-a.yawVel * speed * prof.bankFactor, -0.26, 0.26);
    const hungryTilt = isHungry && !isFish ? Math.sin(elapsed * 9.5 + i * 1.7) * 0.04 : 0;
    a.roll = THREE.MathUtils.lerp(a.roll, targetRoll + hungryTilt, 1 - Math.exp(-8.5 * dt));

    const airborne = !isFish && a.y > a.baseY + 0.015;
    const targetPitch = isFish
      ? THREE.MathUtils.clamp(-a.vy * 0.5, -0.18, 0.18)
      : airborne
        ? THREE.MathUtils.clamp(-a.vy * 0.09, -0.24, 0.24)
        : a.state === 'rest'
          ? 0.06
          : 0;
    a.pitch = THREE.MathUtils.lerp(a.pitch, targetPitch, 1 - Math.exp(-8.0 * dt));

    // Advance footstep gait phase STRICTLY proportional to actual ground speed (zero foot sliding!)
    if (speed > 0.02 && !airborne) {
      a.gaitPhase += speed * prof.strideFreq * dt;
    } else if (airborne) {
      a.gaitPhase += dt * 4.5;
    }

    // ------------------------------------------------------------------
    // 5. APPLY TRANSFORM + ARTICULATED RIG POSES (Legs, Head, Tail, Wings, Ears)
    // ------------------------------------------------------------------
    const targetObj = overrideTargetMesh || a.mesh;
    const gaitAmp = isFish ? 0 : Math.min(1, speed / Math.max(0.1, prof.maxSpeed));
    const walkBob = airborne ? 0 : Math.abs(Math.sin(a.gaitPhase)) * prof.bobAmp * gaitAmp;
    const restDrop = !isFish && a.state === 'rest' && !airborne ? (a.kind === 'cat' ? -0.055 : -0.035) : 0;

    targetObj.position.set(a.x, a.y + walkBob + restDrop, a.z);
    targetObj.rotation.order = 'YXZ';
    targetObj.rotation.set(a.pitch, a.yaw, a.roll);

    // Volume-preserving squash & stretch + calm lung breathing
    const breath = 1 + Math.sin(a.breathPhase) * (isFish ? 0.015 : 0.026);
    const sy = a.squashY * breath;
    const sxz = 1 / Math.sqrt(Math.max(0.6, a.squashY));
    targetObj.scale.set(sxz, sy, sxz);

    // Ground contact shadow stays anchored underneath at ground level & shrinks with jump height!
    if (a.shadowDisc) {
      const hAbove = Math.max(0, a.y - a.baseY);
      const s = THREE.MathUtils.clamp(1 - hAbove * 0.65, 0.45, 1.0);
      a.shadowDisc.position.y = Math.max(0.01, 0.015 - (a.y - a.baseY) - walkBob - restDrop);
      a.shadowDisc.scale.set(s, s, 1);
    }

    // Articulated joints from `mesh.userData.animalRig`
    const rig = a.mesh.userData.animalRig as AnimalRig | undefined;
    if (rig) {
      const sinG = Math.sin(a.gaitPhase);
      const sinG2 = Math.sin(a.gaitPhase + Math.PI);

      // A) Legs (2-leg biped stride OR 4-leg diagonal quadruped gait!)
      if (rig.legs && rig.legs.length === 2) {
        const legSwing = airborne ? 0.45 : sinG * prof.legAmp * gaitAmp;
        rig.legs[0].rotation.x = legSwing;
        rig.legs[1].rotation.x = airborne ? -0.35 : sinG2 * prof.legAmp * gaitAmp;
      } else if (rig.legs && rig.legs.length === 4) {
        const restFold = a.state === 'rest' && !airborne ? 0.65 : 0;
        const gaitSwing = airborne ? 0.35 : sinG * prof.legAmp * gaitAmp;
        const gaitOpp = airborne ? -0.25 : sinG2 * prof.legAmp * gaitAmp;
        // Diagonal trot pair: FL+BR in phase, FR+BL opposite phase
        rig.legs[0].rotation.x = gaitSwing - restFold; // FL
        rig.legs[3].rotation.x = gaitSwing + restFold; // BR
        rig.legs[1].rotation.x = gaitOpp - restFold; // FR
        rig.legs[2].rotation.x = gaitOpp + restFold; // BL
      }

      // B) Head (grazing dip, chicken rapid double-peck, walk bob, hungry look-up, dog head tilt!)
      if (rig.headPivot) {
        const baseHX = rig.baseHeadRotX ?? 0;
        let headX = baseHX + Math.sin(a.gaitPhase * 2) * 0.06 * gaitAmp;
        let headZ = 0;
        let headY = 0;

        if (a.state === 'graze' && !airborne) {
          if (a.kind === 'chicken' || a.kind === 'turkey') {
            a.peckPhase += dt * 9.5;
            const peckPulse = Math.max(0, Math.sin(a.peckPhase)) ** 3;
            headX = baseHX + 0.32 + peckPulse * 0.58;
          } else {
            headX = baseHX + 0.48 + Math.sin(elapsed * 3.8 + i) * 0.09;
            headY = Math.sin(elapsed * 2.1 + i * 2) * 0.14;
          }
        } else if (a.state === 'idle' && (a.kind === 'dog' || a.kind === 'cat')) {
          // Adorable curious head tilt!
          headZ = Math.sin(elapsed * 1.1 + i) * 0.18;
          headY = Math.sin(elapsed * 0.7 + i) * 0.22;
        } else if (a.state === 'beg' && !airborne) {
          headX = baseHX - 0.16 + Math.sin(elapsed * 6.0 + i) * 0.08;
          headY = Math.sin(elapsed * 3.5 + i) * 0.18;
        } else if (a.kind === 'chicken' && speed > 0.06) {
          // Authentic chicken forward-back stride head-bob
          headX += Math.sin(a.gaitPhase * 2) * 0.2;
        }
        rig.headPivot.rotation.x = THREE.MathUtils.lerp(rig.headPivot.rotation.x, headX, 1 - Math.exp(-9.0 * dt));
        rig.headPivot.rotation.y = THREE.MathUtils.lerp(rig.headPivot.rotation.y, headY, 1 - Math.exp(-6.5 * dt));
        rig.headPivot.rotation.z = THREE.MathUtils.lerp(rig.headPivot.rotation.z, headZ, 1 - Math.exp(-6.5 * dt));
      }

      // C) Tail (wagging, fly-swat swish, fish carangiform swimming whip!)
      if (rig.tailPivot) {
        const excitMult = a.excitedTimer > 0 ? 1.85 : isHungry ? 0.65 : 1.0;
        const speedBoost = isFish ? 0.45 + gaitAmp * 1.8 + (a.excitedTimer > 0 ? 0.9 : 0) : 1.0;
        const wFreq = isFish
          ? prof.tailFreq * (0.65 + (speed / Math.max(0.1, prof.maxSpeed)) * 1.65)
          : prof.tailFreq * excitMult;
        const wAmp = prof.tailAmp * (isFish ? Math.min(1.4, speedBoost) : Math.min(1.5, excitMult));
        if (isFish) {
          rig.tailPivot.rotation.y = Math.sin(elapsed * wFreq + a.breathPhase) * wAmp;
        } else if (a.kind === 'chicken' || a.kind === 'turkey') {
          rig.tailPivot.rotation.x = (rig.baseTailRotX ?? 0) + Math.sin(elapsed * wFreq + a.breathPhase) * wAmp * 0.55;
          rig.tailPivot.rotation.z = Math.sin(elapsed * (wFreq * 0.6) + i) * wAmp * 0.6;
        } else {
          rig.tailPivot.rotation.z = Math.sin(elapsed * wFreq + a.breathPhase) * wAmp;
          rig.tailPivot.rotation.x = (rig.baseTailRotX ?? 0) + (a.excitedTimer > 0 ? -0.18 : 0);
        }
      }

      // D) Wings (flutter rapidly while airborne/happy/excited!)
      if (rig.wings && rig.wings.length === 2) {
        const flapping = airborne || a.excitedTimer > 0.6;
        const flap = flapping
          ? 0.25 + Math.abs(Math.sin(elapsed * 28 + i)) * 0.85
          : Math.sin(a.gaitPhase * 2) * 0.08 * gaitAmp;
        rig.wings[0].rotation.z = -flap;
        rig.wings[1].rotation.z = flap;
      }

      // E) Pectoral fish fins (gentle sculling paddle stroke)
      if (rig.fins && rig.fins.length === 2) {
        const paddle = Math.sin(elapsed * 6.5 + a.breathPhase) * 0.32;
        rig.fins[0].rotation.y = 0.2 + paddle;
        rig.fins[1].rotation.y = -0.2 - paddle;
      }

      // F) Ears (floppy velocity bounce for dog/pig + crisp occasional ear twitch for cow/sheep/shiba/cat/persian!)
      if (rig.ears && rig.ears.length === 2) {
        a.earTwitchTimer -= dt;
        if (a.earTwitchTimer <= 0) {
          a.earTwitchTimer = 2.0 + Math.random() * 4.2;
          a.earTwitchSide = Math.random() > 0.5 ? 0 : 1;
          a.earTwitchAmt = 0.42;
        }
        a.earTwitchAmt = Math.max(0, a.earTwitchAmt - dt * 3.8);
        const bounce = THREE.MathUtils.clamp(-a.vy * 0.14 + Math.abs(sinG) * 0.14 * gaitAmp, -0.35, 0.35);
        const tL = a.earTwitchSide === 0 ? a.earTwitchAmt * Math.sin(elapsed * 32) : 0;
        const tR = a.earTwitchSide === 1 ? a.earTwitchAmt * Math.sin(elapsed * 32) : 0;
        rig.ears[0].rotation.z = -bounce + tL;
        rig.ears[1].rotation.z = bounce + tR;
      }

      // G) Natural blinking eyelids (closed softly while resting/sleeping!)
      if (rig.eyelids && rig.eyelids.length > 0) {
        if (a.state === 'rest') {
          a.blinkAmt = THREE.MathUtils.lerp(a.blinkAmt, 1, 1 - Math.exp(-8 * dt));
        } else {
          a.blinkTimer -= dt;
          if (a.blinkTimer <= 0) {
            a.blinkTimer = 2.6 + Math.random() * 4.0;
            a.blinkAmt = 1.0;
          } else {
            a.blinkAmt = Math.max(0, a.blinkAmt - dt * 8.5);
          }
        }
        const lidScaleY = THREE.MathUtils.lerp(0.04, 1.02, a.blinkAmt);
        for (let li = 0; li < rig.eyelids.length; li++) {
          rig.eyelids[li].scale.y = lidScaleY;
        }
      }

      // H) Happy panting pink tongue for dogs
      if (rig.tongue) {
        const pantRate = a.excitedTimer > 0 ? 18 : speed > 0.2 ? 12 : 5.5;
        const pantAmp = a.excitedTimer > 0 ? 0.38 : speed > 0.2 ? 0.28 : 0.12;
        const ext = 0.8 + Math.max(0, Math.sin(elapsed * pantRate + i)) * pantAmp;
        rig.tongue.scale.y = a.state === 'rest' ? 0.15 : ext;
      }

      // I) Subtle chest breathing expansion (preserves each breed's sculpted scale)
      if (rig.chest) {
        applyChestBreath(rig.chest, a.breathPhase);
      }
    }
  }
}

function applyChestBreath(chest: THREE.Mesh, breathPhase: number): void {
  let base = chest.userData.__baseChestScale as [number, number, number] | undefined;
  if (!base) {
    base = [chest.scale.x, chest.scale.y, chest.scale.z];
    chest.userData.__baseChestScale = base;
  }
  const ch = 1 + Math.sin(breathPhase) * 0.032;
  chest.scale.set(base[0] * ch, base[1] * ch, base[2] * ch);
}

function isPointClearOfSolids(
  x: number,
  z: number,
  radius: number,
  solids: RoamSolidRect[]
): boolean {
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (
      x > s.minX - radius &&
      x < s.maxX + radius &&
      z > s.minZ - radius &&
      z < s.maxZ + radius
    ) {
      return false;
    }
  }
  return true;
}

function pickFreeRoamTarget(
  bounds: PenBounds,
  radius: number,
  solids: RoamSolidRect[],
  preferX?: number,
  preferZ?: number
): [number, number] {
  const pad = radius + 0.35;
  const minX = bounds.minX + pad;
  const maxX = bounds.maxX - pad;
  const minZ = bounds.minZ + pad;
  const maxZ = bounds.maxZ - pad;
  if (minX >= maxX || minZ >= maxZ) return [preferX ?? 0, preferZ ?? 0];

  for (let attempt = 0; attempt < 22; attempt++) {
    let tx: number;
    let tz: number;
    // Half the time wander near an interesting spot (e.g. player, path, courtyard, or another pet)
    if (preferX !== undefined && preferZ !== undefined && attempt < 10) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 2.0 + Math.random() * 5.8;
      tx = THREE.MathUtils.clamp(preferX + Math.cos(ang) * dist, minX, maxX);
      tz = THREE.MathUtils.clamp(preferZ + Math.sin(ang) * dist, minZ, maxZ);
    } else {
      tx = minX + Math.random() * (maxX - minX);
      tz = minZ + Math.random() * (maxZ - minZ);
    }
    if (isPointClearOfSolids(tx, tz, radius + 0.22, solids)) {
      return [tx, tz];
    }
  }
  return [THREE.MathUtils.clamp(preferX ?? 0, minX, maxX), THREE.MathUtils.clamp(preferZ ?? 0, minZ, maxZ)];
}

/**
 * Free-roaming living pet simulation in WORLD coordinates across the entire unlocked farm.
 * Features obstacle avoidance around buildings/pens/fences, social pet-to-pet spacing & play,
 * expressive living behaviors (sniff, sit, stretch, rest/sleep, wander, happy_hop), blinking, and panting.
 */
export function stepFreeRoamingPets(
  actors: AnimalActorState[],
  bounds: PenBounds,
  solids: RoamSolidRect[],
  dtRaw: number,
  elapsed: number,
  playerWorldPos?: { x: number; z: number } | null
) {
  const dt = Math.min(dtRaw, 0.05);
  const count = actors.length;

  for (let i = 0; i < count; i++) {
    const a = actors[i];
    const prof = getProfile(a.kind);
    const isDog = a.kind === 'dog' || a.kind === 'shiba';
    const isCat = a.kind === 'cat' || a.kind === 'persian';

    a.breathPhase += dt * (a.state === 'rest' ? 1.4 : a.excitedTimer > 0 ? 4.4 : 2.3);
    if (a.excitedTimer > 0) a.excitedTimer = Math.max(0, a.excitedTimer - dt);

    // 1. Living creature behavioral state machine
    a.stateTimer -= dt;
    const dxToTarget = a.targetX - a.x;
    const dzToTarget = a.targetZ - a.z;
    const distToTarget = Math.hypot(dxToTarget, dzToTarget);

    if (a.stateTimer <= 0) {
      const r = Math.random();
      if (a.excitedTimer > 0.6 && r < 0.45) {
        a.state = 'happy_hop';
        a.stateTimer = 1.2 + Math.random() * 1.1;
      } else if (r < 0.56) {
        // Explore a new spot across the whole farm!
        let focusX: number | undefined;
        let focusZ: number | undefined;
        const focusRoll = Math.random();
        if (playerWorldPos && focusRoll < 0.30) {
          focusX = playerWorldPos.x;
          focusZ = playerWorldPos.z;
        } else if (count > 1 && focusRoll < 0.52) {
          const mate = actors[(i + 1 + Math.floor(Math.random() * (count - 1))) % count];
          focusX = mate.x;
          focusZ = mate.z;
        } else if (focusRoll < 0.72) {
          focusX = a.x;
          focusZ = a.z;
        }
        const [tx, tz] = pickFreeRoamTarget(bounds, a.radius, solids, focusX, focusZ);
        a.targetX = tx;
        a.targetZ = tz;
        a.state = 'wander';
        a.stateTimer = 3.8 + Math.random() * 4.5;
        a.stuckTimer = 0;
      } else if (isDog && r < 0.72) {
        a.state = 'sniff';
        a.stateTimer = 2.0 + Math.random() * 2.2;
      } else if (isCat && r < 0.70) {
        a.state = 'stretch';
        a.stateTimer = 2.1 + Math.random() * 1.4;
      } else if (r < 0.84) {
        a.state = 'sit';
        a.stateTimer = 2.6 + Math.random() * 3.0;
      } else if (r < 0.93) {
        a.state = 'idle';
        a.stateTimer = 1.6 + Math.random() * 2.2;
      } else {
        a.state = 'rest';
        a.stateTimer = 4.0 + Math.random() * 3.8;
      }
    }

    // 2. Steering forces: Goal + Social Pet Separation + Solid Building/Fence Avoidance
    let fx = 0;
    let fz = 0;
    let desiredSpeed = 0;

    if (a.state === 'wander') {
      if (distToTarget > 0.25) {
        const arrive = Math.min(1, distToTarget / 0.85);
        desiredSpeed = prof.maxSpeed * arrive * (a.excitedTimer > 0 ? 1.38 : 0.92);
      } else {
        a.state = isDog ? (Math.random() < 0.55 ? 'sniff' : 'sit') : Math.random() < 0.5 ? 'sit' : 'idle';
        a.stateTimer = 1.8 + Math.random() * 2.4;
      }
    } else if (a.state === 'happy_hop') {
      if (Math.abs(a.y - a.baseY) < 0.015 && Math.random() < dt * 3.2) {
        a.vy = prof.jumpVel * (0.7 + Math.random() * 0.28);
        a.squashVel = 3.4;
      }
      if (distToTarget > 0.4) {
        desiredSpeed = prof.maxSpeed * 0.65;
      }
    }

    if (desiredSpeed > 0.001 && distToTarget > 0.001) {
      fx += ((dxToTarget / distToTarget) * desiredSpeed - a.vx) * prof.accel;
      fz += ((dzToTarget / distToTarget) * desiredSpeed - a.vz) * prof.accel;
    } else {
      fx -= a.vx * 6.0;
      fz -= a.vz * 6.0;
    }

    // Smooth pet-to-pet separation so pets never overlap
    for (let j = 0; j < count; j++) {
      if (i === j) continue;
      const b = actors[j];
      const rx = a.x - b.x;
      const rz = a.z - b.z;
      const d2 = rx * rx + rz * rz;
      const minSep = (a.radius + b.radius) * 1.45;
      if (d2 > 0.0001 && d2 < minSep * minSep) {
        const d = Math.sqrt(d2);
        const push = ((minSep - d) / minSep) * 5.2;
        fx += (rx / d) * push;
        fz += (rz / d) * push;
      }
    }

    // Soft solid building/pen/fence avoidance steering
    const avoidMargin = a.radius + 0.42;
    for (let sIdx = 0; sIdx < solids.length; sIdx++) {
      const s = solids[sIdx];
      const cx = THREE.MathUtils.clamp(a.x, s.minX, s.maxX);
      const cz = THREE.MathUtils.clamp(a.z, s.minZ, s.maxZ);
      const rx = a.x - cx;
      const rz = a.z - cz;
      const d2 = rx * rx + rz * rz;
      if (d2 < avoidMargin * avoidMargin) {
        const d = Math.sqrt(Math.max(0.0001, d2));
        const push = ((avoidMargin - d) / avoidMargin) * 9.5;
        fx += (rx / d) * push;
        fz += (rz / d) * push;
      }
    }

    // Soft farm world perimeter bounce
    const bPad = a.radius + 0.45;
    if (a.x < bounds.minX + bPad) fx += (bounds.minX + bPad - a.x) * 8.0;
    if (a.x > bounds.maxX - bPad) fx -= (a.x - (bounds.maxX - bPad)) * 8.0;
    if (a.z < bounds.minZ + bPad) fz += (bounds.minZ + bPad - a.z) * 8.0;
    if (a.z > bounds.maxZ - bPad) fz -= (a.z - (bounds.maxZ - bPad)) * 8.0;

    a.vx += fx * dt;
    a.vz += fz * dt;
    const maxV = prof.maxSpeed * (a.excitedTimer > 0 ? 1.55 : 1.15);
    let speed = Math.hypot(a.vx, a.vz);
    if (speed > maxV) {
      const k = maxV / speed;
      a.vx *= k;
      a.vz *= k;
      speed = maxV;
    }

    a.x += a.vx * dt;
    a.z += a.vz * dt;

    // Hard resolve solid collisions so pets never clip through walls/barns/fences
    for (let sIdx = 0; sIdx < solids.length; sIdx++) {
      const s = solids[sIdx];
      const pad = a.radius * 0.92;
      if (
        a.x > s.minX - pad &&
        a.x < s.maxX + pad &&
        a.z > s.minZ - pad &&
        a.z < s.maxZ + pad
      ) {
        const dLeft = a.x - (s.minX - pad);
        const dRight = s.maxX + pad - a.x;
        const dTop = a.z - (s.minZ - pad);
        const dBot = s.maxZ + pad - a.z;
        const minPen = Math.min(dLeft, dRight, dTop, dBot);
        if (minPen === dLeft) {
          a.x = s.minX - pad;
          a.vx = -Math.abs(a.vx) * 0.35;
        } else if (minPen === dRight) {
          a.x = s.maxX + pad;
          a.vx = Math.abs(a.vx) * 0.35;
        } else if (minPen === dTop) {
          a.z = s.minZ - pad;
          a.vz = -Math.abs(a.vz) * 0.35;
        } else {
          a.z = s.maxZ + pad;
          a.vz = Math.abs(a.vz) * 0.35;
        }
      }
    }

    // Clamp to unlocked farm roaming perimeter
    a.x = THREE.MathUtils.clamp(a.x, bounds.minX + a.radius, bounds.maxX - a.radius);
    a.z = THREE.MathUtils.clamp(a.z, bounds.minZ + a.radius, bounds.maxZ - a.radius);

    // Stuck detection: if wandering pet gets blocked by a corner, pick a fresh reachable spot
    if (a.state === 'wander' && speed < 0.12) {
      a.stuckTimer = (a.stuckTimer || 0) + dt;
      if (a.stuckTimer > 1.6) {
        const [tx, tz] = pickFreeRoamTarget(bounds, a.radius, solids);
        a.targetX = tx;
        a.targetZ = tz;
        a.stuckTimer = 0;
      }
    } else {
      a.stuckTimer = 0;
    }

    // 3. Vertical jump gravity + landing squash & stretch spring
    const prevVy = a.vy;
    const wasAirborne = a.y > a.baseY + 0.008;
    a.vy += GRAVITY * dt;
    a.y += a.vy * dt;
    if (a.y <= a.baseY) {
      a.y = a.baseY;
      if (wasAirborne && prevVy < -0.55) {
        a.squashVel -= Math.min(6.2, Math.abs(prevVy) * 1.4);
      }
      a.vy = 0;
    }

    const accSq = (1.0 - a.squashY) * 140 - a.squashVel * 11.5;
    a.squashVel += accSq * dt;
    a.squashY = THREE.MathUtils.clamp(a.squashY + a.squashVel * dt, 0.72, 1.32);

    // 4. Smooth heading turn, banking & postural pitch
    if (speed > 0.06) {
      const targetYaw = Math.atan2(a.vx, a.vz);
      const diff = wrapAngle(targetYaw - a.yaw);
      const yawAcc = diff * prof.turnSpeed * 3.4 - a.yawVel * (prof.turnSpeed * 1.1);
      a.yawVel += yawAcc * dt;
      a.yaw = wrapAngle(a.yaw + a.yawVel * dt);
    } else {
      a.yawVel *= Math.exp(-6.0 * dt);
      a.yaw = wrapAngle(a.yaw + a.yawVel * dt);
    }

    const targetRoll = THREE.MathUtils.clamp(-a.yawVel * speed * prof.bankFactor, -0.22, 0.22);
    a.roll = THREE.MathUtils.lerp(a.roll, targetRoll, 1 - Math.exp(-8.5 * dt));

    const airborne = a.y > a.baseY + 0.015;
    const targetPitch = airborne
      ? THREE.MathUtils.clamp(-a.vy * 0.09, -0.24, 0.24)
      : a.state === 'sit'
        ? -0.26
        : a.state === 'stretch'
          ? 0.28
          : a.state === 'sniff'
            ? 0.14
            : a.state === 'rest'
              ? 0.04
              : 0;
    a.pitch = THREE.MathUtils.lerp(a.pitch, targetPitch, 1 - Math.exp(-7.5 * dt));

    if (speed > 0.03 && !airborne) {
      a.gaitPhase += speed * prof.strideFreq * dt;
    } else if (airborne) {
      a.gaitPhase += dt * 4.5;
    }

    // 5. Apply world transform to the pet root group (moves shadow disc & hitboxes cleanly together!)
    const gaitAmp = Math.min(1, speed / Math.max(0.1, prof.maxSpeed));
    const walkBob = airborne ? 0 : Math.abs(Math.sin(a.gaitPhase)) * prof.bobAmp * gaitAmp;
    const postureDrop = airborne
      ? 0
      : a.state === 'rest'
        ? isCat ? -0.095 : -0.085
        : a.state === 'sit'
          ? -0.048
          : a.state === 'stretch'
            ? -0.035
            : 0;

    a.mesh.position.set(a.x, a.y + walkBob + postureDrop, a.z);
    a.mesh.rotation.order = 'YXZ';
    a.mesh.rotation.set(a.pitch, a.yaw, a.roll);

    const breath = 1 + Math.sin(a.breathPhase) * 0.025;
    const sy = a.squashY * breath;
    const sxz = 1 / Math.sqrt(Math.max(0.6, a.squashY));
    a.mesh.scale.set(sxz, sy, sxz);

    if (a.shadowDisc) {
      const hAbove = Math.max(0, a.y - a.baseY);
      const s = THREE.MathUtils.clamp(1 - hAbove * 0.65, 0.45, 1.0);
      a.shadowDisc.position.set(0, Math.max(0.014, 0.018 - (a.y - a.baseY) - walkBob - postureDrop), 0);
      a.shadowDisc.scale.set(s, s, 1);
    }

    // 6. Articulated joints: Legs, Head, Tail, Ears, Eyelids, Tongue, Chest
    const rig = a.mesh.userData.animalRig as AnimalRig | undefined;
    if (rig) {
      const sinG = Math.sin(a.gaitPhase);
      const sinG2 = Math.sin(a.gaitPhase + Math.PI);

      if (rig.legs && rig.legs.length === 4) {
        if (a.state === 'rest' && !airborne) {
          rig.legs[0].rotation.x = -0.78;
          rig.legs[1].rotation.x = -0.78;
          rig.legs[2].rotation.x = 0.85;
          rig.legs[3].rotation.x = 0.85;
        } else if (a.state === 'sit' && !airborne) {
          rig.legs[0].rotation.x = 0.24;
          rig.legs[1].rotation.x = 0.24;
          rig.legs[2].rotation.x = -1.05;
          rig.legs[3].rotation.x = -1.05;
        } else if (a.state === 'stretch' && !airborne) {
          rig.legs[0].rotation.x = -0.58;
          rig.legs[1].rotation.x = -0.58;
          rig.legs[2].rotation.x = -0.18;
          rig.legs[3].rotation.x = -0.18;
        } else {
          const gaitSwing = airborne ? 0.38 : sinG * prof.legAmp * gaitAmp;
          const gaitOpp = airborne ? -0.28 : sinG2 * prof.legAmp * gaitAmp;
          rig.legs[0].rotation.x = gaitSwing;
          rig.legs[3].rotation.x = gaitSwing;
          rig.legs[1].rotation.x = gaitOpp;
          rig.legs[2].rotation.x = gaitOpp;
        }
      }

      if (rig.headPivot) {
        const baseHX = rig.baseHeadRotX ?? 0;
        let headX = baseHX + Math.sin(a.gaitPhase * 2) * 0.05 * gaitAmp;
        let headY = 0;
        let headZ = 0;

        if (a.state === 'sniff' && !airborne) {
          headX = baseHX + 0.56 + Math.sin(elapsed * 8.5 + i) * 0.08;
          headY = Math.sin(elapsed * 3.2 + i * 1.7) * 0.36;
        } else if (a.state === 'sit' && !airborne) {
          headX = baseHX + 0.22; // compensate upright sit pitch
          headZ = Math.sin(elapsed * 1.3 + i) * 0.22;
          headY = Math.sin(elapsed * 0.9 + i * 2) * 0.26;
        } else if (a.state === 'stretch' && !airborne) {
          headX = baseHX - 0.38;
        } else if (a.state === 'rest' && !airborne) {
          headX = baseHX + 0.28;
          headZ = 0.24;
          headY = 0.22;
        } else if (a.state === 'idle') {
          headZ = Math.sin(elapsed * 1.1 + i) * 0.16;
          headY = Math.sin(elapsed * 0.75 + i) * 0.25;
        } else if (a.state === 'happy_hop') {
          headX = baseHX - 0.14;
        }
        rig.headPivot.rotation.x = THREE.MathUtils.lerp(rig.headPivot.rotation.x, headX, 1 - Math.exp(-9.0 * dt));
        rig.headPivot.rotation.y = THREE.MathUtils.lerp(rig.headPivot.rotation.y, headY, 1 - Math.exp(-7.0 * dt));
        rig.headPivot.rotation.z = THREE.MathUtils.lerp(rig.headPivot.rotation.z, headZ, 1 - Math.exp(-7.0 * dt));
      }

      if (rig.tailPivot) {
        const excitMult = a.excitedTimer > 0 ? 1.95 : a.state === 'rest' ? 0.25 : a.state === 'sniff' ? 1.25 : 1.0;
        const wFreq = prof.tailFreq * excitMult;
        const wAmp = prof.tailAmp * Math.min(1.5, excitMult);
        rig.tailPivot.rotation.z = Math.sin(elapsed * wFreq + a.breathPhase) * wAmp;
        rig.tailPivot.rotation.x =
          (rig.baseTailRotX ?? 0) + (a.excitedTimer > 0 ? -0.22 : a.state === 'sit' ? 0.22 : 0);
      }

      if (rig.ears && rig.ears.length === 2) {
        a.earTwitchTimer -= dt;
        if (a.earTwitchTimer <= 0) {
          a.earTwitchTimer = 2.0 + Math.random() * 4.2;
          a.earTwitchSide = Math.random() > 0.5 ? 0 : 1;
          a.earTwitchAmt = 0.42;
        }
        a.earTwitchAmt = Math.max(0, a.earTwitchAmt - dt * 3.8);
        const bounce = THREE.MathUtils.clamp(-a.vy * 0.14 + Math.abs(sinG) * 0.14 * gaitAmp, -0.35, 0.35);
        const tL = a.earTwitchSide === 0 ? a.earTwitchAmt * Math.sin(elapsed * 32) : 0;
        const tR = a.earTwitchSide === 1 ? a.earTwitchAmt * Math.sin(elapsed * 32) : 0;
        rig.ears[0].rotation.z = -bounce + tL;
        rig.ears[1].rotation.z = bounce + tR;
      }

      if (rig.eyelids && rig.eyelids.length > 0) {
        if (a.state === 'rest') {
          a.blinkAmt = THREE.MathUtils.lerp(a.blinkAmt, 1, 1 - Math.exp(-7 * dt));
        } else {
          a.blinkTimer -= dt;
          if (a.blinkTimer <= 0) {
            a.blinkTimer = 2.5 + Math.random() * 4.2;
            a.blinkAmt = 1.0;
          } else {
            a.blinkAmt = Math.max(0, a.blinkAmt - dt * 9.0);
          }
        }
        const lidScaleY = THREE.MathUtils.lerp(0.04, 1.04, a.blinkAmt);
        for (let li = 0; li < rig.eyelids.length; li++) {
          rig.eyelids[li].scale.y = lidScaleY;
        }
      }

      if (rig.tongue) {
        const pantRate = a.excitedTimer > 0 ? 18 : speed > 0.25 ? 12 : 5.5;
        const pantAmp = a.excitedTimer > 0 ? 0.38 : speed > 0.25 ? 0.28 : 0.12;
        rig.tongue.scale.y = a.state === 'rest' ? 0.14 : 0.8 + Math.max(0, Math.sin(elapsed * pantRate + i)) * pantAmp;
      }

      if (rig.chest) {
        applyChestBreath(rig.chest, a.breathPhase);
      }
    }
  }
}
