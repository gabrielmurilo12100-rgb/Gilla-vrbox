export class HandTracker {
  constructor(options = {}) {
    this.sensitivity = options.sensitivity ?? 1.0;
    this.onStatusChange = options.onStatusChange || (() => {});
    this.onHandImpulse = options.onHandImpulse || (() => {});

    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.muted = true;

    this.stream = null;
    this.hands = null;
    this.running = false;
    this.rafId = null;

    this.calibrated = false;
    this.baseline = { left: null, right: null };
    this.prevHands = { left: null, right: null };
    this.lastSeenMs = 0;
    this.lostFrames = 0;
    this.fallbackMode = 'none'; // 'none' | 'vr_blocked_fallback'
  }

  async start({ vrEnabled = false } = {}) {
    if (vrEnabled) {
      this.fallbackMode = 'vr_blocked_fallback';
      this.onStatusChange({
        state: 'blocked',
        label: 'CAM: BLOQUEADA NO VR BOX (FALLBACK)',
        warning: 'VR Box pode cobrir a câmera traseira. Use toque/controle ou saia do VR para testar as mãos.'
      });
      return { ok: false, blockedByVr: true };
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      this.onStatusChange({ state: 'error', label: 'CAM: SEM SUPORTE', warning: 'Navegador sem getUserMedia.' });
      return { ok: false };
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 30 }
        },
        audio: false
      });

      this.video.srcObject = this.stream;
      await this.video.play();

      await this._initMediaPipe();
      this.running = true;
      this.fallbackMode = 'none';
      this.onStatusChange({ state: 'active', label: 'CAM: TRASEIRA ATIVA', warning: '' });
      this._loop();
      return { ok: true };
    } catch (err) {
      this.onStatusChange({
        state: 'error',
        label: 'CAM: NEGADA/INDISPONÍVEL',
        warning: err?.message || 'Falha ao acessar câmera traseira.'
      });
      return { ok: false };
    }
  }

  async _initMediaPipe() {
    if (this.hands) return;
    // Carrega o script global do MediaPipe Hands apenas quando o usuário ativa a câmera
    if (!window.Hands) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js';
        s.onload = resolve;
        s.onerror = () => reject(new Error('Falha ao carregar MediaPipe Hands.'));
        document.head.appendChild(s);
      });
    }

    this.hands = new window.Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    this.hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 0, // Leve para Exynos / mobile
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.55
    });

    this.hands.onResults((results) => this._processResults(results));
  }

  calibrateNow() {
    if (!this.prevHands.left && !this.prevHands.right) {
      return { ok: false, message: 'Nenhuma mão visível para calibrar.' };
    }
    this.baseline.left = this.prevHands.left ? { ...this.prevHands.left } : null;
    this.baseline.right = this.prevHands.right ? { ...this.prevHands.right } : null;
    this.calibrated = true;
    return { ok: true, message: 'Calibração inicial salva.' };
  }

  _processResults(results) {
    const now = performance.now();
    const landmarksList = results.multiHandLandmarks || [];
    const handednessList = results.multiHandedness || [];

    if (landmarksList.length === 0) {
      this.lostFrames += 1;
      if (this.lostFrames >= 8) {
        this.onStatusChange({
          state: 'lost',
          label: 'MÃOS PERDIDAS',
          warning: 'Mãos fora do quadro ou sem luz na câmera traseira.'
        });
      }
      return;
    }

    this.lostFrames = 0;
    this.lastSeenMs = now;
    this.onStatusChange({ state: 'active', label: `MÃOS: ${landmarksList.length} DETECTADAS`, warning: '' });

    for (let i = 0; i < landmarksList.length; i++) {
      const lm = landmarksList[i];
      const rawLabel = handednessList[i]?.label || (i === 0 ? 'Left' : 'Right');
      const side = rawLabel.toLowerCase() === 'left' ? 'left' : 'right';

      const palm = lm[9]; // Centro base do dedo médio
      const wrist = lm[0];
      const scale = Math.hypot(palm.x - wrist.x, palm.y - wrist.y) || 0.1;
      const cur = { x: palm.x, y: palm.y, scale, t: now };

      const prev = this.prevHands[side];
      if (prev) {
        const dt = Math.max(0.016, (now - prev.t) / 1000);
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const dz = cur.scale - prev.scale;
        const speed = Math.hypot(dx, dy) / dt;

        // Impulso quando há braçada/empurrão com velocidade mínima (evita ruído)
        if (speed > 0.55 && (dy > 0.025 || dz > 0.02)) {
          const strength = Math.min(1.6, speed * 0.75 * this.sensitivity);
          const upward = dz > 0.03 ? 0.55 : 0.25;
          this.onHandImpulse(side, strength, upward, { dx, dy, dz });
        }
      }

      this.prevHands[side] = cur;
    }
  }

  async _loop() {
    if (!this.running) return;
    if (this.video.readyState >= 2 && this.hands) {
      try {
        await this.hands.send({ image: this.video });
      } catch {
        // Evita matar o loop em quadro corrompido
      }
    }
    this.rafId = requestAnimationFrame(() => this._loop());
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.prevHands.left = null;
    this.prevHands.right = null;
    this.onStatusChange({ state: 'idle', label: 'CAM: INATIVA', warning: '' });
  }
}
