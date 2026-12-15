"""Round 255: deck.py export: a [data-sample] inside the speaker notes no longer cuts the HTML of an audience copy (Neon), another spelling of the original's path is
refused (Astra), a copy that would fail validate is not written (Astra), and a copy for others keeps a theme of the other kind so Light, Dark and Auto work (Carbon)."""
import json
import os
import re
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import deck as deckpy  # noqa: E402
from test_deck_253 import DeckFile, page, slide, NOTES  # noqa: E402


class ExportRound255(DeckFile):
    """export: safe for the original, valid or not written, every slide intact."""

    def test_notes_with_a_sample_keep_every_slide_in_an_audience_copy(self):
        self.write(page([slide('one', '<h2>One</h2>' + NOTES), slide('two', '<h2>Two</h2>' + NOTES), slide('three', '<h2>Three</h2>')]))
        for kind in deckpy.EXPORT_KINDS:
            out = os.path.join(self.folder.name, kind + '.html')
            code, said = self.run_deck('export', self.path, '--kind', kind, '--out', out)
            self.assertEqual(code, 0, kind + ': ' + said)
            copy = self.read(out)
            self.assertEqual(re.findall(r'data-name="(one|two|three)"', copy), ['one', 'two', 'three'], kind)
            self.assertEqual(copy.count('<section'), copy.count('</section>'), kind + ': every section is closed')
            if kind in ('view', 'audience'):
                self.assertNotIn('Example tip', copy, kind + ': the sample tip goes (a copy without the editor)')
            self.assertIn('<h2>Two</h2>', copy, kind)
            had = deckpy.validate(deckpy.Deck(self.path))[0]
            self.assertEqual([error for error in deckpy.validate(deckpy.Deck(out))[0] if error not in had], [], kind + ': no validation error of its own')

    def test_spans_inside_another_removed_span_are_cut_once(self):
        self.write(page([slide('one', '<h2>One</h2>' + NOTES), slide('two', '<h2>Two</h2>')]))
        text = deckpy.export_text(deckpy.Deck(self.path), 'audience', 'x')
        self.assertIn('data-name="two"', text)
        self.assertNotIn('speaker-notes', text)

    def test_another_spelling_of_the_original_is_refused(self):
        self.write(page([slide('one')]))
        before = self.read()
        folder, name = os.path.split(self.path)
        spellings = [os.path.join(folder, 'sub', '..', name), os.path.join(folder, '.', name)]
        if os.name == 'nt':
            spellings.append(os.path.join(folder, name.upper()))
        for spelling in spellings:
            code, said = self.run_deck('export', self.path, '--kind', 'view', '--out', spelling)
            self.assertNotEqual(code, 0, spelling)
            self.assertIn('another file', said)
        self.assertEqual(self.read(), before, 'the original is untouched')
        self.assertTrue(deckpy.same_file(os.path.join(folder, 'sub', '..', name), self.path))
        self.assertFalse(deckpy.same_file(os.path.join(folder, 'other.html'), self.path))

    def test_a_copy_the_export_broke_is_not_written(self):
        self.write(page([slide('one'), slide('two')]))
        out = os.path.join(self.folder.name, 'copy.html')
        real = deckpy.export_text
        deckpy.export_text = lambda deck, kind, stamp: real(deck, kind, stamp).replace('data-name="two"', 'data-name="one"')   # (an export that breaks the file: two slides named one)
        try:
            code, said = self.run_deck('export', self.path, '--kind', 'view', '--out', out)
        finally:
            deckpy.export_text = real
        self.assertEqual(code, 1, said)
        self.assertIn('Not written', said)
        self.assertIn('one', said, 'the errors are listed')
        self.assertFalse(os.path.exists(out))

    def test_the_originals_own_errors_are_said_not_blocking(self):
        self.write(page([slide('one'), slide('one', '<h2>Twin</h2>')]))   # (two slides with one name: the original's own error)
        out = os.path.join(self.folder.name, 'copy.html')
        code, said = self.run_deck('export', self.path, '--kind', 'view', '--out', out)
        self.assertEqual(code, 0, said)
        self.assertIn('The original has', said)
        self.assertTrue(os.path.exists(out))

    def test_copy_theme_names_keep_one_of_the_other_kind(self):
        themes = {'Dark': {'--color-background': '#0b1a20'}, 'Light': {'--color-background': '#f4f7f6'}, 'High contrast': {'--color-background': '#000000'},
                  'Forest': {'--color-background': '#0f1e19'}, 'Swiss': {'--color-background': '#fafaf7'}}
        self.assertEqual(deckpy.copy_theme_names(themes, 'Forest'), ['Forest', 'Light', 'High contrast'])
        self.assertEqual(deckpy.copy_theme_names(themes, 'Swiss'), ['Swiss', 'Dark', 'High contrast'])
        self.assertEqual(deckpy.copy_theme_names(themes, 'Dark'), ['Dark', 'Light', 'High contrast'])
        self.assertEqual(deckpy.copy_theme_names({'Forest': themes['Forest'], 'Swiss': themes['Swiss']}, 'Forest'), ['Forest', 'Swiss'], 'no Light: the first light one')
        self.assertEqual(deckpy.copy_theme_names({'Forest': themes['Forest']}, 'Forest'), ['Forest'])

    def test_the_app_keeps_the_same_themes(self):
        with open(os.path.join(ROOT, 'src', 'js', '17-editor-file-shrink.js'), encoding='utf-8') as handle:
            source = handle.read()
        self.assertIn("copyThemeNames(data.themes, data.active).forEach(name => { themes[name] = data.themes[name]; });", source)
        self.assertIn("names.find(name => name === (want ? 'Dark' : 'Light')) || names.find(name => name !== active && dark(name) === want)", source)

    def test_the_repo_audience_copy_has_light_and_dark(self):
        out = os.path.join(self.folder.name, 'audience.html')
        code, said = self.run_deck('export', os.path.join(ROOT, 'Presentation.html'), '--kind', 'audience', '--out', out)
        self.assertEqual(code, 0, said)
        themes = json.loads(re.search(r'id="deckThemes">([\s\S]*?)</script>', self.read(out)).group(1))
        self.assertEqual(sorted(themes['themes']), ['Dark', 'High contrast', 'Light'])


if __name__ == '__main__':
    unittest.main()
