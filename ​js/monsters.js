import * as THREE from 'three';

export const MONSTER_TYPES = {
  lumberjack: {
    id: 'lumberjack',
    label: 'Lumberjack',
    baseSpeed: 4.4,
    hearingRadius: 18,
    visionRange: 22,
    color: 0x5c3624,
    accent: 0x9e3b2b
  },
  crush: {
    id: 'crush',
    label: 'Crush',
    baseSpeed: 3.3,
    hearingRadius: 24,
    visionRange: 19,
    color: 0x3b4048,
    accent: 0xd97706
  },
  chainsaw: {
    id: 'chainsaw',
    label: 'Monstro da motosserra',
    baseSpeed: 5.5,
    hearingRadius: 28,
    visionRange: 25,
    color: 0x26282c,
    accent: 0xc92a2a
  }
};

export class MonsterRig {
  constructor(scene, typeId = 'lumberjack') {
    this.typeId = MONSTER_TYPES[typeId] ? typeId : 'lumberjack';
    this.config = MONSTER_TYPES[this.typeId];
    this.scene = scene;

    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.leftArm = new THREE.Group();
    this.rightArm = new THREE.Group();
    this.tool = null;

    this._buildMesh();
    this.scene.add(this.root);

    this.animPhase = 0;
    this.speedMultiplier = 1.0;
    this.visible = true;
  }

  _buildMesh() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: this.config.color, roughness: 0.85 });
    const accentMat = new THREE.MeshStandardMaterial({ color: this.config.accent, roughness: 0.55 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x8b949e, metalness: 0.7, roughness: 0.35 });

    const scaleY = this.typeId === 'crush' ? 1.35 : this.typeId === 'lumberjack' ? 1.15 : 1.05;
    const scaleXZ = this.typeId === 'crush' ? 1.45 : 1.0;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.55 * scaleXZ, 1.1 * scaleY, 6, 10), bodyMat);
    torso.position.y = 1.45 * scaleY;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68 * scaleXZ, 0.68, 0.68 * scaleXZ), accentMat);
    head.position.y = 2.45 * scaleY;
    head.castShadow = true;
    this.bodyPivot.add(head);

    const armGeo = new THREE.CapsuleGeometry(0.16 * scaleXZ, 0.85, 4, 8);
    const lMesh = new THREE.Mesh(armGeo, bodyMat);
    lMesh.position.y = -0.45;
    lMesh.castShadow = true;
    this.leftArm.position.set(-0.82 * scaleXZ, 1.95 * scaleY, 0);
    this.leftArm.add(lMesh);

    const rMesh = new THREE.Mesh(armGeo, bodyMat);
    rMesh.position.y = -0.45;
    rMesh.castShadow = true;
    this.rightArm.position.set(0.82 * scaleXZ, 1.95 * scaleY, 0);
    this.rightArm.add(rMesh);

    // Silhuetas próprias inspiradas nas referências (substituíveis por GLTF/GLB depois)
    if (this.typeId === 'lumberjack') {
      const axe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.9), metalMat);
      axe.position.set(0, -0.95, 0.25);
      this.rightArm.add(axe);
      this.tool = axe;
    } else if (this.typeId === 'crush') {
      const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), accentMat);
      gauntlet.position.y = -0.95;
      this.leftArm.add(gauntlet);
      this.rightArm.add(gauntlet.clone());
    } else {
      const saw = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 1.45), metalMat);
      saw.position.set(0, -0.92, 0.55);
      this.rightArm.add(saw);
      this.tool = saw;
    }

    this.root.add(this.bodyPivot, this.leftArm, this.rightArm);
  }

  setVisible(v) {
    this.visible = Boolean(v);
    this.root.visible = this.visible;
  }

  updateAnimation(dt, moveSpeed, stateName) {
    if (!this.visible) return;
    const rate = stateName === 'chase' ? 11 : stateName === 'search' ? 5.5 : 3.2;
    this.animPhase += dt * (rate + moveSpeed * 0.6);

    const swing = stateName === 'idle' ? 0.12 : 0.75;
    this.leftArm.rotation.x = Math.sin(this.animPhase) * swing;
    this.rightArm.rotation.x = -Math.sin(this.animPhase) * swing;

    if (this.typeId === 'chainsaw' && this.tool) {
      this.tool.rotation.z = Math.sin(performance.now() * 0.08) * 0.08;
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
