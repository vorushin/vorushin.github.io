// Magic cats — sculpting. A creature is described as a handful of soft volumes hung on bones (round cones
// and ellipsoids that melt into each other); this module turns such a description into one smooth skinned
// mesh: a distance field, "surface nets" over a grid, vertices pulled exactly onto the surface, and bone
// weights from how near each bone's own volumes are. It runs once per creature at load (a few tens of ms).
//
// A part: { b: bone index, k: how softly it melts into the rest,
//           a: [x,y,z], z: [x,y,z], r: ra, s: rz }            a round cone from a (radius r) to z (radius s)
//       or { b, k, e: [x,y,z], r: [rx,ry,rz], rot: [rx,ry,rz] }  an ellipsoid (rot: Euler xyz)
//   flat: [sx,sy,sz] squeezes space for a round cone (ears), cut: true carves the part away instead.

import { InstancedBufferGeometry, InstancedBufferAttribute, BufferGeometry, Float32BufferAttribute, BufferAttribute, Matrix4, Euler } from '../../vendor/three.min.js';

const EX = new Euler(), MX = new Matrix4();

function prepare(parts) {
  return parts.map((p) => {
    const q = Object.assign({}, p);
    if (p.e) {
      if (p.rot) { EX.set(p.rot[0], p.rot[1], p.rot[2]); MX.makeRotationFromEuler(EX).transpose(); q.m = MX.elements.slice(); }
      q.c = p.e; q.R = Math.max(p.r[0], p.r[1], p.r[2]);
    } else {
      q.c = [(p.a[0] + p.z[0]) / 2, (p.a[1] + p.z[1]) / 2, (p.a[2] + p.z[2]) / 2];
      q.R = Math.hypot(p.a[0] - p.z[0], p.a[1] - p.z[1], p.a[2] - p.z[2]) / 2 + Math.max(p.r, p.s);
    }
    q.k = p.k === undefined ? 0.04 : p.k;
    return q;
  });
}

function partDist(p, x, y, z) {
  if (p.e) {
    let dx = x - p.e[0], dy = y - p.e[1], dz = z - p.e[2];
    if (p.m) { const m = p.m, a = m[0] * dx + m[4] * dy + m[8] * dz, b = m[1] * dx + m[5] * dy + m[9] * dz, c = m[2] * dx + m[6] * dy + m[10] * dz; dx = a; dy = b; dz = c; }
    const rx = p.r[0], ry = p.r[1], rz = p.r[2], ux = dx / rx, uy = dy / ry, uz = dz / rz;
    const k0 = Math.sqrt(ux * ux + uy * uy + uz * uz);
    if (k0 < 1e-5) return -Math.min(rx, ry, rz);
    const vx = ux / rx, vy = uy / ry, vz = uz / rz;
    return k0 * (k0 - 1) / Math.sqrt(vx * vx + vy * vy + vz * vz);
  }
  const f = p.flat;
  let ax = p.a[0], ay = p.a[1], az = p.a[2], bx = p.z[0] - ax, by = p.z[1] - ay, bz = p.z[2] - az, px = x - ax, py = y - ay, pz = z - az;
  if (f) { px *= f[0]; py *= f[1]; pz *= f[2]; bx *= f[0]; by *= f[1]; bz *= f[2]; }
  const bb = bx * bx + by * by + bz * bz, h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bb || 1)));
  const qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
  return (Math.sqrt(qx * qx + qy * qy + qz * qz) - (p.r + (p.s - p.r) * h)) * (f ? 1 / Math.max(f[0], f[1], f[2]) : 1);
}

export function field(parts) {
  const P = prepare(parts), add = P.filter((p) => !p.cut), cut = P.filter((p) => p.cut);
  return function (x, y, z) {
    let d = 1e3;
    for (let i = 0; i < add.length; i++) {
      const p = add[i], c = p.c, far = Math.sqrt((x - c[0]) * (x - c[0]) + (y - c[1]) * (y - c[1]) + (z - c[2]) * (z - c[2])) - p.R * 1.25;
      if (far > d + p.k * 1.5) continue;
      const e = partDist(p, x, y, z), k = p.k, h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * h * k / 6;
    }
    for (let i = 0; i < cut.length; i++) { const p = cut[i], e = -partDist(p, x, y, z), k = p.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.max(d, e) + h * h * h * k / 6; }
    return d;
  };
}

// → { position, normal, skinIndex, skinWeight, index, count } as typed arrays
export function sculpt(parts, o) {
  const cell = o.cell || 0.018, f = field(parts), P = prepare(parts), pad = cell * 3;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) if (!p.cut) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.c[i] - p.R - pad); hi[i] = Math.max(hi[i], p.c[i] + p.R + pad); }
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  // a coarse pass first: cells far from the surface are never sampled finely
  const S = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k), B = 4, R = cell * B * 0.9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(lo[0] + (i + 1.5) * cell, lo[1] + (j + 1.5) * cell, lo[2] + (k + 1.5) * cell), near = Math.abs(d) < R * 1.8;
    const i1 = Math.min(nx, i + B), j1 = Math.min(ny, j + B), k1 = Math.min(nz, k + B);
    for (let c = k; c < k1; c++) for (let b = j; b < j1; b++) for (let a = i; a < i1; a++) S[at(a, b, c)] = near ? f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell) : d;
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = S[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const e of E) {
      const a = e[0], b = e[1];
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++;
    }
    id[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = S[at(i, j, k)] < 0;
    if (s !== S[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== S[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== S[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const n = pos.length / 3, nor = new Float32Array(n * 3), e = cell * 0.35;
  for (let q = 0; q < n; q++) {
    let x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2], gx = 0, gy = 0, gz = 0;
    for (let it = 0; it < 3; it++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (it < 2) { const d = Math.max(-cell, Math.min(cell, f(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z; nor[q * 3] = gx; nor[q * 3 + 1] = gy; nor[q * 3 + 2] = gz;
  }
  // weights: every bone counts by how near its own volumes are
  const bones = o.bones, sig = o.sigma || 0.03, cutoff = o.cutoff || 0.075, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), dist = new Float32Array(bones), main = new Uint8Array(n);
  for (let q = 0; q < n; q++) {
    const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2];
    dist.fill(1e3);
    for (const p of P) { if (p.cut || p.weightless) continue; const d = partDist(p, x, y, z); if (d < dist[p.b]) dist[p.b] = d; }
    let m = 1e3; for (let b = 0; b < bones; b++) if (dist[b] < m) { m = dist[b]; main[q] = b; }
    const best = [];
    for (let b = 0; b < bones; b++) { const d = dist[b] - m; if (d < cutoff) best.push([Math.exp(-d / sig) * (1 - d / cutoff), b]); }
    best.sort((a, b) => b[0] - a[0]); best.length = Math.min(4, best.length);
    let sum = 0; for (const w of best) sum += w[0];
    best.forEach((w, i) => { si[q * 4 + i] = w[1]; sw[q * 4 + i] = w[0] / sum; });
  }
  return { position: new Float32Array(pos), normal: nor, skinIndex: si, skinWeight: sw, index: new (n > 65535 ? Uint32Array : Uint16Array)(tri), count: n, main };
}

// A geometry that draws itself `shells` times, each copy a little further out: the coat.
export function furGeometry(s, shells, color, fur) {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(s.position, 3));
  g.setAttribute('normal', new BufferAttribute(s.normal, 3));
  g.setAttribute('skinIndex', new BufferAttribute(s.skinIndex, 4));
  g.setAttribute('skinWeight', new BufferAttribute(s.skinWeight, 4));
  g.setAttribute('color', new BufferAttribute(color, 3));
  g.setAttribute('aFur', new BufferAttribute(fur, 1));
  g.setIndex(new BufferAttribute(s.index, 1));
  setShells(g, shells);
  return g;
}
export function setShells(g, shells) {
  const a = new Float32Array(shells); for (let i = 0; i < shells; i++) a[i] = shells < 2 ? 0 : i / (shells - 1);
  g.setAttribute('aShell', new InstancedBufferAttribute(a, 1)); g.instanceCount = shells;
}

export function plainGeometry(s, color) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(s.position, 3)); g.setAttribute('normal', new BufferAttribute(s.normal, 3));
  if (s.skinIndex) { g.setAttribute('skinIndex', new BufferAttribute(s.skinIndex, 4)); g.setAttribute('skinWeight', new BufferAttribute(s.skinWeight, 4)); }
  if (color) g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setIndex(new BufferAttribute(s.index, 1));
  return g;
}
