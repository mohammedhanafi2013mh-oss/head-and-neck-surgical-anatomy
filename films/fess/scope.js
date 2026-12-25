// The view through the endoscope for the FESS film: a right nasal cavity described by
// formulas (a distance field), so it can be opened step by step, and drawn wet and lit from
// the scope. It is a drawing, not a scan: the septum, turbinates, ostia, sinuses, ethmoid
// roof and anterior ethmoidal artery sit where they do in the app's model (same coordinates:
// x to the patient's left, y up, z forwards), and the thin parts the model has no mesh for
// (uncinate process, bulla, basal lamella, cells) are shaped between them.
window.FESS_SCOPE = (size = 900) => {
  const FRAG = `#version 300 es
precision highp float; precision highp int; out vec4 o;
uniform vec2 uRes; uniform vec3 uPos, uF, uR, uU; uniform float uFov, uT, uBlood, uLight;
uniform float uMed, uCut, uUnc, uMax, uAnt, uPost, uSph, uFro, uClean, uSup; // how far each step has gone, 0 to 1
uniform float uG[13]; // what is being named
uniform int uTool; uniform vec3 uTip, uTail; uniform float uOpen, uHeld;
float hash(vec3 p) { uvec3 q = uvec3(ivec3(p) + 4096) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = (q.x ^ q.y ^ q.z) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) / 4294967295.; }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.1 + 3.) * .28 + noise(p * 4.3 + 7.) * .17; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float ell(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / max(b, 1e-4); }
float rbox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float cap(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
float seg2(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float S(float a, float b, float x) { return smoothstep(a, b, x); }
float roofY(float z) { return z > -2.3 ? 1.97 + .3 * S(-.7, .9, z) - .07 * S(-.8, -2.2, z) - 1.15 * max(0., z - 1.3) : 2.4; }
const float LAM = -.32; // the lamina papyracea
float gCut; // distance to the nearest freshly cut surface
int gM;     // what was met
const int MUC = 0, UNC = 1, BUL = 2, BAS = 3, LAMI = 4, ROOF = 5, AEA = 6, OPT = 7, ICA = 8, MT = 9, IT = 10, SEP = 11, STEEL = 12, SPH = 13, NLD = 14, HELD = 15, MAXS = 16, SUP = 17;
void add(inout float d, float x, float k, int m) { if (x < d) gM = m; d = k > 0. ? smin(d, x, k) : min(d, x); }
// the optic nerve lies in the bone where the side wall curves into the roof: only a low ridge shows
float optic(vec3 p) { return smin(cap(p, vec3(-.2, 1.84, -2.4), vec3(-.03, 2.09, -3.2), .16), cap(p, vec3(-.03, 2.09, -3.2), vec3(.2, 2.13, -4.), .16), .05); }
float carotid(vec3 p) { return min(cap(p, vec3(-.02, .5, -3.76), vec3(-.02, 1.2, -3.68), .23), cap(p, vec3(-.02, 1.2, -3.68), vec3(.02, 1.66, -3.8), .21)); }
float artery(vec3 p) { vec3 a = vec3(LAM, 1.93, -.95), b = vec3(.68, 1.93, -.68); p.z += .03 * sin(p.x * 7.); p.y += .015 * sin(p.x * 9. + 1.); return cap(p, a, b, .026); }
float tool(vec3 p) {
  vec3 a = normalize(uTail - uTip), q = p - uTip; float h = dot(q, a), L = length(uTail - uTip); vec3 side = normalize(cross(a, vec3(.13, 1., .21))), up = cross(side, a); vec2 c = vec2(dot(q, side), dot(q, up));
  if (uTool == 1) { float s = max(length(c) - .032, max(.34 - h, h - L)); vec2 b = vec2(abs(c.x) - .008, c.y + .16 * pow(max(0., 1. - h / .4), 2.) - .02); return min(s, length(vec3(max(b.x, 0.), max(abs(b.y) - .035 * S(0., .3, h), 0.), max(max(-h, h - .4), 0.))) - .006); } // sickle knife
  if (uTool == 2) { float r = length(c), s = max(max(r - .066, -(r - .05)), max(-h, h - L)); s = min(s, max(length(vec3(c, h - .06)) - .066, h - .06)); s = max(s, -length((vec3(c.x, c.y - .07, h - .13)) * vec3(1., 1., .6)) + .062); float ang = atan(c.y, c.x) + uT * 40.; return min(s, max(r - .043 - .006 * sin(ang * 5. + h * 60.), max(.02 - h, h - .3))); } // shaver
  if (uTool == 3) { float s = max(length(c) - .045, max(.36 - h, h - L)), w = (.05 + .5 * uOpen) * clamp(1. - h / .38, 0., 1.) ; vec3 j = vec3(c.x, abs(c.y) - w * .38 - .022, h); float k = rbox(j - vec3(0., 0., .19), vec3(.05 * (.55 + .45 * S(0., .12, h)), .022, .19), .02); return min(s, max(k, -(length(vec3(j.x, (j.y + .03) * 1.4, h - .1)) - .045))); } // cup forceps
  if (uTool == 4) { float s = max(length(c) - .035, max(.1 - h, h - L)); vec3 r = vec3(c, h - .04); float t = length(vec2(length(vec2(r.x, r.z)) - .062, r.y)) - .016; return min(s, t); } // ring curette
  if (uTool == 5) { return min(max(length(c) - .03, max(-h, h - L)), length(q) - .055); } // ball probe
  if (uTool == 6) { float r = length(c); return max(max(r - .06, -(r - .042)), max(-h, h - L)); } // suction
  return 1e3;
}
float ethmoid(vec3 p, out float cut) {
  float ry = roofY(p.z), wob = .035 * (noise(p * 7.) - .5);
  float bulla = ell(p - vec3(.1, .5, -.32) + .05 * vec3(sin(p.y * 4.), sin(p.x * 5. + p.z * 3.), 0.), vec3(.42, .4, .46));
  float ant = rbox(p - vec3(.15, 1.45, -.5), vec3(.49, .62, .74), .16), agger = ell(p - vec3(-.02, 1.42, .56), vec3(.5, .52, .5)); vec3 pq = p - vec3(.17, 1.18, -1.84); pq.z += .22 * (pq.y + .5) * S(.9, -.9, pq.y) - .1 * sin(p.x * 3.4 + .6); float post = rbox(pq, vec3(.55, .92, .58), .3); post = smax(post, (p.z + 1.28 + .9 * max(0., .8 - p.y)) * .75, .1);
  float ea = smin(smin(bulla, ant, .22), agger, .3), e = min(ea, post);
  if (e > .25) { cut = 1.; return e; }
  int m = ea < post ? BUL : BAS;
  // the air cells inside
  float c = ell(p - vec3(.12, .54, -.3), vec3(.35, .36, .39));
  c = min(c, ell(p - vec3(.12, 1.34, -.62), vec3(.37, .42, .47))); c = min(c, ell(p - vec3(.16, 1.42, .12), vec3(.32, .36, .27))); c = min(c, ell(p - vec3(.12, 1.36, .66), vec3(.33, .37, .28)));
  c = min(c, ell(p - vec3(.36, .8, -1.62), vec3(.27, .36, .3))); c = min(c, ell(p - vec3(-.02, 1.28, -1.55), vec3(.27, .42, .29))); c = min(c, ell(p - vec3(.36, 1.42, -1.65), vec3(.24, .33, .33))); c = min(c, ell(p - vec3(.04, 1.3, -2.02), vec3(.33, .5, .22)));
  e = smax(e, -c, .02);
  // what has been opened: it spreads from where each step starts
  float rid = pow(1. - abs(noise(p * vec3(3.1, 3.1, 4.2) + 2.) * 2. - 1.), 3.); wob += rid * .04 * (1. - .75 * uClean); float top = ry - .12 + .1 * uClean;
  vec3 A0 = vec3(LAM - .1, -.4, -1.1), A1 = vec3(.8, top, .5), B0 = vec3(LAM - .1, .32, -2.24), B1 = vec3(.8, top, -.9);
  float oa = max(rbox(p - (A0 + A1) * .5, (A1 - A0) * .5, .13), length(p - vec3(.28, .42, .2)) - 2.0 * uAnt) + wob - .02;
  float ob = max(rbox(p - (B0 + B1) * .5, (B1 - B0) * .5, .1), length(p - vec3(.42, .45, -1.15)) - 1.9 * uPost) + wob - .02;
  float of_ = max(cap(p, vec3(.2, 1.3, .55), vec3(.28, 2.5, 1.02), .36), length(p - vec3(.25, 1.0, .35)) - 1.9 * uFro) + wob;
  float op = min(oa, ob); if (uFro > .001) op = min(op, of_);
  if (uAnt < .001) op = uPost < .001 ? (uFro < .001 ? 1. : of_) : ob;
  cut = max(-op, op); cut = op > .05 || op < -.05 ? 1. : cut;
  if (e < .3) gM = m; return smax(e, -op, .02);
}
float sphenoidHole(vec3 p) { vec2 h2 = mix(vec2(.9, 1.55), vec2(.66, 1.3), uSph); return max(length((p.xy - h2) / vec2(1., 1.2)) - mix(.075, .46, uSph) - .03 * noise(p * 8.) * uSph, abs(p.z + 2.35) - .32); }
float map(vec3 p) {
  gM = MUC; gCut = 1.; float d, x;
  float soft = .03 * sin(p.y * 3.1 + p.z * 1.7) + .02 * sin(p.z * 5. - p.y * 2.), ry = roofY(p.z);
  // the side wall, the roof, the face of the sphenoid
  float lx = LAM + .02 * sin(p.z * 4. + p.y * 3.) * S(.1, -.3, p.y) + (p.z > .9 ? .33 * S(.9, 2.6, p.z) : 0.);
  d = p.x - lx; gM = p.y > .02 && p.z < .45 ? LAMI : MUC;
  float duct = length(vec2(p.x - LAM + .02, (p.z - .82 - p.y * .12) * .55)) - .1; duct = max(duct, max(p.y - 1.0, -1.1 - p.y)); add(d, duct, .3, NLD);
  add(d, (ry - p.y) * .85, .1, ROOF);
  x = smax(p.z + 2.27, .12 + .1 * S(-2.3, -4.4, p.z) - p.y, .4); x = max(x, -1.); add(d, x, .2, SPH);
  // hollows behind the walls: maxillary, sphenoid and frontal sinuses, with their openings
  float mx = rbox(p - vec3(-1.62, -1.38, -.1), vec3(1.18, 1.27, 1.45), .45), mz = mix(-.5, -.82, uMax), my = mix(-.3, -.42, uMax);
  float hole = max(length((p.yz - vec2(my, mz)) / vec2(1., 1.45)) - mix(.075, .31, uMax) - .02 * noise(p * 9.) * uMax, max(p.x + .05, -.7 - p.x));
  x = min(mx, hole); if (x < .1 && p.x < -.36) gM = MAXS; if (uMax > .01) gCut = min(gCut, abs(hole)); d = smax(d, -x, .05);
  if (p.z < -1.9) {
    float sx = rbox(p - vec3(.62, 1.42, -3.12), vec3(.78, .86, .78), .42); sx = max(sx, p.x - 1.3 - .12 * sin(p.z * 2. + 1.)); sx = smax(sx, -carotid(p), .1); sx = smax(sx, -optic(p), .14);
    float so = sphenoidHole(p);
    x = min(sx, so); if (uSph > .01) gCut = min(gCut, abs(so)); if (x < .08 && p.z < -2.36) gM = carotid(p) < .06 ? ICA : optic(p) < .1 ? OPT : SPH; d = smax(d, -x, .04);
  }
  if (p.z > -.2 && p.y > 1.) {
    float fs = ell(p - vec3(.15, 3.65, 1.5), vec3(1.1, 1.35, .5)), ft = max(cap(p, vec3(.2, 1.3, .55), vec3(.28, 2.75, 1.12), mix(.05, .27, uFro)), 1. - p.y);
    d = smax(d, -min(fs, ft), .08);
  }
  // the ethmoid, and the artery crossing its roof
  float cut, e = ethmoid(p, cut); if (uSph > .01 && p.z < -1.8) { float so = sphenoidHole(p); e = smax(e, -so, .03); cut = min(cut, abs(so)); } if (e < d) { gCut = min(gCut, cut); } else gM = gM; int m0 = gM; if (e < d) gM = p.z < -1.12 ? BAS : BUL; else gM = p.x - lx < .03 && p.y > .02 && p.z < .45 && p.z > -2.27 && p.x < 0. ? LAMI : (abs(ry - p.y) < .06 && p.z > -2.27 && p.z < 1.2 ? ROOF : (m0 == BUL || m0 == BAS ? MUC : m0));
  { int k = gM; d = smin(d, e, .14 * (1. - max(uAnt, uPost))+.012); gM = k; }
  add(d, artery(p), .07, AEA); if (artery(p) < .012) gM = AEA;
  // the uncinate process: a thin sickle that hides the infundibulum
  if (uUnc < .999 && p.z > -1.4 && p.z < .9) {
    float back = .62 * pow(max(0., .35 - p.y), 1.5) + .25 * S(.5, 1.2, p.y); vec2 a = vec2(LAM - .02, .62 - back * .55), b = vec2(.1 + .1 * S(-.9, .2, p.y) - .12 * S(.6, 1.2, p.y), .1 - back);
    vec2 md = (a + b) * .5 + vec2(.06, .05); x = smin(seg2(p.xz, a, md), seg2(p.xz, md, b), .1) - .03 - .018 * noise(p * 5.); float low = mix(-1.0, 1.35, uUnc) + .07 * (noise(p * 8.) - .5); x = smax(x, max(low - p.y, p.y - 1.15), .04);
    float slit = max(length(vec2(p.x + .19, p.z - .53 + back * .6)) - .034, mix(1.1, -.8, uCut) - p.y); x = smax(x, -slit, .01); // the cut along its front edge
    if (x < .03) gCut = min(gCut, min(uUnc > .01 ? abs(low - p.y) : 1., uCut > .01 ? abs(slit) : 1.)); add(d, x, .09, UNC);
  }
  // the turbinates
  float s = clamp((1. - p.z) / 2.95, 0., 1.), ye = mix(.32, -.72, pow(s, .75)) , xs = .7 + .05 * sin(p.y * 2.4) + uMed * .17 * S(1.9, .2, p.y) * S(-2.2, -.4, p.z) + .02 * sin(p.z * 6.);
  float zf = 1.02 + .3 * (p.y - .32), sheet = max(max(abs(p.x - xs) - .065, ye - p.y), max(max(p.z - zf, -1.98 - p.z), p.z < -1.4 ? p.y - .78 : -1.));
  float q = p.z - clamp(p.z, -1.88, .86), bulb = length(vec3((p.x - xs + .035) * 1.05, (p.y - ye - .08) * .8, q)) - .15 - .06 * S(-.3, .8, p.z) - .025 * noise(p * 3.);
  x = smin(sheet, bulb, .16) ; add(d, x, .05, MT);
  if (p.z < -.9) { // the superior turbinate: it hides the sphenoid ostium until its lower part is trimmed
    float sx = .68 - .03 * sin(p.y * 5.), le = .98 - .1 * S(-1.4, -2.1, p.z), st = max(max(abs(p.x - sx) - .045, le + .07 - p.y), max(p.z + 1.42 + .25 * max(0., 1.25 - p.y), -2.12 - p.z)) - .02;
    st = smin(st, length(vec3(p.x - sx + .03, (p.y - le - .06) * .85, p.z - clamp(p.z, -2.0, -1.62))) - .1, .15);
    if (uSup > .001) { float cy = mix(.7, 1.74, uSup) + .35 * (1. - uSup) * (p.z + 1.5) + .03 * sin(p.z * 23.) + .02 * sin(p.z * 9. + p.x * 11.); st = smax(st, cy - p.y, .02); if (st < .04) gCut = min(gCut, abs(cy - p.y)); }
    add(d, st, .05, SUP); }
  // the basal lamella is the turbinate's own attachment: one curved sheet that leaves it, crosses to the
  // lamina papyracea and the skull base, and sweeps back below into its horizontal part
  if (p.z < -.6) {
    float bow = .07 * sin((p.x + .3) * 3.) + .05 * sin(p.y * 3.1 + .4); vec2 w = vec2(p.y, p.z + bow);
    float bl = smin(smin(seg2(w, vec2(2.4, -1.02), vec2(.62, -1.1)), seg2(w, vec2(.62, -1.1), vec2(.3, -1.42)), .12), seg2(w, vec2(.3, -1.42), vec2(.2, -2.02)), .12) - .05;
    bl = max(bl, max(p.x - xs, LAM - .1 - p.x));
    if (uPost > .001) { // opened low and medially, then up and sideways; the lower strut stays and holds the turbinate
      vec3 c0 = vec3(LAM + .03, .47, -1.75), c1 = vec3(xs - .13, ry - .1, -.7); float hb = max(rbox(p - (c0 + c1) * .5, (c1 - c0) * .5, .14), length(p - vec3(.46, .62, -1.12)) - 1.75 * uPost) + .02 * sin(p.x * 17. + 5. * p.y) * sin(p.y * 13. - p.x * 6.);
      bl = smax(bl, -hb, .025); if (bl < .04) gCut = min(gCut, abs(hb)); }
    add(d, bl, .13, BAS);
  }
  vec3 i0 = vec3(.17, -1.36, 1.05), i1 = vec3(.2, -1.5, -1.95); float it = cap(p * vec3(1.12, .92, 1.), i0 * vec3(1.12, .92, 1.), i1 * vec3(1.12, .92, 1.), .36 + .03 * sin(p.z * 2.6 + 1.) + .035 * (noise(p * 3.2) - .5));
  it = smin(it, rbox(p - vec3(-.12, -1.12, -.45), vec3(.25, .09, 1.45), .08), .2); add(d, it, .1, IT);
  // septum and floor
  float sep = 1.17 + .05 * sin(p.z * 1.3 + .6) + .03 * sin(p.y * 2.1) - .07 * exp(-pow((p.y + 1.9) * 3., 2.)) - p.x; if (p.z < -2.55 && p.y < .3) sep = max(sep, -(p.z + 2.62)); add(d, max(sep, -.4), .05, SEP);
  add(d, p.y + 2.72 - .05 * sin(p.x * 3.), .5, MUC); add(d, p.z + 4.55, .4, MUC);
  d += (soft * .25);
  if (uTool > 0) { x = tool(p); if (x < d) { d = x; gM = STEEL; } if (uHeld > .01) { x = length(p - uTip - normalize(uTail - uTip) * .04) - .1 * uHeld - .05 * noise(p * 14. - uTip * 14.) * uHeld; if (x < d) { d = x; gM = HELD; } } }
  return d;
}
vec3 normal(vec3 p, float e) { vec3 n = vec3(0.); for (int i = min(uTool, 0); i < 4; i++) { vec3 k = .5773 * (2. * vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) - 1.); n += k * map(p + k * e); } return normalize(n); } // a loop: the scene is written into the program once, not four times
void main() {
  vec2 uv = (gl_FragCoord.xy * 2. - uRes) / uRes.y; float r = length(uv); if (r > 1.) { o = vec4(0, 0, 0, 1); return; }
  float a = r * uFov * .5; vec3 rd = normalize(uF * cos(a) + (r > 1e-4 ? (uR * uv.x + uU * uv.y) / r : vec3(0.)) * sin(a));
  float t = .04, d = 0.; bool hit = false;
  for (int i = 0; i < 190; i++) { d = map(uPos + rd * t); if (d < .0011 * (1. + t)) { hit = true; break; } t += max(d * .68, .0014); if (t > 9.) break; }
  vec3 col = vec3(0.);
  if (hit) {
    vec3 p = uPos + rd * t; int m = gM; float cut = gCut; vec3 n = normal(p, .0035 + .0012 * t); float d0 = 0., ao = 1., sc = 1.; for (int i = min(uTool, 0); i < 5; i++) { float h = i == 0 ? .03 : .035 * float(i * i), q = map(p + n * h); if (i == 0) d0 = q - .03; else { ao -= (h - q) * sc * 1.6; sc *= .55; } } ao = clamp(ao, .12, 1.);
    vec3 L = normalize(uPos + uU * .1 - p), V = -rd; float dist = length(uPos - p), fall = uLight * 1.12 / (.3 + dist * dist * .34);
    float f1 = fbm(p * 5.), f2 = noise(p * 26.), f3 = noise(p * 60.);
    vec3 pink = mix(vec3(.72, .27, .235), vec3(.88, .49, .43), f1), base = pink;
    if (m == SEP) base = mix(pink, vec3(.9, .55, .47), .5); else if (m == MT || m == BAS || m == SUP) base = mix(pink, vec3(.93, .56, .49), .45); else if (m == IT) base = mix(pink, vec3(.74, .24, .22), .35);
    if (p.x < .1 && p.z < .5 && p.z > -2.25 && m != UNC && m != IT && m != AEA && m != STEEL && m != HELD) base = mix(base, mix(vec3(.9, .62, .34), vec3(.86, .47, .36), .3 + .4 * f1), S(-.05, .35, p.y) * S(-.2, -.3, p.x) * (.35 + .4 * max(uAnt, uPost))); if (m == ROOF) base = mix(vec3(.93, .8, .68), vec3(.86, .5, .44), .25 + .4 * f1);
    if (m == AEA) base = vec3(.78, .1, .08); float on = m == OPT ? S(.1, .0, optic(p)) : 1.; if (m == OPT) base = mix(mix(pink, vec3(.9, .66, .56), .5), vec3(.94, .74, .62), on * .75); if (m == ICA) base = vec3(.85, .42, .37); if (m == SPH) base = mix(pink, vec3(.9, .66, .56), .5); if (m == MAXS) base = mix(pink, vec3(.93, .7, .5), .5);
    float w0 = noise(p * 2.3 + 4.), vein = S(.016, .0, abs(noise(p * vec3(4.4, 3.2, 2.6) + 1.3 * vec3(noise(p * 5.), noise(p * 5. + 8.), noise(p * 5. + 3.))) - .5)) * S(.5, .66, w0); if (m != STEEL && m != AEA) base = mix(base, vec3(.55, .07, .08), .42 * clamp(vein, 0., 1.));
    base *= .9 + .2 * f2; float wet = .75;
    if (cut < .045 && m != STEEL && m != HELD && m != AEA) { float k = S(.045, .008, cut), rm = noise(p * 9. + 4.), ed = S(.03, .12, abs(d0)); vec3 raw = mix(vec3(.8, .36, .3), vec3(.88, .62, .5), S(.4, .8, f1 + .2 * f2)); raw = mix(raw, vec3(.55, .09, .08), S(.5, .85, .6 * rm + .4 * fbm(p * 14.)) * .62 * (1. - .6 * uClean)); raw = mix(raw, vec3(.93, .8, .67), S(.62, .85, noise(p * 17. + 9.)) * .3); raw = mix(raw, vec3(.58, .06, .05), ed * .8); base = mix(base, raw, k * .9); }
    float bl = uBlood * S(.6, .82, fbm(p * vec3(2.2, 1.1, 2.2) + 11.) + .16 * n.y) ; if (m != STEEL) { base = mix(base, vec3(.36, .012, .015), bl * .85); wet += bl * .5; }
    if (m == HELD) base = mix(vec3(.62, .13, .11), vec3(.88, .6, .5), f2);
    float bump = m == STEEL ? 0. : .5; vec3 g = vec3(noise(p * 34. + vec3(.1, 0, 0)), noise(p * 34. + vec3(0, 9.1, 0)), noise(p * 34. + vec3(0, 0, 5.1))) - .5, n2 = normalize(n + g * bump * .3 / (1. + dist * .8));
    
    float nl = max(dot(n2, L), 0.), wrap = clamp((dot(n, L) + .35) / 1.35, 0., 1.); vec3 H = normalize(L + V);
    float sp = pow(max(dot(n2, H), 0.), 110.) * 1.5 + pow(max(dot(n, H), 0.), 14.) * .06, fr = pow(1. - max(dot(n, V), 0.), 4.);
    if (m == STEEL) { vec3 rf = reflect(rd, n); col = (vec3(.17, .185, .2) * (.25 + .75 * nl) + vec3(.8) * pow(max(dot(n, H), 0.), 30.) + vec3(.3, .12, .1) * (.5 + .5 * rf.y) * .6 + vec3(.35) * S(.55, .95, sin(rf.x * 5. + rf.y * 3.)) * .35) * min(fall, 1.1); }
    else col = base * mix(vec3(nl), vec3(wrap, wrap * .72, wrap * .68), .45) * fall * mix(vec3(ao), vec3(1.), vec3(.22, .05, .04)) + vec3(1., .95, .9) * sp * wet * min(fall, 1.6) * ao + base * fr * .1 * fall;
    int id = m == UNC ? 1 : m == BUL ? 2 : m == BAS ? 3 : m == LAMI ? 4 : m == ROOF ? 5 : m == AEA ? 6 : m == OPT ? 7 : m == ICA ? 8 : m == MT ? 9 : m == IT ? 10 : m == SEP ? 11 : m == SUP ? 12 : m == NLD ? 0 : -1;
    if (m == NLD || m == MUC) { float q = (p.z - .84 - p.y * .12) / .15; col += uG[0] * vec3(1., .42, .08) * (.13 + .1 * nl) * exp(-q * q) * S(.1, -.1, p.x) * S(-1.2, -.8, p.y) * S(1.2, .8, p.y); }
    if (id > 0) { float gl = uG[id] * on; if (id == 6 || id == 7 || id == 8 || id == 4 || id == 5 || id == 0) col += gl * vec3(1., .42, .08) * (.1 + .17 * fr + .12 * nl) * (1. + .25 * sin(uT * 4.)); else col *= 1. + gl * vec3(.4, .38, .32) * (1. + .3 * sin(uT * 4.)); }
  }
  float lum = dot(col, vec3(.3, .55, .15)); col *= (1. + lum * .16) / (1. + lum * 1.05); col = mix(vec3(dot(col, vec3(.3, .55, .15))), col, 1.18); col = pow(clamp(col, 0., 1.), vec3(.5));
  col *= S(1.0, .93, r) * (1. - .28 * r * r); o = vec4(col, 1.);
}`;
  const c = document.createElement("canvas"); c.width = c.height = size; const gl = c.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true }); if (!gl) throw new Error("no webgl2");
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, "#version 300 es\nin vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }")); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const loc = gl.getAttribLocation(P, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}, u = (n) => (U[n] ??= gl.getUniformLocation(P, n)), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  let cam = null;
  function draw(s) { // s: { t, pos, look, up, fov, tool, tip, open, held, light, blood, steps: {...}, glow: { index: amount } }
    const F = nrm(sub(s.look, s.pos)), R = nrm(cross(F, s.up || [0, 1, 0])), Up = cross(R, F), fov = (s.fov || 85) * Math.PI / 180; cam = { pos: s.pos, F, R, Up, fov };
    gl.viewport(0, 0, size, size); gl.uniform2f(u("uRes"), size, size); gl.uniform3f(u("uPos"), ...s.pos); gl.uniform3f(u("uF"), ...F); gl.uniform3f(u("uR"), ...R); gl.uniform3f(u("uU"), ...Up);
    gl.uniform1f(u("uFov"), fov); gl.uniform1f(u("uT"), s.t || 0); gl.uniform1f(u("uBlood"), s.blood || 0); gl.uniform1f(u("uLight"), s.light || 1);
    for (const k of ["Med", "Cut", "Unc", "Max", "Ant", "Post", "Sph", "Fro", "Clean", "Sup"]) gl.uniform1f(u("u" + k), s.steps?.[k] || 0);
    const g = new Float32Array(13); for (const k in s.glow || {}) g[k] = s.glow[k]; gl.uniform1fv(u("uG[0]"), g);
    const from = s.from || [-0.3, -0.42], tail = s.pos.map((x, i) => x + R[i] * from[0] * 1.5 + Up[i] * from[1] * 1.5 + F[i] * 0.1); // the shaft passes beside the scope
    gl.uniform1i(u("uTool"), s.tool || 0); gl.uniform3f(u("uTip"), ...(s.tip || [0, 0, 0])); gl.uniform3f(u("uTail"), ...tail); gl.uniform1f(u("uOpen"), s.open || 0); gl.uniform1f(u("uHeld"), s.held || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); return c;
  }
  const project = (p) => { const q = sub(p, cam.pos), l = Math.hypot(...q), z = dot(q, cam.F) / l, a = Math.acos(Math.max(-1, Math.min(1, z))), x = dot(q, cam.R), y = dot(q, cam.Up), h = Math.hypot(x, y) || 1, r = a / (cam.fov / 2); return [x / h * r, y / h * r]; }; // -1 to 1 across the round picture, y up
  return { canvas: c, draw, project };
};
