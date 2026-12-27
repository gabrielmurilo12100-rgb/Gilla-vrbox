import * as THREE from 'three';

export class VRBoxRig {
  constructor(renderer, cameraRig) {
    this.renderer = renderer;
    this.cameraRig = cameraRig;

    this.enabled = false;
    this.separationPx = 64;     // Distância entre as imagens (ajuste do usuário)
    this.alignmentY = 0;         // Alinhamento vertical em px (-30 a +30)
    this.depthIntensity = 0.065; // Intensidade do efeito 3D (eye separation em metros)

    this.leftCam = new THREE.PerspectiveCamera(75, 1, 0.1, 120);
    this.rightCam = new THREE.PerspectiveCamera(75, 1, 0.1, 120);
    this.leftCam.rotation.order = 'YXZ';
    this.rightCam.rotation.order = 'YXZ';

    this.gyroActive = false;
    this._onDeviceOrientation = this._handleOrientation.bind(this);
  }

  configure({ enabled, separation, alignmentY = 0, depthIntensity = 0.065 }) {
    this.enabled = Boolean(enabled);
    if (typeof separation === 'number') this.separationPx = separation;
    if (typeof alignmentY === 'number') this.alignmentY = alignmentY;
    if (typeof depthIntensity === 'number') this.depthIntensity = depthIntensity;
  }

  async enableGyroscope(sensitivity = 1.0) {
    this.gyroSensitivity = sensitivity;
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      return { ok: false, reason: 'Aparelho sem suporte a giroscópio.' };
    }
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') return { ok: false, reason: 'Permissão de giroscópio negada.' };
      }
      if (!this.gyroActive) {
        window.addEventListener('deviceorientation', this._onDeviceOrientation, true);
        this.gyroActive = true;
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: 'Falha ao ativar giroscópio.' };
    }
  }

  disableGyroscope() {
    if (this.gyroActive) {
      window.removeEventListener('deviceorientation', this._onDeviceOrientation, true);
      this.gyroActive = false;
    }
  }

  _handleOrientation(e) {
    if (!this.enabled || e.alpha == null || e.beta == null) return;
    this.cameraRig.applyGyro(e.alpha, e.beta, this.gyroSensitivity || 1.0);
  }

  render(scene) {
    const baseCam = this.cameraRig.camera;
    const width = this.renderer.domElement.width;
    const height = this.renderer.domElement.height;

    if (!this.enabled) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, width, height);
      this.renderer.render(scene, baseCam);
      return;
    }

    const halfW = Math.floor(width / 2);
    const sepShift = Math.floor((this.separationPx - 64) * 0.5);
    const eyeOffset = this.depthIntensity * 0.5;

    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(baseCam.quaternion);

    for (const cam of [this.leftCam, this.rightCam]) {
      cam.fov = baseCam.fov;
      cam.aspect = Math.max(0.5, halfW / Math.max(1, height));
      cam.near = baseCam.near;
      cam.far = baseCam.far;
      cam.updateProjectionMatrix();
      cam.quaternion.copy(baseCam.quaternion);
    }

    this.leftCam.position.copy(baseCam.position).addScaledVector(rightVec, -eyeOffset);
    this.rightCam.position.copy(baseCam.position).addScaledVector(rightVec, eyeOffset);

    this.renderer.setScissorTest(true);

    // Olho esquerdo
    const lx = Math.max(0, -sepShift);
    const ly = this.alignmentY;
    this.renderer.setViewport(lx, ly, halfW, height);
    this.renderer.setScissor(lx, ly, halfW, height);
    this.renderer.render(scene, this.leftCam);

    // Olho direito
    const rx = halfW + Math.max(0, sepShift);
    const ry = -this.alignmentY;
    this.renderer.setViewport(rx, ry, halfW, height);
    this.renderer.setScissor(rx, ry, halfW, height);
    this.renderer.render(scene, this.rightCam);

    this.renderer.setScissorTest(false);
  }
}
