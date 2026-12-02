#!/usr/bin/env python3
"""Builds wln/index.html from index.html, so both teams always load the same code.
Run after changing index.html (e.g. bumping ?v=):  python3 tools/make-wln.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
s = (root / "index.html").read_text()
s = s.replace("<title>Cleary Baseball · Lifting</title>", "<title>WLN Baseball · Lifting</title>")
s = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="Walled Lake Northern Baseball lifting program: every phase, every lift, with the demo videos.">', s)
s = s.replace('content="#050B1C"', 'content="#0B0B0D"')
s = re.sub(r'<meta property="og:title" content="[^"]*">', '<meta property="og:title" content="WLN Baseball · Lifting">', s)
s = s.replace('<link rel="icon" href="favicon.ico" sizes="any">', '<link rel="icon" href="icons/favicon-32.png">')
s = s.replace('content="CU Lifting"', 'content="WLN Lifting"')
# the stylesheet is loaded (recolored) by team.js
s = re.sub(r'<link rel="stylesheet" href="style\.css\?v=\d+">\n?', '<style>html,body{background:#0B0B0D}</style>\n', s)
# code lives one folder up
s = re.sub(r'<script src="(?!https?:)([^"]+)"', r'<script src="../\1"', s)
# WLN's own games on the season timeline
s = re.sub(r'<script src="\.\./sched\.js\?v=(\d+)"></script>', r'<script src="../sched-wln.js?v=\1"></script>', s)
# high school timing of the program (after data.js, before anything reads it)
s = re.sub(r'(<script src="\.\./data\.js\?v=(\d+)"></script>)', r'\1\n<script src="../wln-program.js?v=\2"></script>', s)
s = s.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- Generated from ../index.html by tools/make-wln.py. Don't edit by hand. -->", 1)
(root / "wln" / "index.html").write_text(s)
print("wrote wln/index.html")
