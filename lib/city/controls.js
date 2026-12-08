/**
 * First-person walking: pointer-lock look plus WASD movement with simple
 * AABB collision. Used both on the plaza and inside buildings.
 */
import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

const EYE = 1.68;
const RADIUS = 0.45;
const SPEED = 4.2;
const SPRINT = 7.6;

export class Walker {
  constructor(camera, dom) {
    this.camera = camera;
    this.controls = new PointerLockControls(camera, dom);
    this.keys = Object.create(null);
    this.velocity = new THREE.Vector3();
    this.colliders = [];
    this.bounds = null;
    this.enabled = false;

    this.onKeyDown = (e) => {
      this.keys[e.code] = true;
      if (this.enabled && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    };
    this.onKeyUp = (e) => { this.keys[e.code] = false; };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  get locked() { return this.controls.isLocked; }
  get object() { return this.controls.getObject ? this.controls.getObject() : this.camera; }

  enable(colliders, bounds, position, yaw = Math.PI) {
    this.colliders = colliders || [];
    this.bounds = bounds || null;
    this.enabled = true;
    const o = this.object;
    o.position.set(position.x, EYE, position.z);
    o.rotation.set(0, yaw, 0);
    this.camera.rotation.x = 0;
  }

  disable() {
    this.enabled = false;
    this.keys = Object.create(null);
    if (this.controls.isLocked) this.controls.unlock();
  }

  lock() { if (this.enabled) this.controls.lock(); }

  resolve(p) {
    for (const b of this.colliders) {
      if (p.x > b.min.x - RADIUS && p.x < b.max.x + RADIUS && p.z > b.min.y - RADIUS && p.z < b.max.y + RADIUS) {
        const dl = Math.abs(p.x - (b.min.x - RADIUS));
        const dr = Math.abs(p.x - (b.max.x + RADIUS));
        const dt = Math.abs(p.z - (b.min.y - RADIUS));
        const db = Math.abs(p.z - (b.max.y + RADIUS));
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) p.x = b.min.x - RADIUS;
        else if (m === dr) p.x = b.max.x + RADIUS;
        else if (m === dt) p.z = b.min.y - RADIUS;
        else p.z = b.max.y + RADIUS;
      }
    }
    const bd = this.bounds;
    if (bd) {
      if (bd.kind === 'circle') {
        const len = Math.hypot(p.x - bd.x, p.z - bd.z);
        if (len > bd.r) {
          p.x = bd.x + ((p.x - bd.x) / len) * bd.r;
          p.z = bd.z + ((p.z - bd.z) / len) * bd.r;
        }
      } else {
        p.x = THREE.MathUtils.clamp(p.x, bd.minX, bd.maxX);
        p.z = THREE.MathUtils.clamp(p.z, bd.minZ, bd.maxZ);
      }
    }
  }

  update(dt) {
    if (!this.enabled || !this.controls.isLocked) return;
    const k = this.keys;
    const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const str = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const speed = k.ShiftLeft || k.ShiftRight ? SPRINT : SPEED;

    const damp = Math.exp(-12 * dt);
    this.velocity.x *= damp;
    this.velocity.z *= damp;
    if (fwd || str) {
      const dir = new THREE.Vector3(str, 0, -fwd).normalize().multiplyScalar(speed);
      dir.applyEuler(new THREE.Euler(0, this.object.rotation.y, 0));
      this.velocity.x = dir.x;
      this.velocity.z = dir.z;
    }

    const o = this.object;
    const next = o.position.clone();
    next.x += this.velocity.x * dt;
    next.z += this.velocity.z * dt;
    this.resolve(next);
    o.position.set(next.x, EYE, next.z);
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.controls.dispose();
  }
}
