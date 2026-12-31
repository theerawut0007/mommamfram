import * as THREE from 'three';

export type CameraViewMode = 'orbit' | 'first_person';

export interface SolidRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TourSpot {
  id: 'gate' | 'barn' | 'pond' | 'meadow';
  label: string;
  x: number;
  z: number;
  yaw: number; // radians, 0 faces -Z (north)
  pitch: number;
}

export const FARM_TOUR_SPOTS: TourSpot[] = [
  { id: 'gate', label: 'ทางเข้า', x: -1.4, z: 14.2, yaw: 0.0, pitch: -0.05 },
  { id: 'barn', label: 'ลานฟาร์ม', x: 0.5, z: 6.8, yaw: 0.2, pitch: -0.06 },
  { id: 'pond', label: 'บ่อปลา', x: -15.4, z: -1.2, yaw: 1.48, pitch: -0.14 },
  { id: 'meadow', label: 'ทุ่งหญ้า', x: 16.5, z: 12.2, yaw: 0.85, pitch: -0.04 },
];

export interface FirstPersonCollisionWorld {
  solids: SolidRect[];
  pond: { x: number; z: number; rx: number; rz: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface FpInteractTarget {
  id: string;
  label: string;
  action: string;
  kind: 'item' | 'special' | 'pond';
  special?: string;
  itemId?: string;
}

const EYE_HEIGHT = 1.62;
const PLAYER_RADIUS = 0.30; // Fits smoothly through 1-tile (1.4m) farm alleys & gates
const WALK_SPEED = 4.4;
const SPRINT_SPEED = 7.6;
const JUMP_VELOCITY = 5.4;
const GRAVITY = -15.5;
const MIN_PITCH = -1.18; // ~-68 deg
const MAX_PITCH = 1.24;  // ~+71 deg

export class FirstPersonController {
  public pos = new THREE.Vector3(-1.4, EYE_HEIGHT, 14.2);
  public vel = new THREE.Vector3(0, 0, 0);
  public yaw = 0; // 0 looks along -Z
  public pitch = -0.05;
  private targetYaw = 0;
  private targetPitch = -0.05;

  private groundY = 0;
  private jumpOffset = 0;
  private jumpVel = 0;
  private landingDip = 0;
  private landingDipVel = 0;
  private bobPhase = 0;
  private bobAmp = 0;
  private currentFov = 62;

  // Input state
  private keys = new Set<string>();
  private stickX = 0;
  private stickY = 0;
  private uiTurnInput = 0; // -1 right, +1 left (same sign as Q/E)
  private uiSprint = false;

  // Tactile interaction animation spring (nod + tiny FOV kick)
  private interactPitch = 0;
  private interactPitchVel = 0;
  private interactFovKick = 0;

  // Scratch vectors (zero GC)
  private readonly _fwd = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _move = new THREE.Vector3();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  public resetToSpot(spotId: TourSpot['id'] = 'gate', world?: FirstPersonCollisionWorld) {
    const spot = FARM_TOUR_SPOTS.find((s) => s.id === spotId) || FARM_TOUR_SPOTS[0];
    this.pos.set(spot.x, EYE_HEIGHT, spot.z);
    this.vel.set(0, 0, 0);
    this.yaw = spot.yaw;
    this.targetYaw = spot.yaw;
    this.pitch = spot.pitch;
    this.targetPitch = spot.pitch;
    this.jumpOffset = 0;
    this.jumpVel = 0;
    this.landingDip = 0;
    this.landingDipVel = 0;
    this.bobPhase = 0;
    this.bobAmp = 0;
    this.interactPitch = 0;
    this.interactPitchVel = 0;
    this.interactFovKick = 0;
    if (world) {
      this.resolveWorldCollisions(world, false);
    }
  }

  public setKey(code: string, down: boolean) {
    if (down) {
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  public clearKeysOnly() {
    this.keys.clear();
  }

  public clearInputs() {
    this.keys.clear();
    this.stickX = 0;
    this.stickY = 0;
    this.uiTurnInput = 0;
    this.uiSprint = false;
    this.vel.set(0, 0, 0);
    this.bobAmp = 0;
  }

  public setTurnInput(dir: number) {
    // dir: +1 turns left (CCW yaw), -1 turns right (CW yaw), 0 stops
    this.uiTurnInput = Number.isFinite(dir) ? THREE.MathUtils.clamp(dir, -1, 1) : 0;
  }

  public triggerInteractPulse(strength = 1) {
    const s = THREE.MathUtils.clamp(strength, 0.4, 1.5);
    this.interactPitchVel -= 1.05 * s;
    this.interactFovKick = Math.max(this.interactFovKick, 1.8 * s);
  }

  public setStickInput(x: number, y: number) {
    const cx = Number.isFinite(x) ? THREE.MathUtils.clamp(x, -1, 1) : 0;
    const cy = Number.isFinite(y) ? THREE.MathUtils.clamp(y, -1, 1) : 0;
    // Small deadzone prevents phantom micro-drift
    this.stickX = Math.abs(cx) < 0.05 ? 0 : cx;
    this.stickY = Math.abs(cy) < 0.05 ? 0 : cy;
  }

  public setSprintToggle(active: boolean) {
    this.uiSprint = active;
  }

  public addLookDelta(dxPx: number, dyPx: number, sensitivity = 0.0042) {
    this.targetYaw -= dxPx * sensitivity;
    this.targetPitch = THREE.MathUtils.clamp(
      this.targetPitch - dyPx * sensitivity,
      MIN_PITCH,
      MAX_PITCH
    );
  }

  public jump() {
    if (this.jumpOffset <= 0.02 && Math.abs(this.jumpVel) < 0.05) {
      this.jumpVel = JUMP_VELOCITY;
    }
  }

  private resolveWorldCollisions(world: FirstPersonCollisionWorld, clipVelocity: boolean) {
    let nx = this.pos.x;
    let nz = this.pos.z;

    // 3 relaxation passes eliminate corner pinning between adjacent buildings/fences
    for (let iter = 0; iter < 3; iter++) {
      // 1) Clamp inside generous free-roam meadow perimeter
      const clampedX = THREE.MathUtils.clamp(nx, world.bounds.minX, world.bounds.maxX);
      const clampedZ = THREE.MathUtils.clamp(nz, world.bounds.minZ, world.bounds.maxZ);
      if (clipVelocity && clampedX !== nx) this.vel.x = 0;
      if (clipVelocity && clampedZ !== nz) this.vel.z = 0;
      nx = clampedX;
      nz = clampedZ;

      // 2) Smooth push-out from west pond water (stop right at pebbled shore)
      const pdx = nx - world.pond.x;
      const pdz = nz - world.pond.z;
      const prx = world.pond.rx + PLAYER_RADIUS;
      const prz = world.pond.rz + PLAYER_RADIUS;
      const ell = (pdx * pdx) / (prx * prx) + (pdz * pdz) / (prz * prz);
      if (ell < 1.0 && ell > 0.00001) {
        const inv = 1 / Math.sqrt(ell);
        const ox = nx;
        const oz = nz;
        nx = world.pond.x + pdx * inv;
        nz = world.pond.z + pdz * inv;
        if (clipVelocity) this.cancelInwardVelocity(nx - ox, nz - oz);
      }

      // 3) Soft sliding AABB push-out around solid farm buildings & animal pens
      for (let i = 0; i < world.solids.length; i++) {
        const r = world.solids[i];
        const cx = THREE.MathUtils.clamp(nx, r.minX, r.maxX);
        const cz = THREE.MathUtils.clamp(nz, r.minZ, r.maxZ);
        const dx = nx - cx;
        const dz = nz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < PLAYER_RADIUS * PLAYER_RADIUS) {
          const ox = nx;
          const oz = nz;
          if (d2 > 0.00001) {
            const d = Math.sqrt(d2);
            const push = PLAYER_RADIUS - d;
            nx += (dx / d) * push;
            nz += (dz / d) * push;
          } else {
            // Inside box: push out toward nearest face
            const dLeft = Math.abs(nx - r.minX);
            const dRight = Math.abs(r.maxX - nx);
            const dTop = Math.abs(nz - r.minZ);
            const dBot = Math.abs(r.maxZ - nz);
            const m = Math.min(dLeft, dRight, dTop, dBot);
            if (m === dLeft) nx = r.minX - PLAYER_RADIUS;
            else if (m === dRight) nx = r.maxX + PLAYER_RADIUS;
            else if (m === dTop) nz = r.minZ - PLAYER_RADIUS;
            else nz = r.maxZ + PLAYER_RADIUS;
          }
          if (clipVelocity) this.cancelInwardVelocity(nx - ox, nz - oz);
        }
      }
    }

    this.pos.x = nx;
    this.pos.z = nz;
  }

  private cancelInwardVelocity(pushX: number, pushZ: number) {
    const lenSq = pushX * pushX + pushZ * pushZ;
    if (lenSq < 1e-8) return;
    const invLen = 1 / Math.sqrt(lenSq);
    const nx = pushX * invLen;
    const nz = pushZ * invLen;
    const vn = this.vel.x * nx + this.vel.z * nz;
    if (vn < 0) {
      this.vel.x -= vn * nx;
      this.vel.z -= vn * nz;
    }
  }

  public update(
    dtRaw: number,
    camera: THREE.PerspectiveCamera,
    world: FirstPersonCollisionWorld
  ) {
    const dt = Math.min(Math.max(dtRaw, 0), 0.05);

    // Mobile touch turn buttons + optional bracket keys (frees E for Inventory Panel)
    const keyTurn =
      (this.keys.has('BracketLeft') ? 1 : 0) - (this.keys.has('BracketRight') ? 1 : 0);
    const turnInput = THREE.MathUtils.clamp(keyTurn + this.uiTurnInput, -1, 1);
    if (turnInput !== 0) {
      this.targetYaw += turnInput * 2.05 * dt;
    }

    // Silky damped look angles
    const lookDamp = 1 - Math.exp(-16 * dt);
    this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw, lookDamp);
    this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, lookDamp);

    // Combine keyboard + virtual thumbstick directional input
    let inForward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    let inRight =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    inRight += this.stickX;
    inForward += -this.stickY; // stick up = negative screen Y = move forward

    const inputLen = Math.hypot(inForward, inRight);
    if (inputLen > 1) {
      inForward /= inputLen;
      inRight /= inputLen;
    }

    const sprinting =
      this.uiSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const targetSpeed = (sprinting ? SPRINT_SPEED : WALK_SPEED) * Math.min(1, inputLen);

    // Forward & right vectors in XZ plane from yaw (0 faces -Z)
    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    this._move.set(0, 0, 0);
    this._move.addScaledVector(this._fwd, inForward);
    this._move.addScaledVector(this._right, inRight);
    if (this._move.lengthSq() > 0.0001) {
      this._move.normalize().multiplyScalar(targetSpeed);
    }

    // Physical acceleration / crisp stop damping (never slides endlessly)
    const accelRate = inputLen > 0.05 ? 11.5 : 16.0;
    const damp = 1 - Math.exp(-accelRate * dt);
    this.vel.x = THREE.MathUtils.lerp(this.vel.x, this._move.x, damp);
    this.vel.z = THREE.MathUtils.lerp(this.vel.z, this._move.z, damp);
    if (inputLen <= 0.01 && Math.hypot(this.vel.x, this.vel.z) < 0.04) {
      this.vel.x = 0;
      this.vel.z = 0;
    }

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.resolveWorldCollisions(world, true);

    // Gravity jump + damped landing dip spring
    const prevJumpV = this.jumpVel;
    const wasAir = this.jumpOffset > 0.01;
    this.jumpVel += GRAVITY * dt;
    this.jumpOffset += this.jumpVel * dt;
    if (this.jumpOffset <= 0) {
      this.jumpOffset = 0;
      if (wasAir && prevJumpV < -1.0) {
        this.landingDipVel -= Math.min(1.6, Math.abs(prevJumpV) * 0.25);
      }
      this.jumpVel = 0;
    }

    const dipAcc = -this.landingDip * 110 - this.landingDipVel * 14;
    this.landingDipVel += dipAcc * dt;
    this.landingDip = THREE.MathUtils.clamp(this.landingDip + this.landingDipVel * dt, -0.22, 0.08);

    // Subtle footstep head-bob synced strictly to ground speed
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    const airborne = this.jumpOffset > 0.02;
    const targetBob = airborne ? 0 : THREE.MathUtils.clamp(horizSpeed / WALK_SPEED, 0, 1.45);
    this.bobAmp = THREE.MathUtils.lerp(this.bobAmp, targetBob, 1 - Math.exp(-9 * dt));
    if (!airborne && horizSpeed > 0.12) {
      this.bobPhase += horizSpeed * (sprinting ? 2.15 : 2.55) * dt;
    }
    const bobY = Math.sin(this.bobPhase * 2) * 0.04 * this.bobAmp;
    const bobX = Math.cos(this.bobPhase) * 0.022 * this.bobAmp;

    // Damped interaction camera nod spring
    const ipAcc = -this.interactPitch * 140 - this.interactPitchVel * 16;
    this.interactPitchVel += ipAcc * dt;
    this.interactPitch = THREE.MathUtils.clamp(
      this.interactPitch + this.interactPitchVel * dt,
      -0.09,
      0.04
    );
    this.interactFovKick = THREE.MathUtils.lerp(
      this.interactFovKick,
      0,
      1 - Math.exp(-10 * dt)
    );

    // Apply camera transform with lateral head sway projected onto camera right axis
    camera.position.set(
      this.pos.x + this._right.x * bobX,
      this.groundY + EYE_HEIGHT + this.jumpOffset + this.landingDip + bobY,
      this.pos.z + this._right.z * bobX
    );
    this._euler.set(
      THREE.MathUtils.clamp(this.pitch + this.interactPitch, MIN_PITCH, MAX_PITCH),
      this.yaw,
      0,
      'YXZ'
    );
    camera.quaternion.setFromEuler(this._euler);

    // Gentle dynamic FOV widening when sprinting + subtle tactile pulse on interact
    const baseFov = sprinting && horizSpeed > 2.2 ? 68 : 62;
    const targetFov = baseFov + this.interactFovKick;
    if (Math.abs(this.currentFov - targetFov) > 0.04) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, 1 - Math.exp(-8 * dt));
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }
  }
}
