import * as THREE from 'three';

export class PlayerRig {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);

    const furMat = new THREE.MeshStandardMaterial({ color: 0x3b2c25, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x6b564b, roughness: 0.7 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.65, 6, 10), furMat);
    body.position.y = 1.0;
    body.castShadow = true;
    this.root.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), furMat);
    head.position.y = 1.82;
    head.castShadow = true;
    this.root.add(head);

    this.leftArm = this.createArm(-1, furMat, skinMat);
    this.rightArm = this.createArm(1, furMat, skinMat);
    this.swingPhase = 0;
  }

  createArm(side, furMat, skinMat) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.62, 1.42, 0.05);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.55, 4, 8), furMat);
    upper.position.y = -0.35;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.7;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.5, 4, 8), skinMat);
    forearm.position.y = -0.32;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), skinMat);
    hand.position.y = -0.64;
    hand.castShadow = true;
    elbow.add(hand);

    this.root.add(shoulder);
    return { shoulder, elbow, hand };
  }

  update(dt, position, yaw, velocity, grounded, touchingWall) {
    this.root.position.copy(position);
    this.root.rotation.y = yaw;

    const speed = Math.hypot(velocity.x, velocity.z);
    this.swingPhase += dt * (2.2 + speed * 1.15);

    const amp = Math.min(0.95, 0.14 + speed * 0.08);
    const climbLift = touchingWall && !grounded ? -0.85 : -0.35;

    this.leftArm.shoulder.rotation.x = climbLift + Math.sin(this.swingPhase) * amp;
    this.rightArm.shoulder.rotation.x = climbLift + Math.cos(this.swingPhase) * amp;
    this.leftArm.elbow.rotation.x = -0.45 + Math.sin(this.swingPhase * 1.4) * 0.25;
    this.rightArm.elbow.rotation.x = -0.45 + Math.cos(this.swingPhase * 1.4) * 0.25;
  }
}
