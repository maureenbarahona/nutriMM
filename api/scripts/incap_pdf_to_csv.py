#!/usr/bin/env python3
"""
Convierte la Tabla de Composición de Alimentos del INCAP (PDF) a CSV limpio + reporte de revisión.

Uso (2 pasos):
  1) Inspeccionar cómo se ve la tabla y cuántas columnas detecta:
       python api/scripts/incap_pdf_to_csv.py inspect tabla.pdf --pages 10-12
  2) Extraer, indicando el nombre de cada columna en el orden del PDF:
       python api/scripts/incap_pdf_to_csv.py extract tabla.pdf --pages 10-120 \
         --columns "codigo,alimento,parte_comestible_pct,agua_g,energia_kcal,proteina_g,grasa_g,cho_g,fibra_g,ceniza_g" \
         --out api/data/incap.csv

Requisitos:  pip install pdfplumber
Si el PDF es un escaneo (sin texto seleccionable):  ocrmypdf -l spa entrada.pdf salida.pdf
"""
import argparse
import csv
import re
import sys

import pdfplumber

NUMERIC_EMPTY = {"", "-", "–", "—", "nd", "n.d.", "na", "n.a.", "nr", "s/d"}
TRACE = {"tr", "tr.", "traza", "trazas"}


def parse_pages(spec, total):
    if not spec:
        return list(range(total))
    pages = set()
    for part in spec.split(","):
        if "-" in part:
            a, b = part.split("-")
            pages.update(range(int(a) - 1, min(int(b), total)))
        else:
            pages.add(int(part) - 1)
    return sorted(p for p in pages if 0 <= p < total)


def page_rows(page):
    """Intenta primero con líneas dibujadas; si no hay, con alineación de texto."""
    for settings in (
        {"vertical_strategy": "lines", "horizontal_strategy": "lines"},
        {"vertical_strategy": "text", "horizontal_strategy": "text",
         "snap_tolerance": 3, "join_tolerance": 3, "intersection_tolerance": 5},
    ):
        tables = page.extract_tables(table_settings=settings)
        rows = [r for t in tables for r in t if r and any((c or "").strip() for c in r)]
        if len(rows) >= 3:
            return [[(c or "").replace("\n", " ").strip() for c in r] for r in rows]
    return []


def to_number(raw):
    s = (raw or "").strip().lower().replace(" ", "")
    if s in NUMERIC_EMPTY:
        return ""
    if s in TRACE:
        return 0.0
    s = s.replace(",", ".")
    s = re.sub(r"[^\d.\-]", "", s)
    try:
        return float(s)
    except ValueError:
        return None


def cmd_inspect(args):
    with pdfplumber.open(args.pdf) as pdf:
        print(f"Páginas totales: {len(pdf.pages)}")
        for i in parse_pages(args.pages or "1-3", len(pdf.pages)):
            page = pdf.pages[i]
            text = page.extract_text() or ""
            rows = page_rows(page)
            print(f"\n=== Página {i + 1} | texto: {len(text)} caracteres | filas de tabla: {len(rows)}")
            if len(text) < 50:
                print("   ⚠ Casi sin texto: probablemente es un escaneo. Usa OCR (ocrmypdf -l spa).")
            for r in rows[:8]:
                print(f"   [{len(r)} cols] {r}")


def cmd_extract(args):
    cols = [c.strip() for c in args.columns.split(",")]
    n = len(cols)
    text_cols = set(args.text_columns.split(","))
    records, skipped = [], []

    with pdfplumber.open(args.pdf) as pdf:
        for i in parse_pages(args.pages, len(pdf.pages)):
            for r in page_rows(pdf.pages[i]):
                if len(r) != n:
                    skipped.append((i + 1, "columnas", r))
                    continue
                joined = " ".join(r).lower()
                if sum(k in joined for k in ("alimento", "energía", "energia", "proteína", "proteina")) >= 2:
                    continue
                rec = dict(zip(cols, r))
                rec["_page"] = i + 1
                numeric_vals = [rec[c] for c in cols if c not in text_cols]
                if records and not any(v.strip() for v in numeric_vals) and rec.get(args.name_column, "").strip():
                    records[-1][args.name_column] += " " + rec[args.name_column].strip()
                    continue
                records.append(rec)

    out_rows, review = [], []
    for rec in records:
        row, flags = {}, []
        for c in cols:
            if c in text_cols:
                row[c] = rec[c].strip()
            else:
                v = to_number(rec[c])
                if v is None:
                    flags.append(f"{c}:valor_no_numerico('{rec[c]}')")
                    v = ""
                row[c] = v
        row["pagina_pdf"] = rec["_page"]

        def get_num(k):
            return row.get(k) if isinstance(row.get(k), float) else None

        p, f, ch, kc = get_num("proteina_g"), get_num("grasa_g"), get_num("cho_g"), get_num("energia_kcal")
        if None not in (p, f, ch, kc) and kc > 0:
            est = 4 * p + 9 * f + 4 * ch
            if abs(est - kc) > max(20, 0.15 * kc):
                flags.append(f"atwater:kcal={kc} vs estimado={est:.0f}")
        parts = [get_num(k) for k in ("agua_g", "proteina_g", "grasa_g", "cho_g", "ceniza_g")]
        if all(x is not None for x in parts) and not 95 <= sum(parts) <= 105:
            flags.append(f"proximales_suman={sum(parts):.1f}")
        if not row.get(args.name_column):
            flags.append("sin_nombre")

        row["revisar"] = "; ".join(flags)
        out_rows.append(row)
        if flags:
            review.append(row)

    fields = cols + ["pagina_pdf", "revisar"]
    with open(args.out, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=fields)
        w.writeheader()
        w.writerows(out_rows)

    review_path = args.out.replace(".csv", "_revisar.csv")
    with open(review_path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=fields)
        w.writeheader()
        w.writerows(review)

    print(f"Filas extraídas: {len(out_rows)} -> {args.out}")
    print(f"Filas con alertas (revisar contra el PDF): {len(review)} -> {review_path}")
    print(f"Filas descartadas por número de columnas distinto a {n}: {len(skipped)}")
    for pg, why, r in skipped[:10]:
        print(f"   p.{pg} ({why}): {r}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    a = sub.add_parser("inspect")
    a.add_argument("pdf")
    a.add_argument("--pages", help="ej. 10-12 o 5,8,20-25")
    a.set_defaults(fn=cmd_inspect)

    b = sub.add_parser("extract")
    b.add_argument("pdf")
    b.add_argument("--pages")
    b.add_argument("--columns", required=True, help="nombres separados por coma, en el orden del PDF")
    b.add_argument("--text-columns", default="codigo,alimento", help="columnas que NO son numéricas")
    b.add_argument("--name-column", default="alimento")
    b.add_argument("--out", default="api/data/incap.csv")
    b.set_defaults(fn=cmd_extract)

    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
