// Web-App der Haltestellen-Anzeige. Laeuft auf dem Geraet und, ohne Geraet, als Vorschau mit Beispieldaten.
'use strict';
const $ = id => document.getElementById(id);

// Nur diese Werte duerfen per Link oder Datei uebernommen werden (keine Passwoerter, kein WLAN, keine Update-Quelle)
const PORTABLE = ['walk', 'refresh', 'clock', 'big', 'skin', 'face', 'caps', 'rows', 'marks', 'cancel', 'modes', 'plat', 'anim', 'season', 'italic', 'unit', 'invert', 'motion', 'battext', 'delay', 'full', 'lang', 'profile', 'sleep', 'nfrom', 'nto'];
const FIELDS = ['walk', 'refresh', 'clock', 'big', 'skin', 'face', 'caps', 'foot', 'rows', 'amb', 'ambpin', 'ambn', 'ambbr', 'ambbuf', 'ambcol', 'mqhost', 'mqport', 'mquser', 'sleep', 'nfrom', 'nto', 'panel', 'webmin', 'batcal', 'ghrepo', 'autoupd', 'beta', 'lanjoin', 'mourl', 'mocontact', 'marks', 'cancel', 'plat', 'anim', 'season', 'italic', 'unit', 'invert', 'motion', 'battext', 'delay', 'full', 'lang', 'profile'];

// Deutsch steht im HTML, Englisch hier, die uebrigen Sprachen in lang.json
const EN = {
  title: 'Bus stop display', demoHead: 'Preview without a device', demoText: 'Sample data. Adjust, look, then send it to your device on the same Wi-Fi.', toDevice: 'Send to my device',
  region: 'Area', tflIntro: 'London needs a free key from TfL. Get it once and enter it here:', tfl1: 'Register at TfL and confirm the e-mail', tfl2: 'Under “Products” subscribe to “500 requests”', tfl3: 'Copy the key from your profile and paste it below', tflLink: 'Open the TfL page', tflSave: 'Save key', tflStored: 'A key is stored.', ownServer: 'Own server (MOTIS)', moIntro: 'For servers with the MOTIS interface: your own, or one you have permission to use. Nothing is preset.', moTransitous: 'Transitous only allows non-commercial open-source use and asks for a contact.', moUrl: 'Server address', moKey: 'Login (key), if needed', moContact: 'Contact (e-mail or web page)', moSave: 'Save server', moStored: 'A login is stored.', licHead: 'Unlock', licDevice: 'Device number for purchase:', licActive: 'Unlocked:', licKey: 'Licence key or voucher code', licSave: 'Unlock', licFree: 'Free version', channel: 'Update channel', chStable: 'released versions', chTest: 'test versions', rEfa: 'German transit authority (EFA server)', rAt: 'Vienna (Wiener Linien)', rBe: 'Belgium (rail)', rNo: 'Norway', rFi: 'Finland', rJs: 'Own source (JSON)', atHint: 'Vienna has no search: enter the RBL number of your stop.', efaIntro: 'Many German transit authorities run an EFA server. Enter the address up to “/XML_…”. Ask for permission before selling.', jsIntro: 'An address that returns departures in the simple JSON format. Then enter a name above and search.', fiIntro: 'Finland needs a free key from digitransit.fi.', lanJoin: 'Pro Plus: unlock from a main device on the same Wi-Fi', lanHint: 'The main device needs a Pro Plus package and must run on mains power without deep sleep. Then press “Save settings” below.', lanOn: 'Unlocked by the main device.', animAuto: 'matching the vehicle', animTram: 'Tram', animBus: 'Bus', animMetro: 'S-Bahn and underground', animIce: 'ICE', animSteam: 'Steam engine', animShip: 'Ship', spring: 'Spring meadow', summer: 'Summer beach', autumn: 'Autumn leaves', motion: 'Moving background (mains power recommended)', battext: 'Battery level as a number', delayShow: 'Delay', delayBoth: 'included, with “+2”', delayIn: 'included only', delayPlan: 'timetable time, with “+2”', licHint: 'Free version: the device shows more designs, fonts, filters, animations, ambient light and Home Assistant only with a package (under System). You can still try them in the preview.', saxony: 'Saxony (VVO)', swiss: 'Switzerland', stop: 'Stop', stopName: 'Name of the stop', search: 'Find stop', linesModes: 'Lines and transport types', linesHint: 'Single lines (unchecked = hidden)', saveFilter: 'Save filter', reload: 'Reload',
  walkHead: 'Walking time and interval', walk: 'Walk to the stop', refresh: 'Refresh every (seconds)', night: 'Night pause from / to (hour, -1 = off)',
  display: 'Display', haHint: 'Enter the address of the MQTT broker and the device shows up in Home Assistant by itself. Empty = off. On battery, values only arrive when it wakes.', haHost: 'Address (e.g. 192.168.1.50)', haUser: 'User', haPass: 'Password (empty = keep, - = delete)', rows: 'Rows on the display', rowsAuto: 'automatic', off: 'off', ambHint: 'Connect LEDs only to 5 V, GND and one free pin. On battery they light only briefly.', ambPin: 'Pin for the data line', ambMode: 'Mode', ambStatic: 'one colour', ambTraffic: 'traffic light (when to leave)', ambColor: 'Colour (for "one colour")', warm: 'warm white', blue: 'blue', red: 'red', ambCount: 'Number of LEDs (1 to 24)', ambBright: 'Brightness in percent', ambBuffer: 'Buffer on top of walking time (minutes)', skin: 'Design', skinDark: 'Dark', skinDual: 'Two stops', skinBoard: 'Departure board', skinFocus: 'Big time', skinCards: 'Cards', skinMinimal: 'Minimal', faceBold: 'Bold', caps: 'Destinations', capsOff: 'normal', plat: 'Platform or stop letter', anim: 'Animation on departure (experimental)', animL: 'Wheel loader', animT: 'Train', season: 'Sky and season', capsOn: 'IN CAPITALS', foot: 'Footer (empty = web address, - = none)', face: 'Typeface', faceNarrow: 'Condensed', faceLarge: 'Easy to read', slot1: 'first stop', slot2: 'second stop (bottom)', font: 'Font size', fontBig: 'large, fewer rows', fontMid: 'normal', fontXl: 'very large', italic: 'Slant', upright: 'upright', slanted: 'italic', animNow: 'Show animation now', skinBoxes: 'Boxes', skinTimetable: 'Timetable', skinFrame: 'Frames', invert: 'Invert colours (every design)', seasonAuto: 'Season by date', snow: 'Snow', stars: 'Shooting stars (clear sky)', unit: '"min" after the minutes', full: 'Full refresh every Nth update (1 = always, up to 100)', fontSmall: 'small, more rows', clock: 'Time format', clockTime: 'clock time (saves battery)', clockMin: 'minutes left', marks: 'Marks (~ = no live data)', show: 'show', omit: 'hide', cancel: 'Cancelled trips', showX: 'show struck through', deviceLang: 'Language on the display',
  appLook: 'Look of this app', theme: 'Colours', appLang: 'Language of the app',
  power: 'Power', supply: 'Power supply', usb: 'Mains (USB)', deep: 'Power saving (deep sleep)', deepOn: 'on (battery)', deepOff: 'off (mains only)', batcal: 'Battery correction factor',
  scan: 'Scan networks', network: 'Network (2.4 GHz only)', netName: 'Network name', password: 'Password', showPw: 'Show password', saveWifi: 'Save Wi-Fi and connect',
  access: 'Access and screen', webpw: 'Password for this page (empty = keep, "-" = remove)', webmin: 'Web page stays on (minutes)', panel: 'Screen type (change if blank or striped)',
  auto: 'Update itself once a day', on: 'on', off: 'off', checkNow: 'Check now', file: 'Or choose a haltestelle.bin file', upload: 'Install file', back: 'Go back to another version', install: 'Install this version', repo: 'Update source (GitHub name/project)',
  backup: 'Backup and reset', export: 'Save settings to file', import: 'Load a saved file', sleepNow: 'Sleep now', factory: 'Factory reset', save: 'Save settings', testImage: 'Show test image',
  tabSetup: 'Setup', tabDesign: 'Design', tabDevice: 'Device', tabSystem: 'System'
};
const WORDS = {
  modes: [['Straßenbahn', 'Bus', 'S-Bahn', 'Regionalzug', 'Fähre', 'Sonstiges', 'U-Bahn', 'Fernzug'], ['Tram', 'Bus', 'S-Bahn', 'Regional train', 'Ferry', 'Other', 'Underground', 'Long distance']],
  quick: [['Alle', 'Nur Bus', 'Nur Tram', 'Nur Züge'], ['All', 'Bus only', 'Tram only', 'Rail only']],
  whole: ['Linie {0} (ganz)', 'Line {0} (all)'], saved: ['Gespeichert', 'Saved'], loading: ['Suche läuft …', 'Searching …'],
  offline: ['Keine Verbindung zum Gerät. Schläft es? PRG-Taste drücken und Seite neu laden.', 'No connection to the device. Asleep? Press PRG and reload.'],
  apply: ['Diese Einstellungen übernehmen?', 'Apply these settings?'], badFile: ['Die Datei passt nicht.', 'This file does not fit.'],
  current: ['Aktuell: ', 'Current: '], noStop: ['Noch keine Haltestelle gewählt.', 'No stop selected yet.'], battery: ['Akku', 'Battery'],
  notConnected: ['nicht angeschlossen', 'not connected'], min3: ['Bitte mindestens 3 Buchstaben eingeben.', 'Enter at least 3 letters.'],
  nothing: ['Nichts gefunden in diesem Gebiet.', 'Nothing found in this area.'], chooseNet: ['– Netzwerk wählen –', '– choose a network –'],
  otherNet: ['Anderes: Name eintippen …', 'Other: type the name …'], netsFound: ['Netze gefunden', 'networks found'], chooseFirst: ['Zuerst ein Netzwerk auswählen', 'Choose a network first'],
  wifiSaved: ['Gespeichert. Gerät startet neu, dann wieder mit deinem WLAN verbinden.', 'Saved. The device restarts; reconnect to your Wi-Fi.'],
  wait2: ['Bitte bis zu 2 Minuten warten …', 'Loading, up to 2 minutes …'], backTo: ['Zurück auf Version ', 'Back to version '], noPrevious: ['Keine vorherige Version', 'No previous version'], licFree: ['Gratis-Fassung', 'Free version'],
  chooseFile: ['Zuerst die Datei auswählen', 'Choose the file first'], transferring: ['Wird übertragen …', 'Transferring …'], installed: ['Aufgespielt, Gerät startet neu …', 'Installed, restarting …'],
  size0: ['klein', 'small'], size1: ['normal', 'normal'], size2: ['groß', 'large'], size3: ['sehr groß', 'very large'], rowsAuto: ['automatisch', 'automatic'], sleeping: ['Gerät schläft. PRG-Taste weckt es.', 'Sleeping. PRG wakes it.'], confirmReset: ['WLAN, Haltestelle, Filter und Passwort löschen?', 'Delete Wi-Fi, stop, filter and password?'],
  notReady: ['Die Werte vom Gerät fehlen noch. Seite neu laden.', 'Device values not loaded yet. Reload the page.']
};
// Beispiel aus dem Lastenheft
const DEMO = {
  state: { board: 'Vorschau', w: 250, h: 122, pct: 76, stopName: 'Pirna Bahnhof', walk: 0, refresh: 60, clock: 1, big: 1, skin: 0, face: 0, caps: 0, rows: 0, marks: 1, cancel: 1, modes: 255, plat: 0, anim: 0, season: 0, italic: 0, unit: 1, invert: 0, motion: 0, battext: 0, delay: 0, full: 1, lang: 0, profile: 1, sleep: 1, nfrom: -1, nto: -1 },
  items: [['S1', 'Schöna', 4, 0, 2], ['204', 'Liebethal', 7, 2, 1], ['S1', 'Dresden Hbf', 12, 0, 2], ['RE20', 'Litoměřice', 18, 0, 3], ['204', 'Liebethal', 37, 0, 1]]
};

let more = {}, ui = 0, demo = false, dev = null, items = [], items2 = [], hidden2 = new Set(), hidden = new Set(), depsLoaded = false, saved = '', timer, searchNo = 0, searchTimer;
// ui: 0 Deutsch, 1 Englisch, 2.. aus lang.json (fehlt etwas, gilt Englisch)
const LANGS = ['de', 'en', 'fr', 'it', 'es', 'cs', 'ja'];
const word = k => (ui > 1 && more[LANGS[ui]]?.w[k]) || WORDS[k][ui ? 1 : 0];
async function loadLangs() {
  if (more.fr) return;
  try {
    more = await (await fetch('lang.json')).json();
    LANGS.forEach((l, i) => { if (more[l]) Preview.addLang(i, more[l].p); });
  } catch (e) { /* ohne die Datei bleibt es bei Deutsch und Englisch */ }
}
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
  showFace();
  $('walkOut').textContent = $('walk').value;
  const large = (dev.h || 122) >= 200;
  $('big').max = large ? 3 : 2;
  $('rows').max = large ? 20 : 10;
  $('bigOut').textContent = word('size' + $('big').value);
  const want = +$('rows').value, fit = Preview.skinRows(+$('skin').value, dev.h || 122, +$('big').value, $('foot').value === '-');
  $('rowsOut').textContent = !want ? `${word('rowsAuto')} (${fit})` : want > fit ? `${want} → ${fit}` : String(want);
  const t = new Date();
  Preview.draw($('screen'), {
    w: dev.w || 250, h: dev.h || 122, pct: dev.pct, stop: dev.stopName || '', items, hidden,
    skin: +$('skin').value, face: +$('face').value, stop2: dev.stop2Name || '', items2, hidden2,
    now: t.toTimeString().slice(0, 5), walk: +$('walk').value, clock: $('clock').value === '1', unit: $('unit').value === '1', invert: $('invert').value === '1', batText: $('battext').value === '1', delayShow: +$('delay').value, big: +$('big').value, italic: $('italic').value === '1', maxRows: +$('rows').value,
    season: [0, Preview.seasonOf(t), 1, 4, 5, 6, 7][+$('season').value], caps: $('caps').value === '1', plat: $('plat').value === '1', marks: $('marks').value === '1', cancel: $('cancel').value === '1', modes: modeMask(), lang: +$('lang').value,
    footer: $('foot').value === '-' ? '' : $('foot').value || (demo || !dev.ip ? 'haltestelle.local' : `Web: ${dev.ip}  haltestelle.local`)
  });
}

// ---------- Werte setzen und lesen ----------
function setValues(v) {
  // erst die Grenzen, sonst kappt der Regler grosse Werte
  const large = (v.h || dev?.h || 122) >= 200;
  $('big').max = large ? 3 : 2;
  $('rows').max = large ? 20 : 10;
  for (const k of FIELDS) if (v[k] != null && $(k)) $(k).value = v[k];
  if (v.modes != null) document.querySelectorAll('#modebox input').forEach((c, i) => c.checked = !v.modes || !!(v.modes >> i & 1));
}
const portable = () => Object.fromEntries(PORTABLE.map(k => [k, k === 'modes' ? modeMask() : +$(k).value]));
// Fremde Werte: nur bekannte Namen mit ganzen Zahlen durchlassen
function clean(o) {
  const out = {};
  for (const k of PORTABLE) if (o && Number.isInteger(o[k])) out[k] = o[k];
  // aeltere Apps kennen nur sechs Verkehrsmittel: U-Bahn und Fernzug mitnehmen (wie core::upgradeModes)
  if (out.modes != null && out.plat === undefined) out.modes = out.modes === 63 ? 255 : out.modes | (out.modes & 8 ? 128 : 0) | (out.modes & 32 ? 64 : 0);
  return Object.keys(out).length ? out : null;
}

// gemerkte Haltestellen: antippen wechselt, x vergisst
function favList() {
  const list = dev.favs || [];
  $('favs').replaceChildren(...(list.length < 2 ? [] : list.map(f => {
    const row = el('div'), use = el('button', (f.id === dev.stopId ? '✓ ' : '') + f.name, 'g'), drop = el('button', '×', 'g');
    use.onclick = async () => { await post('/api/stop', f); await state(); loadDeps(); };
    drop.onclick = async () => { await post('/api/forget', { id: f.id }); state(); };
    row.append(use, drop);
    return row;
  })));
}

async function state() {
  dev = await get('/api/state');
  $('info').textContent = `${dev.board} · ${word('battery')} ${dev.pct < 0 ? '?' : dev.pct + ' %'} · ${dev.ip} · ${dev.version}`;
  $('current').textContent = dev.stopName ? word('current') + `${dev.stopName} ${dev.city}` : word('noStop');
  $('panel').replaceChildren(...dev.panels.map((n, i) => { const o = el('option', n); o.value = i; return o; }));
  for (const e of document.querySelectorAll('.big-only')) e.hidden = !(dev.h >= 200);
  $('tflOk').hidden = !dev.tflset;
  $('moOk').hidden = !dev.mokeyset;
  // Pakete nach ihren Merkmalen benennen (Bits wie core/license.h)
  const packs = [[0x001C, 'Design & Ambilight'], [0x0042, 'Pro'], [0x0100, 'Smart Home'], [0x0220, 'Founder']].filter(([m]) => (dev.lic & m) === m).map(p => p[1]);
  $('licid').textContent = dev.id || '';
  $('borrowed').hidden = !dev.borrowed;
  window.firstStart?.(dev).catch(() => {});
  for (const k of ['efaurl', 'jsurl']) if (document.activeElement !== $(k)) $(k).value = dev[k] || '';
  $('fiOk').hidden = !dev.fikeyset;
  $('licOn').textContent = packs.join(', ') || word('licFree');
  $('licHint').hidden = (dev.lic & 0x005E) === 0x005E;
  $('current2').textContent = dev.h >= 200 && dev.stop2Name ? '2: ' + dev.stop2Name : '';
  const pins = dev.ambPins || [];
  $('ambbox').hidden = !pins.length;
  $('ambpin').replaceChildren(...[-1, ...pins].map(n => { const o = el('option', n < 0 ? (word('notConnected')) : 'IO' + n); o.value = n; return o; }));
  if (dev.lang > 1) await loadLangs();
  setValues(dev);
  favList();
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
  if (q.length < 3) { box.textContent = word('min3'); return; }
  box.textContent = word('loading');
  try {
    const list = await get(`/api/search?q=${encodeURIComponent(q)}&r=${$('region').value}`);
    if (no !== searchNo) return;   // inzwischen wurde neu gesucht
    box.replaceChildren(...list.map(h => {
      const d = el('div', h.city ? `${h.name} (${h.city})` : h.name, 'item');
      d.onclick = async () => { await post('/api/stop', { id: h.id, name: h.name, city: h.city, slot: $('slot').value }); box.replaceChildren(); $('q').value = ''; say(word('saved')); await state(); await loadDeps(); };
      return d;
    }));
    if (!list.length) box.textContent = word('nothing');
  } catch (e) { if (no === searchNo) box.textContent = e instanceof TypeError ? word('offline') : e.message; }
}
function nets(list) {
  const sel = $('ssid'), before = sel.value;
  const names = [...new Set([saved, ...list].filter(Boolean))];
  const opt = (text, value) => { const o = el('option', text); o.value = value; return o; };
  sel.replaceChildren(opt(word('chooseNet'), ''), ...names.map(n => opt(n === saved ? n + ' ✓' : n, n)), opt(word('otherNet'), '*'));
  sel.value = before && [...sel.options].some(o => o.value === before) ? before : saved;
  $('otherbox').hidden = sel.value !== '*';
}
async function scan() {
  const b = $('scanbtn');
  b.disabled = true;
  say(word('loading'), 15000);
  try { const l = await get('/api/scan'); nets(l); say(l.length + (' ' + word('netsFound'))); }
  catch (e) { say(e instanceof TypeError ? word('offline') : e.message, 6000); }
  b.disabled = false;
}
async function saveWifi() {
  const s = $('ssid').value === '*' ? $('ssidm').value : $('ssid').value;
  if (!s) { say(word('chooseFirst')); return; }
  await post('/api/wifi', { ssid: s, pass: $('wpw').value });
  say(word('wifiSaved'), 15000);
}

// ---------- Speichern ----------
async function saveSettings() {
  if (!dev || demo) { say(word('notReady')); return; }   // sonst wuerden leere Felder gespeichert
  const d = { modes: modeMask() };
  for (const k of [...FIELDS, 'webpw', 'mqpw', 'tflkey', 'mokey', 'lickey', 'fikey']) d[k] = $(k).value;
  await post('/api/settings', d);
  $('webpw').value = '';
  $('mqpw').value = '';
  $('tflkey').value = '';
  $('mokey').value = '';
  $('lickey').value = '';
  $('fikey').value = '';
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
  say(word('wait2'), 120000);
  try {
    const j = await (await post(url, data)).json();
    if (j.error) throw new Error(j.error);
    j.restart ? again(j.msg) : say(j.msg);
  } catch (e) { say(e.message, 8000); }
}
async function versions() {
  const v = await get('/api/versions'), b = $('backbtn');
  b.disabled = !v.previous;
  b.textContent = v.previous ? (word('backTo')) + v.previous : (word('noPrevious'));
  $('version').replaceChildren(...(v.list.length ? v.list : ['']).map(n => { const o = el('option', n || '–'); o.value = n; return o; }));
}
async function upload() {
  const f = $('fw').files[0];
  if (!f) { say(word('chooseFile')); return; }
  say(word('transferring'), 120000);
  try {
    const r = await fetch('/api/update', { method: 'POST', headers: { 'X-Haltestelle': '1' }, body: f });
    if (!r.ok) throw new Error(await r.text());
    again(word('installed'));
  } catch (e) { say(e.message, 8000); }
}

// ---------- Aufbau ----------
function translate() {
  document.documentElement.lang = LANGS[ui];
  for (const e of document.querySelectorAll('[data-t]')) {
    e.dataset.de = e.dataset.de || e.textContent;
    const k = e.dataset.t;
    e.textContent = ui ? (ui > 1 && more[LANGS[ui]]?.t[k]) || EN[k] || e.dataset.de : e.dataset.de;
  }
  const mask = document.querySelector('#modebox input') ? modeMask() : 255;
  $('modebox').replaceChildren(...word('modes').map((n, i) => {
    const l = el('label', null, 'check'), c = el('input');
    c.type = 'checkbox';
    c.checked = !!(mask >> i & 1);
    c.onchange = preview;
    l.append(c, n);
    return l;
  }));
  const masks = [255, 2, 1, 140];   // alle, Bus, Tram, S-Bahn und Zuege
  $('quick').replaceChildren(...word('quick').map((n, i) => { const b = el('button', n, 'g'); b.onclick = () => { setValues({ modes: masks[i] }); preview(); }; return b; }));
}
// ---------- Schriftauswahl mit Mustern ----------
let samples = null;
function sampleImage(i) {
  const c = el('canvas');
  c.width = 200;
  c.height = 20;
  const ctx = c.getContext('2d'), img = ctx.createImageData(200, 20);
  for (let p = 0; p < 4000; p++) img.data.set(samples[i * 500 + (p >> 3)] & (0x80 >> (p % 8)) ? [17, 17, 17, 255] : [237, 235, 228, 255], p * 4);
  ctx.putImageData(img, 0, 0);
  return c;
}
// das Auswahlfeld bleibt fuer den Wert zustaendig, angezeigt werden die Muster
function showFace() {
  if (!samples) return;
  const now = +$('face').value;
  $('faceBtn').replaceChildren(sampleImage(now));
  [...$('faceList').children].forEach((b, i) => b.classList.toggle('on', i === now));
}
async function faces() {
  const answer = await fetch('samples.bin');
  if (!answer.ok) return;
  samples = new Uint8Array(await answer.arrayBuffer());
  $('faceList').replaceChildren(...[...$('face').options].map((o, i) => {
    const b = el('button', null, 'g');
    b.type = 'button';
    b.title = o.textContent;
    b.setAttribute('aria-label', o.textContent);
    b.append(sampleImage(i));
    b.onclick = () => { $('face').value = i; $('faceList').hidden = true; $('face').dispatchEvent(new Event('input')); showFace(); };
    return b;
  }));
  $('face').hidden = true;
  $('faceBtn').hidden = false;
  showFace();
}

function remember(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* privates Fenster */ } }
function recall(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }

function wire() {
  for (const b of document.querySelectorAll('nav button')) b.onclick = () => {
    for (const x of document.querySelectorAll('nav button')) x.classList.toggle('on', x === b);
    for (const t of document.querySelectorAll('.tab')) t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab);
    scrollTo(0, 0);
  };
  for (const k of ['walk', 'clock', 'big', 'skin', 'face', 'caps', 'foot', 'rows', 'marks', 'cancel', 'plat', 'season', 'italic', 'unit', 'invert', 'battext', 'delay']) on(k, 'input', preview);
  on('lang', 'input', async () => { if (+$('lang').value > 1) await loadLangs(); preview(); });
  on('theme', 'change', () => { document.documentElement.dataset.theme = $('theme').value; remember('theme', $('theme').value); });
  on('appLang', 'change', async () => { ui = +$('appLang').value; remember('appLang', ui); if (ui > 1) await loadLangs(); translate(); if (depsLoaded || demo) showLines(); if (!demo) { state(); versions().catch(() => {}); } });
  on('q', 'input', () => { clearTimeout(searchTimer); if ($('q').value.trim().length >= 3) searchTimer = setTimeout(search, 800); else { searchNo++; $('hits').replaceChildren(); } });
  on('region', 'change', () => { searchNo++; $('hits').replaceChildren(); $('tflbox').hidden = $('region').value !== 'uk'; $('mobox').hidden = $('region').value !== 'mo'; regionBoxes(); });
  on('q', 'keydown', e => { if (e.key === 'Enter') search(); });
  on('ssid', 'change', () => $('otherbox').hidden = $('ssid').value !== '*');
  on('showPw', 'change', () => $('wpw').type = $('showPw').checked ? 'text' : 'password');
  const click = { searchBtn: search, tflBtn: saveSettings, moBtn: saveSettings, licBtn: saveSettings, filterBtn: saveFilter, reloadBtn: loadDeps, saveBtn: saveSettings, scanbtn: scan, wifiBtn: saveWifi, exportBtn: exportFile,
    checkBtn: () => update('/api/github'), uploadBtn: upload,
    installBtn: () => { const v = $('version').value; if (v && confirm(v + '?')) update('/api/install', { version: v }); },
    backbtn: async () => { if (!confirm($('backbtn').textContent + '?')) return; await post('/api/rollback'); again('…'); },
    testBtn: async () => { await post('/api/testimage'); say('OK'); },
    animBtn: async () => { await post('/api/animtest', { kind: $('anim').value }); say('OK'); },
    sleepBtn: async () => { await post('/api/sleep'); say(word('sleeping')); },
    resetBtn: async () => { if (!confirm(word('confirmReset'))) return; await post('/api/reset'); say('OK'); },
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
  if (ui > 1) await loadLangs();
  translate();
  wire();
  addEventListener('resize', () => Preview.fit($('screen')));
  Preview.load('fonts.bin').then(preview).catch(() => {});
  $('faceBtn').onclick = () => { $('faceList').hidden = !$('faceList').hidden; };
  faces().catch(() => {});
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


// weitere Gebiete: eigene Felder ein- und ausblenden und speichern
function regionBoxes() {
  const r = $('region').value;
  for (const k of ['efa', 'js', 'fi']) $(k + 'box').hidden = r !== k;
  $('atHint').hidden = r !== 'at';
}
for (const [button, field] of [['efaBtn', 'efaurl'], ['jsBtn', 'jsurl'], ['fiBtn', 'fikey']])
  on(button, 'click', async () => {
    try { await post('/api/settings', { [field]: $(field).value }); if (field === 'fikey') $(field).value = ''; say(word('saved')); await state(); }
    catch (e) { say(e.message, 6000); }
  });
