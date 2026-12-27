import { MonsterRig, MONSTER_TYPES } from './monsters.js';
import { MonsterAI } from './monsterAI.js';

export class MonsterTestingController {
  constructor(scene, onStateChange = () => {}) {
    this.scene = scene;
    this.onStateChange = onStateChange;

    this.selectedType = 'lumberjack';
    this.rig = null;
    this.ai = null;
    this.forceChase = false;
    this.active = false;
    this.speedMultiplier = 1.0;
  }

  selectMonster(typeId, waypoints, colliders) {
    this.selectedType = MONSTER_TYPES[typeId] ? typeId : 'lumberjack';
    if (this.rig) this.rig.dispose();
    this.rig = new MonsterRig(this.scene, this.selectedType);
    this.ai = new MonsterAI(this.rig, waypoints);
    this.ai.speedMultiplier = this.speedMultiplier;
    this.rig.setVisible(this.active);
    this._emit(colliders);
  }

  spawn(waypoints, colliders) {
    if (!this.rig) this.selectMonster(this.selectedType, waypoints, colliders);
    this.active = true;
    this.ai.paused = false;
    this.rig.setVisible(true);
    this.ai.resetToHome();
    this._emit();
  }

  togglePause() {
    if (!this.ai) return;
    this.ai.paused = !this.ai.paused;
    this._emit();
  }

  reset() {
    if (!this.ai) return;
    this.forceChase = false;
    this.ai.paused = false;
    this.ai.resetToHome();
    this._emit();
  }

  setChaseTest(enabled) {
    this.forceChase = Boolean(enabled);
    if (this.ai && this.forceChase) {
      this.ai.enabled = true;
      this.ai.paused = false;
      this.ai.setState('chase');
    }
    this._emit();
  }

  setPatrolTest() {
    this.forceChase = false;
    if (this.ai) {
      this.ai.enabled = true;
      this.ai.paused = false;
      this.ai.setState('patrol');
    }
    this._emit();
  }

  setSpeedMultiplier(val) {
    this.speedMultiplier = Math.max(0.25, Math.min(3.0, Number(val) || 1.0));
    if (this.ai) this.ai.speedMultiplier = this.speedMultiplier;
    this._emit();
  }

  setAIEnabled(enabled) {
    if (!this.ai) return;
    this.ai.enabled = Boolean(enabled);
    this._emit();
  }

  update(dt, playerPos, colliders) {
    if (!this.active || !this.ai) return;
    this.ai.update(dt, playerPos, colliders, this.forceChase);
  }

  _emit() {
    this.onStateChange({
      selectedType: this.selectedType,
      active: this.active,
      paused: Boolean(this.ai?.paused),
      aiEnabled: Boolean(this.ai?.enabled),
      forceChase: this.forceChase,
      state: this.ai?.state || 'idle',
      speedMultiplier: this.speedMultiplier
    });
  }
}
