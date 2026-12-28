// A pen for the graphics chip. It takes the calls of a canvas pen that the game
// uses and turns every shape into triangles, because a weak phone fills those
// many times faster than it paints paths. Nothing is drawn while a picture is
// being made: it is all collected, and flush sends it off in one go.
//
// What it leaves out: shadows, filters, patterns, radial fades, and every way of
// mixing but 'source-over' and 'lighter'. Paint those once on a canvas of their
// own and copy it with drawImage. A copied canvas is read once. After painting on
// it again, set canvas.fresh = true, and canvas.alone = true if that happens often. A clip has to be convex.
const TAU = Math.PI * 2;
const SHEET = 1024, SMALL = 440; // small pictures share one sheet, so they need no change of texture
const FLOATS = 5; // x, y, u, v and the colour in four bytes
const PLAIN = 0, ONCE = 1, WIND = 2, COVER = 3;
//  PLAIN: straight on. ONCE: a see-through shape that lies over itself, where every spot is painted only once.
//  WIND and COVER: any other shape, first counted and then filled where the count is not 0.

const VERTEX = 'attribute vec2 p;attribute vec2 q;attribute vec4 c;uniform vec2 s;varying mediump vec2 u;varying lowp vec4 v;void main(){u=q;v=c;gl_Position=vec4(p.x*s.x-1.,1.-p.y*s.y,0.,1.);}';
const PIXEL = 'uniform lowp sampler2D t;varying mediump vec2 u;varying lowp vec4 v;void main(){gl_FragColor=texture2D(t,u)*v;}';

// Colours as [red, green, blue, alpha], 0 to 1.
const known = new Map();
let probe = null;
export function colour(text) {
  let c = known.get(text);
  if (c) return c;
  const hex = /^#([0-9a-f]{3,8})$/i.exec(text)?.[1], n = hex?.length, parts = /^rgba?\(([^)]*)\)$/.exec(text)?.[1].split(/[\s,/]+/).filter(Boolean);
  if (n === 3 || n === 4) c = [...hex].map((d) => parseInt(d, 16) / 15);
  else if (n === 6 || n === 8) c = hex.match(/../g).map((d) => parseInt(d, 16) / 255);
  else if (parts?.length >= 3) c = parts.map((v, i) => parseFloat(v) / (v.endsWith('%') ? 100 : i < 3 ? 255 : 1));
  else { // a name: the browser knows them
    probe ??= document.createElement('canvas').getContext('2d');
    probe.fillStyle = '#000'; probe.fillStyle = text;
    c = colour(probe.fillStyle === text ? '#000' : probe.fillStyle);
  }
  if (c.length === 3) c.push(1);
  if (known.size > 3000) known.clear();
  known.set(text, c);
  return c;
}

class Fade {
  constructor(x0, y0, x1, y1) { Object.assign(this, { x0, y0, x1, y1, stops: [] }); }
  addColorStop(at, text) { this.stops.push([at, colour(text)]); this.stops.sort((a, b) => a[0] - b[0]); }
}

const STATE = ['fillStyle', 'strokeStyle', 'globalAlpha', 'globalCompositeOperation', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset', 'font', 'textAlign', 'letterSpacing', 'imageSmoothingQuality'];

export class Glass {
  // Returns a pen, or null where the chip cannot be used or would only be imitated by the processor.
  static on(canvas) {
    const gl = canvas.getContext('webgl', { alpha: false, depth: false, stencil: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    const name = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    if (!gl.getContextAttributes()?.stencil || (!window.anyGlass && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name))) {
      gl.getExtension('WEBGL_lose_context')?.loseContext(); // asking for a real chip only would leave the browser busy
      return null;
    }
    const pen = new Glass(canvas, gl);
    return pen.program ? pen : null;
  }

  constructor(canvas, gl) {
    this.canvas = canvas; this.gl = gl;
    Object.assign(this, { fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, lineDashOffset: 0, font: '10px sans-serif', textAlign: 'left', letterSpacing: '0px', imageSmoothingQuality: 'low' });
    this.a = this.d = 1; this.b = this.c = this.e = this.f = 0;
    this.dash = []; this.bounds = null; this.saved = [];
    this.pts = []; this.subs = []; // the path: points on the canvas, and for each part where it starts and whether it is closed
    this.room(1 << 15);
    this.count = 0; this.jobs = []; this.used = 0;
    this.words = new Map(); this.tint = LIT;
    this.start();
    canvas.flush = () => this.flush(); // before the canvas is copied
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.program = null; });
    canvas.addEventListener('webglcontextrestored', () => this.start());
  }

  room(many) {
    const old = this.floats;
    this.floats = new Float32Array(many * FLOATS); this.ints = new Uint32Array(this.floats.buffer); this.most = many;
    if (old) this.floats.set(old);
  }

  start() {
    const { gl } = this, make = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, PIXEL));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { this.program = null; return; }
    this.program = p;
    gl.useProgram(p);
    this.wide = gl.getUniformLocation(p, 's');
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    [['p', 2, gl.FLOAT, false, 0], ['q', 2, gl.FLOAT, false, 8], ['c', 4, gl.UNSIGNED_BYTE, true, 16]].forEach(([name, n, type, whole, from]) => {
      const at = gl.getAttribLocation(p, name);
      gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, type, whole, FLOATS * 4, from);
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.pictures = new WeakMap();
    this.sheet = this.texture(SHEET, SHEET);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(64).fill(255)); // the white that plain colours use
    this.shelf = { x: 6, y: 0, high: 6 };
  }
  texture(w, h, source) {
    const { gl } = this, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, gl.LINEAR);
    return t;
  }
  // Where a canvas lies on the chip: { t: its texture, x, y, w, h: its part of it, 0 to 1 }.
  picture(from) {
    const { gl } = this, w = from.width, h = from.height;
    let p = this.pictures.get(from);
    if (p && p.wide === w && p.high === h && !from.fresh) return p;
    if (p && p.wide === w && p.high === h) { // painted anew
      gl.bindTexture(gl.TEXTURE_2D, p.t);
      if (p.t === this.sheet) gl.texSubImage2D(gl.TEXTURE_2D, 0, p.left - 1, p.top - 1, gl.RGBA, gl.UNSIGNED_BYTE, framed(from));
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from);
      from.fresh = false;
      return p;
    }
    if (p && p.t !== this.sheet) gl.deleteTexture(p.t);
    const s = this.shelf;
    let left = 0, top = 0, t = null;
    if (!p && !from.alone && w <= SMALL && h <= SMALL) {
      if (s.x + w + 2 > SHEET) { s.y += s.high; s.x = s.high = 0; }
      if (s.y + h + 2 <= SHEET) { left = s.x + 1; top = s.y + 1; s.x += w + 2; s.high = Math.max(s.high, h + 2); t = this.sheet; }
    }
    if (t) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, left - 1, top - 1, gl.RGBA, gl.UNSIGNED_BYTE, framed(from)); } else t = this.texture(w, h, from);
    const W = t === this.sheet ? SHEET : w, H = t === this.sheet ? SHEET : h;
    p = { t, wide: w, high: h, left, top, x: left / W, y: top / H, w: w / W, h: h / H };
    this.pictures.set(from, p);
    from.fresh = false;
    return p;
  }

  // ---- where and how
  setTransform(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) { if (typeof a === 'object') ({ a, b, c, d, e, f } = a); this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f; }
  resetTransform() { this.setTransform(); }
  getTransform() { return { a: this.a, b: this.b, c: this.c, d: this.d, e: this.e, f: this.f }; }
  transform(a, b, c, d, e, f) { this.setTransform(this.a * a + this.c * b, this.b * a + this.d * b, this.a * c + this.c * d, this.b * c + this.d * d, this.a * e + this.c * f + this.e, this.b * e + this.d * f + this.f); }
  translate(x, y) { this.e += this.a * x + this.c * y; this.f += this.b * x + this.d * y; }
  scale(x, y) { this.a *= x; this.b *= x; this.c *= y; this.d *= y; }
  rotate(t) { const c = Math.cos(t), s = Math.sin(t); this.transform(c, s, -s, c, 0, 0); }
  save() { this.saved.push([STATE.map((n) => this[n]), this.getTransform(), this.dash, this.bounds]); }
  restore() { const s = this.saved.pop(); if (!s) return; STATE.forEach((n, i) => { this[n] = s[0][i]; }); this.setTransform(s[1]); this.dash = s[2]; this.bounds = s[3]; }
  setLineDash(list) { this.dash = list.length % 2 ? [...list, ...list] : list; }
  createLinearGradient(x0, y0, x1, y1) { return new Fade(x0, y0, x1, y1); }
  get size() { return Math.sqrt(Math.abs(this.a * this.d - this.b * this.c)); } // pixels in one unit

  // ---- the path
  beginPath() { this.pts.length = this.subs.length = 0; }
  put(x, y) { this.pts.push(this.a * x + this.c * y + this.e, this.b * x + this.d * y + this.f); }
  moveTo(x, y) { this.subs.push({ from: this.pts.length, closed: false }); this.put(x, y); }
  lineTo(x, y) { if (!this.subs.length || this.subs.at(-1).closed) return this.moveTo(x, y); this.put(x, y); }
  closePath() {
    const s = this.subs.at(-1);
    if (s) s.closed = true;
  }
  rect(x, y, w, h) { this.moveTo(x, y); this.put(x + w, y); this.put(x + w, y + h); this.put(x, y + h); this.closePath(); }
  arc(x, y, r, from, to, back = false) { this.ellipse(x, y, r, r, 0, from, to, back); }
  ellipse(x, y, rx, ry, turn, from, to, back = false) {
    let much = to - from;
    if (!back) much = much >= TAU ? TAU : ((much % TAU) + TAU) % TAU; else much = much <= -TAU ? -TAU : much > 0 && much >= TAU ? -TAU : -(((-much % TAU) + TAU) % TAU);
    if (Math.abs(to - from) >= TAU - 1e-3) much = back ? -TAU : TAU;
    const whole = Math.abs(much) >= TAU - 1e-6, n = Math.max(2, Math.ceil(Math.abs(much) * round(Math.max(rx, ry) * this.size)));
    const ct = Math.cos(turn), st = Math.sin(turn);
    for (let i = 0; i <= n - (whole ? 1 : 0); i++) {
      const t = from + (much * i) / n, u = Math.cos(t) * rx, v = Math.sin(t) * ry, px = x + u * ct - v * st, py = y + u * st + v * ct;
      this.lineTo(px, py);
    }
    if (whole) this.closePath();
  }
  quadraticCurveTo(cx, cy, x, y) {
    if (!this.subs.length) this.moveTo(cx, cy);
    const n = this.pts.length, { a, b, c, d, e, f } = this, x0 = this.pts[n - 2], y0 = this.pts[n - 1];
    const x1 = a * cx + c * cy + e, y1 = b * cx + d * cy + f, x2 = a * x + c * y + e, y2 = b * x + d * y + f;
    const many = Math.max(2, Math.min(24, Math.ceil(Math.sqrt(Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2)))));
    for (let i = 1; i <= many; i++) { const t = i / many, s = 1 - t; this.pts.push(s * s * x0 + 2 * s * t * x1 + t * t * x2, s * s * y0 + 2 * s * t * y1 + t * t * y2); }
  }
  clip() { // cuts everything drawn after it to the first part of the path
    const s = this.subs[0];
    if (s) this.bounds = this.pts.slice(s.from, this.subs[1]?.from ?? this.pts.length);
  }

  // ---- triangles
  job(kind, t = this.sheet) {
    const last = this.jobs[this.used - 1];
    if (last && last.kind === kind && last.t === t && kind === PLAIN) return;
    const j = (this.jobs[this.used] ??= {});
    this.used++;
    j.kind = kind; j.t = t; j.from = this.count;
  }
  corner(x, y, u, v, c) {
    if (this.count >= this.most) this.room(this.most * 2);
    const i = this.count++ * FLOATS, f = this.floats;
    f[i] = x; f[i + 1] = y; f[i + 2] = u; f[i + 3] = v; this.ints[i + 4] = c;
  }
  // A colour in four bytes, already times its alpha. With 'lighter' nothing behind it is covered.
  pack(c, alpha) {
    const a = Math.max(0, Math.min(1, c[3] * alpha)) * 255;
    return ((this.globalCompositeOperation === 'lighter' ? 0 : Math.round(a)) << 24 | Math.round(c[2] * a) << 16 | Math.round(c[1] * a) << 8 | Math.round(c[0] * a)) >>> 0;
  }
  // Gets ready to fill with a style. Returns false if nothing would be seen.
  ink(style, much = 1) {
    const alpha = this.globalAlpha * much;
    if (!(alpha > 0.002)) return false;
    if (style instanceof Fade) {
      const { a, b, c, d, e, f } = this, x0 = a * style.x0 + c * style.y0 + e, y0 = b * style.x0 + d * style.y0 + f, dx = a * style.x1 + c * style.y1 + e - x0, dy = b * style.x1 + d * style.y1 + f - y0, l = dx * dx + dy * dy;
      if (!l || !style.stops.length) return false;
      this.fade = { x: x0, y: y0, dx: dx / l, dy: dy / l, stops: style.stops.map(([at, col]) => [at, [col[0] * col[3] * alpha, col[1] * col[3] * alpha, col[2] * col[3] * alpha, col[3] * alpha]]) };
      this.solid = false;
      return true;
    }
    const col = colour(style);
    if (!(col[3] > 0)) return false;
    this.fade = null; this.flat = this.pack(col, alpha); this.solid = col[3] * alpha > 0.997 && this.globalCompositeOperation !== 'lighter';
    return true;
  }
  tri(x0, y0, x1, y1, x2, y2) {
    if (this.bounds || this.fade) return this.cut([x0, y0, x1, y1, x2, y2]);
    if (this.count + 3 > this.most) this.room(this.most * 2);
    const c = this.flat, f = this.floats, n = this.ints;
    let i = this.count * FLOATS;
    f[i] = x0; f[i + 1] = y0; f[i + 2] = f[i + 3] = WHITE; n[i + 4] = c; i += FLOATS;
    f[i] = x1; f[i + 1] = y1; f[i + 2] = f[i + 3] = WHITE; n[i + 4] = c; i += FLOATS;
    f[i] = x2; f[i + 1] = y2; f[i + 2] = f[i + 3] = WHITE; n[i + 4] = c;
    this.count += 3;
  }
  // The slow way: a piece inside the clip, and split where a fade changes, so its colours are right in between.
  cut(poly) {
    if (this.bounds) poly = within(poly, this.bounds);
    if (poly.length < 6) return;
    const f = this.fade;
    if (!f) { for (let i = 2; i < poly.length - 2; i += 2) for (const n of [0, i, i + 2]) this.corner(poly[n], poly[n + 1], WHITE, WHITE, this.flat); return; }
    const t = (p, i) => (p[i] - f.x) * f.dx + (p[i + 1] - f.y) * f.dy, { stops } = f;
    for (let s = 0; s <= stops.length; s++) {
      const low = s ? stops[s - 1][0] : -Infinity, high = s < stops.length ? stops[s][0] : Infinity;
      if (high <= low) continue;
      let p = poly;
      if (low > -Infinity) p = beyond(p, (i) => t(p, i) - low);
      if (high < Infinity) { const q = p; p = beyond(q, (i) => high - t(q, i)); }
      if (p.length < 6) continue;
      const one = stops[Math.max(0, s - 1)][1], two = stops[Math.min(stops.length - 1, s)][1], span = high - low;
      const shade = (i) => { const m = Number.isFinite(span) ? Math.max(0, Math.min(1, (t(p, i) - low) / span)) : 0; return this.mixed(one, two, s ? m : 1); };
      for (let i = 2; i < p.length - 2; i += 2) for (const n of [0, i, i + 2]) this.corner(p[n], p[n + 1], WHITE, WHITE, shade(n));
    }
  }
  mixed(a, b, t) {
    const v = (i) => Math.round(Math.max(0, Math.min(1, a[i] + (b[i] - a[i]) * t)) * 255);
    return ((this.globalCompositeOperation === 'lighter' ? 0 : v(3)) << 24 | v(2) << 16 | v(1) << 8 | v(0)) >>> 0;
  }

  // ---- filling
  fillRect(x, y, w, h) {
    if (!w || !h || !this.ink(this.fillStyle)) return;
    this.job(PLAIN);
    const { a, b, c, d, e, f } = this, x0 = a * x + c * y + e, y0 = b * x + d * y + f, x1 = x0 + a * w, y1 = y0 + b * w, x2 = x1 + c * h, y2 = y1 + d * h, x3 = x0 + c * h, y3 = y0 + d * h;
    this.tri(x0, y0, x1, y1, x2, y2); this.tri(x0, y0, x2, y2, x3, y3);
  }
  fill() {
    if (!this.subs.length || !this.ink(this.fillStyle)) return;
    const { pts, subs } = this, parts = [];
    let simple = true;
    for (let i = 0; i < subs.length; i++) {
      const from = subs[i].from, to = subs[i + 1]?.from ?? pts.length;
      if (to - from < 6) continue;
      const p = outline(pts, from, to);
      if (!p.kind) simple = false;
      parts.push(p);
    }
    if (!parts.length) return;
    let kind = PLAIN;
    if (simple && parts.length > 1) { // do they lie over each other?
      const over = parts.length > 40 || parts.some((p, i) => { for (let j = 0; j < i; j++) { const q = parts[j]; if (p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1) return true; } return false; });
      if (over) {
        if (parts.some((p) => p.area > 0 !== parts[0].area > 0)) simple = false; // one may be a hole in the other
        else if (!this.solid) kind = ONCE;
      }
    }
    if (simple) {
      this.job(kind);
      for (const p of parts) if (p.kind === 1) fan(pts, p.from, p.to, this); else sweep(pts, p.from, p.to, p.left, p.right, this);
      return;
    }
    this.job(WIND);
    const box = [Infinity, Infinity, -Infinity, -Infinity], { fade, bounds } = this;
    this.fade = this.bounds = null; this.flat = 0;
    for (const p of parts) { fan(pts, p.from, p.to, this); box[0] = Math.min(box[0], p.x0); box[1] = Math.min(box[1], p.y0); box[2] = Math.max(box[2], p.x1); box[3] = Math.max(box[3], p.y1); }
    this.bounds = bounds; this.fade = fade;
    this.ink(this.fillStyle);
    this.job(COVER);
    this.tri(box[0], box[1], box[2], box[1], box[2], box[3]); this.tri(box[0], box[1], box[2], box[3], box[0], box[3]);
  }

  // ---- lines
  stroke() {
    const wide = this.lineWidth * this.size;
    if (!this.subs.length || !(wide > 0) || !this.ink(this.strokeStyle, Math.min(1, wide))) return; // thinner than a pixel: fainter
    const half = Math.max(1, wide) / 2, { pts, subs } = this;
    this.job(this.solid || (subs.length === 1 && !this.bends(half)) ? PLAIN : ONCE);
    for (let i = 0; i < subs.length; i++) {
      const p = tidy(pts, subs[i].from, subs[i + 1]?.from ?? pts.length, subs[i].closed);
      if (this.dash.length) for (const q of dashes(p, subs[i].closed, this.dash, this.lineDashOffset, this.size)) this.line(q, false, half);
      else this.line(p, subs[i].closed && p.length > 4, half);
    }
  }
  bends(half) { // whether a line turns so sharply that it lies over itself
    if (this.dash.length) return false;
    const { pts } = this;
    for (let i = 2; i < pts.length - 2; i += 2) {
      const ax = pts[i] - pts[i - 2], ay = pts[i + 1] - pts[i - 1], bx = pts[i + 2] - pts[i], by = pts[i + 3] - pts[i + 1];
      if ((ax * bx + ay * by) < 0.8 * Math.sqrt((ax * ax + ay * ay) * (bx * bx + by * by))) return true;
    }
    return half > 1 && (this.lineCap === 'round' || this.subs[0].closed);
  }
  line(p, closed, half) {
    const n = p.length / 2;
    if (n < 2) { if (n && this.lineCap === 'round') this.dot(p[0], p[1], half, 0, TAU); return; }
    const segs = closed ? n : n - 1;
    if (ways.length < segs * 2) ways = new Float64Array(segs * 4);
    for (let i = 0; i < segs; i++) { // which way each piece goes
      const a = i * 2, b = i + 1 === n ? 0 : a + 2, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      ways[a] = dx / l; ways[a + 1] = dy / l;
    }
    const small = half < 1.6, reach = this.lineCap === 'square' ? half : this.lineCap === 'round' && small ? half * 0.8 : 0;
    // The two corners where a piece begins, one on each side of the line.
    let ux = ways[0], uy = ways[1], x = p[0] - (closed ? 0 : ux * reach), y = p[1] - (closed ? 0 : uy * reach), ox = -uy * half, oy = ux * half;
    if (closed) { const vx = ways[segs * 2 - 2], vy = ways[segs * 2 - 1], cos = ux * vx + uy * vy; if (cos >= GENTLE) { const k = half / (1 + cos); ox = -(uy + vy) * k; oy = (ux + vx) * k; } }
    let ax = x + ox, ay = y + oy, bx = x - ox, by = y - oy;
    for (let i = 0; i < segs; i++) {
      const last = !closed && i === segs - 1, j = (i + 1 === n ? 0 : i + 1) * 2, m = (i + 1 === segs ? 0 : i + 1) * 2;
      ux = ways[i * 2]; uy = ways[i * 2 + 1]; x = p[j]; y = p[j + 1];
      const vx = ways[m], vy = ways[m + 1], cos = last ? 0 : ux * vx + uy * vy, gentle = cos >= GENTLE;
      if (last) { x += ux * reach; y += uy * reach; }
      // Where two pieces meet gently they share their corners. At a sharp turn each ends by itself and the gap is filled.
      if (gentle) { const k = half / (1 + cos); ox = -(uy + vy) * k; oy = (ux + vx) * k; } else { ox = -uy * half; oy = ux * half; }
      const cx = x + ox, cy = y + oy, dx = x - ox, dy = y - oy;
      this.tri(ax, ay, cx, cy, dx, dy); this.tri(ax, ay, dx, dy, bx, by);
      if (gentle || last) { ax = cx; ay = cy; bx = dx; by = dy; } else {
        this.turn(x, y, ux, uy, vx, vy, half, small);
        ax = x - vy * half; ay = y + vx * half; bx = x + vy * half; by = y - vx * half;
      }
    }
    if (!closed && this.lineCap === 'round' && !small) {
      const a = Math.atan2(ways[1], ways[0]), b = Math.atan2(uy, ux);
      this.dot(p[0], p[1], half, a + Math.PI / 2, a + Math.PI * 1.5); this.dot(p[n * 2 - 2], p[n * 2 - 1], half, b - Math.PI / 2, b + Math.PI / 2);
    }
  }
  turn(x, y, ux, uy, vx, vy, half, small) { // fills the outer side of a corner
    const side = ux * vy - uy * vx > 0 ? -1 : 1, ax = x - uy * half * side, ay = y + ux * half * side, bx = x - vy * half * side, by = y + vx * half * side, cos = ux * vx + uy * vy;
    if (this.lineJoin === 'round' && !small) {
      const a = Math.atan2(ay - y, ax - x); let much = Math.atan2(by - y, bx - x) - a;
      if (much > Math.PI) much -= TAU; if (much < -Math.PI) much += TAU;
      return this.dot(x, y, half, a, a + much);
    }
    this.tri(x, y, ax, ay, bx, by);
    if (this.lineJoin !== 'miter' || cos < -0.98) return;
    const long = Math.sqrt(2 / (1 + cos)); // how far the point sticks out, in halves of the width
    if (long > this.miterLimit) return;
    const mx = ax + bx - 2 * x, my = ay + by - 2 * y, l = Math.hypot(mx, my) || 1;
    this.tri(ax, ay, x + (mx / l) * half * long, y + (my / l) * half * long, bx, by);
  }
  dot(x, y, r, from, to) {
    const n = Math.max(2, Math.ceil(Math.abs(to - from) * round(r)));
    let ox = x + Math.cos(from) * r, oy = y + Math.sin(from) * r;
    for (let i = 1; i <= n; i++) { const t = from + ((to - from) * i) / n, px = x + Math.cos(t) * r, py = y + Math.sin(t) * r; this.tri(x, y, ox, oy, px, py); ox = px; oy = py; }
  }

  // ---- pictures and words
  // The same for a white picture, in a colour: one picture for every colour there is.
  tinted(from, color, ...n) { this.tint = colour(color); this.drawImage(from, ...n); this.tint = LIT; }
  drawImage(from, ...n) {
    if (!from.width || !from.height || !(this.globalAlpha > 0.002)) return;
    let sx = 0, sy = 0, sw = from.width, sh = from.height, [x, y, w = sw, h = sh] = n;
    if (n.length === 8) [sx, sy, sw, sh, x, y, w, h] = n;
    const p = this.picture(from), { a, b, c, d, e, f } = this, col = this.pack(this.tint, this.globalAlpha);
    this.job(PLAIN, p.t);
    const u0 = p.x + (sx / p.wide) * p.w, v0 = p.y + (sy / p.high) * p.h, u1 = u0 + (sw / p.wide) * p.w, v1 = v0 + (sh / p.high) * p.h;
    const x0 = a * x + c * y + e, y0 = b * x + d * y + f, x1 = x0 + a * w, y1 = y0 + b * w, x3 = x0 + c * h, y3 = y0 + d * h, x2 = x1 + c * h, y2 = y1 + d * h;
    if (this.bounds) {
      const q = within([x0, y0, x1, y1, x2, y2, x3, y3], this.bounds), k = (a * d - b * c) * w * h;
      const put = (i) => { const px = q[i] - x0, py = q[i + 1] - y0, s = ((px * d - py * c) * h) / k, t = ((py * a - px * b) * w) / k; this.corner(q[i], q[i + 1], u0 + (u1 - u0) * s, v0 + (v1 - v0) * t, col); };
      for (let i = 2; i < q.length - 2; i += 2) { put(0); put(i); put(i + 2); }
      return;
    }
    this.corner(x0, y0, u0, v0, col); this.corner(x1, y1, u1, v0, col); this.corner(x2, y2, u1, v1, col);
    this.corner(x0, y0, u0, v0, col); this.corner(x2, y2, u1, v1, col); this.corner(x3, y3, u0, v1, col);
  }
  fillText(text, x, y) { // seldom: words have a layer of their own
    const key = [text, this.font, this.fillStyle, this.letterSpacing, this.size.toFixed(2)].join('|');
    let t = this.words.get(key);
    if (!t) {
      const size = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? 16), k = this.size, c = document.createElement('canvas'), g = c.getContext('2d');
      g.font = this.font; g.letterSpacing = this.letterSpacing;
      const wide = g.measureText(text).width;
      c.width = Math.ceil((wide + size) * k) + 2; c.height = Math.ceil(size * 1.6 * k) + 2;
      g.scale(k, k); g.font = this.font; g.letterSpacing = this.letterSpacing; g.fillStyle = this.fillStyle; g.fillText(text, size / 2, size * 1.15);
      t = { c, wide, size, k };
      if (this.words.size > 60) this.words.clear();
      this.words.set(key, t);
    }
    const left = this.textAlign === 'center' ? t.wide / 2 : this.textAlign === 'right' || this.textAlign === 'end' ? t.wide : 0;
    this.drawImage(t.c, x - left - t.size / 2, y - t.size * 1.15, t.c.width / t.k, t.c.height / t.k);
  }

  // ---- and off it goes
  flush() {
    const { gl, count, used, jobs } = this;
    this.count = this.used = 0;
    if (!this.program || !used) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.wide, 2 / this.canvas.width, 2 / this.canvas.height);
    gl.bufferData(gl.ARRAY_BUFFER, this.floats.subarray(0, count * FLOATS), gl.STREAM_DRAW); // a new one each time: the chip may still be busy with the last
    gl.stencilMask(255); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    let t = null, was = -1, mark = 0;
    for (let i = 0; i < used; i++) {
      const j = jobs[i], many = (i + 1 < used ? jobs[i + 1].from : count) - j.from;
      if (j.t !== t) gl.bindTexture(gl.TEXTURE_2D, t = j.t);
      if (j.kind !== was) {
        if (j.kind === PLAIN) gl.disable(gl.STENCIL_TEST); else gl.enable(gl.STENCIL_TEST);
        gl.colorMask(j.kind !== WIND, j.kind !== WIND, j.kind !== WIND, j.kind !== WIND);
        gl.stencilMask(j.kind === ONCE ? 0xf0 : 0x0f);
        if (j.kind === WIND) { gl.stencilFunc(gl.ALWAYS, 0, 0x0f); gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP); }
        if (j.kind === COVER) { gl.stencilFunc(gl.NOTEQUAL, 0, 0x0f); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO); }
        if (j.kind === ONCE) gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        was = j.kind;
      }
      if (j.kind === ONCE) { // each has a mark of its own
        if (++mark > 15) { mark = 1; gl.clear(gl.STENCIL_BUFFER_BIT); }
        gl.stencilFunc(gl.NOTEQUAL, mark << 4, 0xf0);
      }
      if (many) gl.drawArrays(gl.TRIANGLES, j.from, many);
    }
    gl.colorMask(true, true, true, true);
  }
}
const round = (r) => Math.max(1.3, 0.5 / Math.acos(1 - Math.min(0.5, 0.15 / r))); // straight pieces for each radian, so none is 0.15 pixels off
const GENTLE = 0.8; // the cosine of the sharpest turn that is still smooth
let ways = new Float64Array(256);
const WHITE = 2 / SHEET, LIT = [1, 1, 1, 1];

// A picture with its edge once more around it, so its neighbours on the sheet never shine through.
let frame = null;
function framed(from) {
  frame ??= document.createElement('canvas');
  const { width: w, height: h } = from, g = ((frame.width = w + 2), (frame.height = h + 2), frame.getContext('2d'));
  for (const [sx, x, wide] of [[0, 0, 1], [0, 1, w], [w - 1, w + 1, 1]]) for (const [sy, y, high] of [[0, 0, 1], [0, 1, h], [h - 1, h + 1, 1]]) g.drawImage(from, sx, sy, wide, high, x, y, wide, high);
  return frame;
}

// What a part of a path is: kind 1: bulges nowhere inward. 2: goes once to the right and once back. 0: neither.
function outline(p, from, to) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, left = from, right = from, area = 0, plus = false, minus = false, flips = 0, wasUp = 0;
  const n = to - from;
  for (let i = from; i < to; i += 2) {
    const x = p[i], y = p[i + 1], j = from + ((i - from + 2) % n), k = from + ((i - from + 4) % n);
    if (x < x0) { x0 = x; left = i; } if (x > x1) { x1 = x; right = i; }
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    area += x * p[j + 1] - p[j] * y;
    const ax = p[j] - x, turn = ax * (p[k + 1] - p[j + 1]) - (p[j + 1] - y) * (p[k] - p[j]);
    if (turn > 1e-3) plus = true; else if (turn < -1e-3) minus = true;
    const way = Math.abs(ax) < 1e-4 ? 0 : Math.sign(ax);
    if (way && wasUp && way !== wasUp) flips++;
    if (way) wasUp = way;
  }
  // The last step meets the first again, so an even number of turns is counted one short at most.
  return { from, to, x0, y0, x1, y1, area, left, right, kind: !(plus && minus) && flips <= 2 ? 1 : flips <= 2 && onward(p, from, to, left, right) ? 2 : 0 };
}
function onward(p, from, to, left, right) { // from its left end both ways lead only to the right
  const n = to - from;
  for (let i = left; i !== right;) { const j = from + ((i - from + 2) % n); if (p[j] < p[i] - 1e-3) return false; i = j; }
  for (let i = left; i !== right;) { const j = from + ((i - from - 2 + n) % n); if (p[j] < p[i] - 1e-3) return false; i = j; }
  return true;
}
function fan(p, from, to, pen) { for (let i = from + 2; i < to - 2; i += 2) pen.tri(p[from], p[from + 1], p[i], p[i + 1], p[i + 2], p[i + 3]); }
// Fills between the two ways from left to right, a strip at a time.
function sweep(p, from, to, left, right, pen) {
  const n = to - from, one = (i) => from + ((i - from + 2) % n), two = (i) => from + ((i - from - 2 + n) % n);
  let a = left, b = left, x = p[left], ya = p[left + 1], yb = ya;
  while (a !== right || b !== right) {
    const na = a === right ? a : one(a), nb = b === right ? b : two(b);
    const step = a !== right && (b === right || p[na] <= p[nb]), to_ = step ? p[na] : p[nb];
    let za, zb;
    if (step) { za = p[na + 1]; zb = b === right ? yb : between(p, b, nb, to_, yb); } else { zb = p[nb + 1]; za = a === right ? ya : between(p, a, na, to_, ya); }
    if (to_ - x > 1e-4) {
      if (Math.abs(ya - yb) > 1e-3) pen.tri(x, ya, to_, za, x, yb);
      if (Math.abs(za - zb) > 1e-3) pen.tri(x, yb, to_, za, to_, zb);
    }
    x = to_; ya = za; yb = zb;
    if (step) a = na; else b = nb;
  }
}
const between = (p, i, j, x, was) => { const d = p[j] - p[i]; return d > 1e-4 ? p[i + 1] + ((p[j + 1] - p[i + 1]) * (x - p[i])) / d : was; };
// The part of a shape where far(i) is not below 0. far takes the place of a corner in the list.
function beyond(p, far) {
  const out = [], n = p.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n, a = far(i), b = far(j);
    if (a >= 0) out.push(p[i], p[i + 1]);
    if (a >= 0 !== b >= 0) { const t = a / (a - b); out.push(p[i] + (p[j] - p[i]) * t, p[i + 1] + (p[j + 1] - p[i + 1]) * t); }
  }
  return out;
}
function within(p, bounds) {
  let area = 0;
  const n = bounds.length;
  for (let i = 0; i < n; i += 2) area += bounds[i] * bounds[(i + 3) % n] - bounds[(i + 2) % n] * bounds[i + 1];
  for (let i = 0; i < n && p.length >= 6; i += 2) {
    const x = bounds[i], y = bounds[i + 1], dx = (bounds[(i + 2) % n] - x) * Math.sign(area), dy = (bounds[(i + 3) % n] - y) * Math.sign(area), q = p;
    p = beyond(q, (k) => dx * (q[k + 1] - y) - dy * (q[k] - x));
  }
  return p;
}
function tidy(p, from, to, closed) { // without points on top of each other
  const out = [];
  for (let i = from; i < to; i += 2) if (!out.length || Math.abs(p[i] - out.at(-2)) + Math.abs(p[i + 1] - out.at(-1)) > 0.01) out.push(p[i], p[i + 1]);
  if (closed && out.length > 4 && Math.abs(out[0] - out.at(-2)) + Math.abs(out[1] - out.at(-1)) <= 0.01) out.length -= 2;
  return out;
}
function dashes(p, closed, list, offset, size) {
  const out = [], sum = list.reduce((a, b) => a + b, 0) * size;
  if (!(sum > 0)) return [p];
  let at = (((offset * size) % sum) + sum) % sum, i = 0;
  while (at >= list[i] * size) { at -= list[i] * size; i = (i + 1) % list.length; }
  let left = list[i] * size - at, on = i % 2 === 0, now = on ? [p[0], p[1]] : null;
  const n = p.length;
  for (let k = 0; k < (closed ? n : n - 2); k += 2) {
    let x = p[k], y = p[k + 1];
    const x1 = p[(k + 2) % n], y1 = p[(k + 3) % n];
    let l = Math.hypot(x1 - x, y1 - y);
    while (l > left) {
      const t = left / l;
      x += (x1 - x) * t; y += (y1 - y) * t; l -= left;
      if (on) { now.push(x, y); out.push(now); now = null; } else now = [x, y];
      on = !on; i = (i + 1) % list.length; left = Math.max(1e-3, list[i] * size);
    }
    left -= l;
    if (on) now.push(x1, y1);
  }
  if (now?.length > 2) out.push(now);
  return out;
}
