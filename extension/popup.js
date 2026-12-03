'use strict';

const $ = (id) => document.getElementById(id);
const t = (key) => browser.i18n.getMessage(key) || key;
const LANG = browser.i18n.getUILanguage() || 'en';

const BASE_EVERY_MS = 60 * 1000;   // Coinbase refreshes its rates about once a minute
const LIVE_EVERY_MS = 10 * 1000;   // Binance prices while the popup is open
const STALE_MS = 3 * 60 * 1000;    // older than this -> amber dot
const MAX_FAVS = 20;
const DEFAULT_TMT = 19.5;
const POPULAR = ['USD', 'EUR', 'RUB', 'TMT', 'GBP', 'CNY', 'TRY', 'KZT', 'UZS', 'AED', 'JPY',
  'BTC', 'ETH', 'USDT', 'USDC', 'SOL', 'TON', 'XRP', 'BNB', 'DOGE'];
const SYMBOLS = { BTC: '₿', ETH: 'Ξ', USDT: '₮', LTC: 'Ł', DOGE: 'Ð' };

const ICONS = {
  refresh: ['M20 11a8 8 0 1 0-2.34 5.66', 'M20 4v7h-7'],
  swap: ['M7 4v16', 'M3 8l4-4 4 4', 'M17 20V4', 'M13 16l4 4 4-4'],
  copy: ['M9 8h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z',
    'M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3'],
  check: ['M5 12.5l4.5 4.5L19 7'],
  star: ['M12 3.6l2.6 5.3 5.8.85-4.2 4.1 1 5.8L12 16.9l-5.2 2.75 1-5.8-4.2-4.1 5.8-.85z'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20 20l-4-4'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  chev: ['M6 9l6 6 6-6'],
};

const state = {
  settings: null,
  snap: null,                 // { rates, src, sources, fetched }
  meta: { ok: {}, no: {} },   // Binance symbol availability cache
  offline: false,
  loading: false,
  liveBusy: false,
  crypto: {},                 // CODE -> [name, color]
  fiat: {},
  cryptoOrder: {},
  pick: { target: null, items: [], sel: 0 },
};

let currencyNames = null;
try { currencyNames = new Intl.DisplayNames([LANG], { type: 'currency' }); } catch (e) { /* old engine */ }

// ---------- helpers ----------
const isFiat = (c) => Object.prototype.hasOwnProperty.call(state.fiat, c);

function nameOf(c) {
  if (state.crypto[c]) return state.crypto[c][0];
  if (isFiat(c) && currencyNames) {
    try {
      const n = currencyNames.of(c);
      if (n && n !== c) return n;
    } catch (e) { /* invalid code */ }
  }
  return state.fiat[c] || '';
}

// colloquial names people actually type (RU + EN), matched as prefixes
const ALIASES = {
  TMT: ['манат', 'manat', 'туркмен'],
  AZN: ['манат', 'manat', 'азербайджан'],
  USD: ['доллар', 'бакс', 'dollar', 'buck'],
  EUR: ['евро', 'euro'],
  RUB: ['рубль', 'рубли', 'ruble', 'rouble'],
  KZT: ['тенге', 'tenge'],
  UZS: ['сум', 'som'],
  TRY: ['лира', 'lira'],
  CNY: ['юань', 'yuan', 'жэньминьби'],
  GBP: ['фунт', 'pound'],
  JPY: ['иена', 'йена', 'yen'],
  AED: ['дирхам', 'dirham'],
  UAH: ['гривна', 'hryvnia'],
  BTC: ['биткоин', 'биткойн'],
  ETH: ['эфир', 'эфириум'],
  USDT: ['тезер', 'tether'],
};

const nameCache = {};
function searchNames(code) {
  if (nameCache[code]) return nameCache[code];
  const list = [nameOf(code), state.fiat[code] || '', ...(ALIASES[code] || [])]
    .filter(Boolean).map((s) => s.toLowerCase());
  nameCache[code] = [...new Set(list)];
  return nameCache[code];
}

const DECIMAL = (new Intl.NumberFormat(LANG).formatToParts(1.5).find((p) => p.type === 'decimal') || {}).value || '.';

function parseNum(s) {
  let v = String(s || '').trim().replace(/[\s\u00a0\u202f'_]/g, '');
  const hasC = v.includes(',');
  const hasD = v.includes('.');
  if (hasC && hasD) {
    // the last separator is the decimal one
    v = v.lastIndexOf(',') > v.lastIndexOf('.') ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, '');
  } else if (hasC) {
    v = (DECIMAL === '.' && /^\d{1,3}(,\d{3})+$/.test(v)) ? v.replace(/,/g, '') : v.replace(',', '.');
  }
  if (!/^\d*\.?\d+$|^\d+\.$/.test(v)) return NaN;
  return Number(v);
}

function digits(x) {
  const a = Math.abs(x);
  if (a === 0 || a >= 1000) return { maximumFractionDigits: 2 };
  if (a >= 1) return { maximumFractionDigits: 4 };
  return { maximumSignificantDigits: 6 };
}
function fmt(x) {
  if (!Number.isFinite(x)) return '—';
  return new Intl.NumberFormat(LANG, digits(x)).format(x);
}
function fmtPlain(x) {
  return new Intl.NumberFormat('en-US', Object.assign({ useGrouping: false }, digits(x))).format(x);
}

const rtf = new Intl.RelativeTimeFormat(LANG, { numeric: 'auto', style: 'narrow' });
const unitFmt = {};
function compact(n, unit) {
  unitFmt[unit] = unitFmt[unit] || new Intl.NumberFormat(LANG, { style: 'unit', unit, unitDisplay: 'narrow' });
  return unitFmt[unit].format(n);
}
/** "12 s" style age for the tight header; full relative phrase for tooltips. */
function age(ms, full) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (full) return ago(ms);
  if (s < 60) return compact(s, 'second');
  if (s < 3600) return compact(Math.floor(s / 60), 'minute');
  if (s < 86400) return compact(Math.floor(s / 3600), 'hour');
  return compact(Math.floor(s / 86400), 'day');
}
function ago(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return rtf.format(-s, 'second');
  if (s < 3600) return rtf.format(-Math.floor(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), 'hour');
  return rtf.format(-Math.floor(s / 86400), 'day');
}
const dayFmt = new Intl.DateTimeFormat(LANG, { day: '2-digit', month: '2-digit' });

function defaults() {
  const ru = LANG.toLowerCase().startsWith('ru');
  const local = ru ? 'RUB' : 'EUR';
  return {
    from: 'USD',
    to: local,
    amount: '1',
    anchor: 'from',
    favs: [{ f: 'BTC', t: 'USD' }, { f: 'USD', t: local }],
    tmt: { mode: 'manual', rate: DEFAULT_TMT },
  };
}

function effRates() {
  const r = Object.assign({}, state.snap ? state.snap.rates : {});
  const tm = state.settings.tmt;
  if (tm.mode === 'manual' && tm.rate > 0) r.TMT = tm.rate;
  return r;
}

function srcOf(code) {
  if (code === 'USD') return null;
  if (code === 'TMT' && state.settings.tmt.mode === 'manual') return 'manual';
  return state.snap ? state.snap.src[code] || null : null;
}

function codesInUse() {
  const s = state.settings;
  const out = [s.from, s.to];
  for (const f of s.favs) out.push(f.f, f.t);
  return out;
}

let saveTimer = null;
function saveSettings() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => browser.storage.local.set({ settings: state.settings }), 250);
}

// ---------- DOM builders ----------
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'i');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICONS[name] || []) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

function hashHue(code) {
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

function textOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#fff';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#101828' : '#fff';
}

const symbolCache = {};
function symbolOf(code) {
  if (SYMBOLS[code]) return SYMBOLS[code];
  if (code in symbolCache) return symbolCache[code];
  let sym = code.charAt(0);
  if (isFiat(code)) {
    try {
      const part = new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0).find((p) => p.type === 'currency');
      if (part && part.value.length <= 2 && part.value !== code.slice(0, part.value.length)) sym = part.value;
    } catch (e) { /* unknown to Intl */ }
  }
  symbolCache[code] = sym;
  return sym;
}

function badge(code, small) {
  const b = el('span', small ? 'bdg sm' : 'bdg', symbolOf(code));
  const color = state.crypto[code] && state.crypto[code][1];
  if (color) {
    b.style.background = color;
    b.style.color = textOn(color);
  } else {
    b.style.background = `hsl(${hashHue(code)} 38% 42%)`;
    b.style.color = '#fff';
  }
  return b;
}

function fillChip(btn, code) {
  btn.textContent = '';
  btn.append(badge(code), el('span', null, code), icon('chev'));
  const n = nameOf(code);
  btn.title = n ? `${code} — ${n}` : code;
}

function fillName(node, code) {
  node.textContent = '';
  if (!isFiat(code)) node.append(el('span', 'tag', t('crypto')));
  node.append(document.createTextNode(nameOf(code) || code));
  node.title = node.textContent;
}

function sizeAmt(input) {
  const len = input.value.length;
  input.classList.toggle('s1', len > 10 && len <= 14);
  input.classList.toggle('s2', len > 14);
}

// ---------- rendering ----------
function sides(rates) {
  const s = state.settings;
  const rate = Rates.convert(1, s.from, s.to, rates);
  const v = parseNum(s.amount);
  return s.anchor === 'to' ? { from: v / rate, to: v, rate } : { from: v, to: v * rate, rate };
}

function render() {
  const s = state.settings;
  const rates = effRates();
  fillChip($('fromBtn'), s.from);
  fillChip($('toBtn'), s.to);
  fillName($('nameFrom'), s.from);
  fillName($('nameTo'), s.to);

  const sd = sides(rates);
  const inFrom = $('amount');
  const inTo = $('amountTo');
  const anchored = s.anchor === 'to' ? inTo : inFrom;
  const computed = s.anchor === 'to' ? inFrom : inTo;
  const compVal = s.anchor === 'to' ? sd.from : sd.to;
  if (document.activeElement !== anchored && anchored.value !== s.amount) anchored.value = s.amount;
  computed.value = Number.isFinite(compVal) ? fmt(compVal) : '';
  computed.placeholder = '—';
  inTo.dataset.plain = Number.isFinite(sd.to) ? fmtPlain(sd.to) : '';
  sizeAmt(inFrom);
  sizeAmt(inTo);

  const back = Rates.convert(1, s.to, s.from, rates);
  $('unit').textContent = Number.isFinite(sd.rate) ? `1 ${s.from} = ${fmt(sd.rate)} ${s.to}` : '';
  $('unitBack').textContent = Number.isFinite(back) ? `1 ${s.to} = ${fmt(back)} ${s.from}` : '';

  const tmtShown = s.from === 'TMT' || s.to === 'TMT';
  $('tmtRow').hidden = !tmtShown;
  if (tmtShown) {
    $('tmtMode').value = s.tmt.mode;
    const inp = $('tmtRate');
    inp.disabled = s.tmt.mode !== 'manual';
    if (document.activeElement !== inp) {
      inp.value = s.tmt.mode === 'manual' ? fmt(s.tmt.rate)
        : (state.snap && state.snap.rates.TMT ? fmt(state.snap.rates.TMT) : '');
    }
  }

  const fav = s.favs.some((f) => f.f === s.from && f.t === s.to);
  const favBtn = $('favBtn');
  favBtn.classList.toggle('on', fav);
  favBtn.title = t(fav ? 'removeFav' : 'addFav');
  favBtn.setAttribute('aria-pressed', String(fav));

  renderFavs(rates);
  renderStatus();
}

function renderFavs(rates) {
  const s = state.settings;
  const list = $('favList');
  list.textContent = '';
  for (const [i, f] of s.favs.entries()) {
    const li = el('li');
    li.dataset.pair = `${f.f}-${f.t}`;
    if (f.f === s.from && f.t === s.to) li.classList.add('active');
    const pair = el('span', 'pair');
    pair.append(badge(f.f, true), badge(f.t, true));
    const name = el('span', 'fav-pair', f.f);
    name.append(el('i', null, '→'), document.createTextNode(f.t));
    const val = el('span', 'fav-val', fmt(Rates.convert(1, f.f, f.t, rates)));
    val.append(el('small', null, f.t));
    const del = el('button', 'ibtn fav-del');
    del.type = 'button';
    del.title = t('removeFav');
    del.append(icon('close'));
    del.addEventListener('click', (ev) => {
      ev.stopPropagation();
      s.favs.splice(i, 1);
      saveSettings();
      render();
    });
    li.append(pair, name, val, del);
    li.addEventListener('click', () => {
      s.from = f.f;
      s.to = f.t;
      saveSettings();
      render();
      refreshLive();
    });
    list.append(li);
  }
  $('favEmpty').hidden = s.favs.length > 0;
}

function renderStatus() {
  const st = $('status');
  const live = $('live');
  live.classList.remove('fresh', 'stale', 'bad');
  if (!state.snap) {
    st.textContent = state.loading ? t('loading') : t('noData');
    live.title = st.textContent;
    if (!state.loading) live.classList.add('bad');
    return;
  }
  const s = state.settings;
  const names = [];
  const full = [];
  const seen = new Set();
  let stale = false;
  let oldest = null;        // { time, daily } of the least fresh source in the pair
  for (const code of [s.from, s.to]) {
    const src = srcOf(code);
    if (!src || seen.has(src)) continue;
    seen.add(src);
    if (src === 'manual') {
      full.push('TMT: ' + t('manualRate'));
      continue;
    }
    names.push(src);
    const info = state.snap.sources[src];
    if (!info) { full.push(src); continue; }
    if (info.daily) {
      stale = true;
      full.push(`${src} · ${t('dailyRate')} ${dayFmt.format(new Date(info.time))}`);
    } else {
      if (Date.now() - info.time > STALE_MS) stale = true;
      full.push(`${src} · ${t('updated')} ${ago(info.time)}`);
    }
    if (!oldest || info.time < oldest.time) oldest = info;
  }
  // live source first: "Binance + Coinbase · 4 s"
  names.sort((a, b) => (b === 'Binance') - (a === 'Binance'));
  let text = names.join(' + ') || (full.length ? t('manualRate') : 'Coinbase');
  if (oldest) text += ' · ' + (oldest.daily ? dayFmt.format(new Date(oldest.time)) : age(oldest.time));
  let title = full.join('\n') || text;
  if (state.offline) {
    text = t('offlineShort');
    title = t('offline') + '\n' + title;
    live.classList.add('bad');
  } else {
    live.classList.add(stale ? 'stale' : 'fresh');
  }
  st.textContent = text;
  live.title = title;
}

// ---------- network ----------
async function refreshBase() {
  if (state.loading) return;
  state.loading = true;
  $('refreshBtn').classList.add('spin');
  renderStatus();
  try {
    const snap = await Rates.loadBase();
    // keep live prices we already have until Binance answers again
    if (state.snap) {
      for (const [c, src] of Object.entries(state.snap.src)) {
        if (src === 'Binance') { snap.rates[c] = state.snap.rates[c]; snap.src[c] = src; }
      }
      if (state.snap.sources.Binance) snap.sources.Binance = state.snap.sources.Binance;
    }
    state.snap = snap;
    state.offline = false;
    browser.storage.local.set({ snap, meta: state.meta });
  } catch (e) {
    console.warn('[popup] refresh failed:', e.message);
    state.offline = true;
  } finally {
    state.loading = false;
    $('refreshBtn').classList.remove('spin');
    render();
  }
  refreshLive();   // Binance overlay right after the base table, without delaying it
}

async function refreshLive() {
  if (!state.snap || state.liveBusy || state.loading) return;
  state.liveBusy = true;
  try {
    const applied = await Rates.applyLive(state.snap, codesInUse(), isFiat, state.meta);
    if (applied) {
      state.offline = false;
      render();
    }
    browser.storage.local.set({ snap: state.snap, meta: state.meta });
  } catch (e) {
    console.warn('[popup] live refresh failed:', e.message);
  } finally {
    state.liveBusy = false;
  }
}

// ---------- currency picker ----------
function allCodes() {
  const codes = Object.keys(effRates());
  if (!codes.includes('TMT')) codes.push('TMT');
  const rank = (c) => (isFiat(c) ? 0 : state.crypto[c] ? 1 : 2);
  return codes.sort((a, b) => rank(a) - rank(b)
    || (rank(a) === 1 ? state.cryptoOrder[a] - state.cryptoOrder[b] : a.localeCompare(b)));
}

function buildPickItems(query) {
  const all = allCodes();
  const q = query.trim().toLowerCase();
  if (!q) {
    const avail = new Set(all);
    return [
      { group: t('popular') },
      ...POPULAR.filter((c) => avail.has(c)).map((code) => ({ code })),
      { group: t('all') },
      ...all.map((code) => ({ code })),
    ];
  }
  const scored = [];
  for (const code of all) {
    const c = code.toLowerCase();
    const names = searchNames(code);
    const wordStart = names.some((n) => n.split(/[\s\-()/.]+/).some((w) => w.startsWith(q)));
    let score = -1;
    if (c === q) score = 0;
    else if ((ALIASES[code] || []).some((a) => a.startsWith(q))) score = 1;
    else if (c.startsWith(q)) score = 1;
    else if (names.some((n) => n.startsWith(q))) score = 2;
    else if (wordStart) score = 2;
    else if (c.includes(q)) score = 3;
    else if (names.some((n) => n.includes(q))) score = 4;
    // ordinary currencies win ties over coins with a similar ticker (manat vs MANA)
    if (score > 0 && !isFiat(code)) score += 0.5;
    if (score >= 0) scored.push({ code, score });
  }
  const popRank = (c) => { const i = POPULAR.indexOf(c); return i < 0 ? 99 : i; };
  scored.sort((a, b) => a.score - b.score || popRank(a.code) - popRank(b.code)
    || a.code.length - b.code.length || a.code.localeCompare(b.code));
  return scored.map(({ code }) => ({ code }));
}

function renderPicker() {
  const p = state.pick;
  const list = $('pickList');
  list.textContent = '';
  p.items = buildPickItems($('pickSearch').value);
  const opts = p.items.filter((it) => it.code);
  if (!opts.length) {
    list.append(el('li', 'empty', t('notFound')));
    return;
  }
  p.sel = Math.min(p.sel, opts.length - 1);
  const current = state.settings[p.target];
  let idx = 0;
  for (const it of p.items) {
    if (it.group) { list.append(el('li', 'grp', it.group)); continue; }
    const li = el('li', 'opt');
    li.setAttribute('role', 'option');
    li.dataset.code = it.code;
    if (idx === p.sel) li.classList.add('sel');
    if (it.code === current) li.classList.add('cur-on');
    li.append(badge(it.code), el('b', null, it.code), el('span', 'n', nameOf(it.code)));
    if (!isFiat(it.code)) li.append(el('em', null, t('crypto')));
    li.addEventListener('click', () => choose(it.code));
    list.append(li);
    idx++;
  }
}

function moveSel(delta) {
  const opts = [...document.querySelectorAll('#pickList .opt')];
  if (!opts.length) return;
  state.pick.sel = (state.pick.sel + delta + opts.length) % opts.length;
  opts.forEach((o, i) => o.classList.toggle('sel', i === state.pick.sel));
  opts[state.pick.sel].scrollIntoView({ block: 'nearest' });
}

function openPicker(target) {
  state.pick.target = target;
  state.pick.sel = 0;
  $('pickSearch').value = '';
  $('picker').hidden = false;
  renderPicker();
  $('pickSearch').focus();
}

function closePicker() {
  $('picker').hidden = true;
  (state.settings.anchor === 'to' ? $('amountTo') : $('amount')).focus();
}

function choose(code) {
  const s = state.settings;
  const target = state.pick.target;
  const other = target === 'from' ? 'to' : 'from';
  if (s[other] === code) s[other] = s[target];
  s[target] = code;
  saveSettings();
  closePicker();
  render();
  refreshLive();
}

// ---------- events ----------
function bind() {
  const s = state.settings;
  for (const n of document.querySelectorAll('[data-icon]')) n.append(icon(n.dataset.icon));

  const onAmount = (side) => (e) => {
    s.anchor = side;
    s.amount = e.target.value;
    saveSettings();
    render();
  };
  $('amount').addEventListener('input', onAmount('from'));
  $('amountTo').addEventListener('input', onAmount('to'));
  for (const id of ['amount', 'amountTo']) {
    $(id).addEventListener('focus', (e) => e.target.select());
  }

  $('fromBtn').addEventListener('click', () => openPicker('from'));
  $('toBtn').addEventListener('click', () => openPicker('to'));
  $('swapBtn').addEventListener('click', () => {
    [s.from, s.to] = [s.to, s.from];
    s.anchor = s.anchor === 'to' ? 'from' : 'to';   // the typed amount stays with its currency
    $('swapBtn').classList.toggle('flip');
    saveSettings();
    render();
  });

  $('favBtn').addEventListener('click', () => {
    const i = s.favs.findIndex((f) => f.f === s.from && f.t === s.to);
    if (i >= 0) s.favs.splice(i, 1);
    else if (s.favs.length < MAX_FAVS) s.favs.push({ f: s.from, t: s.to });
    saveSettings();
    render();
  });
  $('refreshBtn').addEventListener('click', () => refreshBase());

  $('copyBtn').addEventListener('click', () => {
    const v = $('amountTo').dataset.plain;
    if (!v) return;
    const btn = $('copyBtn');
    navigator.clipboard.writeText(v).then(() => {
      btn.textContent = '';
      btn.append(icon('check'));
      btn.classList.add('done');
      btn.title = t('copied');
      setTimeout(() => {
        btn.textContent = '';
        btn.append(icon('copy'));
        btn.classList.remove('done');
        btn.title = t('clickToCopy');
      }, 1000);
    }).catch(() => {});
  });

  $('tmtMode').addEventListener('change', (e) => {
    s.tmt.mode = e.target.value;
    saveSettings();
    render();
  });
  $('tmtRate').addEventListener('input', (e) => {
    const v = parseNum(e.target.value);
    if (v > 0) {
      s.tmt.rate = v;
      saveSettings();
      render();
    }
  });

  $('pickSearch').addEventListener('input', () => { state.pick.sel = 0; renderPicker(); });
  $('pickSearch').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const sel = document.querySelectorAll('#pickList .opt')[state.pick.sel];
      if (sel) choose(sel.dataset.code);
    } else if (e.key === 'Escape') { e.preventDefault(); closePicker(); }
  });
  $('pickClose').addEventListener('click', closePicker);
}

function i18nDom() {
  document.documentElement.lang = LANG;
  for (const n of document.querySelectorAll('[data-i18n]')) n.textContent = t(n.dataset.i18n);
  for (const n of document.querySelectorAll('[data-i18n-title]')) n.title = t(n.dataset.i18nTitle);
  for (const n of document.querySelectorAll('[data-i18n-placeholder]')) n.placeholder = t(n.dataset.i18nPlaceholder);
}

async function loadJSON(path) {
  const r = await fetch(browser.runtime.getURL(path));
  return r.json();
}

async function init() {
  i18nDom();
  const [crypto, fiat, stored] = await Promise.all([
    loadJSON('data/crypto.json'),
    loadJSON('data/fiat.json'),
    browser.storage.local.get(['settings', 'snap', 'meta']),
  ]);
  state.crypto = crypto;
  state.fiat = fiat;
  Object.keys(crypto).forEach((c, i) => { state.cryptoOrder[c] = i; });

  const d = defaults();
  const saved = stored.settings || {};
  state.settings = Object.assign(d, saved, { tmt: Object.assign(d.tmt, saved.tmt || {}) });
  if (!Array.isArray(state.settings.favs)) state.settings.favs = [];
  if (state.settings.anchor !== 'to') state.settings.anchor = 'from';
  state.snap = stored.snap || null;
  state.meta = Object.assign({ ok: {}, no: {} }, stored.meta || {});

  bind();
  render();
  const first = state.settings.anchor === 'to' ? $('amountTo') : $('amount');
  first.focus();
  first.select();

  refreshBase();
  setInterval(refreshBase, BASE_EVERY_MS);
  setInterval(refreshLive, LIVE_EVERY_MS);
  setInterval(renderStatus, 1000);
}

init();
