#!/usr/bin/env python3
"""Builds wln/index.html and wln/privacy.html from index.html and privacy.html, so both teams always load the same code.
Run after changing either one (e.g. bumping ?v=):  python3 tools/make-wln.py"""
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
# the privacy page, in WLN's words, with a note for parents
v = (root / "privacy.html").read_text()
v = v.replace("Cleary Baseball", "WLN Baseball").replace("CU Lifting", "WLN Lifting").replace("#050B1C", "#0B0B0D").replace("#9CC4FF", "#D5D9E0")
v = v.replace("<!--wln-->", "\n<h2>For parents</h2>\n<p>Players on this team are in high school. You can ask a coach what is saved about your son or daughter, and ask for it to be removed, at any time.</p>")
v = v.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- Generated from ../privacy.html by tools/make-wln.py. Don't edit by hand. -->", 1)
(root / "wln" / "privacy.html").write_text(v)
print("wrote wln/index.html and wln/privacy.html")
