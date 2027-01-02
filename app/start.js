// Erststart-Assistent: Sprache, Zustimmung, Lizenz, fertig. Texte stehen in legal.json (de/en).
window.firstStart = (() => {
  let started = false;
  return async dev => {
    if (started || dev.consent === '1.0') return;
    started = true;
    const all = await (await fetch('legal.json')).json();
    let lang = dev.lang === 0 ? 'de' : 'en', step = 0;
    const box = el('div', null, 'first');
    document.body.append(box);

    const button = (text, run, cls) => {
      const b = el('button', text, cls || 'w');
      b.onclick = () => Promise.resolve(run()).catch(e => say(e.message, 6000));
      return b;
    };
    const legal = (title, parts) => {
      const d = el('details');
      d.append(el('summary', title));
      for (const [head, body] of parts) d.append(el('h4', head), el('p', body.replace('{anbieter}', all.anbieter)));
      return d;
    };
    const check = text => {
      const l = el('label'), c = el('input');
      c.type = 'checkbox';
      l.append(c, ' ' + text);
      return [l, c];
    };

    const draw = () => {
      const t = all[lang];
      const card = el('section');
      box.replaceChildren(card);
      if (step === 0) {
        card.append(el('h2', t.hello), el('p', t.intro));
        for (const [code, name, id] of [['de', 'Deutsch', 0], ['en', 'English', 1]])
          card.append(button(name, async () => { lang = code; await post('/api/settings', { lang: id }); step = 1; draw(); }));
      } else if (step === 1) {
        const [a, ca] = check(t.okPrivacy), [b, cb] = check(t.okTerms);
        const go = button(t.accept, async () => { await post('/api/settings', { consent: '1.0' }); step = 2; draw(); });
        go.disabled = true;
        ca.onchange = cb.onchange = () => go.disabled = !(ca.checked && cb.checked);
        card.append(el('h2', t.legalHead), el('p', t.local), legal(t.privacyHead, t.privacy), legal(t.termsHead, t.terms), a, b, go);
      } else if (step === 2) {
        const key = el('input');
        key.maxLength = 120;
        key.autocapitalize = 'off';
        card.append(el('h2', t.licHead), el('p', t.device + ' ' + (dev.id || '')), el('p', t.free));
        for (const [name, what] of t.packs) card.append(el('h4', name), el('p', what));
        card.append(el('label', t.keyLabel), key,
          button(t.unlock, async () => { await post('/api/settings', { lickey: key.value.trim() }); say(t.unlocked); step = 3; draw(); }),
          button(t.later, () => { step = 3; draw(); }, 'w alt'));
      } else {
        card.append(el('h2', t.done), el('p', t.doneText), button(t.close, () => { box.remove(); location.reload(); }));
      }
    };
    draw();
  };
})();
