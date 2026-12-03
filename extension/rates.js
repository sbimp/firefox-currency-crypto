'use strict';
/*
 * Rates data layer.
 * Every rate is stored as "units of CODE per 1 USD" (USD = 1).
 * Base table: Coinbase (fiat + crypto, ~60 s cache). If Coinbase fails,
 * daily fallbacks are merged: open.er-api -> currency-api -> ECB (Frankfurter).
 * Live layer: Binance spot prices (USDT pairs) for the crypto codes in use,
 * converted USDT -> USD with the base USDT rate.
 */
const Rates = (() => {
  const TIMEOUT_MS = 15000;                   // slow links (e.g. TM) need more than 8 s
  const NO_BINANCE_TTL = 24 * 3600 * 1000;   // re-probe "not listed" coins once a day
  const BINANCE_HOSTS = ['https://data-api.binance.vision', 'https://api.binance.com'];
  const SKIP_LIVE = new Set(['USD', 'USDT']);

  async function getJSON(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store', credentials: 'omit' });
      if (!r.ok) {
        const e = new Error(`HTTP ${r.status} ${url}`);
        e.status = r.status;
        throw e;
      }
      return await r.json();
    } finally {
      clearTimeout(timer);
    }
  }

  const pos = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  function normalise(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj || {})) {
      const n = pos(v);
      if (n) out[k.toUpperCase()] = n;
    }
    out.USD = 1;
    return out;
  }

  // ---- base sources -> { id, rates, time, daily } ----
  async function coinbase() {
    const j = await getJSON('https://api.coinbase.com/v2/exchange-rates?currency=USD');
    const rates = normalise(j && j.data && j.data.rates);
    if (Object.keys(rates).length < 50) throw new Error('Coinbase: incomplete answer');
    return { id: 'Coinbase', rates, time: Date.now(), daily: false };
  }

  async function erApi() {
    const j = await getJSON('https://open.er-api.com/v6/latest/USD');
    if (j.result !== 'success') throw new Error('open.er-api: ' + j.result);
    return { id: 'ExchangeRate-API', rates: normalise(j.rates), time: j.time_last_update_unix * 1000, daily: true };
  }

  async function currencyApi() {
    const urls = [
      'https://latest.currency-api.pages.dev/v1/currencies/usd.min.json',
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
    ];
    let last;
    for (const u of urls) {
      try {
        const j = await getJSON(u);
        return { id: 'currency-api', rates: normalise(j.usd), time: Date.parse(j.date + 'T00:00:00Z'), daily: true };
      } catch (e) { last = e; }
    }
    throw last;
  }

  async function frankfurter() {
    const j = await getJSON('https://api.frankfurter.dev/v1/latest?base=USD');
    return { id: 'ECB', rates: normalise(j.rates), time: Date.parse(j.date + 'T16:00:00Z'), daily: true };
  }

  function emptySnap() {
    return { rates: {}, src: {}, sources: {}, fetched: Date.now() };
  }

  function addSource(snap, part, overwrite) {
    snap.sources[part.id] = { time: part.time, daily: part.daily };
    for (const [code, v] of Object.entries(part.rates)) {
      if (overwrite || !(code in snap.rates)) {
        snap.rates[code] = v;
        snap.src[code] = part.id;
      }
    }
  }

  /** Fetch the base table. Throws only if every source failed. */
  async function loadBase() {
    const snap = emptySnap();
    try {
      addSource(snap, await coinbase(), true);
      return snap;
    } catch (e) {
      console.warn('[rates] Coinbase failed, using fallbacks:', e.message);
    }
    const parts = await Promise.allSettled([erApi(), currencyApi(), frankfurter()]);
    for (const p of parts) {
      if (p.status === 'fulfilled') addSource(snap, p.value, false);
      else console.warn('[rates] fallback failed:', p.reason && p.reason.message);
    }
    if (!Object.keys(snap.sources).length) throw new Error('all sources failed');
    return snap;
  }

  // ---- Binance live layer ----
  async function binanceGet(path) {
    let last;
    for (const host of BINANCE_HOSTS) {
      try {
        return await getJSON(host + path);
      } catch (e) {
        if (e.status === 400) throw e;   // invalid symbol: other host will say the same
        last = e;
      }
    }
    throw last;
  }

  /**
   * Overlay live Binance prices for `codes` onto `snap` (mutates it).
   * meta = { ok: {CODE:true}, no: {CODE: timestamp} } is persisted by the caller.
   * Returns true if at least one price was applied.
   */
  async function applyLive(snap, codes, isFiat, meta) {
    const now = Date.now();
    const want = [...new Set(codes)].filter((c) =>
      c && !SKIP_LIVE.has(c) && !isFiat(c) && !(meta.no[c] && now - meta.no[c] < NO_BINANCE_TTL));
    if (!want.length) return false;

    const known = want.filter((c) => meta.ok[c]);
    const unknown = want.filter((c) => !meta.ok[c]);
    const prices = {};

    const jobs = [];
    if (known.length) {
      const sym = encodeURIComponent(JSON.stringify(known.map((c) => c + 'USDT')));
      jobs.push(binanceGet('/api/v3/ticker/price?symbols=' + sym).then((arr) => {
        for (const it of arr) prices[it.symbol.replace(/USDT$/, '')] = pos(it.price);
      }).catch((e) => {
        // one delisted coin breaks the batch: forget "ok" flags so they get re-probed singly
        if (e.status === 400) known.forEach((c) => delete meta.ok[c]);
      }));
    }
    for (const c of unknown) {
      jobs.push(binanceGet('/api/v3/ticker/price?symbol=' + encodeURIComponent(c + 'USDT')).then((it) => {
        const p = pos(it.price);
        if (p) { prices[c] = p; meta.ok[c] = true; }
      }).catch((e) => {
        if (e.status === 400) meta.no[c] = now;
      }));
    }
    await Promise.all(jobs);

    const usdtPerUsd = snap.rates.USDT || 1;
    let applied = false;
    for (const [c, p] of Object.entries(prices)) {
      if (!p) continue;
      snap.rates[c] = usdtPerUsd / p;   // 1 USD = usdtPerUsd USDT; 1 coin = p USDT
      snap.src[c] = 'Binance';
      applied = true;
    }
    if (applied) snap.sources.Binance = { time: Date.now(), daily: false };
    return applied;
  }

  function convert(amount, from, to, rates) {
    const rf = rates[from];
    const rt = rates[to];
    if (!rf || !rt || !Number.isFinite(amount)) return NaN;
    return amount * rt / rf;
  }

  return { loadBase, applyLive, convert };
})();
