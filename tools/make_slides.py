#!/usr/bin/env python3
"""Compose 1280x800 store slides from hi-DPI popup captures (run on Kali).
usage: python3 make_slides.py <assets_dir> <font.woff2> <icon.svg> <outdir>
"""
import os, sys, time, html
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service

A, FONT, ICON, OUT = [os.path.abspath(p) for p in sys.argv[1:5]]
os.makedirs(OUT, exist_ok=True)

SLIDES = [
    ('01-convert', 'Convert in <g>one click</g>',
     '170+ currencies and 400+ coins. Live prices from Coinbase and Binance, refreshed while the popup is open.',
     [('en_light_btc.png', 0), ('en_dark_btc.png', 1)]),
    ('02-both-ways', 'Type on <g>either side</g>',
     'Enter what you give or what you want to get. The other side updates instantly. Swap keeps each amount with its currency.',
     [('en_light_reverse.png', 0)]),
    ('03-search', 'Find it <g>by name</g>',
     'Search by code, by name or by the word you actually use. Currencies rank above look-alike coin tickers.',
     [('en_light_search.png', 0)]),
    ('04-custom-rate', 'Your own <g>market rate</g>',
     'Favourite pairs with live values. Set a custom rate for currencies whose official peg is far from reality.',
     [('en_dark_tmt.png', 0)]),
    ('05-private', 'Private <g>by design</g>',
     'One permission: storage. No access to web pages, no tracking, no accounts. English and Russian, light and dark.',
     [('ru_light_usd.png', 0), ('ru_dark_btc.png', 1)]),
]

CSS = f"""
@font-face {{ font-family: Manrope; src: url('file://{FONT}') format('woff2'); font-weight: 200 800; }}
html, body {{ margin: 0; background: #000; }}
#slide {{
  width: 1280px; height: 800px; position: relative; overflow: hidden;
  background:
    radial-gradient(700px 520px at 88% 18%, rgba(30,136,229,.30), transparent 70%),
    radial-gradient(620px 480px at 72% 98%, rgba(45,212,168,.22), transparent 70%),
    linear-gradient(160deg, #0d1422, #0a0f1a 60%, #070b12);
  font-family: Manrope, sans-serif; color: #eef2f7;
}}
#slide::after {{ /* faint grid */
  content: ''; position: absolute; inset: 0; opacity: .05;
  background-image: linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px);
  background-size: 40px 40px; mask-image: linear-gradient(90deg, transparent 0%, #000 60%);
}}
.txt {{ position: absolute; left: 84px; top: 0; bottom: 0; width: 430px; display: flex; flex-direction: column; justify-content: center; z-index: 2; }}
.brand {{ display: inline-flex; align-items: center; gap: 10px; font-weight: 700; font-size: 17px; color: #c8d3e0;
  padding: 8px 16px 8px 8px; border-radius: 999px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.08); align-self: flex-start; }}
.brand img {{ width: 28px; height: 28px; }}
h1 {{ font-size: 60px; line-height: 1.04; font-weight: 800; letter-spacing: -.03em; margin: 30px 0 22px; }}
h1 g {{ background: linear-gradient(120deg, #2dd4a8, #1e88e5); -webkit-background-clip: text; background-clip: text; color: transparent; }}
p {{ font-size: 21px; line-height: 1.5; color: #9fb0c3; margin: 0; font-weight: 500; }}
.shots {{ position: absolute; right: 64px; top: 0; bottom: 0; width: 620px; z-index: 1; }}
.shot {{ position: absolute; border-radius: 16px; box-shadow: 0 30px 80px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.08); }}
.one .shot {{ width: 420px; right: 80px; top: 50%; transform: translateY(-50%); }}
.two .s0 {{ width: 340px; left: 20px; top: 96px; opacity: .92; }}
.two .s1 {{ width: 370px; right: 0; top: 168px; }}
"""

def page(name, title, sub, shots):
    cls = 'two' if len(shots) == 2 else 'one'
    imgs = ''.join(f'<img class="shot s{i}" src="file://{A}/{f}">' for f, i in shots)
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head>
<body><div id="slide">
  <div class="txt">
    <div class="brand"><img src="file://{ICON}">Currency &amp; Crypto Converter</div>
    <h1>{title}</h1><p>{html.escape(sub)}</p>
  </div>
  <div class="shots {cls}">{imgs}</div>
</div></body></html>"""

o = Options()
o.add_argument('-headless')
o.binary_location = '/usr/bin/firefox-esr'
o.set_preference('layout.css.devPixelsPerPx', '1.0')
d = webdriver.Firefox(options=o, service=Service('/usr/bin/geckodriver'))
d.set_window_size(1400, 1000)
try:
    for name, title, sub, shots in SLIDES:
        path = os.path.join(OUT, name + '.html')
        with open(path, 'w', encoding='utf-8') as f:
            f.write(page(name, title, sub, shots))
        d.get('file://' + path)
        d.execute_script("return document.fonts.ready")
        time.sleep(1.2)
        el = d.find_element(By.ID, 'slide')
        el.screenshot(os.path.join(OUT, name + '.png'))
        os.remove(path)
        print('slide', name, el.size, flush=True)
finally:
    d.quit()
