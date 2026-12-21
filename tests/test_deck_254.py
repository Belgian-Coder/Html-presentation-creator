"""Round 254: deck.py export makes copies as small as the app's: no data-sample-deck (A10), only the fonts a copy for others uses and the active theme with High contrast (A8, the app's
keepActiveThemeOnly and usedFontFaces), and packed interface texts read, filtered and packed again (A8, the app's texts row and packedTextsOf)."""
import json
import os
import re
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import deck as deckpy  # noqa: E402
from test_deck_253 import DeckFile, slide  # noqa: E402

FACES = ''.join("@font-face { font-family: '%s'; src: url(data:font/woff2;base64,AAAA) format('woff2'); }\n" % name for name in ('Red Hat Display', 'Red Hat Text', 'Red Hat Mono', 'Fraunces', 'Literata', 'Archivo', 'Bricolage Grotesque'))
THEMES = {'active': 'Dark', 'themes': {'Dark': {'--color-background': '#000000'}, 'Light': {'--font-display': "'Fraunces', serif"}, 'High contrast': {'--color-background': '#000000'}, 'Paper': {'--font-body': "'Literata', serif"}}}
TEXTS = {'editor.save': 'Save', 'cmd.x': 'X', 'fx.set.a': 'A', 'fx.hint.b': 'B', 'nav.next': 'Next'}


def page(packed_texts, slides, deck_attrs=' data-sample-deck'):
    """A small presentation file with a fonts block, four themes, a style sheet with its own font tokens, and interface texts (packed as build.py packs them, or plain)."""
    texts = json.dumps(TEXTS)
    texts_block = '<script type="%s" id="deckUiTexts">%s</script>' % ((deckpy.PACKED_TYPE, deckpy.pack_text(texts)) if packed_texts else ('application/json', texts))
    return '\n'.join(['<!doctype html>', '<html lang="en"><head><style>:root { --font-display: "Bricolage Grotesque", system-ui; --font-body: "Red Hat Text"; }</style>',
                      '<style id="deckFonts">\n' + FACES + '</style></head><body>', '<div id="deck" data-deck-id="talk"%s><div id="stage">' % deck_attrs] + slides + ['</div></div>',
                      '<script type="application/json" id="deckThemes">%s</script>' % json.dumps(THEMES), '<script type="application/json" id="deckAssets">{}</script>', texts_block, '</body></html>', ''])


class ExportLikeTheApp(DeckFile):
    """export: the copy is made as the app's Share and export makes it, also in its size."""

    def export(self, kind, packed=True, slides=None):
        """The text of the copy of the test deck for `kind`."""
        self.write(page(packed, slides or [slide('one', '<h2>Hi</h2>'), slide('two', '<p style="font-family: \'Archivo\', sans-serif">Styled</p>')]))
        out = os.path.join(self.folder.name, kind + '.html')
        code, said = self.run_deck('export', self.path, '--kind', kind, '--out', out)
        self.assertEqual(code, 0, said)
        return self.read(out)

    def families(self, text):
        """The font families of a file's fonts block."""
        return set(re.findall(r"font-family:\s*'([^']+)'", re.search(r'<style id="deckFonts">([\s\S]*?)</style>', text).group(1)))

    def texts(self, text):
        """The interface texts of a file, unpacked when packed."""
        found = re.search(r'<script type="([^"]+)" id="deckUiTexts">([\s\S]*?)</script>', text)
        return found.group(1), json.loads(deckpy.unpack_text(found.group(2)) if found.group(1) == deckpy.PACKED_TYPE else found.group(2))

    def test_no_sample_deck_mark_in_any_copy(self):
        for kind in deckpy.EXPORT_KINDS:
            copy = self.export(kind)
            self.assertNotIn('data-sample-deck', copy, kind)
            self.assertRegex(copy, r'data-deck-id="talk-copy-[a-z0-9]+"', kind)
        self.assertIn('data-sample-deck', self.read(), 'the original keeps it')

    def test_a_copy_for_others_keeps_only_the_fonts_it_uses(self):
        for kind in ('view', 'audience'):
            copy = self.export(kind)
            self.assertEqual(self.families(copy), {'Red Hat Display', 'Red Hat Text', 'Red Hat Mono', 'Bricolage Grotesque', 'Archivo', 'Fraunces'}, kind + ': the style sheet\'s, Easy reading\'s, the slides\' and the kept themes\' fonts (round 255: Light is kept, with its Fraunces)')
            self.assertLess(len(self.families(copy)), len(self.families(self.read())))
            themes = json.loads(re.search(r'id="deckThemes">([\s\S]*?)</script>', copy).group(1))
            self.assertEqual(sorted(themes['themes']), ['Dark', 'High contrast', 'Light'], kind + ': the active theme, one of the other kind (round 255) and High contrast, as keepActiveThemeOnly')
            self.assertEqual(themes['active'], 'Dark')

    def test_a_theme_with_its_own_fonts_keeps_them(self):
        THEMES['active'] = 'Light'
        try:
            copy = self.export('view')
        finally:
            THEMES['active'] = 'Dark'
        self.assertIn('Fraunces', self.families(copy))
        self.assertNotIn('Literata', self.families(copy), 'a theme the copy does not keep takes its fonts with it')

    def test_a_copy_for_others_keeps_fonts_named_in_custom_css(self):
        html_text = page(True, [slide('one', '<h2>Hi</h2>')]).replace(
            '</head>', '<style id="deckCustomCss">.scene h2 { font-family: "Literata", serif; }</style></head>')
        self.write(html_text)
        out = os.path.join(self.folder.name, 'custom-css-view.html')
        code, said = self.run_deck('export', self.path, '--kind', 'view', '--out', out)
        self.assertEqual(code, 0, said)
        self.assertIn('Literata', self.families(self.read(out)))

    def test_an_active_theme_not_listed_keeps_the_style_sheets_fonts(self):
        THEMES['active'] = 'Gone'
        try:
            copy = self.export('view')
        finally:
            THEMES['active'] = 'Dark'
        self.assertIn('Bricolage Grotesque', self.families(copy), 'no active theme: the style sheet\'s fonts show, so they stay')

    def test_copies_with_the_editor_keep_every_font(self):
        for kind in ('no-presenter', 'slides-only'):
            copy = self.export(kind)
            self.assertEqual(self.families(copy), self.families(self.read()), kind)
            self.assertEqual(len(json.loads(re.search(r'id="deckThemes">([\s\S]*?)</script>', copy).group(1))['themes']), 4, kind)

    def test_packed_texts_lose_the_editor_texts_and_stay_packed(self):
        for packed in (True, False):
            kind, table = self.texts(self.export('view', packed))
            self.assertEqual(table, {'nav.next': 'Next'}, 'editor., cmd., fx.set. and fx.hint. go (the app\'s texts row)')
            self.assertEqual(kind, deckpy.PACKED_TYPE if packed else 'application/json')
        kind, table = self.texts(self.export('no-presenter'))
        self.assertEqual(table, TEXTS, 'a copy with the editor keeps them all')

    def test_the_repo_presentation_view_copy_is_much_smaller(self):
        source = os.path.join(ROOT, 'Presentation.html')
        out = os.path.join(self.folder.name, 'view.html')
        code, said = self.run_deck('export', source, '--kind', 'view', '--out', out)
        self.assertEqual(code, 0, said)
        copy = self.read(out)
        self.assertEqual(self.families(copy), {'Red Hat Display', 'Red Hat Text', 'Red Hat Mono', 'Bricolage Grotesque', 'Instrument Sans', 'JetBrains Mono'}, 'the six families the app keeps')
        kind, table = self.texts(copy)
        self.assertFalse([key for key in table if key.startswith(('editor.', 'cmd.', 'fx.set.', 'fx.hint.'))])
        self.assertLess(len(copy), os.path.getsize(source) * 0.45)
        self.assertNotIn('data-sample-deck', copy)


if __name__ == '__main__':
    unittest.main()
