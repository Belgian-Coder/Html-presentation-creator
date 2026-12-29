"""Checks the PowerPoint package of File › Export › PowerPoint (pptxParts in src/js/17-editor-pptx.js): every part parses, every part has a
content type, every relationship points to a part that exists, and slides, notes and pictures match. Also a checker for a saved file:
python tests/test_pptx.py FILE.pptx"""
import json
import os
import posixpath
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main', 'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
      'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'ct': 'http://schemas.openxmlformats.org/package/2006/content-types',
      'rel': 'http://schemas.openxmlformats.org/package/2006/relationships'}
PNG = bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4580000000049454e44ae426082')


def parts_of(title, slides):
    """The parts pptxParts makes for these slides, run in node: [{name, text}]."""
    script = ("import { load } from './tests/helpers.mjs';"
              "const input = JSON.parse(process.argv[1]);"
              "process.stdout.write(JSON.stringify(load(['pptxThemeXml', 'pptxParts']).pptxParts(input.title, input.slides)));")
    out = subprocess.run(['node', '--input-type=module', '-e', script, json.dumps({'title': title, 'slides': slides})], cwd=ROOT, capture_output=True, check=True)
    return json.loads(out.stdout.decode('utf-8'))


def check(path):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """Problems of a .pptx file (an empty list when it is sound), and what it holds: (problems, {slides, titles, notes})."""
    problems = []
    with zipfile.ZipFile(path) as package:
        if package.testzip() is not None:
            problems.append('bad checksum')
        names = set(package.namelist())
        types = ET.fromstring(package.read('[Content_Types].xml'))
        defaults = {item.get('Extension') for item in types.findall('ct:Default', NS)}
        overrides = {item.get('PartName') for item in types.findall('ct:Override', NS)}
        for name in names:
            if '/' + name not in overrides and name.rsplit('.', 1)[-1] not in defaults:
                problems.append('no content type: ' + name)
        for part in overrides:
            if part[1:] not in names:
                problems.append('content type of a missing part: ' + part)
        trees = {}
        for name in names:
            if name.endswith(('.xml', '.rels')):
                try:
                    trees[name] = ET.fromstring(package.read(name))
                except ET.ParseError as error:
                    problems.append('%s: %s' % (name, error))
        for name in names:
            if not name.endswith('.rels'):
                continue
            folder = posixpath.dirname(posixpath.dirname(name))
            source = posixpath.join(folder, posixpath.basename(name)[:-5])
            if name != '_rels/.rels' and source not in names:
                problems.append('relationships of a missing part: ' + name)
            ids = set()
            for rel in trees[name].findall('rel:Relationship', NS):
                ids.add(rel.get('Id'))
                target = posixpath.normpath(posixpath.join(folder, rel.get('Target')))
                if target not in names:
                    problems.append('%s points to a missing part: %s' % (name, target))
            for element in trees.get(source, ET.Element('x')).iter():
                for key in ('{%s}id' % NS['r'], '{%s}embed' % NS['r']):
                    if element.get(key) and element.get(key) not in ids:
                        problems.append('%s names an unknown relationship %s' % (source, element.get(key)))
        presentation = trees['ppt/presentation.xml']
        size = presentation.find('p:sldSz', NS)
        if (size.get('cx'), size.get('cy')) != ('12192000', '6858000'):
            problems.append('not 16:9')
        slides = presentation.findall('p:sldIdLst/p:sldId', NS)
        titles, notes = [], []
        for number in range(1, len(slides) + 1):
            slide = trees.get('ppt/slides/slide%d.xml' % number)
            note = trees.get('ppt/notesSlides/notesSlide%d.xml' % number)
            if slide is None or not ({'ppt/media/image%d.png' % number, 'ppt/media/image%d.jpeg' % number} & names):
                problems.append('slide %d is incomplete' % number)
                continue
            title = [shape for shape in slide.iter('{%s}sp' % NS['p']) if shape.find('.//p:ph[@type="title"]', NS) is not None]
            titles.append(''.join(text.text or '' for text in title[0].iter('{%s}t' % NS['a'])) if title else None)
            if note is None:   # (round 303: a slide without notes has no notes part)
                notes.append([])
                continue
            body = [shape for shape in note.iter('{%s}sp' % NS['p']) if shape.find('.//p:ph[@type="body"]', NS) is not None]
            notes.append([''.join(text.text or '' for text in line.iter('{%s}t' % NS['a'])) for line in body[0].iter('{%s}p' % NS['a'])] if body else None)
        return problems, {'slides': len(slides), 'titles': titles, 'notes': notes}


class PptxPackage(unittest.TestCase):
    """The package made from two slides is a sound .pptx."""

    def test_package(self):
        slides = [{'title': 'Ça & <co>', 'notes': ['First line', 'Tweede "regel"']}, {'title': 'Two', 'notes': []}]
        parts = parts_of('My talk', slides)
        self.assertEqual(parts[0]['name'], '[Content_Types].xml')
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, 'test.pptx')
            with zipfile.ZipFile(path, 'w', zipfile.ZIP_STORED) as package:
                for part in parts:
                    package.writestr(part['name'], part['text'].encode('utf-8'))
                for number in (1, 2):
                    package.writestr('ppt/media/image%d.png' % number, PNG)
            problems, found = check(path)
        self.assertEqual(problems, [])
        self.assertEqual(found, {'slides': 2, 'titles': ['Ça & <co>', 'Two'], 'notes': [['First line', 'Tweede "regel"'], []]})
        self.assertNotIn('ppt/notesSlides/notesSlide2.xml', [part['name'] for part in parts])

    def test_words_behind_the_picture(self):
        """Round 303: the slide's words are a text box that parses, before the picture, and the picture's description is the slide's words."""
        parts = {part['name']: part['text'] for part in parts_of('T', [{'title': 'Numbers', 'body': ['87% offline', 'A & <b>'], 'alt': 'Numbers. 87% offline', 'notes': []}])}
        slide = ET.fromstring(parts['ppt/slides/slide1.xml'].encode('utf-8'))
        tree = slide.find('p:cSld/p:spTree', NS)
        kinds = [child.tag.split('}')[1] for child in tree if child.tag.split('}')[1] in ('sp', 'pic')]
        self.assertEqual(kinds, ['sp', 'sp', 'pic'])
        self.assertEqual([''.join(t.text or '' for t in p.iter('{%s}t' % NS['a'])) for p in tree.findall('p:sp', NS)[1].iter('{%s}p' % NS['a'])], ['87% offline', 'A & <b>'])
        self.assertEqual(tree.find('p:pic/p:nvPicPr/p:cNvPr', NS).get('descr'), 'Numbers. 87% offline')
        ET.fromstring(parts['docProps/app.xml'].encode('utf-8'))

    def test_jpeg_picture(self):
        parts = {part['name']: part['text'] for part in parts_of('T', [{'title': 'Photo', 'notes': [], 'picture': 'jpeg'}, {'title': 'Text', 'notes': []}])}
        self.assertIn('../media/image1.jpeg', parts['ppt/slides/_rels/slide1.xml.rels'])
        self.assertIn('../media/image2.png', parts['ppt/slides/_rels/slide2.xml.rels'])
        self.assertIn('Extension="jpeg"', parts['[Content_Types].xml'])

    def test_control_characters_are_left_out(self):
        parts = parts_of('A\u0001B', [{'title': 'x\u000by', 'notes': []}])
        for part in parts:
            ET.fromstring(part['text'].encode('utf-8'))


if __name__ == '__main__':
    if len(sys.argv) == 2 and sys.argv[1].endswith('.pptx'):
        result = check(sys.argv[1])
        print(json.dumps({'problems': result[0], **result[1]}, ensure_ascii=False, indent=1))
        sys.exit(1 if result[0] else 0)
    unittest.main()
