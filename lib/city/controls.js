import * as T from 'three';
import { character } from './character.js';
import { LIMIT, QUAY } from './plan.js';

export class Walker {
  constructor(camera, asset) {
    this.camera = camera;
    this.actor = character(asset, 0xff5d26, true);
    this.position = this.actor.root.position;
    this.velocity = new T.Vector3();
    this.direction = new T.Vector3();
    this.focus = new T.Vector3();
    this.firstPerson = false;
    this.zoomOffset = 0;
    this.resetInput();
  }

  resetInput() {
    this.keys = new Set();
    this.stick = { x: 0, y: 0 };
    this.velocity.set(0, 0, 0);
  }

  spawn(scene, x, z, yaw, colliders, room) {
    scene.add(this.actor.root);
    this.actor.reset();
    this.resetInput();
    this.colliders = colliders;
    this.limitX = room ? room.w / 2 - 0.45 : LIMIT;
    this.limitZ = room ? room.d / 2 - 0.48 : LIMIT;
    this.room = !!room;
    this.ceiling = room ? room.h - 0.32 : Infinity;
    this.position.set(x, 0, z);
    this.focus.copy(this.position);
    this.yaw = this.viewYaw = this.actor.root.rotation.y = yaw;
    this.pitch = this.viewPitch = this.room ? 0.115 : -0.059;
    this.jump = 0;
    this.jumpPhase = -1;
    this.runBlend = 0;
    this.boom = Infinity;
    this.follow();
  }

  resolve(p) {
    const radius = 0.33;
    for (const b of this.colliders) {
      const left = p.x - b.min.x + radius,
        right = b.max.x + radius - p.x;
      const near = p.z - b.min.y + radius,
        far = b.max.y + radius - p.z;
      const overlap = Math.min(left, right, near, far);
      if (overlap <= 0) continue;
      const axis = overlap === left || overlap === right ? 'x' : 'z';
      const sign = overlap === left || overlap === near ? -1 : 1;
      p[axis] += sign * overlap;
      if (this.velocity[axis] * sign < 0) this.velocity[axis] = 0;
    }
    p.x = T.MathUtils.clamp(p.x, -this.limitX, this.room ? this.limitX : QUAY);
    p.z = T.MathUtils.clamp(p.z, -this.limitZ, this.limitZ);
  }

  look(x, y) {
    this.yaw -= x * 0.005;
    this.pitch = T.MathUtils.clamp(
      this.pitch + y * 0.004,
      this.firstPerson ? -1.1 : -0.285,
      this.firstPerson ? 1.16 : 0.78
    );
  }

  zoom(amount) {
    this.zoomOffset = T.MathUtils.clamp(this.zoomOffset + amount, -1.2, 3.2);
  }

  leap() {
    if (this.jumpPhase >= 0) return;
    this.jumpPhase = 0;
    this.runningJump = this.velocity.length() > 2.35;
  }

  update(dt, time) {
    const held = (code) => Number(this.keys.has(code));
    this.yaw += dt * 2.45 * (held('ArrowLeft') - held('ArrowRight'));
    const side = held('KeyD') - held('KeyA') + this.stick.x;
    const back = held('KeyS') + held('ArrowDown') - held('KeyW') - held('ArrowUp') + this.stick.y;
    const analog = Math.hypot(this.stick.x, this.stick.y);
    const sprint = held('ShiftLeft') || held('ShiftRight');
    // Continuous stick travel allows a precise walk and a smooth push into a sprint.
    const rate = sprint ? 5.95 : T.MathUtils.lerp(2.15, 5.95, T.MathUtils.smoothstep(analog, 0.58, 1));
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    const target = this.direction
      .set(side * c + back * s, 0, back * c - side * s)
      .clampLength(0, 1)
      .multiplyScalar(rate);
    const airborne = this.jumpPhase > 0.13 && this.jumpPhase < 0.82;
    const braking = target.lengthSq() < this.velocity.lengthSq() || target.dot(this.velocity) < 0;
    const accel = airborne ? 6.8 : braking ? 24 : sprint || analog > 0.75 ? 15 : 11;
    this.velocity.add(target.sub(this.velocity).clampLength(0, accel * dt));
    const p = this.position,
      oldX = p.x,
      oldZ = p.z;
    p.addScaledVector(this.velocity, dt);
    this.resolve(p);
    const speed = Math.hypot(p.x - oldX, p.z - oldZ) / Math.max(0.001, dt);
    const obj = this.actor.root;
    let turn = 0;
    if (speed > 0.02) {
      const angle = Math.atan2(oldX - p.x, oldZ - p.z) - obj.rotation.y;
      turn = Math.atan2(Math.sin(angle), Math.cos(angle));
      obj.rotation.y += T.MathUtils.clamp(turn * (1 - Math.exp(-18 * dt)), -dt * 11, dt * 11);
    }
    if (this.jumpPhase >= 0) {
      this.jumpPhase += dt / (this.runningJump ? 1.02 : 0.89);
      const a = T.MathUtils.clamp((this.jumpPhase - 0.13) / 0.69, 0, 1);
      this.jump = 4 * a * (1 - a) * (this.runningJump ? 0.94 : 0.78);
      if (this.jumpPhase >= 1) this.jumpPhase = -1;
    }
    this.actor.animate(dt, speed, time, {
      height: this.jump,
      jumpPhase: this.jumpPhase,
      runningJump: this.runningJump,
      turn,
    });
    this.runBlend = T.MathUtils.damp(this.runBlend, T.MathUtils.smoothstep(speed, 3, 5.95), 6, dt);
    this.follow(dt);
  }

  follow(dt = 0) {
    const p = this.position,
      camera = this.camera;
    const damp = (x, y, k) => (dt ? T.MathUtils.damp(x, y, k, dt) : y);
    this.viewYaw = damp(this.viewYaw, this.yaw, 26);
    this.viewPitch = damp(this.viewPitch, this.pitch, 26);
    const dx = Math.sin(this.viewYaw),
      dz = Math.cos(this.viewYaw);
    const ideal = (this.room ? 4.08 : 4.94) + this.runBlend * 0.5 + this.zoomOffset;
    let distance = ideal;
    for (const box of this.colliders) {
      if (box.low) continue;
      const x1 = (box.min.x - p.x) / (dx || 1e-8),
        x2 = (box.max.x - p.x) / (dx || 1e-8);
      const z1 = (box.min.y - p.z) / (dz || 1e-8),
        z2 = (box.max.y - p.z) / (dz || 1e-8);
      const enter = Math.max(Math.min(x1, x2), Math.min(z1, z2));
      if (enter > 0 && enter <= Math.min(Math.max(x1, x2), Math.max(z1, z2)))
        distance = Math.min(distance, enter - 0.23);
    }
    this.boom = distance < this.boom ? Math.max(0, distance) : damp(this.boom, distance, 8);
    const close = this.firstPerson || this.boom < 0.74;
    this.actor.root.visible = !close;
    const length = close ? 0 : this.boom;
    this.focus.lerp(p, dt && !close && distance === ideal ? 1 - Math.exp(-dt * 15) : 1);
    const height = (close ? 1.64 : this.room ? 1.86 : 1.79) + this.jump * 0.42;
    const pitch = this.viewPitch;
    camera.position.set(
      this.focus.x + dx * length,
      T.MathUtils.clamp(height + Math.tan(pitch) * length, 0.25, this.ceiling),
      this.focus.z + dz * length
    );
    camera.rotation.set(-pitch, this.viewYaw, 0, 'YXZ');
    const fov = (camera.aspect < 0.8 ? 73 : this.room ? 62 : 65) + 5 * this.runBlend;
    if (Math.abs(camera.fov - fov) > 0.02) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}
