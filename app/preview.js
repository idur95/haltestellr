// Vorschau: zeichnet das Display wie components/display/screen.cpp (1 Bit)
'use strict';
const Preview = (() => {
  const FONT = { small: [5, 8], big: [8, 16] };   // Breite und Hoehe je Zeichen (Spleen)
  const WEEK = { now: ['jetzt', 'now'], asOf: ['Stand', 'As of'], none: ['Keine erreichbaren Abfahrten', 'No reachable departures'] };

  function hidden(d, set, showCancel) {
    return (d.cancelled && !showCancel) || set.has(d.line) || set.has(d.line + '\t' + d.dir);
  }

  // Dieselben Regeln wie am Geraet (core::buildRows)
  function rows(items, o, max) {
    const out = [];
    for (const d of items) {
      if (out.length >= max) break;
      if (d.min < o.walk || hidden(d, o.hidden, o.cancel)) continue;
      if (o.modes && d.mode != null && !(o.modes >> d.mode & 1)) continue;
      const when = o.clock || d.min > 99 ? d.time : d.min <= 0 ? WEEK.now[o.lang] : d.min + "'";
      const extra = d.cancelled ? 'X' : d.delay ? (d.delay > 0 ? '+' : '') + d.delay : !o.marks || d.live ? '' : '~';
      out.push({ line: d.line, dir: d.dir, when, extra });
    }
    return out;
  }

  function text(c, x, y, str, font, maxW) {
    const [w, h] = FONT[font];
    c.font = `${font === 'big' ? 'bold ' : ''}${h === 8 ? 9 : 15}px monospace`;
    c.textBaseline = 'top';
    let used = 0;
    for (const ch of str) {
      if (used + w > maxW) break;
      c.fillText(ch, x + used, y, w);
      used += w;
    }
  }

  function draw(canvas, o) {
    canvas.width = o.w;
    canvas.height = o.h;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.fillStyle = '#fff';
    c.fillRect(0, 0, o.w, o.h);
    c.fillStyle = '#000';

    const clock = `${WEEK.asOf[o.lang]} ${o.now}`;
    const clockX = o.w - 26 - clock.length * 5;
    text(c, 2, 2, o.stop, 'small', clockX - 4);
    text(c, clockX, 2, clock, 'small', 999);
    if (o.pct >= 0) {
      const x = o.w - 23;
      c.strokeStyle = '#000';
      c.strokeRect(x + .5, 1.5, 18, 8);
      c.fillRect(x + 19, 3, 3, 5);
      c.fillRect(x + 1, 2, Math.floor(17 * Math.min(o.pct, 100) / 100), 7);
    }
    c.fillRect(0, 11, o.w, 1);

    const font = o.big ? 'big' : 'small', pitch = o.big ? 18 : 10, dirX = o.big ? 40 : 30;
    const list = rows(o.items, o, Math.max(0, Math.floor((o.h - 11 - 2 - 9) / pitch)));
    if (!list.length) text(c, 2, 22, WEEK.none[o.lang], 'small', o.w);
    const timeRight = o.w - 26;
    list.forEach((r, i) => {
      const y = 14 + i * pitch;
      const timeX = timeRight - r.when.length * FONT[font][0];
      text(c, 2, y, r.line, font, dirX - 3);
      text(c, dirX, y, r.dir, font, timeX - 5);
      text(c, timeX, y, r.when, font, 999);
      text(c, timeRight + 3, y + (o.big ? 2 : 0), r.extra, 'small', o.w);
    });
    text(c, 2, o.h - 8, o.footer, 'small', o.w);

    // nur Schwarz oder Papierweiss, wie auf dem E-Paper
    const img = c.getImageData(0, 0, o.w, o.h), p = img.data;
    for (let i = 0; i < p.length; i += 4) {
      const dark = p[i] < 150;
      p[i] = dark ? 17 : 237;
      p[i + 1] = dark ? 17 : 235;
      p[i + 2] = dark ? 17 : 228;
    }
    c.putImageData(img, 0, 0);
    return list.length;
  }

  return { draw };
})();
