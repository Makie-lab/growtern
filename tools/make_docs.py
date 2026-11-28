"""Builds the PDF documents in docs/ from their Markdown sources.

    pip install reportlab          # once
    python3 tools/make_docs.py     # writes docs/*.pdf

Supports the Markdown used in this repository: headings, paragraphs, bullet / numbered / check lists, tables,
fenced code blocks, images, **bold**, *italic*, `code`, <sub>, and links.
"""
import html, pathlib, re, sys
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.fonts import addMapping
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Preformatted,
                                Image, KeepTogether)

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / 'docs'
TITLE = 'Web-Based Career Pathway Recommendation for BSIT Graduating Students and Fresh Graduates of PUP Quezon City Using AHP-Weighted Competency Matching'
MAROON = colors.HexColor('#7a0019')

# Fonts: Noto Sans / DejaVu Sans if available (Greek letters, arrows, ≤ ≥), else Helvetica.
FONT, BOLD, ITAL, MONO = 'Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Courier'
for base in [pathlib.Path(p) for p in sys.argv[1:] if p.startswith('--fonts=')] + [
        pathlib.Path('/usr/share/fonts/google-noto'), pathlib.Path('/inner_container/usr/share/fonts/google-noto'),
        pathlib.Path('/Library/Fonts'), pathlib.Path('/usr/share/fonts/truetype/dejavu')]:
    for reg, bold, it, name in [('NotoSans-Regular.ttf', 'NotoSans-Bold.ttf', 'NotoSans-Italic.ttf', 'Noto'),
                                ('DejaVuSans.ttf', 'DejaVuSans-Bold.ttf', 'DejaVuSans-Oblique.ttf', 'DejaVu')]:
        if (base / reg).exists() and (base / bold).exists():
            pdfmetrics.registerFont(TTFont(name, str(base / reg)))
            pdfmetrics.registerFont(TTFont(name + '-B', str(base / bold)))
            pdfmetrics.registerFont(TTFont(name + '-I', str(base / (it if (base / it).exists() else reg))))
            addMapping(name, 0, 0, name); addMapping(name, 1, 0, name + '-B'); addMapping(name, 0, 1, name + '-I'); addMapping(name, 1, 1, name + '-B')
            FONT, BOLD, ITAL = name, name + '-B', name + '-I'
            break
    if FONT != 'Helvetica':
        break
SYM_FALLBACK = FONT == 'Helvetica' or FONT == 'Noto'   # Noto Sans lacks a few math symbols

def styles(scale=1.0):
    b = ParagraphStyle('b', fontName=FONT, fontSize=9.3 * scale, leading=12.8 * scale, spaceAfter=4)
    return {
        'body': b,
        'small': ParagraphStyle('s', parent=b, fontSize=7.4 * scale, leading=9.4 * scale, spaceAfter=0),
        'th': ParagraphStyle('th', parent=b, fontName=BOLD, fontSize=7.4 * scale, leading=9.4 * scale, textColor=colors.white, spaceAfter=0),
        'h1': ParagraphStyle('h1', parent=b, fontName=BOLD, fontSize=16, leading=20, spaceBefore=4, spaceAfter=8, textColor=MAROON, keepWithNext=1),
        'h2': ParagraphStyle('h2', parent=b, fontName=BOLD, fontSize=12.5, leading=16, spaceBefore=10, spaceAfter=5, textColor=MAROON, keepWithNext=1),
        'h3': ParagraphStyle('h3', parent=b, fontName=BOLD, fontSize=10.5, leading=14, spaceBefore=8, spaceAfter=3, textColor=MAROON, keepWithNext=1),
        'h4': ParagraphStyle('h4', parent=b, fontName=BOLD, fontSize=9.5, leading=13, spaceBefore=6, spaceAfter=2, keepWithNext=1),
        'li': ParagraphStyle('li', parent=b, leftIndent=12, firstLineIndent=-8, spaceAfter=2),
        'code': ParagraphStyle('code', fontName=MONO, fontSize=7.2, leading=9, backColor=colors.HexColor('#f3f3f3'),
                               borderPadding=4, spaceBefore=3, spaceAfter=7, leftIndent=4),
        'title': ParagraphStyle('t', parent=b, fontName=BOLD, fontSize=20, leading=26, alignment=1, spaceAfter=10),
        'center': ParagraphStyle('c', parent=b, alignment=1),
    }

def sym(t):
    if not SYM_FALLBACK:
        return t
    for ch in '→←√≤≥≠≈×':
        t = t.replace(ch, f'<font name="Symbol">{ch}</font>' if ch in '→←√≤≥≠≈' else ch)
    return t.replace('✅', 'Yes').replace('★', '*').replace('', '')

def inline(t):
    t = t.replace('<sub>', '\x01').replace('</sub>', '\x02').replace('<u>', '').replace('</u>', '').replace('<br>', '\x03')
    t = html.escape(t, quote=False)
    t = t.replace('\x01', '<sub>').replace('\x02', '</sub>').replace('\x03', '<br/>')
    t = re.sub(r'`([^`]+)`', lambda m: '<font name="%s" color="#1f3f7a">%s</font>' % (MONO, m.group(1).replace('*', '&#42;').replace('_', '&#95;')), t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    t = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<i>\1</i>', t)
    t = re.sub(r'!?\[([^\]]+)\]\(([^)]+)\)', r'\1', t)
    return sym(t)

def table(rows, width, st, header=True):
    ncol = max(len(r) for r in rows)
    rows = [r + [''] * (ncol - len(r)) for r in rows]
    lens = [max(min(len(re.sub(r'<[^>]+>|`|\*\*', '', r[c])), 70) for r in rows) + 4 for c in range(ncol)]
    tot = sum(lens)
    widths = [max(width * l / tot, 14 * mm if ncol < 7 else 10 * mm) for l in lens]
    k = width / sum(widths)
    widths = [w * k for w in widths]
    data = [[Paragraph(inline(c), st['th'] if (header and i == 0) else st['small']) for c in r] for i, r in enumerate(rows)]
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    sty = [('VALIGN', (0, 0), (-1, -1), 'TOP'), ('GRID', (0, 0), (-1, -1), 0.35, colors.HexColor('#b8b8b8')),
           ('LEFTPADDING', (0, 0), (-1, -1), 3), ('RIGHTPADDING', (0, 0), (-1, -1), 3),
           ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 3)]
    if header:
        sty.append(('BACKGROUND', (0, 0), (-1, 0), MAROON))
    for i in range(1 if header else 0, len(rows)):
        if i % 2 == 0:
            sty.append(('BACKGROUND', (0, i), (-1, i), colors.HexColor('#f7f2f3')))
        for c, cell in enumerate(rows[i]):
            col = {'High': '#f4c7c3', 'Medium': '#fce8b2', 'Low': '#d9ead3'}.get(re.sub(r'\*\*|\s*\(.*\)', '', cell).strip())
            if col:
                sty.append(('BACKGROUND', (c, i), (c, i), colors.HexColor(col)))
    t.setStyle(TableStyle(sty))
    return t

def md_to_story(md, base, width, height, st, skip_title=False):
    story, lines, i = [], md.splitlines(), 0
    para = []
    def flush():
        if para:
            story.append(Paragraph(inline(' '.join(para)), st['body'])); para.clear()
    while i < len(lines):
        ln = lines[i]
        if ln.startswith('```'):
            flush(); j = i + 1; buf = []
            while j < len(lines) and not lines[j].startswith('```'):
                buf.append(lines[j]); j += 1
            if not ln.startswith('```mermaid'):
                story.append(Preformatted('\n'.join(buf), st['code'], maxLineLength=int(width / (4.35))))
            i = j + 1; continue
        m = re.match(r'^(#{1,4}) (.*)', ln)
        if m:
            flush(); lvl = len(m.group(1))
            if not (skip_title and lvl == 1):
                story.append(Paragraph(inline(m.group(2)), st['h%d' % lvl]))
            i += 1; continue
        if ln.startswith('|'):
            flush(); rows = []
            while i < len(lines) and lines[i].startswith('|'):
                cells = [c.strip() for c in re.split(r'(?<!\\)\|', lines[i].strip().strip('|'))]
                cells = [c.replace('\\|', '|') for c in cells]
                if not all(re.fullmatch(r':?-{2,}:?', c) for c in cells if c):
                    rows.append(cells)
                i += 1
            story.append(table(rows, width, st)); story.append(Spacer(1, 3 * mm)); continue
        m = re.match(r'^!\[([^\]]*)\]\(([^)]+)\)', ln.strip())
        if m:
            flush(); p = (base / m.group(2)).resolve()
            if p.exists():
                w, h = ImageReader(str(p)).getSize()
                s = min(width / w, (height * 0.8) / h)
                story.append(Image(str(p), width=w * s, height=h * s)); story.append(Spacer(1, 3 * mm))
            i += 1; continue
        m = re.match(r'^(\s*)([-*]|\d+\.) (\[[ x]\] )?(.*)', ln)
        if m:
            flush(); indent = len(m.group(1)) // 2
            bullet = '☐ ' if m.group(3) else ('• ' if m.group(2) in '-*' else m.group(2) + ' ')
            if SYM_FALLBACK and bullet == '☐ ':
                bullet = '[  ] '
            text = m.group(4); j = i + 1
            while j < len(lines) and lines[j].startswith('  ') and lines[j].strip() and not re.match(r'^\s*([-*]|\d+\.) ', lines[j]) and not lines[j].strip().startswith(('|', '```')):
                text += ' ' + lines[j].strip(); j += 1
            story.append(Paragraph(inline(bullet + text), ParagraphStyle('lx', parent=st['li'], leftIndent=12 + 12 * indent)))
            i = j; continue
        if ln.strip() == '---':
            flush(); story.append(Spacer(1, 3 * mm)); i += 1; continue
        if not ln.strip():
            flush(); i += 1; continue
        para.append(ln.strip()); i += 1
    flush()
    return story

def build(out, title, subtitle, sources, orient=A4, note=None):
    pagesize = orient
    W, H = pagesize
    width, height = W - 30 * mm, H - 34 * mm
    st = styles()
    story = [Spacer(1, 35 * mm), Paragraph(title, st['title']), Paragraph(subtitle, ParagraphStyle('sub', parent=st['center'], fontSize=12, leading=16)),
             Spacer(1, 10 * mm), Paragraph('<i>' + TITLE + '</i>', st['center']), Spacer(1, 8 * mm),
             Paragraph('Polytechnic University of the Philippines, Quezon City · Bachelor of Science in Information Technology', st['center']),
             Spacer(1, 4 * mm), Paragraph('Prepared November 27, 2026', st['center'])]
    if note:
        story += [Spacer(1, 12 * mm), Paragraph(inline(note), st['body'])]
    story.append(PageBreak())
    for k, src in enumerate(sources):
        md = (DOCS / src).read_text()
        if k:
            story.append(PageBreak())
        story += md_to_story(md, DOCS, width, height, st, skip_title=(k == 0))
    def footer(c, d):
        c.saveState(); c.setFont(FONT, 7.2); c.setFillColor(colors.grey)
        c.drawString(15 * mm, 9 * mm, f'{title} · BSIT Career Pathway Recommendation · PUP Quezon City')
        c.drawRightString(W - 15 * mm, 9 * mm, f'Page {d.page}')
        c.restoreState()
    doc = SimpleDocTemplate(str(DOCS / out), pagesize=pagesize, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=15 * mm,
                            bottomMargin=16 * mm, title=title, author='BSIT Career Pathway Recommendation')
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    print('docs/' + out)

def publish():
    """Copies the database documents to public/docs so the Database page can link to them."""
    import shutil
    out = ROOT / 'public/docs'
    out.mkdir(parents=True, exist_ok=True)
    for f in ['LMR.pdf', 'DDR.pdf', 'Stored_Procedures.pdf']:
        if (DOCS / f).exists():
            shutil.copy(DOCS / f, out / f)
    print('copied LMR, DDR and Stored_Procedures PDFs to public/docs/')

if __name__ == '__main__':
    build('Paper_Revisions.pdf', 'Research Paper Revisions', 'Phase 1: changes to make in the manuscript and appendices', ['PAPER_REVISIONS.md'])
    build('Lapses_Report.pdf', 'Lapses and Missing Points Report', 'Research papers and system, with status', ['LAPSES.md'])
    build('LMR.pdf', 'Logical Model Report (LMR)', 'Database careerpath · Microsoft SQL (T-SQL)', ['LMR.md'], landscape(A4))
    build('DDR.pdf', 'Data Dictionary Report (DDR)', 'Database careerpath · Microsoft SQL (T-SQL) · generated from the live catalog', ['DDR.md'], landscape(A4))
    build('Stored_Procedures.pdf', 'Stored Procedures, Functions, Views and Triggers', 'Explanation for the final defense', ['STORED_PROCEDURES.md'])
    build('Verification_Report.pdf', 'Verification Report', 'Phase 4: paper and system 1:1, rubric, tests', ['VERIFICATION.md', 'TRACEABILITY.md'], landscape(A4))
    build('GForm_Alignment_Report.pdf', 'Paper, System and Google Form Alignment', 'Phase 5: item-by-item check of Questionnaire A', ['GFORM_ALIGNMENT.md'], landscape(A4))
    build('Online_Setup_Guide.pdf', 'Free Online Hosting', 'Vercel (web app) and Azure SQL Database (Microsoft SQL)', ['ONLINE_SETUP.md'])
    build('Mac_Setup_Guide.pdf', 'Running the System on a MacBook Air M2', 'Docker Desktop and Microsoft SQL, step by step', ['MAC_SETUP.md', 'DATABASE_OPTIONS.md'])
    publish()
