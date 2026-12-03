'use strict';

const $ = (id) => document.getElementById(id);
const t = (key) => browser.i18n.getMessage(key) || key;
const LANG = browser.i18n.getUILanguage() || 'en';

const BASE_EVERY_MS = 60 * 1000;   // Coinbase refreshes its rates about once a minute
const LIVE_EVERY_MS = 10 * 1000;   // Binance prices while the popup is open
const MAX_FAVS = 20;
const DEFAULT_TMT = 19.5;
const POPULAR = ['USD', 'EUR', 'RUB', 'TMT', 'GBP', 'CNY', 'TRY', 'KZT', 'UZS', 'AED', 'JPY',
  'BTC', 'ETH', 'USDT', 'USDC', 'SOL', 'TON', 'XRP', 'BNB', 'DOGE'];

const state = {
  settings: null,
  snap: null,                 // { rates, src, sources, fetched }
  meta: { ok: {}, no: {} },   // Binance symbol availability cache
  offline: false,
  loading: false,
  liveBusy: false,
  crypto: {},
  fiat: {},
  cryptoOrder: {},
  pick: { target: null, items: [], sel: 0 },
};

let currencyNames = null;
try { currencyNames = new Intl.DisplayNames([LANG], { type: 'currency' }); } catch (e) { /* old engine */ }

// ---------- helpers ----------
const isFiat = (c) => Object.prototype.hasOwnProperty.call(state.fiat, c);

function nameOf(c) {
  if (state.crypto[c]) return state.crypto[c];
  if (isFiat(c) && currencyNames) {
    try {
      const n = currencyNames.of(c);
      if (n && n !== c) return n;
    } catch (e) { /* invalid code */ }
  }
  return state.fiat[c] || '';
}

function parseNum(s) {
  let v = String(s || '').trim().replace(/[\s\u00a0\u202f']/g, '');
  if (v.includes(',') && v.includes('.')) v = v.replace(/,/g, '');
  else v = v.replace(',', '.');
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

const rtf = new Intl.RelativeTimeFormat(LANG, { numeric: 'auto', style: 'short' });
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

// ---------- rendering ----------
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function fillCurButton(btn, code) {
  btn.textContent = '';
  btn.append(el('b', null, code), el('small', null, nameOf(code) || '\u00a0'));
  btn.title = code + (nameOf(code) ? ' — ' + nameOf(code) : '');
}

function render() {
  const s = state.settings;
  const rates = effRates();
  fillCurButton($('fromBtn'), s.from);
  fillCurButton($('toBtn'), s.to);

  const amount = parseNum(s.amount);
  const res = Rates.convert(amount, s.from, s.to, rates);
  const resultEl = $('result');
  resultEl.textContent = '';
  resultEl.append(document.createTextNode(fmt(res) + ' '), el('small', null, s.to));
  resultEl.dataset.plain = Number.isFinite(res) ? fmtPlain(res) : '';

  const one = Rates.convert(1, s.from, s.to, rates);
  const back = Rates.convert(1, s.to, s.from, rates);
  $('unit').textContent = Number.isFinite(one)
    ? `1 ${s.from} = ${fmt(one)} ${s.to} · 1 ${s.to} = ${fmt(back)} ${s.from}` : '';

  const tmtShown = s.from === 'TMT' || s.to === 'TMT';
  $('tmtRow').hidden = !tmtShown;
  if (tmtShown) {
    $('tmtMode').value = s.tmt.mode;
    const inp = $('tmtRate');
    inp.disabled = s.tmt.mode !== 'manual';
    if (document.activeElement !== inp) {
      inp.value = s.tmt.mode === 'manual' ? String(s.tmt.rate)
        : (state.snap && state.snap.rates.TMT ? fmt(state.snap.rates.TMT) : '');
    }
  }

  const fav = s.favs.some((f) => f.f === s.from && f.t === s.to);
  const favBtn = $('favBtn');
  favBtn.textContent = fav ? '★' : '☆';
  favBtn.classList.toggle('on', fav);
  favBtn.title = t(fav ? 'removeFav' : 'addFav');

  renderFavs(rates);
  renderStatus();
}

function renderFavs(rates) {
  const s = state.settings;
  const list = $('favList');
  list.textContent = '';
  for (const [i, f] of s.favs.entries()) {
    const li = el('li');
    if (f.f === s.from && f.t === s.to) li.classList.add('active');
    li.append(el('span', 'fav-pair', `${f.f} → ${f.t}`));
    li.append(el('span', 'fav-val', `${fmt(Rates.convert(1, f.f, f.t, rates))} ${f.t}`));
    const del = el('button', 'fav-del', '✕');
    del.type = 'button';
    del.title = t('removeFav');
    del.addEventListener('click', (ev) => {
      ev.stopPropagation();
      s.favs.splice(i, 1);
      saveSettings();
      render();
    });
    li.append(del);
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
  st.classList.remove('bad');
  if (!state.snap) {
    st.textContent = state.loading ? t('loading') : t('noData');
    st.classList.toggle('bad', !state.loading);
    return;
  }
  const s = state.settings;
  const parts = [];
  const seen = new Set();
  for (const code of [s.from, s.to]) {
    const src = srcOf(code);
    if (!src || seen.has(src)) continue;
    seen.add(src);
    if (src === 'manual') { parts.push('TMT: ' + t('manualRate')); continue; }
    const info = state.snap.sources[src];
    if (!info) { parts.push(src); continue; }
    parts.push(info.daily
      ? `${src} · ${t('dailyRate')} ${dayFmt.format(new Date(info.time))}`
      : `${src} · ${t('updated')} ${ago(info.time)}`);
  }
  if (!parts.length && state.snap.sources.Coinbase) parts.push('Coinbase');
  let text = parts.join(' | ');
  if (state.offline) {
    text = t('offline') + (text ? ' · ' + text : '');
    st.classList.add('bad');
  }
  st.textContent = text;
}

// ---------- network ----------
async function refreshBase() {
  if (state.loading) return;
  state.loading = true;
  $('refreshBtn').classList.add('spin');
  renderStatus();
  try {
    const snap = await Rates.loadBase();
    await Rates.applyLive(snap, codesInUse(), isFiat, state.meta).catch(() => false);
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
    const n = nameOf(code).toLowerCase();
    let score = -1;
    if (c === q) score = 0;
    else if (c.startsWith(q)) score = 1;
    else if (n.startsWith(q)) score = 2;
    else if (c.includes(q)) score = 3;
    else if (n.includes(q)) score = 4;
    if (score >= 0) scored.push({ code, score });
  }
  scored.sort((a, b) => a.score - b.score || a.code.length - b.code.length);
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
    li.dataset.idx = String(idx);
    if (idx === p.sel) li.classList.add('sel');
    if (it.code === current) li.classList.add('cur-on');
    li.append(el('b', null, it.code), el('span', null, nameOf(it.code)));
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
  $('amount').focus();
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
  const amount = $('amount');
  amount.value = s.amount;
  amount.addEventListener('input', () => {
    s.amount = amount.value;
    saveSettings();
    render();
  });

  $('fromBtn').addEventListener('click', () => openPicker('from'));
  $('toBtn').addEventListener('click', () => openPicker('to'));
  $('swapBtn').addEventListener('click', () => {
    [s.from, s.to] = [s.to, s.from];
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

  const copy = () => {
    const v = $('result').dataset.plain;
    if (!v) return;
    navigator.clipboard.writeText(v).then(() => {
      $('result').classList.add('copied');
      $('result').title = t('copied');
      setTimeout(() => {
        $('result').classList.remove('copied');
        $('result').title = t('clickToCopy');
      }, 900);
    }).catch(() => {});
  };
  $('result').addEventListener('click', copy);
  $('result').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') copy(); });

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
  state.snap = stored.snap || null;
  state.meta = Object.assign({ ok: {}, no: {} }, stored.meta || {});

  bind();
  render();
  const amount = $('amount');
  amount.focus();
  amount.select();

  refreshBase();
  setInterval(refreshBase, BASE_EVERY_MS);
  setInterval(refreshLive, LIVE_EVERY_MS);
  setInterval(renderStatus, 1000);
}

init();
