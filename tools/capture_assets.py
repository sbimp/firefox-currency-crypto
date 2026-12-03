#!/usr/bin/env python3
"""Capture hi-DPI popup states for store/README assets (run on Kali).
usage: python3 capture_assets.py ext.xpi ru.xpi outdir
"""
import json, os, sys, time
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service

XPI, RU_XPI, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
ADDON_ID = 'currency-crypto@sbimp'
UUID = '0c0ffee0-1111-2222-3333-444455556666'
URL = f'moz-extension://{UUID}/popup.html'

def make(dark=False, ru=False):
    o = Options()
    o.add_argument('-headless')
    o.add_argument('-remote-allow-system-access')
    o.binary_location = '/usr/bin/firefox-esr'
    o.set_preference('extensions.webextensions.uuids', json.dumps({ADDON_ID: UUID}))
    o.set_preference('layout.css.devPixelsPerPx', '2.0')
    o.set_preference('layout.css.prefers-color-scheme.content-override', 0 if dark else 1)
    if ru:
        o.set_preference('intl.locale.requested', 'ru')
    d = webdriver.Firefox(options=o, service=Service('/usr/bin/geckodriver'))
    d.set_window_size(500, 900)
    if ru:
        d.install_addon(RU_XPI)
        time.sleep(2)
    d.install_addon(XPI, temporary=True)
    time.sleep(1)
    return d

def open_popup(d):
    with d.context(d.CONTEXT_CHROME):
        d.execute_script(
            "gBrowser.selectedBrowser.loadURI(Services.io.newURI(arguments[0]),"
            " {triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal()});", URL)
    end = time.time() + 15
    while time.time() < end:
        try:
            if d.current_url.startswith('moz-extension://') and d.find_elements(By.ID, 'status'):
                return
        except Exception:
            pass
        time.sleep(0.3)

def wait_live(d, needle='Binance', timeout=60):
    end = time.time() + timeout
    while time.time() < end:
        s = d.find_element(By.ID, 'status').text
        if needle in s:
            return s
        time.sleep(0.5)
    return d.find_element(By.ID, 'status').text

def seed(d, settings):
    d.execute_async_script(
        "const cb = arguments[arguments.length-1];"
        "browser.storage.local.set({settings: arguments[0]}).then(() => cb(true));", settings)
    open_popup(d)

def shot(d, name):
    time.sleep(0.8)
    d.find_element(By.TAG_NAME, 'body').screenshot(os.path.join(OUT, name))
    print('saved', name, flush=True)

FAVS_EN = [{'f': 'BTC', 't': 'USD'}, {'f': 'ETH', 't': 'USD'}, {'f': 'USD', 't': 'EUR'}, {'f': 'SOL', 't': 'USD'}]
FAVS_RU = [{'f': 'BTC', 't': 'USD'}, {'f': 'USD', 't': 'RUB'}, {'f': 'USD', 't': 'TMT'}, {'f': 'TON', 't': 'USD'}]
TMT = {'mode': 'manual', 'rate': 19.5}

def run(dark, ru, states):
    d = make(dark=dark, ru=ru)
    try:
        open_popup(d)
        wait_live(d, 'Coinbase')
        for name, st in states:
            seed(d, dict(st, tmt=TMT))
            wait_live(d, st.get('wait', 'Coinbase'))
            if st.get('search'):
                d.find_element(By.ID, 'toBtn').click(); time.sleep(0.4)
                d.find_element(By.ID, 'pickSearch').send_keys(st['search']); time.sleep(0.6)
            # blur inputs so the focus ring does not dominate, unless asked
            if not st.get('focus') and not st.get('search'):
                d.execute_script("document.activeElement && document.activeElement.blur()")
            shot(d, name)
    finally:
        d.quit()

run(False, False, [
    ('en_light_btc.png', {'from': 'BTC', 'to': 'USD', 'amount': '0.25', 'anchor': 'from', 'favs': FAVS_EN, 'wait': 'Binance'}),
    ('en_light_reverse.png', {'from': 'EUR', 'to': 'ETH', 'amount': '1', 'anchor': 'to', 'favs': FAVS_EN, 'wait': 'Binance', 'focus': True}),
    ('en_light_search.png', {'from': 'USD', 'to': 'EUR', 'amount': '100', 'anchor': 'from', 'favs': FAVS_EN, 'search': 'man'}),
])
run(True, False, [
    ('en_dark_btc.png', {'from': 'BTC', 'to': 'USD', 'amount': '0.25', 'anchor': 'from', 'favs': FAVS_EN, 'wait': 'Binance'}),
    ('en_dark_tmt.png', {'from': 'USD', 'to': 'TMT', 'amount': '250', 'anchor': 'from', 'favs': FAVS_RU}),
])
run(True, True, [
    ('ru_dark_tmt.png', {'from': 'USD', 'to': 'TMT', 'amount': '250', 'anchor': 'from', 'favs': FAVS_RU}),
    ('ru_dark_btc.png', {'from': 'BTC', 'to': 'RUB', 'amount': '0.1', 'anchor': 'from', 'favs': FAVS_RU, 'wait': 'Binance'}),
])
run(False, True, [
    ('ru_light_usd.png', {'from': 'USD', 'to': 'RUB', 'amount': '100', 'anchor': 'from', 'favs': FAVS_RU}),
])
print('DONE')
