#!/usr/bin/env python3
"""Membuat index.html dari src/game.html + src/loader.js.

Jalankan setelah game.html diganti dengan versi baru:
    python build_index.py
"""
from pathlib import Path

root = Path(__file__).parent
html = (root / "src" / "game.html").read_text(encoding="utf-8")
loader = (root / "src" / "loader.js").read_text(encoding="utf-8")

if html.count("<script>") != 1:
    raise SystemExit("game.html harus berisi tepat satu blok <script> inline")
a = html.index("<script>")
b = html.rindex("</script>")
code = html[a + 8:b]
if "</script" in code:
    raise SystemExit("Kode game mengandung '</script'; hindari teks itu di dalam skrip")

out = (html[:a]
       + "<noscript>Game ini membutuhkan JavaScript.</noscript>\n<script>\n" + loader + "\n</script>\n"
       + '<script id="game-src" type="text/plain">' + code + "</script>"
       + html[b + 9:])
(root / "index.html").write_text(out, encoding="utf-8")
print("index.html dibuat:", len(out), "byte")
