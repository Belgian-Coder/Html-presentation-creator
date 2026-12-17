"""Round 253: deck.py set-lang, export (mirroring the app's COPY_POLICY, compared row for row with src/js/13-copy-policy.js) and duplicate-slide of several copies in one write."""
import json
import contextlib
import io
import os
import re
import sys
import tempfile
import time
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts'))
import deck as deckpy  # noqa: E402


def page(slides, deck_attrs='', blocks_extra='', extra=''):
    """A small presentation file: #deck (with attributes), #stage, the slides, the data blocks, a layout and the marked parts."""
    blocks = ['<script type="application/json" id="deckThemes">{"themes": {}}</script>', '<script type="application/json" id="deckAnimations">{}</script>',
              '<script type="application/json" id="deckUiTexts">{"editor.save": "Save", "cmd.x": "X", "fx.set.a": "A", "nav.next": "Next"}</script>',
              '<script type="application/json" id="deckAssets">{}</script>', '<script type="application/json" id="deckTables">{"tables": [{"id": "t"}]}</script>',
              '<script type="application/json" id="deckBlocks">{}</script>', blocks_extra]
    return '\n'.join(['<!doctype html>', '<html lang="en"><body>', '<div id="deck" data-deck-id="talk"%s><div id="stage">' % deck_attrs] + slides + ['</div></div>'] + blocks +
                     ['<template id="slideTemplates"><section class="scene" data-name="template-x" data-title="X"><h2>X</h2></section></template>', extra, '</body></html>', ''])


def slide(name, body='<h2>Hi</h2>', attrs=''):
    """One slide's <section>."""
    return '<section class="scene" data-name="%s" data-title="T"%s>%s</section>' % (name, attrs, body)


NOTES = '<aside class="speaker-notes"><p data-note-step="1">Say this</p><p data-sample>Example tip</p></aside>'
MARKED = '<!-- EDITOR-ONLY-START --><script>var editorCode = 1;</script><!-- EDITOR-ONLY-END --><!-- PRESENTER-ONLY-START --><script>var presenterCode = 1;</script><!-- PRESENTER-ONLY-END -->'


def app_policy():
    """The COPY_POLICY rows of the app (src/js/13-copy-policy.js) as tuples."""
    with open(os.path.join(ROOT, 'src', 'js', '13-copy-policy.js'), encoding='utf-8') as handle:
        text = handle.read()
    table = text[text.index('const COPY_POLICY = ['):]
    table = table[:table.index('\n  ];')]
    with open(os.path.join(ROOT, 'src', 'js', '13-copy-texts.js'), encoding='utf-8') as handle:
        lists = {name: ' '.join(re.findall(r"'([^']*)'", body)) for name, body in re.findall(r"    (\w+): \[\n(.*?)\n    \]\.join\(' '\),", handle.read(), re.S)}   # (round 283: the lean copies' lists of unread interface texts)
    rows = []
    for line in table.split('\n')[1:]:
        if not line.strip().startswith('['):
            continue
        code = re.sub(r'//.*', '', line)
        row = re.findall(r"'([^']*)'|COPY_UNUSED_TEXTS\.(\w+)", code)
        rows.append(tuple(lists[named] if named else quoted for quoted, named in row))
    return rows


class DeckFile(unittest.TestCase):
    """A temporary folder for the test's files; run() calls deck.py's main and gives its exit code and output."""

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.folder.name, 'deck.html')

    def tearDown(self):
        self.folder.cleanup()

    def write(self, text):
        """Write the deck file."""
        with open(self.path, 'w', encoding='utf-8', newline='') as handle:
            handle.write(text)

    def read(self, path=None):
        """The text of the deck file (or another one)."""
        with open(path or self.path, encoding='utf-8', newline='') as handle:
            return handle.read()

    def run_deck(self, *args):
        """deck.py with these arguments: (exit code, output)."""
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            try:
                code = deckpy.main(list(args))
            except SystemExit as stop:
                code = stop.code if isinstance(stop.code, int) else 1
                out.write(str(stop.code))
        return code, out.getvalue()


class CopyPolicyMirror(unittest.TestCase):
    """deck.py's COPY_POLICY is the app's, row for row; the kinds map to the app's copyDestinations."""

    def test_same_rows_as_the_app(self):
        self.assertEqual([tuple(row) for row in deckpy.COPY_POLICY], app_policy(), 'change COPY_POLICY in deck.py when src/js/13-copy-policy.js changes')

    def test_kinds_are_the_apps_destinations(self):
        with open(os.path.join(ROOT, 'src', 'js', '13-copy-policy.js'), encoding='utf-8') as handle:
            text = handle.read()
        for option, name in (('withoutEditor', 'view'), ('withoutEditor', 'share'), ('withoutPresenter', 'noPresenter'), ('withoutNotes', 'slidesOnly'), ('withoutNotes', 'noNarration')):
            self.assertRegex(text, r"if \([^)]*o\.%s[^)]*\)[^;]*names\.push\('%s'\)" % (option, name))
        self.assertEqual(deckpy.EXPORT_KINDS, {'view': {'all', 'view', 'share'}, 'no-presenter': {'all', 'noPresenter'}, 'slides-only': {'all', 'slidesOnly', 'noNarration'},
                                               'audience': {'all', 'view', 'share', 'noPresenter', 'slidesOnly', 'noNarration', 'lean'}})   # (audience: the app's Send to the audience, withoutEditor + withoutPresenter + withoutNotes)


class Export(DeckFile):
    """export writes a copy as the editor's Share and export makes it, and leaves the original alone."""

    def make(self, kind):
        """Export the test deck as `kind`: (the copy's text, the original's text before)."""
        self.write(page([slide('one', '<h2 data-editor-note="fix" data-trans-state="nl:machine">Hi</h2>' + NOTES, ' data-cues="Sound: x" data-narration-nl="a.mp3" data-speaker="Ann"'), slide('two', '<p data-needs="editor">Press E</p><p data-needs="presenter">Press P</p><svg data-ink></svg>')],
                        ' data-rehearsal-audio="[]" data-routes="[]" data-glossary="{}"', extra=MARKED))
        before = self.read()
        out = os.path.join(self.folder.name, kind + '.html')
        code, said = self.run_deck('export', self.path, '--kind', kind, '--out', out)
        self.assertEqual(code, 0, said)
        self.assertEqual(self.read(), before, 'the original stays as it is')
        return self.read(out)

    def test_view(self):
        copy = self.make('view')
        for gone in ('data-editor-note', 'data-trans-state', 'data-cues', 'data-rehearsal-audio', 'data-glossary', 'data-needs="editor"', 'slideTemplates', 'Example tip', 'editorCode', '"editor.save"', '"cmd.x"', '"fx.set.a"', '"tables"'):
            self.assertNotIn(gone, copy)
        for kept in ('Say this', 'data-note-step="1"', 'data-needs="presenter"', 'presenterCode', 'data-routes', '"nav.next"', 'data-narration-nl', 'data-no-editor', 'data-ink'):
            self.assertIn(kept, copy)
        self.assertRegex(copy, r'data-deck-id="talk-copy-[a-z0-9]+"')
        self.assertEqual([error for error in deckpy.validate(deckpy.Deck(os.path.join(self.folder.name, 'view.html')))[0] if error not in deckpy.validate(deckpy.Deck(self.path))[0]], [], 'no new errors')

    def test_no_presenter(self):
        copy = self.make('no-presenter')
        for gone in ('data-needs="presenter"', 'presenterCode', 'data-cues', 'data-rehearsal-audio'):
            self.assertNotIn(gone, copy)
        for kept in ('Say this', 'editorCode', 'slideTemplates', 'data-editor-note', 'data-no-presenter'):
            self.assertIn(kept, copy)
        self.assertNotIn('data-no-editor', copy)

    def test_slides_only(self):
        copy = self.make('slides-only')
        for gone in ('speaker-notes', 'Say this', 'data-cues', 'data-routes', 'data-narration-nl', 'data-speaker=', 'data-note-step'):
            self.assertNotIn(gone, copy)
        for kept in ('editorCode', 'presenterCode', 'data-needs="editor"'):
            self.assertIn(kept, copy)

    def test_audience(self):
        copy = self.make('audience')
        for gone in ('editorCode', 'presenterCode', 'speaker-notes', 'Say this', 'data-cues', 'data-rehearsal-audio', 'data-narration-nl', 'data-needs=', 'slideTemplates', 'data-editor-note'):
            self.assertNotIn(gone, copy)
        for kept in ('data-no-editor', 'data-no-presenter', 'data-ink'):
            self.assertIn(kept, copy)

    def test_unused_assets_go_with_their_uses(self):
        """Round 253: a kept rehearsal recording and a narration leave with their marks (the copy holds no sound nothing uses); a picture on a slide and a font stay."""
        sound, picture = 'data:audio/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEEQvOBCEKChHdlYm1Ch4ECQoWBAhhTgGc=', 'data:image/png;base64,iVBORw0KGgo='
        assets = {'audio/rehearsal-r1.webm': sound, 'audio/narration-one.webm': sound, 'img/pic.png': picture, 'font-body.woff2': 'data:font/woff2;base64,d09GMg=='}
        text = page([slide('one', '<img data-asset="img/pic.png" alt="x">' + NOTES, ' data-narration="audio/narration-one.webm"')],
                    ' data-rehearsal-audio=\'[{"id":"r1","asset":"audio/rehearsal-r1.webm","at":1,"ms":1000,"size":40,"cues":[]}]\'', extra=MARKED)
        self.write(text.replace('<script type="application/json" id="deckAssets">{}</script>', '<script type="application/json" id="deckAssets">%s</script>' % json.dumps(assets)))
        for kind, gone, kept in (('view', ['audio/rehearsal-r1.webm'], ['audio/narration-one.webm', 'img/pic.png', 'font-body.woff2']),
                                 ('audience', ['audio/rehearsal-r1.webm', 'audio/narration-one.webm'], ['img/pic.png', 'font-body.woff2']),
                                 ('no-presenter', ['audio/rehearsal-r1.webm'], ['audio/narration-one.webm', 'img/pic.png'])):
            out = os.path.join(self.folder.name, kind + '-assets.html')
            code, said = self.run_deck('export', self.path, '--kind', kind, '--out', out)
            self.assertEqual(code, 0, said)
            copy = deckpy.Deck(out)
            names = set(copy.assets())
            for name in gone:
                self.assertNotIn(name, names, kind + ': ' + name + ' should go')
            for name in kept:
                self.assertIn(name, names, kind + ': ' + name + ' should stay')
            self.assertNotIn('rehearsal-r1', copy.text, kind + ': the recording leaves no trace')
            self.assertEqual([w for w in deckpy.validate(copy)[1] if 'not used' in w], [], kind + ': no unused asset left')

    def test_refuses_the_original_as_out_and_an_unknown_kind(self):
        self.write(page([slide('one')]))
        self.assertNotEqual(self.run_deck('export', self.path, '--kind', 'view', '--out', self.path)[0], 0)
        self.assertNotEqual(self.run_deck('export', self.path, '--kind', 'everything', '--out', os.path.join(self.folder.name, 'x.html'))[0], 0)

    def test_selectors(self):
        tree = deckpy.Locator('<div class="speaker-notes x"><p data-sample>t</p></div><svg data-ink="1"></svg><b data-needs="editor"></b>')
        nodes = list(deckpy.walk(tree.root))
        tip, svg, bold = nodes[1], nodes[2], nodes[3]
        self.assertTrue(deckpy.selector_match(tip, '.speaker-notes [data-sample]'))
        self.assertFalse(deckpy.selector_match(svg, '.speaker-notes [data-sample]'))
        self.assertTrue(deckpy.selector_match(svg, 'svg[data-ink]'))
        self.assertTrue(deckpy.selector_match(bold, '[data-needs="editor"]'))
        self.assertFalse(deckpy.selector_match(bold, '[data-needs="presenter"]'))

    def test_both_line_mirror(self):
        # round 258 A4: the title's "Slides · Presenter view · Editor" line (data-needs="both") leaves a copy without the editor and one without the presenter view
        tree = deckpy.Locator('<div class="tagline" data-needs="both"></div>')
        line = list(deckpy.walk(tree.root))[0]
        self.assertTrue(deckpy.selector_match(line, '[data-needs="both"]'))
        rows = [row for row in deckpy.COPY_POLICY if row[1] == 'remove' and row[2] == '[data-needs="both"]']
        self.assertEqual(len(rows), 1)
        self.assertEqual(set(rows[0][0].split()), {'view', 'noPresenter'})


class SetLang(DeckFile):
    """set-lang sets <html lang>, never to a language the deck lists as a translation."""

    def test_sets_lang(self):
        self.write(page([slide('one')], ' data-languages=\'[{"code":"nl","name":"Nederlands"}]\''))
        code, said = self.run_deck('set-lang', self.path, 'fr')
        self.assertEqual(code, 0, said)
        self.assertIn('<html lang="fr">', self.read())

    def test_refuses_a_translation_language(self):
        self.write(page([slide('one')], ' data-languages=\'[{"code":"fr","name":"Français"}]\''))
        before = self.read()
        code, said = self.run_deck('set-lang', self.path, 'fr')
        self.assertNotEqual(code, 0)
        self.assertIn('translation', said)
        self.assertEqual(self.read(), before)
        self.assertNotEqual(self.run_deck('set-lang', self.path, 'fr-BE')[0], 0, 'a region of a translation language too')

    def test_refuses_a_bad_code(self):
        self.write(page([slide('one')]))
        self.assertNotEqual(self.run_deck('set-lang', self.path, 'french!')[0], 0)


class DuplicateMany(DeckFile):
    """duplicate-slide makes N copies of several slides in one write, in order, with unique names."""

    def test_count_and_names(self):
        self.write(page([slide('one'), slide('two')]))
        code, said = self.run_deck('duplicate-slide', self.path, 'one', 'two', '--count', '3')
        self.assertEqual(code, 0, said)
        names = [s.get('data-name') for s in deckpy.Deck(self.path).slides()]
        self.assertEqual(names, ['one', 'one-2', 'one-3', 'one-4', 'two', 'two-2', 'two-3', 'two-4'])

    def test_many_copies_are_quick(self):
        self.write(page([slide('one')]))
        began = time.time()
        code, said = self.run_deck('duplicate-slide', self.path, 'one', '--count', '124')
        self.assertEqual(code, 0, said)
        self.assertEqual(len(deckpy.Deck(self.path).slides()), 125)
        self.assertLess(time.time() - began, 30, 'one validation for the whole write')

    def test_bad_count(self):
        self.write(page([slide('one')]))
        self.assertNotEqual(self.run_deck('duplicate-slide', self.path, 'one', '--count', '0')[0], 0)


if __name__ == '__main__':
    unittest.main()
