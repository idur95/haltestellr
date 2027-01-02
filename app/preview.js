// Vorschau: bildet components/display/screen.cpp pixelgenau nach (gleiche Schriftdaten, fonts.bin)
'use strict';
const Preview = (() => {
  // Reihenfolge wie in tools/make_fonts.py: Spleen klein/gross/riesig, dann je Gruppe gross/riesig
  let fonts = null;
  // fonts.bin enthaelt die Pixelschrift, alle anderen Gruppen werden bei Bedarf geholt (fonts/<Nummer>.bin)
  const extra = {};
  const face = i => ({ small: fonts[0], big: extra[i]?.[0] || fonts[1], huge: extra[i]?.[1] || fonts[2] });
  const T = { now: ['jetzt', 'now'], asOf: ['Stand', 'As of'], none: ['Keine erreichbaren Abfahrten', 'No reachable departures'],
    line: ['Linie', 'Line'], dest: ['Ziel', 'Destination'], dep: ['Abfahrt', 'Departure'], rline: ['LINIE', 'LINE'], rto: ['ZIEL', 'TO'], happy: ['Frohes Neues!', 'Happy New Year!'], min: ['min', 'min'] };
  // weitere Sprachen kommen aus lang.json: Nummer wie am Geraet
  const addLang = (n, words) => { for (const k in T) T[k][n] = words[k]; };
  const SKIN = { standard: 0, classic: 1, retro: 2, invert: 3, split: 4, metro: 5, dual: 6, board: 7, focus: 8, cards: 9, minimal: 10, zebra: 11, boxes: 12, timetable: 13, frame: 14, count: 15 };

  async function load(url) {
    fonts = await read(url);
  }
  async function loadFace(i) {
    if (i < 1 || extra[i] !== undefined) return;
    extra[i] = null;
    try { extra[i] = await read(`fonts/${i}.bin`); } catch (e) { delete extra[i]; }
  }
  const xl = {};
  async function loadXl(i) {
    if (xl[i] !== undefined) return;
    xl[i] = null;
    try { xl[i] = (await read(`fonts/x${i}.bin`))[0]; } catch (e) { delete xl[i]; }
  }
  let mini = null, miniAsked = false;
  async function loadMini() {
    if (miniAsked) return;
    miniAsked = true;
    try { mini = (await read('fonts/mini.bin'))[0]; } catch (e) { miniAsked = false; }
  }
  const sizeOf = big => big === true ? 1 : +big;  // 0 klein, 1 normal, 2 gross, 3 sehr gross
  const usableSize = (size, h) => Math.max(0, Math.min(size, h >= 200 ? 3 : 2));
  const wider = face => face.big.h > 30 ? 40 : face.big.h > 20 ? 14 : 0;
  async function read(url) {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(answer.status);
    const data = new DataView(await answer.arrayBuffer());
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
    return list;
  }

  // Wie die Klasse Canvas: 1 = Tinte
  function canvas(w, h) {
    const px = new Uint8Array(w * h), style = { italic: false };
    const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const pixel = (x, y, v = 1) => { if (inside(x, y)) px[y * w + x] = v; };
    const area = (x, y, aw, ah, fn) => {
      for (let j = Math.max(y, 0); j < Math.min(y + ah, h); j++)
        for (let i = Math.max(x, 0); i < Math.min(x + aw, w); i++) fn(j * w + i);
    };
    const fill = (x, y, aw, ah) => area(x, y, aw, ah, i => px[i] = 1);
    const invert = (x, y, aw, ah) => area(x, y, aw, ah, i => px[i] ^= 1);
    const rect = (x, y, aw, ah) => { fill(x, y, aw, 1); fill(x, y + ah - 1, aw, 1); fill(x, y, 1, ah); fill(x + aw - 1, y, 1, ah); };
    // wie Canvas::plainLetter
    const PLAIN = Object.fromEntries([...'ČčĎďĚěŇňŒœŘřŠšŤťŮůŽž’'].map((c, i) => [c, "CcDdEeNnOoRrSsTtUuZz'"[i]]));
    const glyph = (f, ch) => f.map.get(ch.codePointAt(0)) || f.map.get((PLAIN[ch] || '?').codePointAt(0));
    const width = (s, f) => [...s].reduce((n, ch) => n + (glyph(f, ch) ? glyph(f, ch).adv * (f.zoom || 1) : f.w), 0);
    const inked = (f, g, adv, x, y) => {
      const zoom = f.zoom || 1, stride = (Math.trunc(f.w / zoom) + 7) >> 3, gw = Math.trunc(adv / zoom), gh = Math.trunc(f.h / zoom);
      const bit = (i, j) => i >= 0 && j >= 0 && i < gw && j < gh && (g.bits[j * stride + (i >> 3)] & (0x80 >> (i % 8))) !== 0;
      if (zoom === 1) return bit(x, y);
      const i = x >> 1, j = y >> 1, p = bit(i, j), up = bit(i, j - 1), right = bit(i + 1, j), left = bit(i - 1, j), down = bit(i, j + 1);
      if (!(x & 1) && !(y & 1)) return left === up && left !== down && up !== right ? up : p;
      if ((x & 1) && !(y & 1)) return up === right && up !== left && right !== down ? right : p;
      if (!(x & 1)) return down === left && down !== right && left !== up ? left : p;
      return right === down && right !== up && down !== left ? down : p;
    };
    const text = (x, y, s, f, maxX = 32767) => {
      for (const ch of s) {
        const g = glyph(f, ch), adv = g ? g.adv * (f.zoom || 1) : f.w;
        if (x + adv > maxX) break;
        if (g) for (let j = 0; j < f.h; j++)
          for (let i = 0; i < adv; i++) if (inked(f, g, adv, i, j)) pixel(x + i + (style.italic && f.h >= 16 ? half4(half(f.h) - j) : 0), y + j);
        x += adv;
      }
      return x;
    };
    return { w, h, px, style, pixel, fill, invert, rect, width, text, right: (x, y, s, f) => { const l = x - width(s, f); text(l, y, s, f); return l; } };
  }

  // ---- Saison-Motive, wie core/season.cpp und display/season.cpp ----
  function seasonOf(date) {
    const y = date.getFullYear(), month = date.getMonth() + 1, day = date.getDate();
    if ((month === 12 && day === 31) || (month === 1 && day === 1)) return 2;
    if (month === 2 && day === 14) return 8;
    if (month === 10 && day === 31) return 9;
    if (month === 12 && day === 6) return 10;
    if (month === 12 && day >= 24 && day <= 26) return 11;
    if (month === 3 || month === 4) {
      const q = Math.trunc, a = y % 19, b = q(y / 100), c = y % 100;
      const h = (19 * a + b - q(b / 4) - q((b - q((b + 8) / 25) + 1) / 3) + 15) % 30;
      const l = (32 + 2 * (b % 4) + 2 * q(c / 4) - h - c % 4) % 7;
      const easter = h + l - 7 * q((a + 11 * h + 22 * l) / 451) + 22, n = month === 3 ? day : 31 + day;
      if (n >= easter - 2 && n <= easter + 1) return 3;
    }
    return month >= 3 && month <= 5 ? 5 : month >= 6 && month <= 8 ? 6 : month >= 9 && month <= 11 ? 7 : 1;
  }
  const ART = {
    star: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
    egg: ['..###..', '.#####.', '.#.#.#.', '#.#.#.#', '#######', '#######', '.#####.'],
    hare: ['.#.#...', '.#.#...', '.###...', '.##....', '.#####.', '######.', '.#..#..']
  };
  // wie room() und stamp() in scene.cpp
  const room = (before, w, h, x, y, aw, ah, ground) => {
    if (x < 0 || y < 0 || x + aw > w || y + ah > h) return false;
    for (let py = y - 2; py < y + ah + 2; py++)
      for (let px = x - 2; px < x + aw + 2; px++)
        if (px >= 0 && px < w && py >= 0 && py < h && before[py * w + px] !== ground) return false;
    return true;
  };
  function stamp(c, before, rows, x, y, ground) {
    if (!room(before, c.w, c.h, x, y, rows[0].length, rows.length, ground)) return false;
    rows.forEach((row, j) => [...row].forEach((p, i) => { if (p === '#') c.pixel(x + i, y + j, ground ? 0 : 1); }));
    return true;
  }
  const FLAKE = ['.#.', '###', '.#.'];
  const CRYSTAL = ['...#...', '.#.#.#.', '..###..', '###.###', '..###..', '.#.#.#.', '...#...'];
  const SHOOTING = ['...............#', '.............#..', '............#...', '..........##....', '.........##.....', '...#...###......', '...#..###.......', '.#####..........', '..###...........', '.#...#..........'];
  const FLOWER = ['.##.##.', '#..#..#', '#.###.#', '.##.##.', '...#...', '...#...', '.#.#...', '..##...', '...#...'];
  const SUN = ['.....#.....', '.#...#...#.', '..#.....#..', '....###....', '...#####...', '##.#####.##', '...#####...', '....###....', '..#.....#..', '.#...#...#.', '.....#.....'];
  const LOUNGER = ['......#.................', '...#######..............', '.###########............', '##..##.##..##...........', '......#.................', '......#.......##........', '......#......##.........', '......#.....##..........', '......#....###########..', '......#.......#......#..', '......#......#........#.', '......#.....#..........#'];
  const LEAF = ['...#..', '.####.', '######', '.#####', '..###.', '.#....'];
  const HEART = ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'];
  const PUMPKIN = ['...#...', '.#####.', '##.#.##', '#######', '#.#.#.#', '##.#.##', '.#####.'];
  const TREE = ['...#...', '..###..', '.#####.', '..###..', '.#####.', '#######', '...#...'];
  const BOOT = ['.###...', '.###...', '.###...', '.###...', '.#####.', '.######', '.######'];
  const minutesOf = clock => +clock.slice(0, 2) * 60 + +clock.slice(3, 5);
  // wie drawScene() in scene.cpp (nur die ruhigen Bilder)
  function drawScene(c, season, step) {
    const before = c.px.slice(), w = c.w, h = c.h, ground = before[(h - 1) * w], ink = ground ? 0 : 1;
    const dot = (x, y) => { if (room(before, w, h, x, y, 1, 1, ground)) c.pixel(x, y, ink); };
    const put = (rows, x, y) => stamp(c, before, rows, x, y, ground);
    const q = Math.trunc;
    if (season === 4) {
      const wanted = h >= 200 ? 4 : 2;
      for (let i = 0, placed = 0; i < 300 && placed < wanted; i++)
        if (stamp(c, c.px, SHOOTING, (step * 31 + i * 83) % (w - 16), 12 + (step * 17 + i * 47) % (h - 22), ground)) placed++;
      for (let i = 0; i < q(w * h / 2500); i++)
        stamp(c, c.px, FLAKE, (i * 113 + step * 7) % (w - 3), 12 + (i * 71 + step * 11) % (h - 15), ground);
    } else if (season === 5 || season === 3) {
      for (let i = 0; i < q(w / 31); i++) put(FLOWER, (i * 67 + 9) % (w - 8), h - 10 - (i % 3) * 3);
      for (let x = 0; x < w; x += 2) {
        const tall = q((2 + (x * 7) % (h >= 200 ? 11 : 6)) * 120 / 120);
        for (let d = 0; d < tall; d++) dot(x + (d > 3 ? q(x / 2) % 2 : 0), h - 1 - d);
      }
    } else if (season === 6) {
      const WAVE = [0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0], s = step % 12;
      for (let x = 0; x < w; x++)
        for (let row = 0; row < 3; row++) {
          const y = h - 3 - row * 4 + WAVE[(x + s * 2 + row * 5) % 12];
          if (y < h && (row === 0 || (q(x / 12) + row) % 2 === 0)) dot(x, y);
        }
      for (let x = w - 26; x > 0; x -= 6) if (put(LOUNGER, x, h - 24)) break;
      for (let x = q(w / 2) + 20; x < w - 12; x += 6) if (put(SUN, x, 14) || put(SUN, x, q(h / 2))) break;
    } else if (season === 7 || season === 9) {
      for (let i = 0; i < q(w * h / 2200); i++)
        put(LEAF, ((i * 89 + 7) % (w - 7) + (step + i) % 5) % (w - 7), 12 + (i * 41 + step * 7) % (h - 19));
      for (let x = 0; x < w; x++) {
        const tall = q(7 * (3 + Math.abs(q(x / 7) % 10 - 5)) / 8);
        for (let d = 0; d < tall; d++) if ((x * 5 + (h - 1 - d) * 3) % 7 < 3) dot(x, h - 1 - d);
      }
    } else {
      for (let i = 0; i < q(w * h / 900); i++) {
        const x = (i * 97 + 13) % (w - 6) + (step + i) % 3 - 1, y = 12 + (i * 53 + step * (5 + 2 * (i % 4))) % (h - 19);
        if (i % 3 !== 0 || !put(CRYSTAL, x, y)) put(FLAKE, x, y);
      }
      const top = h >= 200 ? 22 : 14, grown = 30 + Math.min(step % 180, 150);
      for (let x = 0; x < w; x++) {
        let high = 0;
        for (let i = 0, centre = 20; centre < w + 40; centre += 46 + (i * 29) % 40, i++)
          high = Math.max(high, top - (i * 7) % (q(top / 2) + 1) - q(Math.abs(x - centre) / 2));
        high = q(high * grown / 180);
        for (let d = 0; d < high; d++) {
          const y = h - high + d;
          if (d < 2 || (x + y) % 2 === 0) dot(x, y);
        }
      }
    }
  }
  function drawSeason(c, o) {
    if (!o.season) return;
    drawScene(c, o.season, o.now.length < 5 ? 0 : minutesOf(o.now));
    const motif = { 2: ART.star, 3: ART.egg, 8: HEART, 9: PUMPKIN, 10: BOOT, 11: TREE }[o.season];
    if (!motif) return;
    let from = 0, width = 0, dark = 0, start = 0, run = 0, colour = 0;
    for (let x = 0; x < c.w; x++) {
      const first = c.px[c.w + x];
      let plain = true;
      for (let y = 2; y <= 9; y++) plain = plain && c.px[y * c.w + x] === first;
      if (plain && run && first === colour) run++;
      else { start = x; run = plain ? 1 : 0; colour = first; }
      if (run > width) { from = start; width = run; dark = colour; }
    }
    from += 4;
    width -= 8;
    if (width < 7) return;
    const ink = dark ? 0 : 1;
    const art = (rows, x) => rows.forEach((row, j) => [...row].forEach((p, i) => { if (p === '#') c.pixel(x + i, 2 + j, ink); }));
    if (o.season === 2) {
      const word = T.happy[o.lang] || T.happy[0], small = fonts[0], need = c.width(word, small) + 20;
      if (need <= width) {
        const x = from + half(width - need), w = canvas(need - 20, small.h);
        art(ART.star, x);
        art(ART.star, x + need - 7);
        w.text(0, 0, word, small);
        for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (w.px[j * w.w + i]) c.pixel(x + 10 + i, 2 + j, ink);
        return;
      }
    }
    const n = Math.min(3, Math.trunc((width + 5) / 12)), x = from + half(width - (n * 12 - 5));
    for (let i = 0; i < n; i++) art(o.season === 2 ? ART.star : i === 1 ? ART.hare : ART.egg, x + i * 12);
  }

  const half = n => Math.trunc(n / 2), half4 = n => Math.trunc(n / 4);
  const large = c => c.h >= 200;

  function battery(c, pct, y) {
    if (pct < 0) return;
    const x = c.w - 23;
    c.rect(x, y, 19, 9);
    c.fill(x + 19, y + 2, 3, 5);
    if (!c.style.batText) {
      c.fill(x + 1, y + 1, Math.trunc(17 * Math.min(pct, 100) / 100), 7);
      return;
    }
    const DIGIT = [0x7B6F, 0x2C97, 0x73E7, 0x73CF, 0x5BC9, 0x79CF, 0x79EF, 0x7249, 0x7BEF, 0x7BCF], s = String(Math.min(pct, 100));
    let dx = x + Math.trunc((19 - (s.length * 4 - 1)) / 2);
    for (const ch of s) {
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 3; i++) if (DIGIT[+ch] >> (14 - j * 3 - i) & 1) c.invert(dx + i, y + 2 + j, 1, 1);
      dx += 4;
    }
  }
  // wie strike() in screen.cpp
  const strike = (c, r, from, to, y) => { if (r.cancelled) c.fill(from, y, to - from, 1); };
  // wie extraSlot() und timeAndExtra() in screen.cpp
  const extraSlot = (c, face) => c.width('+88', face.extra) + 3;
  function timeAndExtra(c, face, r, right, timeY, extraY, time) {
    const slot = extraSlot(c, face);
    c.text(right - slot + 3, extraY, r.extra, face.extra, right);
    return c.right(right - slot, timeY, r.when, time);
  }
  // wie fitting() und lineText() in screen.cpp
  const fitting = (c, s, face, width) => c.width(s, face.big) <= width ? face.big : face.head && c.width(s, face.head) <= width ? face.head : face.small;
  const lineText = (c, x, ty, s, face, maxX) => { const f = fitting(c, s, face, maxX - x); return c.text(x, ty + half(face.big.h - f.h), s, f, maxX); };
  function header(c, o, name, small, height, inverted) {
    const clockX = c.right(c.w - 26, half(height - small.h), `${(T.asOf[o.lang] || T.asOf[0])} ${o.now}`, small);
    c.text(2, half(height - name.h), o.stop, name, clockX - 4);
    battery(c, o.pct, half(height - 9));
    if (inverted) c.invert(0, 0, c.w, height);
  }
  const footer = (c, o, f) => c.text(2, c.h - f.h, o.footer, f, c.w);
  const empty = (c, o, f, y) => c.text(2, y, (T.none[o.lang] || T.none[0]), f, c.w);

  function standard(c, o, face, rows, boxed) {
    const f = face.big, pitch = rowPitch(SKIN.standard, c.h, sizeOf(o.big), o.footer === ''), wide = wider(face);
    header(c, o, face.small, face.small, 12, false);
    c.fill(0, 11, c.w, 1);
    if (!rows.length) empty(c, o, face.small, 22);
    const timeRight = c.w - (face.extra.h > 10 ? extraSlot(c, face) : 26);
    let dirX = (sizeOf(o.big) ? 40 : 30) + wide;
    for (const r of rows) dirX = Math.max(dirX, Math.min(c.width(r.line, f) + 6, 56 + wide));
    rows.forEach((r, i) => {
      const y = 14 + i * pitch;
      const lineEnd = c.text(boxed ? 3 : 2, y, r.line, f, dirX - 3);
      if (boxed) c.rect(1, y - 1, Math.max(lineEnd, 18), pitch);
      const timeX = c.right(timeRight, y, r.when, f);
      c.text(dirX, y, r.dir, f, timeX - 5);
      c.text(timeRight + 3, y + half4(f.h - face.extra.h), r.extra, face.extra, c.w);
      strike(c, r, 2, c.w - 2, y + half(f.h));
    });
    footer(c, o, face.small);
  }

  function pillRow(c, face, r, y, pitch) {
    const f = face.big, ty = y + half(pitch - f.h), box = 38 + wider(face);
    lineText(c, 2 + Math.max(0, half(box - c.width(r.line, fitting(c, r.line, face, box)))), ty, r.line, face, box + 2);
    const timeX = timeAndExtra(c, face, r, c.w, ty, y + half(pitch - face.extra.h), f);
    c.text(box + 7, ty, r.dir, f, timeX - 5);
    strike(c, r, 2, c.w - 2, ty + half(f.h));
    c.invert(2, y + (pitch > 16 ? 2 : 1), box, pitch - (pitch > 16 ? 3 : 2));
  }

  function classic(c, o, face, rows) {
    const big = large(c), top = big ? 32 : 18, pitch = rowPitch(SKIN.classic, c.h, sizeOf(o.big), o.footer === ''), wide = wider(face);
    header(c, o, face.head, face.small, top, true);
    let y = top;
    if (big) {
      c.text(2, y + 2, T.line[o.lang] || T.line[0], face.small);
      c.text(45 + wider(face), y + 2, T.dest[o.lang] || T.dest[0], face.small);
      c.right(c.w - extraSlot(c, face), y + 2, T.dep[o.lang] || T.dep[0], face.small);
      y += 14;
      c.fill(0, y - 1, c.w, 1);
    }
    if (!rows.length) empty(c, o, face.small, y + 8);
    rows.forEach((r, i) => pillRow(c, face, r, y + i * pitch, pitch));
    footer(c, o, face.small);
  }

  function retro(c, o, face, rows) {
    const pitch = rowPitch(SKIN.retro, c.h, sizeOf(o.big), o.footer === ''), wide = wider(face);
    const dotted = y => { for (let x = 0; x < c.w; x += 3) c.pixel(x, y); };
    header(c, o, face.small, face.small, 12, false);
    c.fill(0, 11, c.w, 1);
    c.text(2, 13, T.rline[o.lang] || T.rline[0], face.small);
    c.text(44 + wide, 13, T.rto[o.lang] || T.rto[0], face.small);
    const after = face.extra.h > 10 ? extraSlot(c, face) + 4 : 30;
    c.right(c.w - after, 13, 'MIN', face.small);
    dotted(24);
    if (!rows.length) empty(c, o, face.small, 34);
    rows.forEach((r, i) => {
      const y = 25 + i * pitch, ty = y + half(pitch - face.big.h);
      lineText(c, 2, ty, r.line, face, 40 + wide);
      const timeX = c.right(c.w - after, ty, r.when, face.big);
      c.text(44 + wide, ty, r.dir, face.big, timeX - 5);
      c.text(c.w - after + 4, y + half(pitch - face.extra.h), r.extra, face.extra, c.w);
      strike(c, r, 2, c.w - 2, ty + half(face.big.h));
      dotted(y + pitch - 1);
    });
    footer(c, o, face.small);
  }

  function split(c, o, face, rows) {
    const big = large(c), pitch = rowPitch(SKIN.split, c.h, sizeOf(o.big), o.footer === ''), wide = wider(face), bar = big ? 295 : 164;
    header(c, o, face.small, face.small, 12, false);
    c.fill(0, 11, c.w, 1);
    c.fill(bar, 11, 2, (rows.length || 1) * pitch + 1);
    if (!rows.length) empty(c, o, face.small, 22);
    rows.forEach((r, i) => {
      const y = 13 + i * pitch, top = y + half(pitch - face.big.h - face.small.h);
      lineText(c, 2, top, r.line, face, 42 + wide);
      c.text(44 + wide, top, r.dir, face.big, bar - 3);
      c.text(44 + wide, top + face.big.h, r.extra, face.small, bar - 3);
      const room = c.w - bar - 4, f = face.huge.h > face.big.h && c.width(r.when, face.huge) <= room ? face.huge : face.big;
      c.text(bar + 3 + Math.max(0, half(room - c.width(r.when, f))), y + half(pitch - f.h), r.when, f, c.w);
      strike(c, r, 2, bar - 2, top + half(face.big.h));
      strike(c, r, bar + 4, c.w - 2, y + half(pitch));
      c.fill(0, y + pitch - 2, c.w, 1);
    });
    footer(c, o, face.small);
  }

  function metro(c, o, face, rows) {
    const big = large(c), pitch = rowPitch(SKIN.metro, c.h, sizeOf(o.big), o.footer === ''), wide = wider(face), box = (big ? 52 : 38) + wider(face);
    header(c, o, face.head, face.small, 18, false);
    c.fill(0, 18, c.w, 3);
    if (!rows.length) empty(c, o, face.small, 30);
    rows.forEach((r, i) => {
      const y = 22 + i * pitch, ty = y + half(pitch - face.big.h);
      lineText(c, Math.max(0, half(box - c.width(r.line, fitting(c, r.line, face, box)))), ty, r.line, face, box);
      const timeX = timeAndExtra(c, face, r, c.w, ty, y + half(pitch - face.extra.h), face.big);
      const arrow = pitch > 16 ? 5 : 3;
      for (let k = 0; k < arrow; k++) c.fill(box + 4 + k, y + half(pitch) - arrow + k, 1, 2 * arrow - 1 - 2 * k);
      c.text(box + 14, ty, r.dir, face.big, timeX - 5);
      strike(c, r, 2, c.w - 2, ty + half(face.big.h));
      c.invert(0, y, box, pitch - 2);
    });
    footer(c, o, face.small);
  }

  function dual(c, o, face, rows) {
    const BLOCK = 144, BAR = 20, PITCH = 29, rows2 = (o.rows2 || []).slice(0, 4);
    header(c, o, face.head, face.small, BAR, true);
    c.text(2, BLOCK + half(BAR - face.head.h), o.stop2 || '-', face.head, c.w);
    c.invert(0, BLOCK, c.w, BAR);
    if (!rows.length) empty(c, o, face.small, BAR + 8);
    rows.forEach((r, i) => pillRow(c, face, r, BAR + i * PITCH, PITCH));
    if (!rows2.length) empty(c, o, face.small, BLOCK + BAR + 8);
    rows2.forEach((r, i) => pillRow(c, face, r, BLOCK + BAR + i * PITCH, PITCH));
    footer(c, o, face.small);
  }

  function board(c, o, face, rows) {
    const pitch = rowPitch(SKIN.board, c.h, sizeOf(o.big), o.footer === ''), wide = wider(face);
    header(c, o, face.head, face.small, 18, false);
    c.text(2, 20, T.rline[o.lang] || T.rline[0], face.small);
    c.text(46 + wide, 20, T.rto[o.lang] || T.rto[0], face.small);
    c.fill(0, 29, c.w, 2);
    if (!rows.length) empty(c, o, face.small, 36);
    rows.forEach((r, i) => {
      const y = 31 + i * pitch, ty = y + half(pitch - face.big.h);
      lineText(c, 2, ty, r.line, face, 44 + wide);
      const timeX = timeAndExtra(c, face, r, c.w, ty, y + half(pitch - face.extra.h), face.big);
      c.text(46 + wide, ty, r.dir, face.big, timeX - 5);
      strike(c, r, 2, c.w - 2, ty + half(face.big.h));
      c.fill(0, y + pitch - 1, c.w, 1);
    });
    footer(c, o, face.small);
    c.invert(0, 0, c.w, c.h);
  }

  function focus(c, o, face, rows) {
    const big = large(c), sep = big ? 110 : 66, pitch = big ? 20 : 10;
    header(c, o, face.small, face.small, 12, false);
    c.fill(0, 11, c.w, 1);
    if (!rows.length) empty(c, o, face.small, 22);
    else {
      const r = rows[0], y = big ? 24 : 14, box = big ? 56 : 42;
      c.text(2 + Math.max(0, half(box - c.width(r.line, face.big))), y + 2, r.line, face.big, box + 2);
      c.text(box + 8, y + 2, r.dir, face.big, c.w - 2);
      strike(c, r, 2, c.w - 2, y + 2 + half(face.big.h));
      c.invert(2, y, box, face.big.h + 4);
      const timeY = big ? 62 : 33, end = c.text(box + 8, timeY, r.when, face.huge, c.w);
      c.text(end + 6, timeY + half(face.huge.h - face.small.h), r.extra, face.small, c.w);
      strike(c, r, box + 8, end, timeY + half(face.huge.h));
    }
    c.fill(0, sep, c.w, 1);
    const f = big ? face.big : face.small;
    rows.slice(1).forEach((r, i) => {
      const y = sep + 4 + i * pitch;
      c.text(2, y, r.line, f, big ? 56 : 30);
      const timeX = timeAndExtra(c, face, r, c.w, y, y, f);
      c.text(big ? 64 : 34, y, r.dir, f, timeX - 5);
      strike(c, r, 2, c.w - 2, y + half(f.h));
    });
    footer(c, o, face.small);
  }

  function cards(c, o, face, rows) {
    const big = large(c), lines = skinRows(SKIN.cards, c.h, sizeOf(o.big), o.footer === '') / 2, cw = half(c.w), ch = Math.trunc((c.h - 13 - 9) / lines);
    header(c, o, face.small, face.small, 12, false);
    c.fill(0, 11, c.w, 1);
    if (!rows.length) empty(c, o, face.small, 22);
    rows.forEach((r, i) => {
      const x = (i % 2) * cw + 1, y = 13 + half(i) * ch, width = cw - 2, height = ch - 2;
      c.rect(x, y, width, height);
      for (const cx of [x, x + width - 1]) for (const cy of [y, y + height - 1]) c.pixel(cx, cy, 0);
      const third = half3(height - 2 * face.big.h), top = y + third, low = y + height - face.big.h - third;
      const lineEnd = lineText(c, x + 5, top, r.line, face, x + half(width));
      timeAndExtra(c, face, r, x + width - 1, top, top + half(face.big.h - face.extra.h), face.big);
      const f = big ? face.big : face.small;
      const lower = big ? low : y + height - f.h - 5;
      c.text(x + 4, lower, r.dir, f, x + width - 3);
      strike(c, r, x + 3, x + width - 3, top + half(face.big.h));
      strike(c, r, x + 3, x + width - 3, lower + half(f.h));
      c.invert(x + 3, top - 1, lineEnd - x - 1, face.big.h + 2);
    });
    footer(c, o, face.small);
  }

  function minimal(c, o, face, rows) {
    const big = large(c), pitch = rowPitch(SKIN.minimal, c.h, sizeOf(o.big), o.footer === ''), wide = wider(face);
    c.text(2, 1, o.stop, face.small, c.w - 30);
    battery(c, o.pct, 0);
    if (!rows.length) empty(c, o, face.small, 22);
    const time = big && sizeOf(o.big) && face.huge.h > face.big.h ? face.huge : face.big;
    rows.forEach((r, i) => {
      const y = 13 + i * pitch, ty = y + half(pitch - face.big.h);
      lineText(c, 2, ty, r.line, face, (big ? 66 : 44) + wide);
      const timeX = timeAndExtra(c, face, r, c.w, y + half(pitch - time.h), y + half(pitch - face.extra.h), time);
      c.text((big ? 74 : 50) + wide, ty, r.dir, face.big, timeX - 5);
      strike(c, r, 2, c.w - 2, ty + half(face.big.h));
    });
  }

  // wie drawListed() in skins.cpp
  function listed(c, o, face, rows) {
    const skin = usableSkin(o.skin, o.h), pitch = rowPitch(skin, c.h, sizeOf(o.big), o.footer === ''), f = face.big;
    header(c, o, face.small, face.small, 12, skin === SKIN.frame);
    if (skin !== SKIN.frame) c.fill(0, 11, c.w, 1);
    if (!rows.length) empty(c, o, face.small, 22);
    const slot = extraSlot(c, face), widest = rows.reduce((m, r) => Math.max(m, c.width(r.when, f)), 0);
    const lineCol = (sizeOf(o.big) ? 40 : 30) + wider(face);
    rows.forEach((r, i) => {
      const y = 13 + i * pitch, ty = y + half(pitch - f.h), ey = y + half(pitch - face.extra.h);
      if (skin === SKIN.timetable) {
        c.text(2, ty, r.when, f, c.w);
        c.text(2 + widest + 2, ey, r.extra, face.extra, c.w);
        const x = 2 + widest + slot + 4;
        lineText(c, x, ty, r.line, face, x + lineCol);
        c.text(x + lineCol, ty, r.dir, f, c.w - 1);
        strike(c, r, 2, c.w - 2, ty + half(f.h));
        return;
      }
      lineText(c, skin === SKIN.frame ? 4 : 2, ty, r.line, face, lineCol - 2);
      if (skin === SKIN.boxes) {
        const box = widest + 4, x = c.w - slot - box;
        c.right(x + box - 2, ty, r.when, f);
        c.text(c.w - slot + 3, ey, r.extra, face.extra, c.w);
        c.text(lineCol + 2, ty, r.dir, f, x - 3);
        strike(c, r, 2, c.w - 2, ty + half(f.h));
        c.invert(x, y + 1, box, pitch - 2);
        return;
      }
      const timeX = timeAndExtra(c, face, r, c.w - (skin === SKIN.frame ? 2 : 0), ty, ey, f);
      c.text(lineCol + 2, ty, r.dir, f, timeX - 5);
      strike(c, r, 2, c.w - 2, ty + half(f.h));
      if (skin === SKIN.frame) {
        c.rect(0, y, c.w, pitch - 1);
        for (const cx of [0, c.w - 1]) for (const cy of [y, y + pitch - 2]) c.pixel(cx, cy, 0);
      } else if (i % 2) c.invert(0, y, c.w, pitch);
    });
    footer(c, o, face.small);
  }

  const half3 = n => Math.trunc(n / 3);
  // wie upper() in screen.cpp
  const upper = s => s.replace(/[a-zà-öø-þ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 32));

  function usableSkin(skin, h) {
    if (!(skin >= 0 && skin < SKIN.count)) return SKIN.standard;
    return skin === SKIN.dual && h < 200 ? SKIN.classic : skin;
  }
  // wie layout.cpp: Zeilen bei normaler Schrift, Zeilenhoehe je Groesse 0..3, je [kleines, grosses Display]
  const ROWS = {
    [SKIN.classic]: [[4, 7], [[13, 17], [23, 30], [27, 30], [27, 40]]], [SKIN.retro]: [[4, 8], [[12, 16], [21, 28], [28, 30], [28, 40]]],
    [SKIN.split]: [[3, 5], [[32, 46], [32, 46], [36, 46], [36, 52]]], [SKIN.metro]: [[4, 6], [[14, 18], [22, 40], [28, 40], [28, 44]]],
    [SKIN.dual]: [[4, 4], [[29, 29], [29, 29], [29, 29], [29, 29]]], [SKIN.board]: [[4, 9], [[12, 16], [20, 28], [28, 30], [28, 40]]],
    [SKIN.zebra]: [[0, 0], [[11, 15], [19, 19], [29, 29], [29, 40]]], [SKIN.boxes]: [[0, 0], [[11, 15], [19, 19], [29, 29], [29, 40]]],
    [SKIN.timetable]: [[0, 0], [[11, 15], [19, 19], [29, 29], [29, 40]]], [SKIN.frame]: [[0, 0], [[11, 15], [19, 19], [29, 29], [29, 40]]],
    [SKIN.minimal]: [[5, 7], [[12, 16], [21, 36], [27, 36], [27, 40]]], [SKIN.standard]: [[0, 0], [[10, 14], [18, 18], [27, 27], [27, 38]]]
  };
  const topOf = (s, big) => s === SKIN.standard || s === SKIN.invert ? 14 : s === SKIN.classic ? (big ? 46 : 18)
    : s === SKIN.retro ? 25 : s === SKIN.metro ? 22 : s === SKIN.board ? 31 : 13;
  // wie fit() in layout.cpp
  function fitRows(skin, h, size, noFooter) {
    const s = usableSkin(skin, h), b = h >= 200 ? 1 : 0;
    size = usableSize(size, h);
    if (s === SKIN.focus) return [0, b ? 9 : 5];
    if (s === SKIN.cards) return [0, size === 3 ? 4 : size === 2 ? (b ? 6 : 2) : (b ? 8 : 4)];
    const r = ROWS[s] || ROWS[SKIN.standard], pitch = r[1][size][b], fill = r[0][0] === 0;
    const rows = fill ? Math.trunc((h - 22) / pitch) : Math.max(1, Math.trunc(r[0][b] * r[1][1][b] / pitch));
    if (!noFooter || s === SKIN.dual || s === SKIN.minimal) return [pitch, rows];
    const room = h - topOf(s, b), tight = Math.trunc(room / (rows + 1));
    const least = size === 0 ? (b ? 14 : 9) : size === 1 ? (s === SKIN.split ? 26 : 18) : size === 2 ? 25 : 35;
    if (tight >= least) return [Math.min(pitch, tight), rows + 1];
    return [pitch, Math.max(rows, Math.trunc(room / pitch))];
  }
  const rowPitch = (skin, h, size, noFooter) => fitRows(skin, h, size, noFooter)[0];
  const skinRows = (skin, h, big, noFooter) => fitRows(skin, h, sizeOf(big), noFooter)[1];

  // Dieselben Regeln wie am Geraet (core::buildRows)
  function rows(items, o, hiddenSet, max) {
    const out = [];
    for (const d of items || []) {
      if (out.length >= max) break;
      if (d.min < o.walk || (d.cancelled && !o.cancel) || hiddenSet.has(d.line) || hiddenSet.has(d.line + '\t' + d.dir)) continue;
      if (o.modes && d.mode != null && !(o.modes >> d.mode & 1)) continue;
      // o.delayShow wie core::RowOptions: 2 = Zeit aus dem Fahrplan
      const plan = o.delayShow === 2 ? d.delay || 0 : 0, min = d.min - plan;
      let time = d.time;
      if (plan) {
        const total = (+time.slice(0, 2) * 60 + +time.slice(3, 5) - plan + 1440) % 1440;
        time = String(Math.trunc(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
      }
      const when = o.clock || min > 99 ? time : min <= 0 ? (T.now[o.lang] || T.now[0]) : min + (o.unit === false ? '' : T.min[o.lang] || T.min[0]);
      const extra = d.cancelled ? '' : d.delay && o.delayShow !== 1 ? (d.delay > 0 ? '+' : '') + d.delay : !o.marks || d.live ? '' : '~';
      out.push({ line: d.line, dir: o.plat && d.plat ? `[${d.plat}] ${d.dir}` : d.dir, when, extra, cancelled: !!d.cancelled });
    }
    return out;
  }

  // Fertige Zeilen zeichnen (wie drawDepartures); o braucht w, h, skin, face, big, lang
  function render(o, list) {
    const c = canvas(o.w, o.h), number = o.face >= 0 && o.face < 26 ? o.face : 0, chosen = face(number), skin = usableSkin(o.skin, o.h);
    const size = usableSize(sizeOf(o.big), o.h), fixed = skin === SKIN.focus || skin === SKIN.dual, plain = fixed || skin === SKIN.cards || skin === SKIN.split;
    const doubled = { ...chosen.big, w: chosen.big.w * 2, h: chosen.big.h * 2, zoom: 2 };
    const little = o.h >= 200 ? mini || chosen.big : chosen.small;
    const main = fixed ? chosen.big : size === 3 ? doubled : size === 2 ? xl[number] || chosen.big : size === 0 && !plain ? little : chosen.big;
    const f = { small: chosen.small, huge: chosen.huge, head: chosen.big, big: main, extra: main.h > 20 ? chosen.big : chosen.small };
    c.style.italic = !!o.italic;
    c.style.batText = !!o.batText;
    let shown = list.slice(0, skinRows(skin, o.h, o.big, o.footer === ''));
    if (o.caps) {
      const loud = r => ({ ...r, dir: upper(r.dir) });
      shown = shown.map(loud);
      o = { ...o, rows2: (o.rows2 || []).map(loud) };
    }
    if (skin === SKIN.classic) classic(c, o, f, shown);
    else if (skin === SKIN.retro) retro(c, o, f, shown);
    else if (skin === SKIN.split) split(c, o, f, shown);
    else if (skin === SKIN.metro) metro(c, o, f, shown);
    else if (skin === SKIN.dual) dual(c, o, f, shown);
    else if (skin === SKIN.board) board(c, o, f, shown);
    else if (skin === SKIN.focus) focus(c, o, f, shown);
    else if (skin === SKIN.cards) cards(c, o, f, shown);
    else if (skin === SKIN.minimal) minimal(c, o, f, shown);
    else if (skin >= SKIN.zebra) listed(c, o, f, shown);
    else {
      standard(c, o, f, shown, skin === SKIN.invert);
      if (skin === SKIN.invert) c.invert(0, 0, c.w, c.h);
    }
    c.style.italic = false;
    if (o.invert) c.invert(0, 0, c.w, c.h);
    drawSeason(c, o);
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
    if (o.face >= 1 && extra[o.face] === undefined) loadFace(o.face).then(() => { if (extra[o.face]) draw(target, o); });
    if (usableSize(sizeOf(o.big), o.h) === 2 && xl[o.face] === undefined) loadXl(o.face).then(() => { if (xl[o.face]) draw(target, o); });
    if (sizeOf(o.big) === 0 && o.h >= 200 && !miniAsked) loadMini().then(() => { if (mini) draw(target, o); });
    const max = Math.min(skinRows(o.skin, o.h, o.big, o.footer === ''), o.maxRows || 99);
    const c = render({ ...o, rows2: rows(o.items2, o, o.hidden2 || new Set(), max) }, rows(o.items, o, o.hidden, max));
    target.width = o.w;
    target.height = o.h;
    fit(target);
    const ctx = target.getContext('2d'), img = ctx.createImageData(o.w, o.h);
    c.px.forEach((ink, i) => img.data.set(ink ? [17, 17, 17, 255] : [237, 235, 228, 255], i * 4));
    ctx.putImageData(img, 0, 0);
  }

  return { skinRows, addLang, load, loadFace, loadXl, loadMini, draw, render, fit, seasonOf };
})();
