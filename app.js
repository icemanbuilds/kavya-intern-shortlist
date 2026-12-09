(() => {
  const S = window.SHORTLIST || {};
  const base = S.base || { role: {}, applicants: [] };
  const G = (S.gemini && S.gemini.applicants) || {};
  const D = (S.deepseek && S.deepseek.applicants) || {};
  const YT = S.youtube || {};
  const WEB = S.web || {};

  const DIMS = [
    ['fit', 'Fit'], ['taste', 'Modern taste'], ['english', 'English'],
    ['skills', 'Skills'], ['ai', 'AI tools'], ['reliability', 'Reliability'],
  ];
  const DEFAULT_W = { fit: 5, taste: 4, english: 4, skills: 3, ai: 2, reliability: 3 };
  const TIERS = {
    interview: 'Interview', test: 'Test task', maybe: 'Maybe', freelancer: 'Freelancer', no: 'Not now',
  };
  const CAN = { design: 'Carousels & statics', edit: 'Video editing', record: 'On camera', learning: 'Still learning' };

  const KEY = 'kavya-shortlist-v1';
  const st = Object.assign(
    { weights: { ...DEFAULT_W }, notes: {}, decision: {}, scores: {}, extra: {}, compare: [], tiers: Object.keys(TIERS), view: 'board', current: null },
    JSON.parse(localStorage.getItem(KEY) || '{}')
  );
  const save = () => { localStorage.setItem(KEY, JSON.stringify(st)); };

  const people = base.applicants;
  const byId = Object.fromEntries(people.map(p => [p.id, p]));
  if (!st.current || !byId[st.current]) st.current = people[0] && people[0].id;

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => n == null ? '' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'K' : String(n);
  const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800); };

  const scoresOf = (p) => ({ ...p.scores, ...(st.scores[p.id] || {}) });
  const weighted = (p) => {
    const s = scoresOf(p); let num = 0, den = 0;
    for (const [k] of DIMS) { const w = +st.weights[k] || 0; num += w * (s[k] || 0); den += w * 5; }
    return den ? Math.round((num / den) * 100) : 0;
  };
  const ranked = () => [...people].sort((a, b) => weighted(b) - weighted(a) || a.rank - b.rank);
  const liveRank = (id) => ranked().findIndex(p => p.id === id) + 1;

  // ---------- media ----------
  function mediaOf(p) {
    const out = { thumbs: [], strips: [], channels: [], embeds: [] };
    const y = YT[p.id];
    if (y) {
      (y.channels || []).forEach(c => out.channels.push(c));
      (y.videos || []).forEach(v => {
        out.thumbs.push({ url: v.url, img: v.thumb, kind: 'short', title: v.title, meta: [v.views != null && fmt(v.views) + ' views', v.duration && Math.round(v.duration) + 's'].filter(Boolean).join(' · ') });
        if (v.strip) out.strips.push({ img: v.strip, title: v.title });
        if (v.id) out.embeds.push(v.id);
      });
    }
    const w = WEB[p.id];
    if (w) {
      (w.items || []).forEach(i => {
        const st_ = i.stats || {};
        const meta = [st_.plays && fmt(st_.plays) + ' plays', st_.likes != null && fmt(st_.likes) + ' likes', st_.followers != null && fmt(st_.followers) + ' followers', st_.slides && st_.slides + ' slides'].filter(Boolean).join(' · ');
        out.thumbs.push({ url: i.url, img: i.image, kind: i.kind, title: i.title || i.account, meta, caption: i.caption });
        if (i.strip) out.strips.push({ img: i.strip, title: i.title });
      });
    }
    // sample links with no collected media
    const seen = new Set(out.thumbs.map(t => norm(t.url)));
    (p.samples || []).forEach(s => {
      if (!seen.has(norm(s.url)) && !out.channels.some(c => norm(c.url) === norm(s.url))) out.thumbs.push({ url: s.url, img: null, kind: s.type, title: s.label });
    });
    (st.extra[p.id] || []).forEach(s => out.thumbs.push({ url: s.url, img: null, kind: 'added', title: s.label || 'Added by Kavya', mine: true }));
    return out;
  }
  const norm = (u) => String(u || '').replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
  const cover = (p) => { const m = mediaOf(p); const t = m.thumbs.find(x => x.img); return t && t.img; };

  // ---------- radar ----------
  function radar(p, size = 250) {
    const s = scoresOf(p), c = size / 2, r = c - 52, n = DIMS.length;
    const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [c + Math.cos(a) * r * v, c + Math.sin(a) * r * v]; };
    let rings = '';
    for (let k = 1; k <= 5; k++) rings += `<polygon points="${DIMS.map((_, i) => pt(i, k / 5).join(',')).join(' ')}" fill="none" stroke="var(--line)" stroke-width="1"/>`;
    const poly = DIMS.map(([k], i) => pt(i, (s[k] || 0) / 5).join(',')).join(' ');
    const labels = DIMS.map(([k, l], i) => { const [x, y] = pt(i, 1.24); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono" font-size="9.5" fill="var(--ink-2)">${l.toUpperCase()}</text>`; }).join('');
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Score shape">${rings}<polygon points="${poly}" fill="color-mix(in srgb, var(--t) 35%, transparent)" stroke="var(--t)" stroke-width="2.5"/>${labels}</svg>`;
  }

  // ---------- controls ----------
  function renderControls() {
    $('#lede').textContent = `${people.length} applicants for a part-time, remote role. ${base.role.summary ? base.role.summary.split('.').slice(1, 2).join('.').trim() + '.' : ''}`;
    $('#weightGrid').innerHTML = DIMS.map(([k, l]) => `
      <div class="weight"><label for="w-${k}">${l} <span id="wv-${k}">${st.weights[k]}</span></label>
      <input type="range" id="w-${k}" min="0" max="5" step="1" value="${st.weights[k]}" data-w="${k}"></div>`).join('');
    $('#tierChips').innerHTML = Object.entries(TIERS).map(([k, l]) => `<button class="chip t-${k}" aria-pressed="${st.tiers.includes(k)}" data-tier="${k}"><span class="tier">${l}</span></button>`).join('');
  }

  // ---------- board ----------
  function renderBoard() {
    const list = ranked().filter(p => st.tiers.includes(p.tier));
    $('#board').innerHTML = list.map(p => {
      const s = scoresOf(p), img = cover(p), g = G[p.id] || {}, d = D[p.id], dec = st.decision[p.id];
      return `<article class="card t-${p.tier} ${dec === 'pass' ? 'dim' : ''}">
        <div class="card-media">
          ${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<div class="noimg">${esc(p.name[0])}</div>`}
          <span class="rankbadge">#${liveRank(p.id)}</span>
          <span class="scorebadge" title="Weighted score">${weighted(p)}</span>
          ${dec ? `<span class="decision-stamp stamp-${dec}">${{ yes: 'Shortlisted', maybe: 'Maybe', pass: 'Pass' }[dec]}</span>` : ''}
        </div>
        <div class="card-body">
          <span class="tier">${TIERS[p.tier]}</span>
          <h3>${esc(p.name)}</h3>
          ${g.archetype ? `<span class="archetype">${esc(g.archetype)}</span>` : ''}
          <p class="verdict">${esc(p.verdict)}</p>
          <div class="minibars" aria-label="Scores">${DIMS.map(([k, l]) => `<div class="minibar" title="${l}: ${s[k]}/5"><i style="height:${(s[k] || 0) * 20}%"></i></div>`).join('')}</div>
          <div class="card-foot">
            <div class="reviewers"><span>Claude <b>#${p.rank}</b></span>${d ? `<span>DeepSeek <b>#${d.rank}</b></span>` : ''}</div>
            <div style="display:flex;gap:6px">
              <button class="ghost cmp-toggle" data-cmp="${p.id}" aria-pressed="${st.compare.includes(p.id)}">${st.compare.includes(p.id) ? 'Comparing' : 'Compare'}</button>
              <button class="ghost" data-open="${p.id}">Open</button>
            </div>
          </div>
        </div>
      </article>`;
    }).join('') || '<p>No one matches these filters.</p>';
  }

  // ---------- profile ----------
  function renderRail() {
    $('#rail').innerHTML = ranked().map(p => `
      <button class="t-${p.tier}" data-open="${p.id}" aria-current="${p.id === st.current}">
        <span class="rn">#${liveRank(p.id)}</span>
        <span class="nm">${esc(p.name)}<small>${esc((G[p.id] || {}).archetype || TIERS[p.tier])}</small></span>
        <span class="dot"></span>
      </button>`).join('') + '<div class="rail-hint">Use ← → to flip through</div>';
  }

  function renderProfile() {
    const p = byId[st.current]; if (!p) return;
    const g = G[p.id] || {}, d = D[p.id], m = mediaOf(p), s = scoresOf(p), my = st.scores[p.id] || {};
    const dec = st.decision[p.id];
    const order = ranked(), idx = order.findIndex(x => x.id === p.id);
    const prev = order[idx - 1], next = order[idx + 1];
    const allTools = ['Canva', 'CapCut', 'Premiere Pro', 'DaVinci Resolve', 'After Effects'];

    $('#profile').className = `profile t-${p.tier}`;
    $('#profile').innerHTML = `
      <header class="p-hero">
        <div>
          <span class="tier">${TIERS[p.tier]} · Live rank #${liveRank(p.id)}</span>
          <h2>${esc(p.name)}</h2>
          ${g.archetype ? `<div class="archetype">${esc(g.archetype)}</div>` : ''}
          <div class="p-meta">${[p.location, p.college, p.degree].filter(Boolean).map(esc).join('<span aria-hidden="true">·</span>')}</div>
          <p class="p-verdict">${esc(p.verdict)}</p>
          ${g.hook ? `<p class="hook"><b>Gemini:</b> ${esc(g.hook)}</p>` : ''}
        </div>
        <div class="radar-box">${radar(p)}<span class="big">${weighted(p)}</span><small>weighted score</small></div>
      </header>
      <div class="p-grid">
        <div class="p-col">
          <section class="sec"><h4>Their work</h4>${galleryHTML(p, m)}</section>
          <section class="sec"><h4>In their words</h4><blockquote class="quote ${p.about ? '' : 'empty'}">${p.about ? esc(p.about) : 'Left the open answer blank.'}</blockquote></section>
          <section class="sec"><h4>Strengths</h4><ul class="list plus">${p.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
          <section class="sec"><h4>Watch-outs</h4><ul class="list minus">${p.risks.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
          <section class="sec"><h4>Resume ${p.resume ? `<a href="${esc(p.resume.drive)}" target="_blank" rel="noopener">Open PDF ↗</a>` : ''}</h4><p style="margin:0">${esc(p.resume_summary)}</p></section>
        </div>
        <div class="p-col">
          <section class="sec desk">
            <h4>Kavya's desk</h4>
            <div class="decide" role="group" aria-label="Decision">
              ${[['yes', 'Shortlist'], ['maybe', 'Maybe'], ['pass', 'Pass']].map(([k, l]) => `<button data-d="${k}" aria-pressed="${dec === k}">${l}</button>`).join('')}
            </div>
            <textarea id="note" placeholder="Notes from the call, gut feel, follow-ups...">${esc(st.notes[p.id] || '')}</textarea>
            <div class="myscores">${DIMS.map(([k, l]) => `<div><label for="ms-${k}">${l}<span id="msv-${k}">${s[k]}${my[k] != null ? ' ✎' : ''}</span></label><input type="range" id="ms-${k}" min="0" max="5" step="1" value="${s[k]}" data-ms="${k}"></div>`).join('')}</div>
            <h4 style="margin-top:6px">Add a sample</h4>
            <form class="addsample" id="addSample"><input type="url" required placeholder="Link" id="asUrl"><input type="text" placeholder="Label" id="asLabel"><button>Add</button></form>
            ${(st.extra[p.id] || []).length ? `<ul class="mine">${st.extra[p.id].map((x, i) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label || x.url)}</a><button data-rm="${i}" aria-label="Remove">✕</button></li>`).join('')}</ul>` : ''}
            <div class="saved">Saved in this browser. Export to share.</div>
          </section>
          <section class="sec"><h4>Three reviewers</h4>
            <div class="trio">
              <div class="rev"><div class="who">Claude</div><div class="rk">#${p.rank}</div><p>${esc(p.verdict)}</p></div>
              ${d ? `<div class="rev ${d.agree ? '' : 'disagree'}"><div class="who">DeepSeek</div><div class="rk">#${d.rank}</div><p>${esc(d.note)}</p></div>` : `<div class="rev"><div class="who">DeepSeek</div><p>Review pending.</p></div>`}
              <div class="rev"><div class="who">Gemini</div><div class="rk" style="font-size:17px;line-height:1.2;padding:5px 0">${esc(g.archetype || 'n/a')}</div><p>${esc(g.hook || '')}</p></div>
            </div>
          </section>
          <section class="sec"><h4>What they can do</h4>
            <div class="tags" style="margin-bottom:8px">${Object.entries(CAN).map(([k, l]) => `<span class="tag ${p.can.includes(k) ? 'on' : ''}">${l}</span>`).join('')}</div>
            <div class="tags">${allTools.map(t => `<span class="tag ${p.tools.some(x => x.toLowerCase().includes(t.toLowerCase().split(' ')[0])) ? 'on' : ''}">${t}</span>`).join('')}</div>
          </section>
          <section class="sec"><h4>AI</h4><dl class="kv"><dt>Uses</dt><dd>${esc(p.ai_tools)}</dd><dt>Will learn</dt><dd>${p.ai_willing ? 'Yes' : '<b style="color:var(--tomato)">Said no</b>'}</dd></dl></section>
          ${g.interview_questions ? `<section class="sec qa"><h4>Ask them</h4><ol>${g.interview_questions.map(q => `<li>${esc(q)}</li>`).join('')}</ol></section>` : ''}
          ${g.test_task ? `<section class="sec"><h4>Test task</h4><div class="task">${esc(g.test_task)}</div></section>` : ''}
        </div>
      </div>
      <nav class="p-nav">
        ${prev ? `<button class="ghost" data-open="${prev.id}">← ${esc(prev.name)}</button>` : '<span></span>'}
        <button class="ghost cmp-toggle" data-cmp="${p.id}" aria-pressed="${st.compare.includes(p.id)}">${st.compare.includes(p.id) ? 'In compare' : 'Add to compare'}</button>
        ${next ? `<button class="ghost" data-open="${next.id}">${esc(next.name)} →</button>` : '<span></span>'}
      </nav>`;
  }

  function galleryHTML(p, m) {
    let h = '';
    if (m.channels.length) h += m.channels.map(c => `<a class="channel" href="${esc(c.url)}" target="_blank" rel="noopener"><span><b>${esc(c.name)}</b><br><small>${(c.recent || []).slice(0, 3).map(r => esc(r.title) + (r.views != null ? ` (${fmt(r.views)})` : '')).join(' · ')}</small></span><span class="subs">${c.subscribers != null ? fmt(c.subscribers) + ' subs' : ''}</span></a>`).join('');
    if (m.thumbs.length) h += `<div class="gallery">${m.thumbs.map(t => `
      <a class="sample ${t.kind === 'canva' || t.kind === 'twine' || t.kind === 'profile' ? 'wide' : ''}" href="${esc(t.url)}" target="_blank" rel="noopener">
        <div class="thumb">${t.img ? `<img src="${esc(t.img)}" alt="" loading="lazy">` : `<div class="ph">${esc(t.kind)}<br>open ↗</div>`}<span class="kind">${esc(t.kind)}</span></div>
        <div class="cap"><b>${esc(t.title || '')}</b>${t.meta ? `<span>${esc(t.meta)}</span>` : ''}</div>
      </a>`).join('')}</div>`;
    if (m.strips.length) h += `<div class="strip">${m.strips.map(x => `<img src="${esc(x.img)}" alt="Frames from ${esc(x.title)}" loading="lazy"><p>Frame strip · ${esc(x.title)}</p>`).join('')}</div>`;
    if (m.embeds.length) h += `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:500">Play a short here</summary><div class="yt-embed" style="margin-top:10px"><iframe src="https://www.youtube.com/embed/${esc(m.embeds[0])}" title="Sample video" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div></details>`;
    return h || '<p style="color:var(--ink-3);margin:0">No samples shared. Ask for links on the call.</p>';
  }

  // ---------- compare ----------
  function renderCompare() {
    $('#cmpCount').textContent = st.compare.length;
    const sel = st.compare.map(id => byId[id]).filter(Boolean);
    if (sel.length < 2) {
      $('#compare').innerHTML = `<div class="cmp-empty"><h2>Pick two or three</h2><p>Tap a name to add it to the comparison.</p>
        <div class="cmp-picker">${ranked().map(p => `<button class="chip t-${p.tier}" data-cmp="${p.id}" aria-pressed="${st.compare.includes(p.id)}"><span class="tier">${esc(p.name)}</span></button>`).join('')}</div></div>`;
      return;
    }
    const best = (fn) => { const vals = sel.map(fn); const mx = Math.max(...vals); return vals.map(v => v === mx && vals.filter(x => x === mx).length < vals.length); };
    const cols = `grid-template-columns: 150px repeat(${sel.length}, 1fr)`;
    const row = (label, cells) => `<div class="cmp-label">${label}</div>${cells.map(c => `<div class="cmp-cell">${c}</div>`).join('')}`;
    const wBest = best(weighted);
    let h = `<div class="cmp" style="${cols}">`;
    h += `<div class="cmp-label"></div>${sel.map(p => `<div class="cmp-cell cmp-head t-${p.tier}"><button class="x" data-cmp="${p.id}" aria-label="Remove">✕</button><span class="tier">${TIERS[p.tier]}</span><h3>${esc(p.name)}</h3><span class="archetype">${esc((G[p.id] || {}).archetype || '')}</span></div>`).join('')}`;
    h += row('Weighted', sel.map((p, i) => `<span class="${wBest[i] ? 'win' : ''}" style="font-family:var(--display);font-size:28px;font-weight:800">${weighted(p)}</span>`));
    h += row('Ranks', sel.map(p => `Live #${liveRank(p.id)} · Claude #${p.rank}${D[p.id] ? ` · DeepSeek #${D[p.id].rank}` : ''}`));
    DIMS.forEach(([k, l]) => { const b = best(p => scoresOf(p)[k] || 0); h += row(l, sel.map((p, i) => `<span class="${b[i] ? 'win' : ''} t-${p.tier}">${scoresOf(p)[k]}/5</span><div class="bar t-${p.tier}"><i style="width:${(scoresOf(p)[k] || 0) * 20}%"></i></div>`)); });
    h += row('Verdict', sel.map(p => esc(p.verdict)));
    h += row('Can do', sel.map(p => p.can.map(c => CAN[c]).join(', ')));
    h += row('Tools', sel.map(p => esc(p.tools.join(', '))));
    h += row('AI', sel.map(p => esc(p.ai_tools) + (p.ai_willing ? '' : ' <b style="color:var(--tomato)">(said no to learning)</b>')));
    h += row('Samples', sel.map(p => { const t = mediaOf(p).thumbs; return `<div class="cmp-thumbs">${t.slice(0, 4).map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.title)}">${x.img ? `<img src="${esc(x.img)}" alt="">` : `<span class="tag">${esc(x.kind)}</span>`}</a>`).join('') || '<span style="color:var(--ink-3)">None</span>'}</div>`; }));
    h += row('Watch-outs', sel.map(p => `<ul class="list minus">${p.risks.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`));
    h += row('DeepSeek', sel.map(p => esc((D[p.id] || {}).note || '')));
    h += row('Your call', sel.map(p => { const d = st.decision[p.id]; return d ? `<span class="decision-stamp stamp-${d}" style="position:static;display:inline-block">${{ yes: 'Shortlisted', maybe: 'Maybe', pass: 'Pass' }[d]}</span>` : '<span style="color:var(--ink-3)">Undecided</span>'; }));
    h += row('', sel.map(p => `<button class="ghost small" data-open="${p.id}">Open profile</button>`));
    h += '</div>';
    $('#compare').innerHTML = h;
  }

  // ---------- routing ----------
  function setView(v) {
    st.view = v; save();
    document.querySelectorAll('.views button').forEach(b => b.setAttribute('aria-selected', b.dataset.view === v));
    document.querySelectorAll('.view').forEach(s => s.classList.toggle('active', s.id === 'view-' + v));
    $('#controls').style.display = v === 'board' ? '' : 'none';
    render();
  }
  function render() {
    $('#cmpCount').textContent = st.compare.length;
    if (st.view === 'board') renderBoard();
    if (st.view === 'profile') { renderRail(); renderProfile(); }
    if (st.view === 'compare') renderCompare();
  }
  const open = (id) => { st.current = id; setView('profile'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const toggleCmp = (id) => {
    const i = st.compare.indexOf(id);
    if (i >= 0) st.compare.splice(i, 1);
    else { if (st.compare.length >= 3) { toast('Compare holds three. Remove one first.'); return; } st.compare.push(id); }
    save(); render();
  };

  // ---------- events ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-open]'); if (!t) return;
    if (t.dataset.view) return setView(t.dataset.view);
    if (t.dataset.open) return open(t.dataset.open);
    if (t.dataset.cmp) return toggleCmp(t.dataset.cmp);
    if (t.dataset.tier) { const k = t.dataset.tier; st.tiers = st.tiers.includes(k) ? st.tiers.filter(x => x !== k) : [...st.tiers, k]; t.setAttribute('aria-pressed', st.tiers.includes(k)); save(); return renderBoard(); }
    if (t.dataset.d) { const id = st.current; st.decision[id] = st.decision[id] === t.dataset.d ? undefined : t.dataset.d; save(); renderProfile(); return toast(st.decision[id] ? 'Decision saved' : 'Decision cleared'); }
    if (t.dataset.rm != null) { st.extra[st.current].splice(+t.dataset.rm, 1); save(); return renderProfile(); }
    if (t.id === 'resetWeights') { st.weights = { ...DEFAULT_W }; save(); renderControls(); return renderBoard(); }
    if (t.id === 'exportBtn') {
      const blob = new Blob([JSON.stringify({ notes: st.notes, decision: st.decision, scores: st.scores, extra: st.extra, weights: st.weights, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'kavya-shortlist-notes.json'; a.click(); return toast('Notes exported');
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.w) { st.weights[t.dataset.w] = +t.value; $('#wv-' + t.dataset.w).textContent = t.value; save(); renderBoard(); }
    if (t.dataset.ms) { const id = st.current; st.scores[id] = { ...(st.scores[id] || {}), [t.dataset.ms]: +t.value }; $('#msv-' + t.dataset.ms).textContent = t.value + ' ✎'; save(); $('.radar-box').innerHTML = `${radar(byId[id])}<span class="big">${weighted(byId[id])}</span><small>weighted score</small>`; }
    if (t.id === 'note') { st.notes[st.current] = t.value; save(); }
  });
  document.addEventListener('change', (e) => { if (e.target.dataset.ms) renderRail(); });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'addSample') return; e.preventDefault();
    const url = $('#asUrl').value.trim(); if (!url) return;
    (st.extra[st.current] = st.extra[st.current] || []).push({ url, label: $('#asLabel').value.trim() });
    save(); renderProfile(); toast('Sample added');
  });
  $('#importFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); ['notes', 'decision', 'scores', 'extra', 'weights'].forEach(k => { if (j[k]) st[k] = j[k]; }); save(); renderControls(); render(); toast('Notes imported'); }
    catch { toast('That file could not be read'); }
  });
  document.addEventListener('keydown', (e) => {
    if (st.view !== 'profile' || /input|textarea/i.test(document.activeElement.tagName)) return;
    const order = ranked(), i = order.findIndex(p => p.id === st.current);
    if (e.key === 'ArrowRight' && order[i + 1]) open(order[i + 1].id);
    if (e.key === 'ArrowLeft' && order[i - 1]) open(order[i - 1].id);
  });

  renderControls();
  setView(st.view || 'board');
})();
