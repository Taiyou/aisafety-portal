/* MATSの概要ページの「選考の流れ」を、data/mats_selection.json から回ごとに切り替える。読めないときは HTML に書いた最新の回がそのまま残る。文字列は textContent でだけ入れる。 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const date = s => { const [y, m, d] = s.split('-'); return `${+y}年${+m}月${+d}日`; };

  function show(t) {
    $('selLead').textContent = t.lead;
    $('selStages').replaceChildren(...t.stages.map(s => {
      const li = el('li');
      li.append(el('h3', null, s.name), el('p', 'when', s.when), el('p', null, s.text));
      return li;
    }));
    const note = $('selNote');
    note.textContent = `${t.label}の内容は${date(t.checked_on)}時点の公式ページによります。`;
    if (t.note) note.append(t.note);
    if (t.slides) { const a = el('a', null, `${t.label}の応募書類と選考のスライド`); a.href = t.slides; note.append('くわしくは', a, 'にあります。'); }
  }

  fetch('data/mats_selection.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(({ terms }) => {
    const chips = $('selTerms');
    terms.forEach((t, i) => {
      const b = el('button', null, t.label); b.type = 'button'; b.setAttribute('aria-pressed', String(i === 0));
      b.addEventListener('click', () => { [...chips.children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); show(t); });
      chips.append(b);
    });
    show(terms[0]);
  }).catch(e => console.error(e));
})();
