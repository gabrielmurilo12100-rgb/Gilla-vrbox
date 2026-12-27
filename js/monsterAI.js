import * as THREE from 'three';

export const AI_STATES = ['idle', 'patrol', 'investigate', 'chase', 'search', 'return'];

export class MonsterAI {
  constructor(monsterRig, waypoints = []) {
    this.rig = monsterRig;
    this.waypoints = waypoints.length
      ? waypoints.map((p) => new THREE.Vector3(p[0], p[1] ?? 0, p[2]))
      : [
          new THREE.Vector3(-10, 0, -10),
          new THREE.Vector3(10, 0, -10),
          new THREE.Vector3(10, 0, 10),
          new THREE.Vector3(-10, 0, 10)
        ];

    this.homePos = this.waypoints[0].clone();
    this.waypointIndex = 0;
    this.state = 'patrol';
    this.enabled = true;
    this.paused = false;

    this.stateTimer = 0;
    this.noiseTarget = null;
    this.lastKnownPlayerPos = null;
    this.velocity = new THREE.Vector3();
    this.radius = 0.85;
  }

  setState(next) {
    if (this.state !== next) {
      this.state = next;
      this.stateTimer = 0;
    }
  }

  reportNoise(pos) {
    if (!this.enabled || this.paused) return;
    const dist = this.rig.root.position.distanceTo(pos);
    if (dist <= this.rig.config.hearingRadius && this.state !== 'chase') {
      this.noiseTarget = pos.clone();
      this.setState('investigate');
    }
  }

  resetToHome() {
    this.rig.root.position.copy(this.homePos);
    this.velocity.set(0, 0, 0);
    this.noiseTarget = null;
    this.lastKnownPlayerPos = null;
    this.waypointIndex = 0;
    this.setState('patrol');
  }

  _moveToward(target, dt, speed, colliders) {
    const pos = this.rig.root.position;
    const dir = new THREE.Vector3(target.x - pos.x, 0, target.z - pos.z);
    const dist = dir.length();
    if (dist < 0.45) {
      this.velocity.set(0, 0, 0);
      return true;
    }

    dir.normalize();
    // Evita simples de obstáculos via AABB lateral
    const nextPos = pos.clone().addScaledVector(dir, speed * dt);
    for (const box of colliders) {
      if (
        nextPos.x + this.radius > box.min.x &&
        nextPos.x - this.radius < box.max.x &&
        nextPos.z + this.radius > box.min.z &&
        nextPos.z - this.radius < box.max.z &&
        box.max.y > 0.4
      ) {
        const perp = new THREE.Vector3(-dir.z, 0, dir.x);
        nextPos.copy(pos).addScaledVector(perp, speed * dt * 0.9);
        break;
      }
    }

    this.velocity.subVectors(nextPos, pos).divideScalar(Math.max(0.001, dt));
    pos.copy(nextPos);
    this.rig.root.rotation.y = Math.atan2(dir.x, dir.z);
    return false;
  }

  update(dt, playerPos, colliders = [], forceChase = false) {
    if (!this.rig.visible) return;
    if (!this.enabled || this.paused) {
      this.rig.updateAnimation(dt, 0, 'idle');
      return;
    }

    this.stateTimer += dt;
    const pos = this.rig.root.position;
    const distToPlayer = pos.distanceTo(playerPos);
    const canSee = forceChase || distToPlayer <= this.rig.config.visionRange;
    const speed = this.rig.config.baseSpeed * this.rig.speedMultiplier;

    if (canSee) {
      this.lastKnownPlayerPos = playerPos.clone();
      this.setState('chase');
    }

    switch (this.state) {
      case 'idle': {
        this.velocity.set(0, 0, 0);
        if (this.stateTimer >= 2.0) this.setState('patrol');
        break;
      }
      case 'patrol': {
        const wp = this.waypoints[this.waypointIndex];
        if (this._moveToward(wp, dt, speed * 0.72, colliders)) {
          this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
          if (Math.random() < 0.25) this.setState('idle');
        }
        break;
      }
      case 'investigate': {
        if (!this.noiseTarget || this._moveToward(this.noiseTarget, dt, speed * 0.9, colliders) || this.stateTimer > 6) {
          this.noiseTarget = null;
          this.setState('search');
        }
        break;
      }
      case 'chase': {
        this._moveToward(playerPos, dt, speed * 1.15, colliders);
        if (!canSee && distToPlayer > this.rig.config.visionRange * 1.25) {
          this.setState('search');
        }
        break;
      }
      case 'search': {
        const target = this.lastKnownPlayerPos || pos;
        this._moveToward(target, dt, speed * 0.78, colliders);
        if (this.stateTimer >= 5.0) {
          this.lastKnownPlayerPos = null;
          this.setState('return');
        }
        break;
      }
      case 'return': {
        if (this._moveToward(this.homePos, dt, speed * 0.85, colliders)) {
          this.setState('patrol');
        }
        break;
      }
    }

    this.rig.updateAnimation(dt, this.velocity.length(), this.state);
  }
}
