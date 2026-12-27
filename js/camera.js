import * as THREE from 'three';

export class CameraRig {
  constructor(aspect = 16 / 9) {
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 120);
    this.camera.rotation.order = 'YXZ';
    this.yaw = 0;
    this.pitch = 0;
    this.yawOffset = 0;
    this.thirdPerson = false;
  }

  calibrateYaw() {
    this.yawOffset = this.yaw;
  }

  addLookDelta(dx, dy, sensitivity = 1.0) {
    this.yaw -= dx * 0.004 * sensitivity;
    this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch - dy * 0.003 * sensitivity));
  }

  applyGyro(alphaDeg, betaDeg, sensitivity = 1.0) {
    const yawRad = THREE.MathUtils.degToRad(alphaDeg || 0) * sensitivity;
    const pitchRad = THREE.MathUtils.degToRad((betaDeg || 0) - 75) * 0.5 * sensitivity;
    this.yaw = yawRad - this.yawOffset;
    this.pitch = Math.max(-1.05, Math.min(1.05, pitchRad));
  }

  update(position) {
    if (this.thirdPerson) {
      const offset = new THREE.Vector3(0, 2.4, 4.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      this.camera.position.copy(position).add(offset);
      this.camera.lookAt(position.x, position.y + 1.5, position.z);
    } else {
      this.camera.position.set(position.x, position.y + 1.85, position.z);
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    }
  }
}
