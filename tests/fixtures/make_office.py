"""Writes the small PowerPoint and Word files of tests/office-import.test.mjs (hand-built OOXML, no library): python tests/fixtures/make_office.py"""
import struct
import zipfile
import zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
P = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/'


def png():
    """A 2 x 2 red PNG."""
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xFFFFFFFF)
    raw = b''.join(b'\x00' + b'\xff\x00\x00' * 2 for _ in range(2))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 2, 2, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')


def rels(items):
    """A relationships part from (id, type, target) rows."""
    rows = ''.join('<Relationship Id="%s" Type="%s%s" Target="%s"/>' % (i, REL, t, target) for i, t, target in items)
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rows + '</Relationships>'


def write(path, parts):
    """The zip: XML parts deflated, the [Content_Types].xml and pictures stored (both kinds are read)."""
    with zipfile.ZipFile(path, 'w') as package:
        for name, data in parts:
            stored = name.endswith('.png') or name.startswith('[')
            package.writestr(name, data, compress_type=zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED)


def shape(kind, paragraphs):
    """A shape: a placeholder of `kind` ('' for a text box) with paragraphs given as (text, level)."""
    ph = '<p:nvPr><p:ph type="%s"/></p:nvPr>' % kind if kind else '<p:nvPr/>'
    body = ''.join('<a:p>%s<a:r><a:t>%s</a:t></a:r></a:p>' % ('<a:pPr lvl="%d"/>' % level if level else '', text) for text, level in paragraphs)
    return '<p:sp><p:nvSpPr><p:cNvPr id="2" name="s"/><p:cNvSpPr/>%s</p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>%s</p:txBody></p:sp>' % (ph, body)


def slide(content, hidden=False):
    """A slide part around its shapes."""
    return '<?xml version="1.0" encoding="UTF-8"?><p:sld %s%s><p:cSld><p:spTree><p:nvGrpSpPr/><p:grpSpPr/>%s</p:spTree></p:cSld></p:sld>' % (P, ' show="0"' if hidden else '', content)


def picture(rid, descr):
    """A picture shape naming its file by `rid`."""
    return '<p:pic><p:nvPicPr><p:cNvPr id="4" name="Picture 3" descr="%s"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="%s"/></p:blipFill><p:spPr/></p:pic>' % (descr, rid)


def notes(text):
    """A notes slide with a slide picture placeholder, the notes body and a slide number."""
    return '<?xml version="1.0"?><p:notes %s><p:cSld><p:spTree>%s%s%s</p:spTree></p:cSld></p:notes>' % (P, shape('sldImg', []), shape('body', [(text, 0)]), shape('sldNum', [('3', 0)]))


def layout(kind):
    """A slide layout of a type (title, secHead, obj)."""
    return '<?xml version="1.0"?><p:sldLayout %s type="%s"><p:cSld/></p:sldLayout>' % (P, kind)


def pptx():
    """Four slides, listed in presentation.xml in another order than their file names."""
    table = '<p:graphicFrame><a:graphic><a:graphicData><a:tbl><a:tr><a:tc><a:txBody><a:p><a:r><a:t>Q1</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>12 &amp; up</a:t></a:r></a:p></a:txBody></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>'
    group = '<p:grpSp><p:nvGrpSpPr/><p:grpSpPr/>' + shape('', [('In a group', 0)]) + '</p:grpSp>'
    parts = [
        ('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'),
        ('ppt/presentation.xml', '<?xml version="1.0"?><p:presentation %s><p:sldIdLst><p:sldId id="256" r:id="rId4"/><p:sldId id="257" r:id="rId2"/><p:sldId id="258" r:id="rId3"/><p:sldId id="259" r:id="rId5"/></p:sldIdLst></p:presentation>' % P),
        ('ppt/_rels/presentation.xml.rels', rels([('rId2', 'slide', 'slides/slide2.xml'), ('rId3', 'slide', 'slides/slide3.xml'), ('rId4', 'slide', 'slides/slide1.xml'), ('rId5', 'slide', 'slides/slide4.xml'), ('rId1', 'slideMaster', 'slideMasters/slideMaster1.xml')])),
        ('ppt/slideLayouts/slideLayout1.xml', layout('title')),
        ('ppt/slideLayouts/slideLayout2.xml', layout('secHead')),
        ('ppt/slideLayouts/slideLayout3.xml', layout('obj')),
        ('ppt/slides/slide1.xml', slide(shape('ctrTitle', [('Quarterly review', 0)]) + shape('subTitle', [('Spring 2026', 0)]) + shape('sldNum', [('1', 0)]))),
        ('ppt/slides/_rels/slide1.xml.rels', rels([('rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'), ('rId2', 'notesSlide', '../notesSlides/notesSlide1.xml')])),
        ('ppt/notesSlides/notesSlide1.xml', notes('Welcome everyone')),
        ('ppt/slides/slide2.xml', slide(shape('title', [('Results', 0)]))),
        ('ppt/slides/_rels/slide2.xml.rels', rels([('rId1', 'slideLayout', '../slideLayouts/slideLayout2.xml')])),
        ('ppt/slides/slide3.xml', slide(shape('title', [('What we did', 0)]) + shape('', [('Shipped v2', 0), ('Faster start', 1), ('Fewer bugs', 0)]) + picture('rId3', 'Team photo') + picture('rId4', 'Old chart') + group + table)),
        ('ppt/slides/_rels/slide3.xml.rels', rels([('rId1', 'slideLayout', '../slideLayouts/slideLayout3.xml'), ('rId2', 'notesSlide', '../notesSlides/notesSlide3.xml'), ('rId3', 'image', '../media/image1.png'), ('rId4', 'image', '../media/image2.emf')])),
        ('ppt/notesSlides/notesSlide3.xml', notes('Mention the team')),
        ('ppt/media/image1.png', png()),
        ('ppt/media/image2.emf', b'EMF'),
        ('ppt/slides/slide4.xml', slide(shape('title', [('Backup', 0)]) + shape('body', [('Extra', 0)]), hidden=True)),
        ('ppt/slides/_rels/slide4.xml.rels', rels([('rId1', 'slideLayout', '../slideLayouts/slideLayout3.xml')])),
    ]
    write(HERE / 'office-sample.pptx', parts)


W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'


def para(text, style='', numbering=None, inner=''):
    """A Word paragraph with a style id and a list level."""
    props = ('<w:pStyle w:val="%s"/>' % style if style else '') + ('<w:numPr><w:ilvl w:val="%d"/><w:numId w:val="1"/></w:numPr>' % numbering if numbering is not None else '')
    return '<w:p>%s<w:r><w:t xml:space="preserve">%s</w:t></w:r>%s</w:p>' % ('<w:pPr>%s</w:pPr>' % props if props else '', text, inner)


def docx():
    """A Dutch-styled Word file (style ids Titel, Kop1, Kop2 named Title, heading 1, heading 2)."""
    styles = '<?xml version="1.0"?><w:styles %s>' % W + ''.join('<w:style w:type="paragraph" w:styleId="%s"><w:name w:val="%s"/>%s</w:style>' % (i, n, extra) for i, n, extra in [
        ('Titel', 'Title', ''), ('Kop1', 'heading 1', ''), ('Kop2', 'heading 2', ''), ('Kop3', 'Eigen kop', '<w:basedOn w:val="Kop2"/><w:pPr><w:outlineLvl w:val="2"/></w:pPr>'), ('Lijst', 'List Paragraph', '')]) + '</w:styles>'
    drawing = '<w:r><w:drawing><wp:inline><wp:docPr id="1" name="Picture 1" descr="Setup screen"/><a:graphic><a:graphicData><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:blipFill><a:blip r:embed="rId7"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'
    long_text = 'This paragraph is long prose that explains the details at length, the way a handbook does, and it would crowd a slide, so it goes into the speaker notes instead of the points.'
    body = ''.join([
        para('Handbook', 'Titel'),
        para('Getting started', 'Kop1'),
        para('Install', 'Kop2'),
        para('Download the file', 'Lijst', 0),
        para('Pick a folder', 'Lijst', 1),
        para('', inner=drawing),
        para(long_text),
        para('A detail', 'Kop3'),
        '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Key</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Value</w:t></w:r></w:p></w:tc></w:tr></w:tbl>',
        para('Use', 'Kop2'),
        para('Open &amp; go'),
    ])
    parts = [
        ('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'),
        ('word/document.xml', '<?xml version="1.0"?><w:document %s><w:body>%s<w:sectPr/></w:body></w:document>' % (W, body)),
        ('word/styles.xml', styles),
        ('word/_rels/document.xml.rels', rels([('rId7', 'image', 'media/image1.png')])),
        ('word/media/image1.png', png()),
    ]
    write(HERE / 'office-sample.docx', parts)


if __name__ == '__main__':
    pptx()
    docx()
