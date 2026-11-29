// Story helpers. A scene's story is a pure function of one value (the Light
// slider, 0 morning to 1 night) plus the clock for walk cycles, so it runs
// backwards as smoothly as forwards and a still frame is always the same.
import * as THREE from 'three';
export { sst, clamp01 } from './tod.js';
import { clamp01 } from './tod.js';

// 0 before a, 1 after b, linear between
export const ramp = (a, b, x) => clamp01((x - a) / (b - a));
// 1 inside [a, b], else 0
export const between = (a, b, x) => (x >= a && x <= b ? 1 : 0);

// a polyline walked at constant speed: at(s) gives the point s along it and
// the heading there (radians about y, 0 facing +z)
export class Route {
  constructor(points){
    this.p = points.map(v => (v.isVector3 ? v : new THREE.Vector3(...v)));
    this.cum = [0];
    for (let i = 1; i < this.p.length; i++) this.cum.push(this.cum[i - 1] + this.p[i].distanceTo(this.p[i - 1]));
    this.length = this.cum[this.cum.length - 1];
  }
  at(s, out = new THREE.Vector3()){
    s = Math.max(0, Math.min(this.length, s));
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.p[i - 1], b = this.p[i], L = this.cum[i] - this.cum[i - 1];
    out.copy(a).lerp(b, L > 0 ? (s - this.cum[i - 1]) / L : 0);
    return { pos: out, heading: Math.atan2(b.x - a.x, b.z - a.z) };
  }
}

// a smooth spline (Catmull-Rom through xz points on the ground); the heading
// follows the tangent so a vehicle steers round the bends
export class Spline {
  constructor(pointsXZ, y = 0){
    this.curve = new THREE.CatmullRomCurve3(pointsXZ.map(([x, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
    this.curve.arcLengthDivisions = 400;
    this.length = this.curve.getLength();
  }
  at(u, out = new THREE.Vector3()){
    u = Math.max(0, Math.min(1, u));
    this.curve.getPointAt(u, out);
    const t = this.curve.getTangentAt(u);
    return { pos: out, heading: Math.atan2(t.x, t.z) };
  }
  // the u nearest a point on the ground
  nearest(x, z, n = 2000){
    let best = 0, bd = 1e9; const p = new THREE.Vector3();
    for (let i = 0; i <= n; i++){ this.curve.getPointAt(i / n, p); const d = Math.hypot(p.x - x, p.z - z); if (d < bd){ bd = d; best = i / n; } }
    return best;
  }
}

// ease in from rest, ease out to rest
export const easeIn = x => x * x;
export const easeOut = x => 1 - (1 - x) * (1 - x);
