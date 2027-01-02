// "Haltestelle to Go": grosse Abfahrtskarte fuers Handy. Oeffnet ein NFC-Aufkleber (?nfc=...) oder ?togo.
(() => {
  const q = new URLSearchParams(location.search), tag = q.get('nfc');
  if (!tag && !q.has('togo')) return;
  const box = el('div', null, 'first'), card = el('section'), list = el('div');
  const title = el('h2', 'Haltestelle'), close = el('button', 'OK', 'w');
  card.append(title, list, close);
  box.append(card);
  document.body.append(box);
  const draw = async () => {
    if (!box.isConnected) return;
    try {
      const d = await get('/api/departures');
      title.textContent = (dev && dev.stopName) || 'Haltestelle';
      list.replaceChildren(...d.items.filter(x => x.show).slice(0, 5).map(x => {
        const row = el('p', null, 'go');
        const when = x.cancelled ? '✕' : x.min <= 0 ? 'jetzt' : x.min > 99 ? x.time : x.min + ' min';
        row.append(el('b', x.line), el('span', x.dir), el('b', when + (x.delay > 0 ? ' +' + x.delay : '')));
        if (x.cancelled) row.style.textDecoration = 'line-through';
        return row;
      }));
    } catch (e) { list.textContent = e.message; }
    setTimeout(draw, 30000);
  };
  close.onclick = () => { box.remove(); history.replaceState(null, '', location.pathname); if (tag) location.reload(); };
  // erst das Design der Blende freischalten, dann die Abfahrten zeigen
  (tag ? post('/api/v1/nfc', { tag }).then(() => say(word('saved'))) : Promise.resolve()).catch(e => say(e.message, 6000)).then(draw);
})();
