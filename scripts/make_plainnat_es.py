#!/usr/bin/env python3
"""Genera plainnat-es.bst (ADR-0086): plainnat.bst de natbib con las
palabras en español, para la bibliografía autor-año exportada a LaTeX.

Uso: python3 scripts/make_plainnat_es.py "$(kpsewhich plainnat.bst)"
Escribe app/src/lib/shell/latex/plainnat-es.bst.

plainnat.bst es de Patrick W. Daly, bajo la LaTeX Project Public License;
una versión modificada debe llevar otro nombre y decir que lo es.
"""
import sys
from pathlib import Path

src = Path(sys.argv[1]).read_text(encoding="latin-1")

# Cada reemplazo debe aparecer exactamente las veces indicadas: si
# plainnat cambia, el script falla en vez de dejar algo sin traducir.
REPLACE = [
    ('" and "', '" y "', 3),
    ('", editors"', '", eds."', 1),
    ('", editor"', '", ed."', 1),
    ('{ "volume" volume tie.or.space.connect', '{ "volumen" volume tie.or.space.connect', 1),
    ('{ "Volume" volume tie.or.space.connect', '{ "Volumen" volume tie.or.space.connect', 1),
    ('" of "', '" de "', 2),
    ('{ "number" }', '{ "número" }', 1),
    ('{ "Number" }', '{ "Número" }', 1),
    ('{ " in " * series * }', '{ " en " * series * }', 1),
    ('{ edition "l" change.case$ " edition" * }', '{ edition "l" change.case$ edition.word * }', 1),
    ('{ edition "t" change.case$ " edition" * }', '{ edition "t" change.case$ edition.word * }', 1),
    ('{ "pages" pages n.dashify tie.or.space.connect }', '{ "páginas" pages n.dashify tie.or.space.connect }', 1),
    ('{ "page" pages tie.or.space.connect }', '{ "página" pages tie.or.space.connect }', 1),
    ('{ "chapter" }', '{ "capítulo" }', 1),
    ('"In "', '"En "', 6),
    ('"In \\emph{"', '"En \\emph{"', 2),
    ('{ "Technical Report" }', '{ "Informe técnico" }', 1),
    ('"Master\'s thesis"', '"Tesis de maestría"', 1),
    ('"PhD thesis"', '"Tesis doctoral"', 1),
]
MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

out = src
for old, new, count in REPLACE:
    found = out.count(old)
    if found != count:
        sys.exit(f"{old!r}: {found} veces, se esperaban {count}")
    out = out.replace(old, new)
for en, es in zip(MONTHS, MESES):
    old = f'{{"{en}"}}'
    if out.count(old) != 1:
        sys.exit(f"mes {en}")
    out = out.replace(old, f'{{"{es}"}}')

# «8» → «8.ª edición»; «Segunda» → «Segunda edición».
EDITION_WORD = r'''
FUNCTION {edition.word}
{ edition #1 #1 substring$ chr.to.int$ duplicate$
  #47 > swap$ #58 < and
    { "{.}\textsuperscript{a} edición" }
    { " edición" }
  if$
}
'''
anchor = "FUNCTION {format.edition}"
if out.count(anchor) != 1:
    sys.exit("format.edition")
out = out.replace(anchor, EDITION_WORD.strip() + "\n\n" + anchor)

header = (
    "%% plainnat-es.bst: plainnat.bst (natbib, Patrick W. Daly) con las\n"
    "%% palabras en español. Versión MODIFICADA, generada por Engineering\n"
    "%% Notebook con scripts/make_plainnat_es.py; distribuida bajo la LaTeX\n"
    "%% Project Public License, como el original.\n"
)
dest = Path(__file__).resolve().parent.parent / "app/src/lib/shell/latex/plainnat-es.bst"
dest.write_text(header + out, encoding="utf-8")
print(dest)
