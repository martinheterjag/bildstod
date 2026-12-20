"use strict";

// Minimal QR code generator: byte mode, error correction level M, versions 1–10 (up to 213 bytes).
// qrSvg(text) returns an SVG string. Follows ISO/IEC 18004.
const qrSvg = (() => {
  // [ec codewords per block, blocks in group 1, data codewords per block in group 1, blocks in group 2 (one more each)]
  const BLOCKS = [null,
    [10, 1, 16, 0], [16, 1, 28, 0], [26, 1, 44, 0], [18, 2, 32, 0], [24, 2, 43, 0],
    [16, 4, 27, 0], [18, 4, 31, 0], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  // GF(256) with the polynomial x^8 + x^4 + x^3 + x^2 + 1.
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  function rsRemainder(data, n) {
    let gen = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(gen.length + 1).fill(0);
      gen.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= mul(g, EXP[i]); });
      gen = next;
    }
    const rem = new Array(n).fill(0);
    for (const d of data) {
      const f = d ^ rem.shift();
      rem.push(0);
      for (let j = 0; j < n; j++) rem[j] ^= mul(gen[j + 1], f);
    }
    return rem;
  }

  function codewords(bytes, v) {
    const [ec, b1, d1, b2] = BLOCKS[v];
    const capacity = b1 * d1 + b2 * (d1 + 1);
    const bits = [];
    const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(0b0100, 4);
    put(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach(x => put(x, 8));
    put(0, Math.min(4, capacity * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, x) => a * 2 + x, 0));
    for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);

    const blocks = [];
    for (let i = 0, pos = 0; i < b1 + b2; i++) {
      const len = d1 + (i < b1 ? 0 : 1);
      const d = data.slice(pos, pos + len);
      pos += len;
      blocks.push({ d, e: rsRemainder(d, ec) });
    }
    const out = [];
    for (let i = 0; i <= d1; i++) blocks.forEach(b => i < b.d.length && out.push(b.d[i]));
    for (let i = 0; i < ec; i++) blocks.forEach(b => out.push(b.e[i]));
    return out;
  }

  const MASKS = [
    (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  // Remainder of val * 2^(degree of poly) divided by poly, appended to val.
  function bch(val, poly) {
    const deg = Math.floor(Math.log2(poly));
    let r = val << deg;
    while (r && Math.floor(Math.log2(r)) >= deg) r ^= poly << (Math.floor(Math.log2(r)) - deg);
    return (val << deg) | r;
  }

  function build(v, words, mask) {
    const size = v * 4 + 17;
    const m = Array.from({ length: size }, () => new Array(size).fill(false));
    const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (r, c, on) => { m[r][c] = on; fixed[r][c] = true; };

    for (const [r0, c0] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(rr, cc, ring !== 2 && ring !== 4);
      }
    }
    for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const al = ALIGN[v];
    const last = al.length - 1;
    al.forEach((r, i) => al.forEach((c, j) => {
      // The three corners overlap the finder patterns; the ones on the timing lines are still drawn.
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      }
    }));
    set(size - 8, 8, true);

    const format = bch((0b00 << 3) | mask, 0x537) ^ 0x5412;
    const fbit = i => ((format >>> i) & 1) === 1;
    for (let i = 0; i < 15; i++) {
      // Around the top-left finder.
      if (i < 6) set(i, 8, fbit(i)); else if (i < 8) set(i + 1, 8, fbit(i)); else set(8, 14 - i + (i === 8 ? 1 : 0), fbit(i));
      // Split between the other two finders.
      if (i < 8) set(8, size - 1 - i, fbit(i)); else set(size - 15 + i, 8, fbit(i));
    }
    if (v >= 7) {
      const info = bch(v, 0x1f25);
      for (let i = 0; i < 18; i++) {
        const on = ((info >>> i) & 1) === 1, a = Math.floor(i / 3), b = size - 11 + (i % 3);
        set(a, b, on);
        set(b, a, on);
      }
    }

    let bit = 0;
    const total = words.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const up = ((size - 1 - right) >> 1) % 2 === 0;
      for (let k = 0; k < size; k++) {
        const r = up ? size - 1 - k : k;
        for (const c of [right, right - 1]) {
          if (fixed[r][c]) continue;
          const on = bit < total && ((words[bit >> 3] >>> (7 - (bit & 7))) & 1) === 1;
          bit++;
          m[r][c] = on !== MASKS[mask](r, c);
        }
      }
    }
    return m;
  }

  function penalty(m) {
    const n = m.length;
    let score = 0, dark = 0;
    const lines = [];
    for (let i = 0; i < n; i++) { lines.push(m[i]); lines.push(m.map(row => row[i])); }
    for (const line of lines) {
      for (let i = 0, run = 1; i < n; i++) {
        if (i + 1 < n && line[i + 1] === line[i]) { run++; continue; }
        if (run >= 5) score += run - 2;
        run = 1;
      }
      const s = line.map(x => (x ? "1" : "0")).join("");
      for (const pat of ["10111010000", "00001011101"]) {
        for (let i = s.indexOf(pat); i !== -1; i = s.indexOf(pat, i + 1)) score += 40;
      }
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (m[r][c]) dark++;
      if (r + 1 < n && c + 1 < n && m[r][c] === m[r][c + 1] && m[r][c] === m[r + 1][c] && m[r][c] === m[r + 1][c + 1]) score += 3;
    }
    return score + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  }

  function matrix(text, forceMask) {
    const bytes = [...new TextEncoder().encode(text)];
    let v = 1;
    while (v < BLOCKS.length) {
      const [, b1, d1, b2] = BLOCKS[v];
      if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= (b1 * d1 + b2 * (d1 + 1)) * 8) break;
      v++;
    }
    if (v >= BLOCKS.length) throw new Error("Texten är för lång för QR-koden.");
    const words = codewords(bytes, v);
    if (forceMask !== undefined) return build(v, words, forceMask);
    let best = null, bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const m = build(v, words, mask), s = penalty(m);
      if (s < bestScore) { best = m; bestScore = s; }
    }
    return best;
  }

  function qrSvg(text) {
    const m = matrix(text), q = 4, n = m.length + q * 2;
    let path = "";
    m.forEach((row, r) => row.forEach((on, c) => { if (on) path += `M${c + q} ${r + q}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">` +
      `<rect width="${n}" height="${n}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  }
  qrSvg.matrix = matrix;
  return qrSvg;
})();
