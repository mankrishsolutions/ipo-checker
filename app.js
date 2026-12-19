// Change this if your worker URL differs.
const WORKER = 'https://ipos.mankrishsolutions.workers.dev';

const $ = s => document.querySelector(s);

const escRaw = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const esc = s => escRaw(s);

const fmt = (v, p = '', s = '') => v == null ? 'n/a' : p + v + s;
const fmtPct = v => v == null ? 'n/a' : `${v >= 0 ? '+' : ''}${v}%`;

const DISC = '<b>Fundamental research only, not investment advice.</b> Scores summarise publicly available company financials, past performance, and valuation ratios. No unofficial or grey-market data is used. Verify on official RHP/DRHP filings and consult a SEBI-registered advisor before investing.';

let names = [];

function drawChips() {
  $('#chips').innerHTML = names.map((n, i) =>
    `<span class="chip">${esc(n)}<button data-i="${i}" aria-label="Remove ${esc(n)}">×</button></span>`
  ).join('');
}

function add(v) {
  v = v.trim();
  if (v && names.length < 5 && !names.includes(v)) {
    names.push(v);
    drawChips();
  }
}

$('#name').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    add(e.target.value);
    e.target.value = '';
  }
});

$('#chips').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) {
    names.splice(+b.dataset.i, 1);
    drawChips();
    drawLine();
  }
});

const body = document.body;
const open = v => body.classList.toggle('open', v);

$('#menu').addEventListener('click', () => open(!body.classList.contains('open')));
$('#scrim').addEventListener('click', () => open(false));
$('#edge').addEventListener('mouseenter', () => open(true));
$('#drawer').addEventListener('mouseleave', () => open(false));

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') open(false);
});

document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.nav,.view').forEach(x => x.classList.remove('on'));
  b.classList.add('on');
  $('#' + b.dataset.view).classList.add('on');

  if (b.dataset.view === 'history') drawHistory();

  open(false);
  scrollTo(0, 0);
}));

const KC = [
  ['#B5D4F4', '#042C53'],
  ['#CECBF6', '#26215C'],
  ['#9FE1CB', '#04342C'],
  ['#F4C0D1', '#4B1528'],
  ['#FAC775', '#412402'],
  ['#C0DD97', '#173404']
];

const PC = [
  ['gro', 'Financial growth', '#378ADD', '#042C53'],
  ['hlt', 'Profit & health', '#1D9E75', '#04342C'],
  ['val', 'Valuation', '#EF9F27', '#412402'],
  ['mkt', 'Demand & reviews', '#D4537E', '#4B1528']
];

const BAND = {
  Strong: '#CFF54A',
  Moderate: '#FFCFA8',
  Weak: '#FFB3DE',
  'No data': '#E6E1F8'
};

let R = [], tab = 'all';

const short = n => n.replace(/\b(ltd|limited)\b\.?/gi, '').trim();

const FS = [
  ['Revenue', 'rev', '#378ADD'],
  ['Profit', 'pat', '#1D9E75'],
  ['Net worth', 'nw', '#7F77DD'],
  ['Assets', 'assets', '#EF9F27']
];

let fq = 0;

function chart(d, q = 0) {
  const a = d[FS[q][1]];

  if (!a || !a.length) {
    return `<p class="sub">${FS[q][0]} history was not found for this company.</p>`;
  }

  const s = [...a].reverse();
  const m = Math.max(...s.map(v => Math.abs(v)), 1);
  const col = FS[q][2];

  let o = `<svg viewBox="0 0 600 160" width="100%" role="img"><title>${FS[q][0]} over three years</title>`;

  ['Year −2', 'Year −1', 'Latest'].forEach((l, y) => {
    const val = s[y] ?? 0;
    const h = Math.max(8, (Math.abs(val) / m) * 100);
    const x = 70 + y * 190;
    const barCol = val < 0 ? '#E24B4A' : col;
    const g = y && s[y - 1] > 0 && val > 0 ? (val / s[y - 1] - 1) * 100 : null;

    o += `<rect x="${x}" y="${125 - h}" width="90" height="${h}" rx="8" fill="${barCol}"/><text x="${x + 45}" y="${118 - h}" text-anchor="middle" font-size="14" font-weight="700" fill="${val < 0 ? '#A32D2D' : '#17133B'}">₹${Math.round(val * 10) / 10} Cr</text><text x="${x + 45}" y="148" text-anchor="middle" font-size="12" fill="#6B6890">${l}</text>`;

    if (g != null && h > 28) {
      o += `<text x="${x + 45}" y="${125 - h + 18}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${g >= 0 ? '+' : ''}${g.toFixed(0)}%</text>`;
    }
  });

  return o + '</svg>';
}

function company(d) {
  const pl = d.pillars || {};

  const kp = [
    ['Rev · PAT CAGR', `${fmtPct(d.revCagr)} · ${fmtPct(d.patCagr)}`],
    ['Price band', fmt(d.upper, '₹')],
    ['Subscribed', d.sub != null ? d.sub + 'x' : (d.status === 'Upcoming' ? 'Upcoming' : 'n/a')],
    ['QIB · NII · Retail', [d.qib, d.nii, d.ret].map(v => fmt(v, '', 'x')).join(' · ')],
    ['P/E · P/B', `${d.approx ? '~' : ''}${fmt(d.pe)} · ${d.approx ? '~' : ''}${fmt(d.pb)}`],
    ['ROE · D/E', `${fmt(d.roe, '', '%')} · ${fmt(d.de)}`]
  ];

  const pts = PC.flatMap(p => (pl[p[0]] && pl[p[0]].pts) || []);

  const list = (a, ic) => (
    a && a.length
      ? a.map(x => `<div class="l">${ic} ${esc(x)}</div>`).join('')
      : '<div class="l">Not found.</div>'
  );

  return `<div class="ph"><div><h2>${esc(d.name)}</h2><small>${[d.status, d.dates, 'Confidence: ' + (d.confidence || 'Low'), d.issue > 0 ? 'Issue ' + cr(d.issue, d.issueApprox) : ''].filter(Boolean).map(esc).join(' · ')}</small></div><div class="pill">Score ${d.score}/100</div></div>

  <p class="verdict">${esc(d.verdict)}${d.status === 'Bidding closed' ? ' Bidding has closed; review these fundamentals for long-term context.' : ''}</p>

  <div class="kpis">
    ${kp.map((k, i) => `<div class="k" style="background:${KC[i][0]};color:${KC[i][1]}"><small>${k[0]}</small><b>${esc(k[1])}</b></div>`).join('')}
  </div>

  <div class="c sbox">
    <h3>Score breakdown</h3>
    <div class="sb">
      ${PC.map(p => {
        const v = pl[p[0]] && pl[p[0]].score;
        return `<div class="sr"><span>${p[1]}</span><div><i style="width:${v ?? 0}%;background:${p[2]}"></i></div><b>${v ?? '–'}</b></div>`;
      }).join('')}
    </div>
  </div>

  <div class="c fin">
    <div class="fh">
      <h3>Financials, last 3 years (₹ Cr)</h3>
      <div class="ftabs">
        ${FS.map((f, i) => `<button class="ft${i === fq ? ' on' : ''}" data-f="${i}" style="--c:${f[2]}">${f[0]}</button>`).join('')}
      </div>
    </div>
    <div id="fchart">${chart(d, fq)}</div>
  </div>

  <div class="grid2">
    <div class="c good"><h3>Strengths</h3>${list(d.strengths, '✓')}</div>
    <div class="c bad"><h3>Risks</h3>${list(d.risks, '✗')}</div>
  </div>

  <div class="grid">
    ${pts.length ? `<div class="c"><h3>Reasons behind the score</h3><ul class="pts">${pts.map(x => `<li class="${x.g === true ? 't' : x.g === false ? 'f' : ''}">${esc(x.t)}</li>`).join('')}</ul></div>` : ''}

    <div class="c">
      <h3>Latest news and analyst views</h3>
      ${d.news && d.news.length
        ? `<ul class="srcs">${d.news.map(n => `<li><a href="${escRaw(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a> <small>${esc(n.date)}</small></li>`).join('')}</ul>`
        : '<p class="sub">No recent fundamental headlines found.</p>'}
    </div>

    <div class="c">
      <h3>Source pages</h3>
      <ul class="srcs">
        ${(d.pages || []).map(s => `<li><a href="${escRaw(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}
      </ul>

      <p class="chk">
        ${(d.checked || []).map(x => `<span class="${x.ok ? 'ok' : 'no'}">${x.ok ? '✓' : '✗'} ${esc(x.site)}${x.ok ? '' : ': ' + esc(x.note || 'no data')}</span>`).join('')}
      </p>
    </div>
  </div>

  ${d.error ? `<p class="sub">Error: ${esc(d.error)}</p>` : ''}`;
}

function overview() {
  return `<h2>Ranked by fundamental score</h2>
    <ol class="pod">
      ${R.map((d, i) => `<li data-t="${i}" style="--c:${BAND[d.call] || BAND['No data']}">
        <span class="n big">#${i + 1}</span>
        <span class="nm">${esc(short(d.name))}<small>${esc(d.status || 'Tap for details')}</small></span>
        <div class="ring" style="--s:${d.score}"><span>${d.score}</span></div>
      </li>`).join('')}
    </ol>`;
}

function draw() {
  const t = R.map((d, i) =>
    `<button class="tab${tab === String(i) ? ' on' : ''}" data-t="${i}">${esc(short(d.name))} · ${d.score}</button>`
  ).join('');

  $('#out').innerHTML = `<div class="tabs">
    <button class="tab${tab === 'all' ? ' on' : ''}" data-t="all">Overview</button>
    ${t}
    <button class="tab add" data-t="add">+ Add</button>
  </div>
  ${tab === 'all' ? overview() : company(R[+tab])}`;
}

function render(data) {
  R = data.sort((a, b) => b.score - a.score);
  tab = R.length > 1 ? 'all' : '0';
  draw();

  $('#check').classList.add('done');
  $('#check').classList.remove('edit');
  document.body.classList.add('done');

  try {
    const h = JSON.parse(localStorage.getItem('ipo_hist') || '[]');
    h.unshift({
      t: new Date().toLocaleString(),
      r: R.map(d => ({ name: d.name, score: d.score, call: d.call }))
    });
    localStorage.setItem('ipo_hist', JSON.stringify(h.slice(0, 20)));
  } catch (e) {}
}

$('#out').addEventListener('click', e => {
  const f = e.target.closest('[data-f]');
  if (f) {
    fq = +f.dataset.f;
    document.querySelectorAll('.ft').forEach(x => x.classList.toggle('on', x === f));
    $('#fchart').innerHTML = chart(R[+tab], fq);
    return;
  }

  const b = e.target.closest('[data-t]');
  if (!b) return;

  if (b.dataset.t === 'add') {
    $('#check').classList.add('edit');
    $('#name').focus();
    scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  tab = b.dataset.t;
  draw();
  $('#out').scrollIntoView({ behavior: 'smooth' });
});

function drawHistory() {
  let h = [];
  try {
    h = JSON.parse(localStorage.getItem('ipo_hist') || '[]');
  } catch (e) {}

  $('#hist').innerHTML = h.length
    ? h.map(x => `<div class="hist"><small>${esc(x.t)}</small><br>${x.r.map((d, i) => `${i + 1}. ${esc(d.name)}: ${d.score}/100`).join('<br>')}</div>`).join('')
    : '<p class="sub">Nothing yet. Run a check first.</p>';
}

const STEPS = [
  'Finding your IPOs across IPO Ji, IPO Watch and IPO Central',
  'Pulling 3-year revenue, profit, net worth and assets',
  'Checking profitability, ROE, ROCE and debt ratios',
  'Evaluating P/E, P/B and growth-adjusted valuation',
  'Scanning official subscription and analyst research',
  'Calculating transparent fundamental rankings'
];

let ldTimer = null;

function startLoading() {
  const t0 = Date.now();
  let i = 0;

  $('#out').innerHTML = `<div class="ld" role="status" aria-live="polite">
    <div class="ld-top">
      <span class="spin" aria-hidden="true"></span>
      <div>
        <b id="ldStep">${STEPS[0]}…</b>
        <small id="ldTime">Starting…</small>
      </div>
    </div>
    <div class="ld-chips">${names.map(n => `<span>${esc(n)}</span>`).join('')}</div>
    <div class="ld-bar" aria-hidden="true"><i></i></div>
    <p class="ld-note">Reading public financial sources at once. This usually takes 10 to 20 seconds.</p>
  </div>
  <div class="skel" aria-hidden="true"><div></div><div></div><div></div><div></div></div>`;

  $('#out').scrollIntoView({ behavior: 'smooth', block: 'start' });

  ldTimer = setInterval(() => {
    const s = Math.round((Date.now() - t0) / 1000);
    const a = $('#ldStep');
    const b = $('#ldTime');
    if (!a) return;
    i = Math.min(STEPS.length - 1, Math.floor(s / 3));
    a.textContent = STEPS[i] + '…';
    b.textContent = s >= 25
      ? `${s}s · still working, some sites are slow today`
      : `${s}s elapsed`;
  }, 1000);
}

function stopLoading() {
  clearInterval(ldTimer);
  ldTimer = null;
}

$('#go').addEventListener('click', async () => {
  add($('#name').value);
  $('#name').value = '';
  drawLine();

  if (!names.length) {
    $('#msg').textContent = 'Add at least one company name first.';
    return;
  }

  const btn = $('#go');
  btn.disabled = true;
  btn.textContent = 'Checking IPOs';
  $('#msg').textContent = '';

  startLoading();

  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), 90000);

  try {
    const r = await fetch(
      `${WORKER}/api/research?names=${encodeURIComponent(names.join('|'))}`,
      { signal: ac.signal }
    );
    if (!r.ok) throw new Error('Worker returned ' + r.status);
    const data = await r.json();
    stopLoading();
    render(data);
    $('#msg').textContent = '';
  } catch (e) {
    stopLoading();
    $('#out').innerHTML = '';
    $('#msg').textContent = e.name === 'AbortError'
      ? 'This is taking too long. The IPO sites may be slow right now. Please press Check IPOs to try again.'
      : 'Could not reach the worker (' + e.message + '). Check that it is deployed and the WORKER URL in app.js is correct.';
  }

  clearTimeout(to);
  btn.disabled = false;
  btn.textContent = 'Check IPOs';
});

$('#new').addEventListener('click', () => {
  names = [];
  drawChips();
  drawLine();
  R = [];
  $('#out').innerHTML = '';
  $('#msg').textContent = '';

  $('#check').classList.remove('done', 'edit');
  document.body.classList.remove('done');

  document.querySelector('.nav[data-view="check"]').click();
  $('#name').focus();
});

$('#tip').innerHTML = DISC;

$('#info').addEventListener('click', e => {
  e.stopPropagation();
  $('#infow').classList.toggle('show');
});

document.addEventListener('click', () => $('#infow').classList.remove('show'));

let L = null, lf = 'all', lm = 'all';

const ST = [
  ['all', 'All', '#8A87A8'],
  ['open', 'Open', '#1D9E75'],
  ['upcoming', 'Upcoming', '#EF9F27'],
  ['closed', 'Closed', '#E24B4A']
];

const MT = [
  ['all', 'All'],
  ['Mainboard', 'Mainboard'],
  ['SME', 'SME']
];

const dshort = s => (s ? s.replace(/, \d{4}/g, '') : '');

const cr = (v, approx) => (
  v > 0
    ? (approx ? '~' : '') + '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' Cr'
    : '–'
);

function lrow(r) {
  return `<button class="lr ${r.status}${names.includes(r.name) ? ' added' : ''}" data-n="${escRaw(r.name)}">
    <span class="ln">
      <b>${esc(r.name)}</b>
      <em>${esc(r.exch || r.type)}</em>
      ${r.flag ? `<em class="fl">${esc(r.flag)}</em>` : ''}
    </span>
    <span class="lg2" data-l="Subscription">
      ${r.sub != null ? r.sub + 'x' : '–'}
    </span>
    <span data-l="Open–Close">${r.open ? dshort(r.open) + (r.close ? ' – ' + dshort(r.close) : '') : 'TBA'}</span>
    <span data-l="Price">${r.price ? '₹' + esc(r.price) : '–'}</span>
    <span data-l="Lot">${r.lot > 0 ? r.lot.toLocaleString('en-IN') : '–'}</span>
    <span data-l="Issue">${cr(r.issue, r.issueApprox)}</span>
    <span data-l="Allotment">${r.allot ? dshort(r.allot) : '–'}</span>
    <span data-l="Listing">${r.listing ? dshort(r.listing) : '–'}</span>
  </button>`;
}

function drawLine() {
  const el = $('#line');
  if (!el) return;

  if (!L || !L.items || !L.items.length) {
    el.innerHTML = '<p class="hint">The live IPO lineup could not be loaded. You can still type any company name.</p>';
    return;
  }

  const q = $('#name').value.trim().toLowerCase();
  const base = L.items.filter(i => lm === 'all' || i.type === lm);

  const rows = q
    ? L.items.filter(i => i.name.toLowerCase().includes(q))
    : base.filter(i => lf === 'all' || i.status === lf);

  const cnt = k => base.filter(i => k === 'all' || i.status === k).length;

  el.innerHTML = `<div class="lbar">
    <div class="lt">
      ${ST.map(([k, l, c]) => `<button class="tab${lf === k ? ' on' : ''}" data-lf="${k}"><i style="background:${c}"></i>${l} · ${cnt(k)}</button>`).join('')}
    </div>
    <div class="seg">
      ${MT.map(([k, l]) => `<button class="${lm === k ? 'on' : ''}" data-lm="${k}">${l}</button>`).join('')}
    </div>
  </div>

  <div class="ltab">
    <div class="lh">
      <span>Company</span>
      <span>Sub.</span>
      <span>Open – Close</span>
      <span>Price</span>
      <span>Lot</span>
      <span>Issue Size</span>
      <span>Allotment</span>
      <span>Listing</span>
    </div>

    ${rows.length
      ? rows.map(lrow).join('')
      : '<p class="hint" style="padding:10px">Nothing matches. Press Enter to add what you typed.</p>'}
  </div>

  <p class="hint">Tap a company to add it to your search, then press Check IPOs. Rankings are based purely on company financials, past performance, valuation, and official data. Source: ${esc(L.src || 'Public IPO sites')}.</p>`;
}

async function loadLine() {
  $('#line').innerHTML = '<p class="hint ld-line"><span class="spin sm" aria-hidden="true"></span>Loading live & upcoming IPO lineup…</p>';

  try {
    const r = await fetch(WORKER + '/api/lineup');
    L = await r.json();
  } catch (e) {
    L = null;
  }

  drawLine();
}

$('#line').addEventListener('click', e => {
  const f = e.target.closest('[data-lf]');
  if (f) {
    lf = f.dataset.lf;
    $('#name').value = '';
    drawLine();
    return;
  }

  const m = e.target.closest('[data-lm]');
  if (m) {
    lm = m.dataset.lm;
    drawLine();
    return;
  }

  const s = e.target.closest('[data-n]');
  if (s) {
    add(s.dataset.n);
    $('#name').value = '';
    drawLine();
  }
});

$('#name').addEventListener('input', drawLine);

document.getElementById('copyrightYear').textContent = new Date().getFullYear();

loadLine();