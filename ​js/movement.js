import * as THREE from 'three';

export class GorillaMovement {
  constructor(options = {}) {
    this.gravity = options.gravity ?? -22;
    this.frictionGround = options.frictionGround ?? 0.88;
    this.frictionAir = options.frictionAir ?? 0.992;
    this.maxSpeed = options.maxSpeed ?? 16;
    this.impulsePower = options.impulsePower ?? 7.2;
    this.climbBoost = options.climbBoost ?? 6.4;
    this.radius = options.radius ?? 0.52;
    this.height = options.height ?? 1.85;

    this.position = new THREE.Vector3(0, 0.05, 6);
    this.velocity = new THREE.Vector3();
    this.grounded = false;
    this.touchingWall = false;
    this.handCooldown = { left: 0, right: 0 };
    this.activeHand = 'left';
  }

  reset(x = 0, y = 0.05, z = 6) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.grounded = false;
    this.touchingWall = false;
    this.handCooldown.left = 0;
    this.handCooldown.right = 0;
  }

  applySwingImpulse(yaw, hand = null, strength = 1.0, upwardRatio = 0.35) {
    const side = hand || this.activeHand;
    if (this.handCooldown[side] > 0) return false;

    this.handCooldown[side] = 0.16;
    this.activeHand = side === 'left' ? 'right' : 'left';

    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const power = this.impulsePower * strength;

    this.velocity.x += forward.x * power;
    this.velocity.z += forward.z * power;

    if (this.grounded) {
      this.velocity.y = Math.max(this.velocity.y, power * upwardRatio + 2.2);
      this.grounded = false;
    } else if (this.touchingWall) {
      // Escalada / wall-bounce em superfícies próximas
      this.velocity.y = Math.max(this.velocity.y + this.climbBoost * 0.65, this.climbBoost);
    }

    this.clampVelocity();
    return true;
  }

  applyLaunch(yaw, strength = 1.35) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.velocity.x += forward.x * this.impulsePower * strength;
    this.velocity.z += forward.z * this.impulsePower * strength;
    this.velocity.y = Math.max(this.velocity.y, 9.8 * Math.min(1.4, strength));
    this.grounded = false;
    this.clampVelocity();
  }

  clampVelocity() {
    const horiz = Math.hypot(this.velocity.x, this.velocity.z);
    if (horiz > this.maxSpeed) {
      const scale = this.maxSpeed / horiz;
      this.velocity.x *= scale;
      this.velocity.z *= scale;
    }
    this.velocity.y = Math.max(-28, Math.min(16, this.velocity.y));
  }

  step(dt, colliders = [], externalInput = null) {
    this.handCooldown.left = Math.max(0, this.handCooldown.left - dt);
    this.handCooldown.right = Math.max(0, this.handCooldown.right - dt);

    if (externalInput) {
      this.velocity.x += externalInput.x * dt;
      this.velocity.z += externalInput.z * dt;
    }

    this.velocity.y += this.gravity * dt;

    // Eixo X + colisão lateral
    this.position.x += this.velocity.x * dt;
    this.touchingWall = false;
    for (const box of colliders) {
      if (this.overlapsY(box) && this.overlapsZ(box)) {
        if (this.position.x + this.radius > box.min.x && this.position.x - this.radius < box.max.x) {
          if (this.velocity.x > 0) {
            this.position.x = box.min.x - this.radius;
          } else if (this.velocity.x < 0) {
            this.position.x = box.max.x + this.radius;
          }
          this.velocity.x *= -0.25;
          this.touchingWall = true;
        }
      }
    }

    // Eixo Z + colisão lateral
    this.position.z += this.velocity.z * dt;
    for (const box of colliders) {
      if (this.overlapsY(box) && this.overlapsX(box)) {
        if (this.position.z + this.radius > box.min.z && this.position.z - this.radius < box.max.z) {
          if (this.velocity.z > 0) {
            this.position.z = box.min.z - this.radius;
          } else if (this.velocity.z < 0) {
            this.position.z = box.max.z + this.radius;
          }
          this.velocity.z *= -0.25;
          this.touchingWall = true;
        }
      }
    }

    // Eixo Y + chão / plataformas
    const prevY = this.position.y;
    this.position.y += this.velocity.y * dt;
    this.grounded = false;

    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocity.y = 0;
      this.grounded = true;
    }

    for (const box of colliders) {
      if (this.overlapsX(box) && this.overlapsZ(box)) {
        // Pouso no topo da plataforma
        if (this.velocity.y <= 0 && prevY >= box.max.y - 0.35 && this.position.y <= box.max.y) {
          this.position.y = box.max.y;
          this.velocity.y = 0;
          this.grounded = true;
        } else if (this.velocity.y > 0 && prevY + this.height <= box.min.y + 0.35 && this.position.y + this.height >= box.min.y) {
          this.position.y = box.min.y - this.height;
          this.velocity.y = 0;
        }
      }
    }

    // Limite da arena base
    const bound = 32;
    this.position.x = Math.max(-bound, Math.min(bound, this.position.x));
    this.position.z = Math.max(-bound, Math.min(bound, this.position.z));

    const damping = this.grounded ? this.frictionGround : this.frictionAir;
    const factor = Math.pow(damping, dt * 60);
    this.velocity.x *= factor;
    this.velocity.z *= factor;
  }

  overlapsX(box) {
    return this.position.x + this.radius > box.min.x && this.position.x - this.radius < box.max.x;
  }

  overlapsZ(box) {
    return this.position.z + this.radius > box.min.z && this.position.z - this.radius < box.max.z;
  }

  overlapsY(box) {
    return this.position.y + this.height > box.min.y && this.position.y < box.max.y;
  }
}
