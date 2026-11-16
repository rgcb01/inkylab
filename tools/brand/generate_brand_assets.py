"""Genera los assets SVG de marca de Scientific Ink.

Fuente única de la geometría: QUILL_BODY / QUILL_SHAFT (geometría aprobada,
docs/BRAND_GUIDELINES.md §Símbolo). El logotipo tipográfico se convierte a
contornos desde STIX Two Text Semibold (SIL OFL 1.1) para que los SVG no
dependan de que la fuente esté instalada.

Uso (requiere fonttools + brotli; no es dependencia del producto):
    python tools/brand/generate_brand_assets.py
Salida: app/static/brand/*.svg  (y app/static/favicon.svg)
Los PNG/ICO/ICNS nativos se derivan después con `npm run tauri icon`
a partir de app/static/brand/app-icon-petroleum.svg.
"""

from __future__ import annotations

from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "app" / "static" / "brand"
FONT = (
    ROOT
    / "app/node_modules/@fontsource/stix-two-text/files/stix-two-text-latin-600-normal.woff2"
)

INK = "#263238"
PETROLEUM = "#315D70"
PAPER = "#F8F7F3"

# Geometría aprobada (viewBox 0 0 92 100). NO modificar sin actualizar
# docs/BRAND_GUIDELINES.md.
QUILL_BODY = (
    "M82 8 C56 10 33 23 23 43 C19 51 19 59 22 66 L10 86 Q8 89 11 91 "
    "Q13 92 15 89 L29 70 C44 67 55 59 63 49 L51 52 L69 40 C76 28 80 16 82 8 Z"
)
QUILL_SHAFT = "M30 65 Q49 40 73 18"
SHAFT_WIDTH = 2.2


def quill_group(fill: str, uid: str, shaft: str | None = None) -> tuple[str, str]:
    """Devuelve (defs, cuerpo). Si `shaft` es None, el raquis es espacio
    negativo transparente (máscara) — válido sobre cualquier fondo."""
    if shaft is not None:
        body = (
            f'<path d="{QUILL_BODY}" fill="{fill}"/>'
            f'<path d="{QUILL_SHAFT}" stroke="{shaft}" stroke-width="{SHAFT_WIDTH}" '
            'stroke-linecap="round" fill="none"/>'
        )
        return "", body
    defs = (
        f'<mask id="shaft-{uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="92" height="100">'
        '<rect width="92" height="100" fill="#fff"/>'
        f'<path d="{QUILL_SHAFT}" stroke="#000" stroke-width="{SHAFT_WIDTH}" '
        'stroke-linecap="round" fill="none"/></mask>'
    )
    body = f'<path d="{QUILL_BODY}" fill="{fill}" mask="url(#shaft-{uid})"/>'
    return defs, body


def svg(view_w: float, view_h: float, inner: str, title: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view_w:g} {view_h:g}" '
        f'role="img" aria-label="{title}"><title>{title}</title>{inner}</svg>\n'
    )


def wordmark_path(text: str, tracking_em: float = 0.012) -> tuple[str, float, float, float]:
    """Contornos del texto. Devuelve (d, ancho, ascenso_mayúsculas, descenso)
    en unidades de la fuente (y hacia abajo, línea base en y=0)."""
    font = TTFont(FONT)
    upem = font["head"].unitsPerEm
    cmap = font.getBestCmap()
    glyphs = font.getGlyphSet()
    hmtx = font["hmtx"]
    kern = _gpos_pair_kerning(font)
    pen = SVGPathPen(glyphs)
    x = 0.0
    prev = None
    for ch in text:
        name = cmap[ord(ch)]
        if prev is not None:
            x += kern.get((prev, name), 0)
        tpen = TransformPen(pen, (1, 0, 0, -1, x, 0))
        glyphs[name].draw(tpen)
        x += hmtx[name][0] + tracking_em * upem
        prev = name
    x -= tracking_em * upem
    cap = font["OS/2"].sCapHeight or 0.66 * upem
    return pen.getCommands(), x, cap, upem


def _gpos_pair_kerning(font: TTFont) -> dict[tuple[str, str], int]:
    """Kerning de pares (PairPos formato 1 y 2) del GPOS, para que el
    espaciado óptico sea el de la fuente y no solo anchos de avance."""
    pairs: dict[tuple[str, str], int] = {}
    if "GPOS" not in font:
        return pairs
    gpos = font["GPOS"].table
    for lookup in gpos.LookupList.Lookup:
        for st in lookup.SubTable:
            if lookup.LookupType == 9:
                st = st.ExtSubTable
            if getattr(st, "LookupType", lookup.LookupType) != 2:
                continue
            firsts = st.Coverage.glyphs
            if st.Format == 1:
                for g1, ps in zip(firsts, st.PairSet):
                    for pvr in ps.PairValueRecord:
                        v = getattr(pvr.Value1, "XAdvance", 0) or 0
                        pairs.setdefault((g1, pvr.SecondGlyph), v)
            elif st.Format == 2:
                c1 = st.ClassDef1.classDefs
                c2 = st.ClassDef2.classDefs
                seconds = list(font.getGlyphOrder())
                for g1 in firsts:
                    rec = st.Class1Record[c1.get(g1, 0)]
                    for g2 in seconds:
                        v = getattr(rec.Class2Record[c2.get(g2, 0)].Value1, "XAdvance", 0) or 0
                        if v:
                            pairs.setdefault((g1, g2), v)
    return pairs


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    files: dict[str, str] = {}

    # Símbolo
    _, b = quill_group(PETROLEUM, "a", shaft=PAPER)
    files["quill.svg"] = svg(92, 100, b, "Scientific Ink")
    d, b = quill_group(INK, "m")
    files["quill-mono.svg"] = svg(92, 100, f"<defs>{d}</defs>{b}", "Scientific Ink")
    d, b = quill_group(PAPER, "r")
    files["quill-reversed.svg"] = svg(92, 100, f"<defs>{d}</defs>{b}", "Scientific Ink")
    d, b = quill_group(PETROLEUM, "t")
    files["quill-transparent.svg"] = svg(92, 100, f"<defs>{d}</defs>{b}", "Scientific Ink")

    # Logotipo tipográfico
    wd, ww, cap, upem = wordmark_path("Scientific Ink")
    s = 100 / upem  # 100 unidades = 1 em
    w_w = ww * s
    cap_h = cap * s
    wm = f'<g transform="translate(0 {cap_h:.2f}) scale({s:.5f})"><path d="{wd}" fill="{{c}}"/></g>'
    files["wordmark.svg"] = svg(round(w_w, 2), round(cap_h + 24, 2), wm.format(c=INK), "Scientific Ink")

    # Imagotipo horizontal: símbolo alto = 1.55 × altura de mayúscula.
    def horizontal(sym_fill: str, text_fill: str, uid: str) -> str:
        sym_h = cap_h * 1.55
        k = sym_h / 100
        gap = cap_h * 0.42
        sym_w = 92 * k
        d, b = quill_group(sym_fill, uid)
        text_y = (sym_h - cap_h) / 2 + cap_h * 0.98
        inner = (
            f"<defs>{d}</defs><g transform=\"scale({k:.4f})\">{b}</g>"
            f'<g transform="translate({sym_w + gap:.2f} {text_y:.2f}) scale({s:.5f})">'
            f'<path d="{wd}" fill="{text_fill}"/></g>'
        )
        return svg(round(sym_w + gap + w_w, 2), round(sym_h, 2), inner, "Scientific Ink")

    files["logo-horizontal.svg"] = horizontal(PETROLEUM, INK, "h")
    files["logo-horizontal-mono.svg"] = horizontal(INK, INK, "hm")
    files["logo-horizontal-reversed.svg"] = horizontal(PAPER, PAPER, "hr")

    # Imagotipo vertical
    sym_h = cap_h * 2.4
    k = sym_h / 100
    sym_w = 92 * k
    total_w = max(w_w, sym_w)
    d, b = quill_group(PETROLEUM, "v")
    inner = (
        f"<defs>{d}</defs>"
        f'<g transform="translate({(total_w - sym_w) / 2:.2f} 0) scale({k:.4f})">{b}</g>'
        f'<g transform="translate({(total_w - w_w) / 2:.2f} {sym_h + cap_h * 0.55 + cap_h:.2f}) '
        f'scale({s:.5f})"><path d="{wd}" fill="{INK}"/></g>'
    )
    files["logo-vertical.svg"] = svg(
        round(total_w, 2), round(sym_h + cap_h * 0.55 + cap_h + 6, 2), inner, "Scientific Ink"
    )

    # Iconos de aplicación (cuadrado 1024, esquina 18 %, símbolo ~64 %).
    def app_icon(bg: str, fg: str, uid: str, border: str | None = None) -> str:
        size, r, scale = 1024, 184, 6.6
        tx = (size - 92 * scale) / 2 + 12
        ty = (size - 100 * scale) / 2 + 8
        d, b = quill_group(fg, uid)
        stroke = f' stroke="{border}" stroke-width="8"' if border else ""
        inner = (
            f"<defs>{d}</defs>"
            f'<rect x="4" y="4" width="{size - 8}" height="{size - 8}" rx="{r}" fill="{bg}"{stroke}/>'
            f'<g transform="translate({tx:.1f} {ty:.1f}) scale({scale})">{b}</g>'
        )
        return svg(size, size, inner, "Scientific Ink")

    files["app-icon-light.svg"] = app_icon(PAPER, PETROLEUM, "il", border="#D5D6D0")
    files["app-icon-petroleum.svg"] = app_icon(PETROLEUM, PAPER, "ip")
    files["app-icon-dark.svg"] = app_icon(INK, PAPER, "id")

    for name, content in files.items():
        (OUT / name).write_text(content, encoding="utf-8", newline="\n")
    # Favicon: símbolo con raquis transparente (funciona en pestañas claras
    # y oscuras sin depender de un fondo).
    (ROOT / "app/static/favicon.svg").write_text(
        files["quill-transparent.svg"], encoding="utf-8", newline="\n"
    )
    print("\n".join(sorted(files)))


if __name__ == "__main__":
    main()
