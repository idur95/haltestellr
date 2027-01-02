// Nur in der gehosteten App (https): Einrichtung und Uebertragung per Web Bluetooth
'use strict';

const BLE = (() => {
  const uuid = n => '4e505600-7472-616e-7369-74000000000' + n;
  const TEXT = {
    head: ['Gerät verbinden', 'Connect your device'],
    steps: [['1. Gerät einschalten.', '2. Taste (Boot/PRG) 5 Sekunden halten, dann loslassen.', '3. Hier auf „Per Bluetooth verbinden“ tippen und „Haltestelle-…“ wählen.'],
      ['1. Switch the device on.', '2. Hold the button (Boot/PRG) for 5 seconds, then release.', '3. Tap “Connect via Bluetooth” here and pick “Haltestelle-…”.']],
    noBle: ['Dieser Browser kann kein Bluetooth (z. B. iPhone). So geht es trotzdem: Nach Schritt 2 mit dem WLAN „Haltestelle-Setup“ verbinden – die Einrichtungsseite öffnet sich von selbst.',
      'This browser has no Bluetooth (e.g. iPhone). Instead: after step 2 join the Wi-Fi “Haltestelle-Setup” – the setup page opens by itself.'],
    connect: ['Per Bluetooth verbinden', 'Connect via Bluetooth'], connected: ['Verbunden', 'Connected'],
    lost: ['Verbindung getrennt', 'Disconnected'], ssid: ['Name deines WLANs', 'Name of your Wi-Fi'], pass: ['WLAN-Passwort', 'Wi-Fi password'],
    wifi: ['WLAN speichern', 'Save Wi-Fi'], send: ['Einstellungen übertragen', 'Send settings'], refresh: ['Display jetzt aktualisieren', 'Refresh display now'],
    ok: ['Übernommen', 'Applied'], restart: ['Gespeichert. Das Gerät startet neu.', 'Saved. The device restarts.'], failed: ['Das hat nicht geklappt', 'That did not work']
  };
  const t = key => (ui > 1 && more[LANGS[ui]]?.w['ble_' + key]) || TEXT[key][ui ? 1 : 0];
  let device, chars = {};

  // CRC-16/CCITT-FALSE, wie core::crc16 in der Firmware
  function crc16(bytes) {
    let crc = 0xFFFF;
    for (const b of bytes) {
      crc ^= b << 8;
      for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xFFFF;
    }
    return crc;
  }
  // Byte 0 = Nummer, 1 = Anzahl, 2..3 = CRC (nur im letzten Stueck), dann bis 180 Byte
  function frames(text) {
    const data = new TextEncoder().encode(text), total = Math.max(1, Math.ceil(data.length / 180)), crc = crc16(data);
    return Array.from({ length: total }, (_, i) => {
      const part = data.slice(i * 180, (i + 1) * 180), f = new Uint8Array(4 + part.length), last = i === total - 1;
      f.set([i, total, last ? crc >> 8 : 0, last ? crc & 0xFF : 0]);
      f.set(part, 4);
      return f;
    });
  }

  const answer = done => e => {
    try {
      const j = JSON.parse(new TextDecoder().decode(e.target.value));
      say(j.ok ? done() : `${t('failed')}: ${j.err}`, 8000);
    } catch (x) { say(t('failed')); }
  };
  async function connect() {
    device = await navigator.bluetooth.requestDevice({ filters: [{ services: [uuid(1)] }] });
    device.addEventListener('gattserverdisconnected', () => { show(false); say(t('lost')); });
    const service = await (await device.gatt.connect()).getPrimaryService(uuid(1));
    for (const [name, n] of [['info', 2], ['wifi', 3], ['cfg', 4], ['cmd', 6]]) chars[name] = await service.getCharacteristic(uuid(n));
    for (const [name, done] of [['wifi', () => t('restart')], ['cfg', () => t('ok')]]) {
      await chars[name].startNotifications();
      chars[name].addEventListener('characteristicvaluechanged', answer(done));
    }
    const info = JSON.parse(new TextDecoder().decode(await chars.info.readValue()));
    $('bleInfo').textContent = `${t('connected')}: ${info.board} · ${info.fw} · ${info.hash}${info.ip ? ' · ' + info.ip : ''}`;
    show(true);
  }
  const write = (name, bytes) => chars[name].writeValueWithResponse(bytes);
  const json = o => new TextEncoder().encode(JSON.stringify(o));
  async function sendSettings() { for (const f of frames(JSON.stringify(portable()))) await write('cfg', f); }
  async function sendWifi() {
    await write('wifi', json({ ssid: $('bleSsid').value, pass: $('blePass').value }));
    $('blePass').value = '';
  }

  const guard = fn => () => fn().catch(e => { if (e.name !== 'NotFoundError') say(`${t('failed')}: ${e.message}`, 8000); });
  function show(connected) { $('bleBox').hidden = !connected; }

  function build() {
    const s = el('section'), list = el('div');
    const button = (key, fn, cls) => { const b = el('button', t(key), cls || 'w'); b.onclick = guard(fn); return b; };
    const input = (id, key, type) => { const i = el('input'); i.id = id; i.type = type; i.maxLength = type === 'password' ? 64 : 32; return [el('label', t(key)), i]; };
    for (const line of t('steps')) list.append(el('small', line), el('br'));
    s.append(el('b', t('head')), el('br'), list);
    if (!navigator.bluetooth) s.append(el('small', t('noBle')));
    else {
      const box = el('div'), info = el('p');
      box.id = 'bleBox';
      box.hidden = true;
      info.id = 'bleInfo';
      box.append(info, ...input('bleSsid', 'ssid', 'text'), ...input('blePass', 'pass', 'password'), button('wifi', sendWifi),
        button('send', sendSettings), button('refresh', () => write('cmd', new TextEncoder().encode('REFRESH')), 'g'));
      s.append(button('connect', connect), box);
    }
    document.querySelector('main').prepend(s);
  }

  return { build, crc16, frames };
})();
BLE.build();
