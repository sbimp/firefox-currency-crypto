#!/usr/bin/env python3
"""Pack extension/ into dist/<name>-<version>.zip (files at archive root, as AMO expects)."""
import json, pathlib, zipfile, hashlib

root = pathlib.Path(__file__).resolve().parent
src = root / 'extension'
ver = json.loads((src / 'manifest.json').read_text(encoding='utf-8'))['version']
dist = root / 'dist'
dist.mkdir(exist_ok=True)
out = dist / f'currency-crypto-converter-{ver}.zip'
files = sorted(p for p in src.rglob('*') if p.is_file())
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in files:
        z.write(p, p.relative_to(src).as_posix())
print(out, out.stat().st_size, 'bytes', len(files), 'files')
print('sha256', hashlib.sha256(out.read_bytes()).hexdigest())
