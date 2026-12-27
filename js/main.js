import * as THREE from 'three';
import { GorillaMovement } from './movement.js';
import { PlayerRig } from './player.js';
import { CameraRig } from './camera.js';

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090c10);
scene.fog = new THREE.FogExp2(0x090c10, 0.045);

scene.add(new THREE.HemisphereLight(0x5c6b7a, 0x16120e, 0.85));
const dirLight = new THREE.DirectionalLight(0xdbe6ff, 1.35);
dirLight.position.set(14, 24, 10);
dirLight.castShadow = true;
scene.add(dirLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({ color: 0x1f2820, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Obstáculos escaláveis + AABBs reais de colisão
const platformDefs = [
  { pos: [0, 0.6, -5], size: [5, 1.2, 5] },
  { pos: [5.5, 1.5, -10], size: [4.5, 3.0, 4.5] },
  { pos: [-6, 2.4, -14], size: [5, 4.8, 5] }
];
const colliders = [];
const platMat = new THREE.MeshStandardMaterial({ color: 0x2f343d, roughness: 0.75 });

for (const def of platformDefs) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...def.size), platMat);
  mesh.position.set(...def.pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  const box = new THREE.Box3().setFromCenterAndSize(
    new THREE.Vector3(...def.pos),
    new THREE.Vector3(...def.size)
  );
  colliders.push(box);
}

const cameraRig = new CameraRig(window.innerWidth / window.innerHeight);
const player = new PlayerRig(scene);
const movement = new GorillaMovement();

// Controles de teste imediato (toque/arraste + teclado; MediaPipe entra na Etapa 5)
let dragging = false;
let lastX = 0;
let lastY = 0;
const keys = new Set();

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  cameraRig.addLookDelta(e.clientX - lastX, e.clientY - lastY, 1.0);
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener('pointerup', () => { dragging = false; });

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') movement.applyLaunch(cameraRig.yaw, 1.2);
  if (e.code === 'KeyE') movement.applySwingImpulse(cameraRig.yaw, 'left', 1.0);
  if (e.code === 'KeyQ') movement.applySwingImpulse(cameraRig.yaw, 'right', 1.0);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

window.addEventListener('resize', () => {
  cameraRig.camera.aspect = window.innerWidth / window.innerHeight;
  cameraRig.camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Alternância automática ao segurar W/S para testar o ritmo de braçada antes do MediaPipe
  if (keys.has('KeyW') || keys.has('ArrowUp')) {
    movement.applySwingImpulse(cameraRig.yaw, null, 0.85, 0.25);
  }

  movement.step(dt, colliders);
  player.update(dt, movement.position, cameraRig.yaw, movement.velocity, movement.grounded, movement.touchingWall);
  cameraRig.update(movement.position);

  renderer.render(scene, cameraRig.camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
