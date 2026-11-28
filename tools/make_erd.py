"""Builds the entity-relationship diagrams of the Logical Model Report from docs/catalog.json
(written by `node scripts/generate-ddr.mjs`, which reads the live database).

    python3 tools/make_erd.py            # writes docs/erd/*.mmd (Mermaid source)
    python3 tools/make_erd.py --render   # also renders SVG (public/erd) and PNG (docs/erd)
                                         # with Mermaid CLI: npx -y @mermaid-js/mermaid-cli@11

Crow's-foot notation: ||--o{ one to zero-or-many, ||--o| one to zero-or-one,
|o--o{ optional parent (nullable foreign key).
"""
import json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
cat = json.loads((ROOT / 'docs/catalog.json').read_text())
out_mmd = ROOT / 'docs/erd'
out_svg = ROOT / 'public/erd'
out_mmd.mkdir(parents=True, exist_ok=True)
out_svg.mkdir(parents=True, exist_ok=True)

modules = {}
for t in cat['tables']:
    modules.setdefault((int(t['module_order']), t['module']), []).append(t['table_name'])
cols = {}
for c in cat['columns']:
    cols.setdefault(c['table_name'], []).append(c)

def base_type(dt):
    return re.sub(r'\(.*', '', dt)

def keys(c):
    k = [x for x in (c['keys'] or '').split(', ') if x in ('PK', 'FK', 'UQ')]
    return ', '.join('UK' if x == 'UQ' else x for x in k)

def rel_line(r, labelled=True):
    parent, child = r['parent_table'], r['child_table']
    left = '|o' if str(r['is_optional']) in ('1', 'True', 'true') else '||'
    right = 'o|' if r['relationship_type'] == 'one-to-one' else 'o{'
    label = r['child_columns'].replace(', ', '+') if labelled else ''
    return f'    {parent} {left}--{right} {child} : "{label}"'

def entity(t, with_attrs=True):
    if not with_attrs:
        return [f'    {t}']
    lines = [f'    {t} {{']
    for c in cols.get(t, []):
        k = keys(c)
        lines.append(f'        {base_type(c["data_type"])} {c["column_name"]}' + (f' {k}' if k else ''))
    lines.append('    }')
    return lines

def diagram(tables, with_attrs, include_neighbours):
    tables = list(tables)
    # Relationships inside the module, plus (for the phase diagrams) the parent tables the module points to.
    rels = [r for r in cat['relationships'] if r['child_table'] in tables
            and (r['parent_table'] in tables or include_neighbours)]
    shown = set(tables) | {r['parent_table'] for r in rels} | {r['child_table'] for r in rels}
    lines = ['erDiagram']
    for t in sorted(shown):
        lines += entity(t, with_attrs and t in tables)
    lines += [rel_line(r, with_attrs) for r in rels]
    return '\n'.join(lines) + '\n'

files = {'erd_overview': diagram([t['table_name'] for t in cat['tables']], False, False)}
names = {1: 'erd_reference', 2: 'erd_phase1', 3: 'erd_phase2', 4: 'erd_phase3'}
for (order, module), tables in sorted(modules.items()):
    if order in names:
        files[names[order]] = diagram(tables, True, order != 1)
    elif order == 5:   # audit_log has no relationships; shown in the phase 2 diagram's module list only
        pass

for name, text in files.items():
    (out_mmd / f'{name}.mmd').write_text(text)
print('Mermaid sources:', ', '.join(f'docs/erd/{n}.mmd' for n in files))

if '--render' in sys.argv:
    cfg = out_mmd / 'mermaid-config.json'
    cfg.write_text(json.dumps({'theme': 'neutral', 'er': {'layoutDirection': 'LR', 'minEntityWidth': 90, 'fontSize': 13},
                               'themeVariables': {'fontFamily': 'Helvetica, Arial, sans-serif'}}))
    mmdc = [sys.argv[sys.argv.index('--mmdc') + 1]] if '--mmdc' in sys.argv else ['npx', '-y', '@mermaid-js/mermaid-cli@11']
    extra = sys.argv[sys.argv.index('--puppeteer') + 1:sys.argv.index('--puppeteer') + 2] if '--puppeteer' in sys.argv else []
    pp = ['-p', extra[0]] if extra else []
    cfg_tb = out_mmd / 'mermaid-config-tb.json'
    cfg_tb.write_text(cfg.read_text().replace('"LR"', '"TB"'))
    for name in files:
        src = out_mmd / f'{name}.mmd'
        c = cfg_tb if name == 'erd_overview' else cfg
        subprocess.run(mmdc + pp + ['-c', str(c), '-i', str(src), '-o', str(out_svg / f'{name}.svg'), '-b', 'white', '-w', '2600'], check=True)
        subprocess.run(mmdc + pp + ['-c', str(c), '-i', str(src), '-o', str(out_mmd / f'{name}.png'), '-b', 'white', '-w', '2600', '-s', '2'], check=True)
    print('Rendered SVG to public/erd/ and PNG to docs/erd/')
