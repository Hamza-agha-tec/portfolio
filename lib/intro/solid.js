import * as T from 'three';

// A list of numbers which grows in place. Large meshes have a million of them,
// and turning a plain array into a buffer would take several frames.
function numbers(Kind) {
  let data = new Kind(3072),
    length = 0;
  return {
    get length() {
      return length;
    },
    push(a, b, c) {
      if (length + 3 > data.length) {
        const more = new Kind(data.length * 2);
        more.set(data);
        data = more;
      }
      data[length] = a;
      data[length + 1] = b;
      data[length + 2] = c;
      length += 3;
    },
    copy: (Type = Kind) => new Type(data.subarray(0, length)),
  };
}

// Collects parts into a single indexed mesh. Every vertex carries its own color
// and finish, so a whole room or machine needs one draw call.
//
// A look is { color, gloss, glow, kind }. `kind` picks a surface pattern in the
// material which draws the mesh. Parts made with `shade` also block light.
// Light baked into vertices needs finely divided faces, set by `fine`.
export function solid(fine = 0.4) {
  const boxes = [],
    position = numbers(Float32Array),
    normal = numbers(Float32Array),
    tint = numbers(Float32Array),
    finish = numbers(Float32Array),
    index = numbers(Uint32Array);
  let frame = new T.Matrix4();
  const p = new T.Vector3(),
    n = new T.Vector3(),
    m = new T.Matrix4(),
    turn = new T.Matrix3(),
    paint = new T.Color();
  const at = [0, 0, 0],
    out = [0, 0, 0];

  function vertex(look, matrix) {
    p.applyMatrix4(matrix);
    n.applyMatrix3(turn).normalize();
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    tint.push(paint.r, paint.g, paint.b);
    finish.push(look.gloss || 0, look.glow || 0, look.kind || 0);
  }
  function begin(look, local) {
    m.multiplyMatrices(frame, local);
    turn.getNormalMatrix(m);
    paint.set(look.color ?? 0xffffff);
    return m;
  }

  function shade(matrix, w, h, d) {
    const e = matrix.elements,
      scale = Math.hypot(e[0], e[1], e[2]);
    boxes.push({
      at: [e[12], e[13], e[14]],
      size: [w * scale, h * scale, d * scale],
      turn: Math.atan2(-e[2], e[0]),
    });
  }

  const api = {
    boxes,
    // Place everything made by `build` relative to a point in the current frame.
    at(x, y, z, build, ry = 0, rx = 0, rz = 0, scale = 1) {
      const outer = frame;
      frame = outer
        .clone()
        .multiply(
          new T.Matrix4().compose(
            new T.Vector3(x, y, z),
            new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
            new T.Vector3(scale, scale, scale)
          )
        );
      build(api);
      frame = outer;
      return api;
    },
    add(geometry, look, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
      const local = new T.Matrix4()
        .makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
        .setPosition(x, y, z);
      const matrix = begin(look, local),
        base = position.length / 3,
        { position: from, normal: facing } = geometry.attributes;
      for (let i = 0; i < from.count; i++) {
        p.fromBufferAttribute(from, i);
        n.fromBufferAttribute(facing, i);
        vertex(look, matrix);
      }
      const count = geometry.index ? geometry.index.count : from.count;
      const corner = (i) => base + (geometry.index ? geometry.index.getX(i) : i);
      for (let i = 0; i < count; i += 3) index.push(corner(i), corner(i + 1), corner(i + 2));
      return api;
    },
    // A flat grid. It faces +z until it is turned.
    sheet(look, x, y, z, w, h, cell = 0.1, ry = 0, rx = 0) {
      const parts = (length) => Math.max(1, Math.round(length / cell));
      return api.add(new T.PlaneGeometry(w, h, parts(w), parts(h)), look, x, y, z, ry, rx);
    },
    // An invisible block which only casts a shadow.
    shadow(x, y, z, w, h, d, ry = 0) {
      shade(
        new T.Matrix4().multiplyMatrices(frame, new T.Matrix4().makeRotationY(ry).setPosition(x, y, z)),
        w,
        h,
        d
      );
      return api;
    },
    // A box with optional round edges. `cell` sets how finely its faces are
    // divided, for all axes or for each. `bend` may move each vertex before it
    // is placed.
    box(look, x, y, z, w, h, d, { round = 0, cell = fine, bend, shade: dark, ry = 0, rx = 0, rz = 0 } = {}) {
      const local = new T.Matrix4()
        .makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
        .setPosition(x, y, z);
      const matrix = begin(look, local),
        size = [w, h, d],
        r = Math.min(round, w / 2, h / 2, d / 2);
      if (dark) shade(matrix, w, h, d);
      const lines = size.map((length, axis) => {
        const inner = length - 2 * r,
          parts = Math.max(1, Math.ceil(inner / (cell[axis] || cell) - 0.001)),
          list = [];
        if (r) list.push(0, r * 0.34);
        for (let i = 0; i <= parts; i++) list.push(r + (inner * i) / parts);
        if (r) list.push(length - r * 0.34, length);
        return list.map((v) => v - length / 2);
      });
      for (let axis = 0; axis < 3; axis++)
        for (const side of [-1, 1]) {
          const u = (axis + 1) % 3,
            v = (axis + 2) % 3,
            base = position.length / 3;
          for (const b of lines[v])
            for (const a of lines[u]) {
              at[axis] = (side * size[axis]) / 2;
              at[u] = a;
              at[v] = b;
              out[axis] = side;
              out[u] = out[v] = 0;
              if (r) {
                let length = 0;
                for (let i = 0; i < 3; i++) {
                  // How far the point lies outside the core of the box.
                  const edge = size[i] / 2 - r;
                  out[i] = at[i] - Math.max(-edge, Math.min(edge, at[i]));
                  length += out[i] * out[i];
                }
                length = Math.sqrt(length) || 1;
                for (let i = 0; i < 3; i++) {
                  const core = at[i] - out[i];
                  out[i] /= length;
                  at[i] = core + out[i] * r;
                }
              }
              p.fromArray(at);
              n.fromArray(out);
              if (bend) bend(p, n);
              vertex(look, matrix);
            }
          const across = lines[u].length;
          for (let j = 0; j < lines[v].length - 1; j++)
            for (let i = 0; i < across - 1; i++) {
              const a = base + j * across + i,
                b = a + 1,
                c = a + across,
                e = c + 1;
              index.push(a, side > 0 ? b : e, side > 0 ? e : b);
              index.push(a, side > 0 ? e : c, side > 0 ? c : e);
            }
        }
      return api;
    },
    // A straight rod between two points.
    rod(look, from, to, radius, end = radius, sides = 10) {
      const a = new T.Vector3(...from),
        b = new T.Vector3(...to),
        along = b.clone().sub(a);
      const geometry = new T.CylinderGeometry(end, radius, along.length(), sides);
      geometry.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), along.clone().normalize())
      );
      const middle = a.add(b).multiplyScalar(0.5);
      return api.add(geometry, look, middle.x, middle.y, middle.z);
    },
    get count() {
      return position.length / 3;
    },
    geometry(geometry = new T.BufferGeometry()) {
      for (const [name, list] of Object.entries({ position, normal, tint, finish }))
        geometry.setAttribute(name, new T.BufferAttribute(list.copy(), 3));
      const order = index.copy(api.count > 65535 ? Uint32Array : Uint16Array);
      geometry.setIndex(new T.BufferAttribute(order, 1));
      return geometry;
    },
  };
  return api;
}
