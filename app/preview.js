// Vorschau: bildet components/display/screen.cpp pixelgenau nach (gleiche Schriftdaten, fonts.bin)
'use strict';
const Preview = (() => {
  // Reihenfolge wie in tools/make_fonts.py: Spleen klein/gross/riesig, dann je Gruppe gross/riesig
  let fonts = null;
  const face = i => ({ small: fonts[0], big: fonts[1 + 2 * i], huge: fonts[2 + 2 * i] });
  const T = { now: ['jetzt', 'now'], asOf: ['Stand', 'As of'], none: ['Keine erreichbaren Abfahrten', 'No reachable departures'] };
  const SKIN = { standard: 0, classic: 1, retro: 2, invert: 3, split: 4, metro: 5, dual: 6, count: 7 };

  async function load(url) {
    const data = new DataView(await (await fetch(url)).arrayBuffer());
    const list = [];
    for (let p = 0; p < data.byteLength;) {
      const w = data.getUint8(p), h = data.getUint8(p + 1), n = data.getUint16(p + 2, true), map = new Map();
      p += 4;
      const size = h * ((w + 7) >> 3), adv = p + 2 * n, bits = adv + n;
      for (let i = 0; i < n; i++)
        map.set(data.getUint16(p + 2 * i, true), { adv: data.getUint8(adv + i), bits: new Uint8Array(data.buffer, bits + i * size, size) });
      list.push({ w, h, map });
      p = bits + n * size;
    }
    fonts = list;
  }

  // Wie die Klasse Canvas: 1 = Tinte
  function canvas(w, h) {
    const px = new Uint8Array(w * h);
    const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const pixel = (x, y, v = 1) => { if (inside(x, y)) px[y * w + x] = v; };
    const area = (x, y, aw, ah, fn) => {
      for (let j = Math.max(y, 0); j < Math.min(y + ah, h); j++)
        for (let i = Math.max(x, 0); i < Math.min(x + aw, w); i++) fn(j * w + i);
    };
    const fill = (x, y, aw, ah) => area(x, y, aw, ah, i => px[i] = 1);
    const invert = (x, y, aw, ah) => area(x, y, aw, ah, i => px[i] ^= 1);
    const rect = (x, y, aw, ah) => { fill(x, y, aw, 1); fill(x, y + ah - 1, aw, 1); fill(x, y, 1, ah); fill(x + aw - 1, y, 1, ah); };
    const glyph = (f, ch) => f.map.get(ch.codePointAt(0)) || f.map.get(63);
    const width = (s, f) => [...s].reduce((n, ch) => n + (glyph(f, ch) ? glyph(f, ch).adv : f.w), 0);
    const text = (x, y, s, f, maxX = 32767) => {
      const stride = (f.w + 7) >> 3;
      for (const ch of s) {
        const g = glyph(f, ch), adv = g ? g.adv : f.w;
        if (x + adv > maxX) break;
        if (g) for (let j = 0; j < f.h; j++)
          for (let i = 0; i < adv; i++) if (g.bits[j * stride + (i >> 3)] & (0x80 >> (i % 8))) pixel(x + i, y + j);
        x += adv;
      }
      return x;
    };
    return { w, h, px, pixel, fill, invert, rect, width, text, right: (x, y, s, f) => { const l = x - width(s, f); text(l, y, s, f); return l; } };
  }

  const half = n => Math.trunc(n / 2);
  const large = c => c.h >= 200;

  function battery(c, pct, y) {
    if (pct < 0) return;
    const x = c.w - 23;
    c.rect(x, y, 19, 9);
    c.fill(x + 19, y + 2, 3, 5);
    c.fill(x + 1, y + 1, Math.trunc(17 * Math.min(pct, 100) / 100), 7);
  }
  function header(c, o, name, small, height, inverted) {
    const clockX = c.right(c.w - 26, half(height - small.h), `${T.asOf[o.lang]} ${o.now}`, small);
    c.text(2, half(height - name.h), o.stop, name, clockX - 4);
    battery(c, o.pct, half(height - 9));
    if (inverted) c.invert(0, 0, c.w, height);
  }
  const footer = (c, o, f) => c.text(2, c.h - f.h, o.footer, f, c.w);
  const empty = (c, o, f, y) => c.text(2, y, T.none[o.lang], f, c.w);

  function standard(c, o, face, rows, boxed) {
    const f = o.big ? face.big : face.small, pitch = o.big ? 18 : 10;
    header(c, o, face.small, face.small, 12, false);
    c.fill(0, 11, c.w, 1);
    if (!rows.length) empty(c, o, face.small, 22);
    const timeRight = c.w - 26;
    let dirX = o.big ? 40 : 30;
    for (const r of rows) dirX = Math.max(dirX, Math.min(c.width(r.line, f) + 6, 56));
    rows.forEach((r, i) => {
      const y = 14 + i * pitch;
      const lineEnd = c.text(boxed ? 3 : 2, y, r.line, f, dirX - 3);
      if (boxed) c.rect(1, y - 1, Math.max(lineEnd, 18), pitch);
      const timeX = c.right(timeRight, y, r.when, f);
      c.text(dirX, y, r.dir, f, timeX - 5);
      c.text(timeRight + 3, y + (o.big ? 2 : 0), r.extra, face.small, c.w);
    });
    footer(c, o, face.small);
  }

  function pillRow(c, face, r, y, pitch) {
    const f = face.big, ty = y + half(pitch - f.h);
    c.text(2 + Math.max(0, half(38 - c.width(r.line, f))), ty, r.line, f, 40);
    c.invert(2, y + 2, 38, pitch - 3);
    const timeX = c.right(c.w - 3, ty, r.when, f);
    const extraX = c.right(timeX - 4, y + half(pitch - face.small.h), r.extra, face.small);
    c.text(45, ty, r.dir, f, extraX - 4);
  }

  function classic(c, o, face, rows) {
    const big = large(c), top = big ? 32 : 18, pitch = big ? 30 : 23;
    header(c, o, face.big, face.small, top, true);
    let y = top;
    if (big) {
      c.text(2, y + 2, o.lang ? 'Line' : 'Linie', face.small);
      c.text(45, y + 2, o.lang ? 'Destination' : 'Ziel', face.small);
      c.right(c.w - 3, y + 2, o.lang ? 'Departure' : 'Abfahrt', face.small);
      y += 14;
      c.fill(0, y - 1, c.w, 1);
    }
    if (!rows.length) empty(c, o, face.small, y + 8);
    rows.forEach((r, i) => pillRow(c, face, r, y + i * pitch, pitch));
    footer(c, o, face.small);
  }

  function retro(c, o, face, rows) {
    const pitch = large(c) ? 28 : 21;
    const dotted = y => { for (let x = 0; x < c.w; x += 3) c.pixel(x, y); };
    header(c, o, face.small, face.small, 12, false);
    c.fill(0, 11, c.w, 1);
    c.text(2, 13, o.lang ? 'LINE' : 'LINIE', face.small);
    c.text(44, 13, o.lang ? 'TO' : 'ZIEL', face.small);
    c.right(c.w - 30, 13, 'MIN', face.small);
    dotted(24);
    if (!rows.length) empty(c, o, face.small, 34);
    rows.forEach((r, i) => {
      const y = 25 + i * pitch, ty = y + half(pitch - face.big.h);
      c.text(2, ty, r.line, face.big, 40);
      const timeX = c.right(c.w - 30, ty, r.when, face.big);
      c.text(44, ty, r.dir, face.big, timeX - 5);
      c.text(c.w - 26, y + half(pitch - face.small.h), r.extra, face.small, c.w);
      dotted(y + pitch - 1);
    });
    footer(c, o, face.small);
  }

  function split(c, o, face, rows) {
    const big = large(c), pitch = big ? 46 : 32, bar = big ? 295 : 164;
    header(c, o, face.small, face.small, 12, false);
    c.fill(0, 11, c.w, 1);
    c.fill(bar, 11, 2, (rows.length || 1) * pitch + 1);
    if (!rows.length) empty(c, o, face.small, 22);
    rows.forEach((r, i) => {
      const y = 13 + i * pitch, top = y + half(pitch - face.big.h - face.small.h);
      c.text(2, top, r.line, face.big, 42);
      c.text(44, top, r.dir, face.big, bar - 3);
      c.text(44, top + face.big.h, r.extra, face.small, bar - 3);
      const room = c.w - bar - 4, f = c.width(r.when, face.huge) <= room ? face.huge : face.big;
      c.text(bar + 3 + Math.max(0, half(room - c.width(r.when, f))), y + half(pitch - f.h), r.when, f, c.w);
      c.fill(0, y + pitch - 2, c.w, 1);
    });
    footer(c, o, face.small);
  }

  function metro(c, o, face, rows) {
    const big = large(c), pitch = big ? 40 : 22, box = big ? 52 : 38;
    header(c, o, face.big, face.small, 18, false);
    c.fill(0, 18, c.w, 3);
    if (!rows.length) empty(c, o, face.small, 30);
    rows.forEach((r, i) => {
      const y = 22 + i * pitch, ty = y + half(pitch - face.big.h);
      c.text(Math.max(0, half(box - c.width(r.line, face.big))), ty, r.line, face.big, box);
      c.invert(0, y, box, pitch - 2);
      const timeX = c.right(c.w - 3, ty, r.when, face.big);
      const extraX = c.right(timeX - 4, y + half(pitch - face.small.h), r.extra, face.small);
      for (let k = 0; k < 5; k++) c.fill(box + 4 + k, y + half(pitch) - 5 + k, 1, 9 - 2 * k);
      c.text(box + 14, ty, r.dir, face.big, extraX - 4);
    });
    footer(c, o, face.small);
  }

  function dual(c, o, face, rows) {
    const BLOCK = 144, BAR = 20, PITCH = 29, rows2 = (o.rows2 || []).slice(0, 4);
    header(c, o, face.big, face.small, BAR, true);
    c.text(2, BLOCK + half(BAR - face.big.h), o.stop2 || '-', face.big, c.w);
    c.invert(0, BLOCK, c.w, BAR);
    if (!rows.length) empty(c, o, face.small, BAR + 8);
    rows.forEach((r, i) => pillRow(c, face, r, BAR + i * PITCH, PITCH));
    if (!rows2.length) empty(c, o, face.small, BLOCK + BAR + 8);
    rows2.forEach((r, i) => pillRow(c, face, r, BLOCK + BAR + i * PITCH, PITCH));
    footer(c, o, face.small);
  }

  function usableSkin(skin, h) {
    if (!(skin >= 0 && skin < SKIN.count)) return SKIN.standard;
    return skin === SKIN.dual && h < 200 ? SKIN.classic : skin;
  }
  function skinRows(skin, h, big) {
    const l = h >= 200;
    return [Math.trunc((h - 22) / (big ? 18 : 10)), l ? 7 : 4, l ? 8 : 4, Math.trunc((h - 22) / (big ? 18 : 10)), l ? 5 : 3, l ? 6 : 4, 4][usableSkin(skin, h)];
  }

  // Dieselben Regeln wie am Geraet (core::buildRows)
  function rows(items, o, hiddenSet, max) {
    const out = [];
    for (const d of items || []) {
      if (out.length >= max) break;
      if (d.min < o.walk || (d.cancelled && !o.cancel) || hiddenSet.has(d.line) || hiddenSet.has(d.line + '\t' + d.dir)) continue;
      if (o.modes && d.mode != null && !(o.modes >> d.mode & 1)) continue;
      const when = o.clock || d.min > 99 ? d.time : d.min <= 0 ? T.now[o.lang] : d.min + "'";
      const extra = d.cancelled ? 'X' : d.delay ? (d.delay > 0 ? '+' : '') + d.delay : !o.marks || d.live ? '' : '~';
      out.push({ line: d.line, dir: d.dir, when, extra });
    }
    return out;
  }

  // Fertige Zeilen zeichnen (wie drawDepartures); o braucht w, h, skin, face, big, lang
  function render(o, list) {
    const c = canvas(o.w, o.h), f = face(o.face >= 0 && o.face < 5 ? o.face : 0), skin = usableSkin(o.skin, o.h);
    const shown = list.slice(0, skinRows(skin, o.h, o.big));
    if (skin === SKIN.classic) classic(c, o, f, shown);
    else if (skin === SKIN.retro) retro(c, o, f, shown);
    else if (skin === SKIN.split) split(c, o, f, shown);
    else if (skin === SKIN.metro) metro(c, o, f, shown);
    else if (skin === SKIN.dual) dual(c, o, f, shown);
    else {
      standard(c, o, f, shown, skin === SKIN.invert);
      if (skin === SKIN.invert) c.invert(0, 0, c.w, c.h);
    }
    return c;
  }

  // Jeder Display-Punkt bekommt gleich viele Bildschirm-Pixel (ganzzahlig), sonst wirkt es verschwommen
  function fit(target) {
    const dpr = window.devicePixelRatio || 1;
    const maxW = Math.min(target.parentElement.clientWidth - 24, 620), maxH = window.innerHeight * (window.innerWidth >= 1024 ? 0.7 : 0.4);
    const k = Math.max(1, Math.floor(Math.min(maxW * dpr / target.width, maxH * dpr / target.height) + 0.01));
    target.style.width = k * target.width / dpr + 'px';
    target.style.height = k * target.height / dpr + 'px';
  }

  function draw(target, o) {
    if (!fonts) return;
    const max = Math.min(skinRows(o.skin, o.h, o.big), o.maxRows || 99);
    const c = render({ ...o, rows2: rows(o.items2, o, o.hidden2 || new Set(), max) }, rows(o.items, o, o.hidden, max));
    target.width = o.w;
    target.height = o.h;
    fit(target);
    const ctx = target.getContext('2d'), img = ctx.createImageData(o.w, o.h);
    c.px.forEach((ink, i) => img.data.set(ink ? [17, 17, 17, 255] : [237, 235, 228, 255], i * 4));
    ctx.putImageData(img, 0, 0);
  }

  return { load, draw, render, fit };
})();
