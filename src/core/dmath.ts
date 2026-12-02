// Maths that give the same bits in every browser (copied from Gravity Turn). JavaScript leaves
// Math.sin, cos, atan2, exp, pow and hypot up to the engine, and Chrome, Firefox and Safari round
// their last digit differently; over a few seconds of flight that grows into two different games.
// These versions use only + - * / and sqrt, which IEEE 754 fixes exactly, with the polynomials of
// fdlibm (the reference C maths library), so they agree to the bit everywhere and to within an
// ulp or two of the true value.
//
// Rule: the simulation (src/core) calls M.sin, M.cos, M.atan2, M.exp, M.pow and M.hypot, never
// Math.sin and friends. Math.sqrt, Math.abs, Math.floor, Math.min/max and + - * / are safe as they are.

const view = new DataView(new ArrayBuffer(8));

/** 2^k as a double, for k from -1022 to 1023. */
function pow2(k: number): number {
  view.setUint32(0, (k + 1023) << 20);
  view.setUint32(4, 0);
  return view.getFloat64(0);
}

// ---- sin and cos ----

const INV_PIO2 = 6.36619772367581382433e-1;
const PIO2_1 = 1.57079632673412561417e0; // first 33 bits of pi/2
const PIO2_1T = 6.07710050650619224932e-11; // pi/2 - PIO2_1

const S1 = -1.66666666666666324348e-1, S2 = 8.33333333332248946124e-3, S3 = -1.98412698298579493134e-4,
  S4 = 2.75573137070700676789e-6, S5 = -2.50507602534068634195e-8, S6 = 1.58969099521155010221e-10;
const C1 = 4.16666666666666019037e-2, C2 = -1.38888888888741095749e-3, C3 = 2.48015872894767294178e-5,
  C4 = -2.75573143513906633035e-7, C5 = 2.08757232129817482790e-9, C6 = -1.13596475577881948265e-11;

/** sin on [-pi/4, pi/4]. */
function kSin(x: number): number {
  const z = x * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  return x + z * x * (S1 + z * r);
}

/** cos on [-pi/4, pi/4]. */
function kCos(x: number): number {
  const z = x * x;
  const r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  const hz = 0.5 * z;
  const w = 1 - hz;
  return w + ((1 - w - hz) + z * r);
}

/** x reduced by a whole number of quarter turns: the quadrant (0-3) and what is left. */
function reduce(x: number): [number, number] {
  const n = Math.round(x * INV_PIO2);
  return [((n % 4) + 4) % 4, x - n * PIO2_1 - n * PIO2_1T];
}

function sin(x: number): number {
  if (!Number.isFinite(x)) return NaN;
  if (Math.abs(x) <= Math.PI / 4) return kSin(x);
  const [q, y] = reduce(x);
  return q === 0 ? kSin(y) : q === 1 ? kCos(y) : q === 2 ? -kSin(y) : -kCos(y);
}

function cos(x: number): number {
  if (!Number.isFinite(x)) return NaN;
  if (Math.abs(x) <= Math.PI / 4) return kCos(x);
  const [q, y] = reduce(x);
  return q === 0 ? kCos(y) : q === 1 ? -kSin(y) : q === 2 ? -kCos(y) : kSin(y);
}

// ---- atan and atan2 ----

const ATAN_HI = [4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.57079632679489655800e0];
const ATAN_LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [
  3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1,
  9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2,
  4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2,
];
const PI_LO = 1.2246467991473531772e-16;

function atan(v: number): number {
  if (Number.isNaN(v)) return NaN;
  let x = Math.abs(v);
  if (x > 7.37e19) return v < 0 ? -ATAN_HI[3] - ATAN_LO[3] : ATAN_HI[3] + ATAN_LO[3];
  let id = -1;
  if (x >= 0.4375) {
    if (x < 1.1875) {
      if (x < 0.6875) { id = 0; x = (2 * x - 1) / (2 + x); } else { id = 1; x = (x - 1) / (x + 1); }
    } else if (x < 2.4375) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); } else { id = 3; x = -1 / x; }
  }
  const z = x * x;
  const w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  const r = id < 0 ? x - x * (s1 + s2) : ATAN_HI[id] - ((x * (s1 + s2) - ATAN_LO[id]) - x);
  return v < 0 ? -r : r;
}

function atan2(y: number, x: number): number {
  // Zeros, infinities and NaN have exact answers the spec fixes, so native Math is safe there.
  if (y === 0 || x === 0 || !Number.isFinite(x) || !Number.isFinite(y)) return Math.atan2(y, x);
  const a = atan(Math.abs(y / x));
  const r = x > 0 ? a : Math.PI - (a - PI_LO);
  return y < 0 ? -r : r;
}

// ---- exp, log and pow ----

const LN2_HI = 6.93147180369123816490e-1, LN2_LO = 1.90821492927058770002e-10, INV_LN2 = 1.44269504088896338700e0;
const P1 = 1.66666666666666019037e-1, P2 = -2.77777777770155933842e-3, P3 = 6.61375632143793436117e-5,
  P4 = -1.65339022054652515390e-6, P5 = 4.13813679705723846039e-8;

function exp(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x > 709.78) return Infinity;
  if (x < -708) return 0;
  const k = Math.round(x * INV_LN2);
  const hi = x - k * LN2_HI;
  const lo = k * LN2_LO;
  const r = hi - lo;
  const t = r * r;
  const c = r - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  const y = 1 - ((lo - (r * c) / (2 - c)) - hi);
  return k > 1023 ? y * 2 * pow2(k - 1) : y * pow2(k);
}

const LG1 = 6.666666666666735130e-1, LG2 = 3.999999999940941908e-1, LG3 = 2.857142874366239149e-1,
  LG4 = 2.222219843214978396e-1, LG5 = 1.818357216161805012e-1, LG6 = 1.531383769920937332e-1, LG7 = 1.479819860511658591e-1;

function log(x: number): number {
  if (!(x > 0) || !Number.isFinite(x)) return Math.log(x); // exact special cases
  let k = 0;
  if (x < 2.2250738585072014e-308) { x *= 18014398509481984; k = -54; } // subnormal: scale by 2^54
  view.setFloat64(0, x);
  const hi = view.getUint32(0);
  k += ((hi >>> 20) & 0x7ff) - 1023;
  view.setUint32(0, (hi & 0x800fffff) | (1023 << 20));
  let m = view.getFloat64(0); // in [1, 2)
  if (m > Math.SQRT2) { m /= 2; k++; }
  const f = m - 1;
  const s = f / (2 + f);
  const z = s * s;
  const w = z * z;
  const R = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7))) + w * (LG2 + w * (LG4 + w * LG6));
  const hfsq = 0.5 * f * f;
  return k * LN2_HI - ((hfsq - (s * (hfsq + R) + k * LN2_LO)) - f);
}

function pow(a: number, b: number): number {
  // Whole powers by repeated squaring, so pow(x, 2) is x * x as before.
  if (Number.isInteger(b) && Math.abs(b) <= 64) {
    let r = 1;
    let p = a;
    for (let n = Math.abs(b); n > 0; n >>= 1) { if (n & 1) r *= p; p *= p; }
    return b < 0 ? 1 / r : r;
  }
  if (!(a > 0) || !Number.isFinite(a) || !Number.isFinite(b)) return Math.pow(a, b); // exact special cases
  return exp(b * log(a));
}

function hypot(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

// ---- The maths the simulation uses ----

export const M = { sin, cos, atan2, exp, pow, hypot };
