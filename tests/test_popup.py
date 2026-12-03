#!/usr/bin/env python3
"""Selenium smoke test for the extension popup in Firefox ESR (run on Kali).
usage: python3 test_popup.py /path/to/extension.xpi /path/to/outdir
"""
import json, sys, time, urllib.request, os
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.firefox.options import Options

XPI, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
ADDON_ID = 'currency-crypto@sbimp'
UUID = '0c0ffee0-1111-2222-3333-444455556666'
URL = f'moz-extension://{UUID}/popup.html'
results = []

def check(name, ok, info=''):
    results.append((name, bool(ok), info))
    print(('PASS ' if ok else 'FAIL ') + name + (' | ' + str(info) if info else ''), flush=True)

def make(block=None, dark=False, locale=None):
    o = Options()
    o.add_argument('-headless')
    o.add_argument('-remote-allow-system-access')
    o.set_preference('extensions.webextensions.uuids', json.dumps({ADDON_ID: UUID}))
    if block:
        o.set_preference('network.dns.localDomains', ','.join(block))
    if dark:
        o.set_preference('layout.css.prefers-color-scheme.content-override', 0)
    else:
        o.set_preference('layout.css.prefers-color-scheme.content-override', 1)
    if locale:
        o.set_preference('intl.locale.requested', locale)
    o.binary_location = '/usr/bin/firefox-esr'
    from selenium.webdriver.firefox.service import Service
    d = webdriver.Firefox(options=o, service=Service('/usr/bin/geckodriver'))
    d.set_window_size(380, 760)
    d.install_addon(XPI, temporary=True)
    return d

def open_popup(d):
    with d.context(d.CONTEXT_CHROME):
        d.execute_script(
            "gBrowser.selectedBrowser.loadURI(Services.io.newURI(arguments[0]),"
            " {triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal()});", URL)
    end = time.time() + 10
    while time.time() < end:
        try:
            if d.current_url.startswith('moz-extension://') and d.find_elements(By.ID, 'status'):
                return
        except Exception:
            pass
        time.sleep(0.3)

def txt(d, id_):
    return d.find_element(By.ID, id_).text

def wait_status(d, needle, timeout=50):
    end = time.time() + timeout
    while time.time() < end:
        s = txt(d, 'status')
        if needle in s:
            return s
        time.sleep(0.5)
    return txt(d, 'status')

def pick(d, which, query):
    d.find_element(By.ID, which + 'Btn').click()
    time.sleep(0.3)
    box = d.find_element(By.ID, 'pickSearch')
    box.send_keys(query)
    time.sleep(0.3)
    box.send_keys(Keys.ENTER)
    time.sleep(0.4)

def result_num(d):
    v = d.find_element(By.ID, 'amountTo').get_attribute('data-plain')
    return float(v) if v else None

def val(d, id_):
    return d.find_element(By.ID, id_).get_attribute('value')

def set_amount(d, v, id_='amount'):
    a = d.find_element(By.ID, id_)
    a.send_keys(Keys.CONTROL, 'a')
    a.send_keys(v)
    time.sleep(0.3)

def shot(d, name):
    d.find_element(By.TAG_NAME, 'body').screenshot(os.path.join(OUT, name))

def get_json(url, tries=4):
    for i in range(tries):
        try:
            return json.load(urllib.request.urlopen(url, timeout=10))
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(2)

def ref_btc_usd():
    b = get_json('https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT')
    c = get_json('https://api.coinbase.com/v2/exchange-rates?currency=USD')
    return float(b['price']) / float(c['data']['rates']['USDT'])

# ---------- 1. normal run ----------
d = make()
try:
    open_popup(d)
    s = wait_status(d, 'Coinbase')
    check('loads base rates (Coinbase)', 'Coinbase' in s, s)
    check('default pair USD->EUR has result', (result_num(d) or 0) > 0.5, val(d, 'amountTo'))
    check('Manrope font loaded', d.execute_script("return document.fonts.check('700 16px Manrope') && [...document.fonts].some(f => f.family.includes('Manrope') && f.status === 'loaded')"))
    check('live dot is green (fresh)', 'fresh' in d.find_element(By.ID, 'live').get_attribute('class'), d.find_element(By.ID, 'live').get_attribute('class'))
    shot(d, '01_default.png')

    pick(d, 'from', 'btc'); pick(d, 'to', 'usd')
    s = wait_status(d, 'Binance')
    check('BTC uses Binance live price', 'Binance' in s, s)
    got, ref = result_num(d), ref_btc_usd()
    check('BTC->USD matches Binance/USDT reference (<0.3%)', got and abs(got - ref) / ref < 0.003, f'popup={got} ref={ref:.2f}')
    shot(d, '02_btc_usd.png')

    # reverse input: type into "You get"
    set_amount(d, '100000', 'amountTo')
    for _ in range(20):
        if val(d, 'amount') not in ('1', ''):
            break
        time.sleep(0.25)
    fv = float(val(d, 'amount').replace(',', '').replace('\u00a0', '').replace(' ', ''))
    check('reverse: 100000 USD -> ~1.95 BTC in "give"', abs(fv * got - 100000) / 100000 < 0.005, val(d, 'amount'))
    set_amount(d, '1', 'amount')
    check('typing in "give" again re-anchors', abs((result_num(d) or 0) - got) / got < 0.005, val(d, 'amountTo'))

    # search by name
    d.find_element(By.ID, 'toBtn').click(); time.sleep(0.3)
    d.find_element(By.ID, 'pickSearch').send_keys('ethereum'); time.sleep(0.3)
    first = d.find_element(By.CSS_SELECTOR, '#pickList .opt b').text
    check('search by name finds ETH first', first == 'ETH', first)
    for q, want in [('man', 'TMT'), ('манат', 'TMT'), ('доллар', 'USD'), ('рубль', 'RUB'), ('mana', 'MANA')]:
        box = d.find_element(By.ID, 'pickSearch'); box.send_keys(Keys.CONTROL, 'a'); box.send_keys(q); time.sleep(0.3)
        got_codes = [b.text for b in d.find_elements(By.CSS_SELECTOR, '#pickList .opt b')][:3]
        check(f'search "{q}" -> {want} first', got_codes[:1] == [want], got_codes)
    box = d.find_element(By.ID, 'pickSearch'); box.send_keys(Keys.CONTROL, 'a'); box.send_keys('ethereum'); time.sleep(0.3)
    shot(d, '03_picker.png')
    d.find_element(By.ID, 'pickSearch').send_keys(Keys.ESCAPE); time.sleep(0.3)

    # TMT manual / official
    pick(d, 'from', 'usd'); pick(d, 'to', 'tmt')
    set_amount(d, '100')
    check('TMT row visible', d.find_element(By.ID, 'tmtRow').is_displayed())
    check('100 USD = 1950 TMT (manual 19.5)', abs((result_num(d) or 0) - 1950) < 1e-6, val(d, 'amountTo'))
    shot(d, '04_tmt_manual.png')
    r = d.find_element(By.ID, 'tmtRate'); r.send_keys(Keys.CONTROL, 'a'); r.send_keys('20'); time.sleep(0.3)
    check('manual rate edit 20 -> 2000', abs((result_num(d) or 0) - 2000) < 1e-6, val(d, 'amountTo'))
    from selenium.webdriver.support.ui import Select
    Select(d.find_element(By.ID, 'tmtMode')).select_by_value('official'); time.sleep(0.3)
    v = result_num(d) or 0
    check('official TMT ~350', 340 < v < 360, v)
    Select(d.find_element(By.ID, 'tmtMode')).select_by_value('manual'); time.sleep(0.3)

    # swap: amounts follow their currencies (100 USD stays 100 USD)
    d.find_element(By.ID, 'swapBtn').click(); time.sleep(0.3)
    check('swap -> 2000 TMT = 100 USD', abs((result_num(d) or 0) - 100) < 1e-6 and val(d, 'amount').replace(',', '').replace('\u00a0', '').replace(' ', '') == '2000',
          f"{val(d, 'amount')} TMT -> {val(d, 'amountTo')} USD")

    # amount with comma and spaces
    set_amount(d, '1 000,5')
    check('amount "1 000,5" parsed', abs((result_num(d) or 0) - 50.025) < 1e-6, val(d, 'amountTo'))
    set_amount(d, 'abc')
    check('invalid amount -> empty result with dash placeholder', val(d, 'amountTo') == '' and d.find_element(By.ID, 'amountTo').get_attribute('placeholder') == '—')
    set_amount(d, '1')

    # favourites
    n0 = len(d.find_elements(By.CSS_SELECTOR, '#favList li'))
    d.find_element(By.ID, 'favBtn').click(); time.sleep(0.3)
    n1 = len(d.find_elements(By.CSS_SELECTOR, '#favList li'))
    check('add favourite', n1 == n0 + 1, f'{n0}->{n1}')
    time.sleep(1)
    open_popup(d); time.sleep(2)
    n2 = len(d.find_elements(By.CSS_SELECTOR, '#favList li'))
    check('favourites + pair persist after reopen', n2 == n1 and 'TMT' in d.find_element(By.ID, 'fromBtn').text, f'{n2} {d.find_element(By.ID, "fromBtn").text}')
    favs = d.find_elements(By.CSS_SELECTOR, '#favList li')
    favs[0].click(); time.sleep(0.5)
    check('click favourite loads pair', 'BTC' in d.find_element(By.ID, 'fromBtn').text, d.find_element(By.ID, 'fromBtn').text)
    shot(d, '05_favs.png')

    # live auto-refresh while open: status age resets
    s1 = wait_status(d, 'Binance'); time.sleep(12); s2 = txt(d, 'status')
    check('auto-refresh keeps Binance fresh', 'Binance' in s2, f'{s1} -> {s2}')
finally:
    d.quit()

# ---------- 2. Coinbase + Binance blocked -> daily fallbacks ----------
d = make(block=['api.coinbase.com', 'data-api.binance.vision', 'api.binance.com'])
try:
    open_popup(d)
    s = wait_status(d, 'ExchangeRate-API', 30)
    check('fallback to ExchangeRate-API', 'ExchangeRate-API' in s, s)
    pick(d, 'from', 'btc'); pick(d, 'to', 'usd'); time.sleep(1)
    s = txt(d, 'status'); v = result_num(d) or 0
    check('BTC from currency-api fallback', 'currency-api' in s and v > 1000, f'{s} {v}')
    shot(d, '06_fallback.png')
finally:
    d.quit()

# ---------- 3. everything blocked ----------
d = make(block=['api.coinbase.com', 'data-api.binance.vision', 'api.binance.com', 'open.er-api.com',
                'latest.currency-api.pages.dev', 'cdn.jsdelivr.net', 'api.frankfurter.dev'])
try:
    open_popup(d); time.sleep(6)
    s = txt(d, 'status')
    check('no network -> clear error', 'Could not load' in s or 'Не удалось' in s, s)
finally:
    d.quit()

# ---------- 4. dark theme ----------
d = make(dark=True)
try:
    open_popup(d); wait_status(d, 'Coinbase'); time.sleep(1)
    bg = d.execute_script("return getComputedStyle(document.body).backgroundColor")
    check('dark theme applied', bg == 'rgb(21, 23, 27)', bg)
    shot(d, '07_dark.png')
finally:
    d.quit()

fails = [r for r in results if not r[1]]
print(f'\nTOTAL {len(results)} checks, {len(fails)} failed')
sys.exit(1 if fails else 0)
