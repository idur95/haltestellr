// Web-App der Haltestellen-Anzeige. Laeuft auf dem Geraet und, ohne Geraet, als Vorschau mit Beispieldaten.
'use strict';
const $ = id => document.getElementById(id);

// Nur diese Werte duerfen per Link oder Datei uebernommen werden (keine Passwoerter, kein WLAN, keine Update-Quelle)
const PORTABLE = ['walk', 'refresh', 'clock', 'big', 'skin', 'face', 'rows', 'marks', 'cancel', 'modes', 'lang', 'profile', 'sleep', 'nfrom', 'nto'];
const FIELDS = ['walk', 'refresh', 'clock', 'big', 'skin', 'face', 'rows', 'amb', 'ambpin', 'ambn', 'ambbr', 'ambbuf', 'ambcol', 'sleep', 'nfrom', 'nto', 'panel', 'webmin', 'batcal', 'ghrepo', 'autoupd', 'marks', 'cancel', 'lang', 'profile'];

// Deutsch steht im HTML, hier nur Englisch
const EN = {
  title: 'Bus stop display', demoHead: 'Preview without a device', demoText: 'Sample data. Adjust, look, then send it to your device on the same Wi-Fi.', toDevice: 'Send to my device',
  stop: 'Stop', stopName: 'Name of the stop', search: 'Find stop', linesModes: 'Lines and transport types', linesHint: 'Single lines (unchecked = hidden)', saveFilter: 'Save filter', reload: 'Reload',
  walkHead: 'Walking time and interval', walk: 'Walk to the stop', refresh: 'Refresh every (seconds)', night: 'Night pause from / to (hour, -1 = off)',
  display: 'Display', rows: 'Rows on the display', rowsAuto: 'automatic', off: 'off', ambHint: 'Connect LEDs only to 5 V, GND and one free pin. On battery they light only briefly.', ambPin: 'Pin for the data line', ambMode: 'Mode', ambStatic: 'one colour', ambTraffic: 'traffic light (when to leave)', ambColor: 'Colour (for "one colour")', warm: 'warm white', blue: 'blue', red: 'red', ambCount: 'Number of LEDs (1 to 24)', ambBright: 'Brightness in percent', ambBuffer: 'Buffer on top of walking time (minutes)', skin: 'Design', skinDark: 'Dark', skinDual: 'Two stops', face: 'Typeface', faceNarrow: 'Condensed', faceLarge: 'Easy to read', slot1: 'first stop', slot2: 'second stop (bottom)', font: 'Font size (designs Standard and Dark)', fontBig: 'large', fontSmall: 'small, more rows', clock: 'Time format', clockTime: 'clock time (saves battery)', clockMin: 'minutes left', marks: 'Marks (~ = no live data)', show: 'show', omit: 'hide', cancel: 'Cancelled trips', showX: 'show with X', deviceLang: 'Language on the display',
  appLook: 'Look of this app', theme: 'Colours', appLang: 'Language of the app',
  power: 'Power', supply: 'Power supply', usb: 'Mains (USB)', deep: 'Power saving (deep sleep)', deepOn: 'on (battery)', deepOff: 'off (mains only)', batcal: 'Battery correction factor',
  scan: 'Scan networks', network: 'Network (2.4 GHz only)', netName: 'Network name', password: 'Password', showPw: 'Show password', saveWifi: 'Save Wi-Fi and connect',
  access: 'Access and screen', webpw: 'Password for this page (empty = keep, "-" = remove)', webmin: 'Web page stays on (minutes)', panel: 'Screen type (change if blank or striped)',
  auto: 'Update itself once a day', on: 'on', off: 'off', checkNow: 'Check now', file: 'Or choose a haltestelle.bin file', upload: 'Install file', back: 'Go back to another version', install: 'Install this version', repo: 'Update source (GitHub name/project)',
  backup: 'Backup and reset', export: 'Save settings to file', import: 'Load a saved file', sleepNow: 'Sleep now', factory: 'Factory reset', save: 'Save settings',
  tabSetup: 'Setup', tabDesign: 'Design', tabDevice: 'Device'
};
const WORDS = {
  modes: [['Straßenbahn', 'Bus', 'S-Bahn', 'Zug', 'Fähre', 'Sonstiges'], ['Tram', 'Bus', 'S-Bahn', 'Train', 'Ferry', 'Other']],
  quick: [['Alle', 'Nur Bus', 'Nur Tram', 'Nur Züge'], ['All', 'Bus only', 'Tram only', 'Rail only']],
  whole: ['Linie {0} (ganz)', 'Line {0} (all)'], saved: ['Gespeichert', 'Saved'], loading: ['Suche läuft …', 'Searching …'],
  offline: ['Keine Verbindung zum Gerät. Schläft es? PRG-Taste drücken und Seite neu laden.', 'No connection to the device. Asleep? Press PRG and reload.'],
  apply: ['Diese Einstellungen übernehmen?', 'Apply these settings?'], badFile: ['Die Datei passt nicht.', 'This file does not fit.'],
  current: ['Aktuell: ', 'Current: '], noStop: ['Noch keine Haltestelle gewählt.', 'No stop selected yet.'], battery: ['Akku', 'Battery'],
  notReady: ['Die Werte vom Gerät fehlen noch. Seite neu laden.', 'Device values not loaded yet. Reload the page.']
};
// Beispiel aus dem Lastenheft
const DEMO = {
  state: { board: 'Vorschau', w: 250, h: 122, pct: 76, stopName: 'Pirna Bahnhof', walk: 0, refresh: 60, clock: 1, big: 1, skin: 0, face: 0, rows: 0, marks: 1, cancel: 1, modes: 63, lang: 0, profile: 1, sleep: 1, nfrom: -1, nto: -1 },
  items: [['S1', 'Schöna', 4, 0, 2], ['204', 'Liebethal', 7, 2, 1], ['S1', 'Dresden Hbf', 12, 0, 2], ['RE20', 'Litoměřice', 18, 0, 3], ['204', 'Liebethal', 37, 0, 1]]
};

let ui = 0, demo = false, dev = null, items = [], items2 = [], hidden2 = new Set(), hidden = new Set(), depsLoaded = false, saved = '', timer, searchNo = 0, searchTimer;
const word = k => WORDS[k][ui];
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const on = (id, type, fn) => $(id).addEventListener(type, fn);
const modeMask = () => [...document.querySelectorAll('#modebox input')].reduce((m, c, i) => m | (c.checked ? 1 << i : 0), 0);

function say(t, ms = 3500) { const m = $('msg'); m.textContent = t; m.style.display = 'block'; clearTimeout(timer); timer = setTimeout(() => m.style.display = 'none', ms); }
async function get(u) { const r = await fetch(u); if (!r.ok) throw new Error(r.status); const j = await r.json(); if (j.error) throw new Error(j.error); return j; }
async function post(u, data) {
  const r = await fetch(u, { method: 'POST', headers: { 'X-Haltestelle': '1' }, body: new URLSearchParams(data || {}) });
  if (!r.ok) { const t = await r.text(); say(t); throw new Error(t); }
  return r;
}

// ---------- Vorschau ----------
function preview() {
  if (!dev) return;
  $('walkOut').textContent = $('walk').value;
  const t = new Date();
  Preview.draw($('screen'), {
    w: dev.w || 250, h: dev.h || 122, pct: dev.pct, stop: dev.stopName || '', items, hidden,
    skin: +$('skin').value, face: +$('face').value, stop2: dev.stop2Name || '', items2, hidden2,
    now: t.toTimeString().slice(0, 5), walk: +$('walk').value, clock: $('clock').value === '1', big: $('big').value === '1', maxRows: +$('rows').value,
    marks: $('marks').value === '1', cancel: $('cancel').value === '1', modes: modeMask(), lang: +$('lang').value,
    footer: demo || !dev.ip ? 'haltestelle.local' : `Web: ${dev.ip}  haltestelle.local`
  });
}

// ---------- Werte setzen und lesen ----------
function setValues(v) {
  for (const k of FIELDS) if (v[k] != null && $(k)) $(k).value = v[k];
  if (v.modes != null) document.querySelectorAll('#modebox input').forEach((c, i) => c.checked = !v.modes || !!(v.modes >> i & 1));
}
const portable = () => Object.fromEntries(PORTABLE.map(k => [k, k === 'modes' ? modeMask() : +$(k).value]));
// Fremde Werte: nur bekannte Namen mit ganzen Zahlen durchlassen
function clean(o) {
  const out = {};
  for (const k of PORTABLE) if (o && Number.isInteger(o[k])) out[k] = o[k];
  return Object.keys(out).length ? out : null;
}

async function state() {
  dev = await get('/api/state');
  $('info').textContent = `${dev.board} · ${word('battery')} ${dev.pct < 0 ? '?' : dev.pct + ' %'} · ${dev.ip} · ${dev.version}`;
  $('current').textContent = dev.stopName ? word('current') + `${dev.stopName} ${dev.city}` : word('noStop');
  $('panel').replaceChildren(...dev.panels.map((n, i) => { const o = el('option', n); o.value = i; return o; }));
  for (const e of document.querySelectorAll('.big-only')) e.hidden = !(dev.h >= 200);
  $('current2').textContent = dev.h >= 200 && dev.stop2Name ? '2: ' + dev.stop2Name : '';
  const pins = dev.ambPins || [];
  $('ambbox').hidden = !pins.length;
  $('ambpin').replaceChildren(...[-1, ...pins].map(n => { const o = el('option', n < 0 ? (ui ? 'not connected' : 'nicht angeschlossen') : 'IO' + n); o.value = n; return o; }));
  setValues(dev);
  saved = dev.ssid;
  if (!$('ssid').options.length) nets([]);
  preview();
}

// ---------- Linien ----------
function check(label, key) {
  const l = el('label', null, 'check'), c = el('input');
  c.type = 'checkbox';
  c.checked = !hidden.has(key);
  c.onchange = () => { c.checked ? hidden.delete(key) : hidden.add(key); preview(); };
  l.append(c, label);
  return l;
}
function showLines() {
  const map = new Map();
  for (const d of items) { if (!map.has(d.line)) map.set(d.line, new Set()); map.get(d.line).add(d.dir); }
  for (const k of hidden) { const [l, d] = k.split('\t'); if (!map.has(l)) map.set(l, new Set()); if (d) map.get(l).add(d); }
  const box = $('lines');
  box.replaceChildren();
  for (const [line, dirs] of [...map].sort((a, b) => a[0].localeCompare(b[0], 'de', { numeric: true }))) {
    const all = check(word('whole').replace('{0}', line), line);
    all.style.fontWeight = '700';
    box.append(all);
    for (const d of [...dirs].sort()) { const c = check('→ ' + d, line + '\t' + d); c.style.marginLeft = '24px'; box.append(c); }
  }
}
async function loadDeps() {
  depsLoaded = false;
  try {
    const j = await get('/api/departures');
    items = j.items;
    hidden = new Set(j.hidden);
    depsLoaded = true;
    showLines();
    preview();
    if (dev.h >= 200 && dev.stop2Name) {
      const k = await get('/api/departures?slot=2');
      items2 = k.items;
      hidden2 = new Set(k.hidden);
      preview();
    }
  } catch (e) { $('lines').textContent = e.message; }
}

// ---------- Haltestelle und WLAN ----------
async function search() {
  clearTimeout(searchTimer);
  const q = $('q').value.trim(), box = $('hits'), no = ++searchNo;
  if (q.length < 3) { box.textContent = ui ? 'Enter at least 3 letters.' : 'Bitte mindestens 3 Buchstaben eingeben.'; return; }
  box.textContent = word('loading');
  try {
    const list = await get(`/api/search?q=${encodeURIComponent(q)}`);
    if (no !== searchNo) return;   // inzwischen wurde neu gesucht
    box.replaceChildren(...list.map(h => {
      const d = el('div', `${h.name} (${h.city})`, 'item');
      d.onclick = async () => { await post('/api/stop', { id: h.id, name: h.name, city: h.city, slot: $('slot').value }); box.replaceChildren(); $('q').value = ''; say(word('saved')); await state(); await loadDeps(); };
      return d;
    }));
    if (!list.length) box.textContent = ui ? 'Nothing found. VVO only covers the Dresden area.' : 'Nichts gefunden. VVO kennt nur Dresden und Umgebung.';
  } catch (e) { if (no === searchNo) box.textContent = e instanceof TypeError ? word('offline') : e.message; }
}
function nets(list) {
  const sel = $('ssid'), before = sel.value;
  const names = [...new Set([saved, ...list].filter(Boolean))];
  const opt = (text, value) => { const o = el('option', text); o.value = value; return o; };
  sel.replaceChildren(opt(ui ? '– choose a network –' : '– Netzwerk wählen –', ''), ...names.map(n => opt(n === saved ? n + ' ✓' : n, n)), opt(ui ? 'Other: type the name …' : 'Anderes: Name eintippen …', '*'));
  sel.value = before && [...sel.options].some(o => o.value === before) ? before : saved;
  $('otherbox').hidden = sel.value !== '*';
}
async function scan() {
  const b = $('scanbtn');
  b.disabled = true;
  say(word('loading'), 15000);
  try { const l = await get('/api/scan'); nets(l); say(l.length + (ui ? ' networks found' : ' Netze gefunden')); }
  catch (e) { say(e instanceof TypeError ? word('offline') : e.message, 6000); }
  b.disabled = false;
}
async function saveWifi() {
  const s = $('ssid').value === '*' ? $('ssidm').value : $('ssid').value;
  if (!s) { say(ui ? 'Choose a network first' : 'Zuerst ein Netzwerk auswählen'); return; }
  await post('/api/wifi', { ssid: s, pass: $('wpw').value });
  say(ui ? 'Saved. The device restarts; reconnect to your Wi-Fi.' : 'Gespeichert. Gerät startet neu, dann wieder mit deinem WLAN verbinden.', 15000);
}

// ---------- Speichern ----------
async function saveSettings() {
  if (!dev || demo) { say(word('notReady')); return; }   // sonst wuerden leere Felder gespeichert
  const d = { modes: modeMask() };
  for (const k of [...FIELDS, 'webpw']) d[k] = $(k).value;
  await post('/api/settings', d);
  $('webpw').value = '';
  say(word('saved'));
  await state();
  loadDeps();
}
async function saveFilter() {
  if (!depsLoaded) { say(word('notReady')); return; }
  await post('/api/filter', { hidden: [...hidden].join('\n') });
  say(word('saved'));
  loadDeps();
}

// ---------- Uebertragen und Sichern ----------
const toBase64 = o => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64 = s => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')));

function take(values) {
  if (!values) { say(word('badFile')); return; }
  const list = Object.entries(values).map(([k, v]) => `${k}: ${v}`).join('\n');
  if (!confirm(word('apply') + '\n\n' + list)) return;
  setValues(values);
  preview();
  if (!demo) saveSettings();
}
function applyLink() {
  const raw = new URLSearchParams(location.search).get('apply');
  if (!raw) return;
  history.replaceState(null, '', location.pathname);   // nicht beim Neuladen noch einmal fragen
  try { take(raw.length < 2000 ? clean(fromBase64(raw)) : null); } catch (e) { say(word('badFile')); }
}
function exportFile() {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(portable(), null, 2)], { type: 'application/json' }));
  a.download = 'haltestelle-einstellungen.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
async function importFile() {
  const f = $('importFile').files[0];
  if (!f) return;
  try { take(f.size < 10000 ? clean(JSON.parse(await f.text())) : null); } catch (e) { say(word('badFile')); }
  $('importFile').value = '';
}

// ---------- Update ----------
const again = t => { say(t, 20000); setTimeout(() => location.reload(), 20000); };
async function update(url, data) {
  say(ui ? 'Loading, up to 2 minutes …' : 'Bitte bis zu 2 Minuten warten …', 120000);
  try {
    const j = await (await post(url, data)).json();
    if (j.error) throw new Error(j.error);
    j.restart ? again(j.msg) : say(j.msg);
  } catch (e) { say(e.message, 8000); }
}
async function versions() {
  const v = await get('/api/versions'), b = $('backbtn');
  b.disabled = !v.previous;
  b.textContent = v.previous ? (ui ? 'Back to version ' : 'Zurück auf Version ') + v.previous : (ui ? 'No previous version' : 'Keine vorherige Version');
  $('version').replaceChildren(...(v.list.length ? v.list : ['']).map(n => { const o = el('option', n || '–'); o.value = n; return o; }));
}
async function upload() {
  const f = $('fw').files[0];
  if (!f) { say(ui ? 'Choose the file first' : 'Zuerst die Datei auswählen'); return; }
  say(ui ? 'Transferring …' : 'Wird übertragen …', 120000);
  try {
    const r = await fetch('/api/update', { method: 'POST', headers: { 'X-Haltestelle': '1' }, body: f });
    if (!r.ok) throw new Error(await r.text());
    again(ui ? 'Installed, restarting …' : 'Aufgespielt, Gerät startet neu …');
  } catch (e) { say(e.message, 8000); }
}

// ---------- Aufbau ----------
function translate() {
  document.documentElement.lang = ui ? 'en' : 'de';
  for (const e of document.querySelectorAll('[data-t]')) {
    e.dataset.de = e.dataset.de || e.textContent;
    e.textContent = ui ? EN[e.dataset.t] || e.dataset.de : e.dataset.de;
  }
  const mask = document.querySelector('#modebox input') ? modeMask() : 63;
  $('modebox').replaceChildren(...word('modes').map((n, i) => {
    const l = el('label', null, 'check'), c = el('input');
    c.type = 'checkbox';
    c.checked = !!(mask >> i & 1);
    c.onchange = preview;
    l.append(c, n);
    return l;
  }));
  const masks = [63, 2, 1, 12];   // alle, Bus, Tram, S-Bahn und Zug
  $('quick').replaceChildren(...word('quick').map((n, i) => { const b = el('button', n, 'g'); b.onclick = () => { setValues({ modes: masks[i] }); preview(); }; return b; }));
}
function remember(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* privates Fenster */ } }
function recall(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }

function wire() {
  for (const b of document.querySelectorAll('nav button')) b.onclick = () => {
    for (const x of document.querySelectorAll('nav button')) x.classList.toggle('on', x === b);
    for (const t of document.querySelectorAll('.tab')) t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab);
    scrollTo(0, 0);
  };
  for (const k of ['walk', 'clock', 'big', 'skin', 'face', 'rows', 'marks', 'cancel', 'lang']) on(k, 'input', preview);
  on('theme', 'change', () => { document.documentElement.dataset.theme = $('theme').value; remember('theme', $('theme').value); });
  on('appLang', 'change', () => { ui = +$('appLang').value; remember('appLang', ui); translate(); if (depsLoaded || demo) showLines(); if (!demo) { state(); versions().catch(() => {}); } });
  on('q', 'input', () => { clearTimeout(searchTimer); if ($('q').value.trim().length >= 3) searchTimer = setTimeout(search, 800); else { searchNo++; $('hits').replaceChildren(); } });
  on('q', 'keydown', e => { if (e.key === 'Enter') search(); });
  on('ssid', 'change', () => $('otherbox').hidden = $('ssid').value !== '*');
  on('showPw', 'change', () => $('wpw').type = $('showPw').checked ? 'text' : 'password');
  const click = { searchBtn: search, filterBtn: saveFilter, reloadBtn: loadDeps, saveBtn: saveSettings, scanbtn: scan, wifiBtn: saveWifi, exportBtn: exportFile,
    checkBtn: () => update('/api/github'), uploadBtn: upload,
    installBtn: () => { const v = $('version').value; if (v && confirm(v + '?')) update('/api/install', { version: v }); },
    backbtn: async () => { if (!confirm($('backbtn').textContent + '?')) return; await post('/api/rollback'); again('…'); },
    sleepBtn: async () => { await post('/api/sleep'); say(ui ? 'Sleeping. PRG wakes it.' : 'Gerät schläft. PRG-Taste weckt es.'); },
    resetBtn: async () => { if (!confirm(ui ? 'Delete Wi-Fi, stop, filter and password?' : 'WLAN, Haltestelle, Filter und Passwort löschen?')) return; await post('/api/reset'); say('OK'); },
    applyBtn: () => { location.href = 'http://haltestelle.local/?apply=' + toBase64(portable()); } };
  for (const [id, fn] of Object.entries(click)) on(id, 'click', fn);
  on('importFile', 'change', importFile);
}

function startDemo() {
  demo = true;
  document.body.classList.add('demo');
  if (location.protocol === 'https:') {   // gehostete Fassung: installierbar und offline
    const l = el('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l);
    if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => {});
    const s = el('script'); s.src = 'ble.js'; document.body.append(s);   // Bluetooth gibt es nur ueber https
  }
  dev = DEMO.state;
  const t = Date.now();
  items = DEMO.items.map(([line, dir, min, delay, mode]) => ({ line, dir, min, delay, mode, live: true, cancelled: false, time: new Date(t + min * 60000).toTimeString().slice(0, 5) }));
  $('info').textContent = 'Demo';
  setValues(dev);
  showLines();
  preview();
}

async function start() {
  ui = +(recall('appLang') || 0);
  const theme = recall('theme') || 'dark';
  document.documentElement.dataset.theme = theme;
  $('theme').value = theme;
  $('appLang').value = ui;
  translate();
  wire();
  addEventListener('resize', () => Preview.fit($('screen')));
  Preview.load('fonts.bin').then(preview).catch(() => {});
  addEventListener('unhandledrejection', e => { if (e.reason instanceof TypeError) say(word('offline'), 8000); });
  try { await state(); }
  catch (e) {
    // kein Geraet dahinter (z. B. auf GitHub Pages): Vorschau mit Beispieldaten
    if (location.hostname.endsWith('github.io') || location.protocol === 'file:' || e.message === '404') startDemo();
    else $('info').textContent = e instanceof TypeError ? word('offline') : e.message;
    applyLink();
    return;
  }
  if (dev.ap) scan();
  await loadDeps();
  applyLink();
  versions().catch(() => {});
}
start();
