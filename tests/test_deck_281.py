"""Round 281: deck.py replace-text clears data-sample, validate checks click steps, motion and chart tables, set-deck and set-theme-color check their values,
activate-theme, add-chart, --dry-run says when a write is refused, an unknown command is told first, set-translations refuses an empty list."""
import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import deck as deckpy  # noqa: E402
from test_deck_253 import DeckFile, page, slide  # noqa: E402

THEMES = '<script type="application/json" id="deckThemes">{"themes": {"themes": {}}}</script>'


class Round281(DeckFile):
    """One test each for the findings of the round."""

    def warnings(self, *slides, **kw):
        self.write(page(list(slides), **kw))
        return deckpy.validate(deckpy.Deck(self.path))

    def test_a1_replace_text_drops_the_sample_mark(self):
        self.write(page([slide('one', '<h2 data-sample="">Example</h2><p data-sample="">Keep me</p>', ' data-samples=""')]))
        code, said = self.run_deck('replace-text', self.path, 'Example', 'Real')
        self.assertEqual(code, 0, said)
        text = self.read()
        self.assertIn('<h2>Real</h2>', text)
        self.assertIn('<p data-sample="">Keep me</p>', text)

    def test_a2_click_steps(self):
        gap = '<p data-reveal-step="1">a</p><p data-reveal-step="3">b</p>'
        self.assertTrue(any('skip 2' in w for w in self.warnings(slide('one', gap))[1]))
        self.assertTrue(any('whole number' in w for w in self.warnings(slide('one', '<p data-reveal-step="0">a</p>'))[1]))
        self.assertTrue(any('whole number' in w for w in self.warnings(slide('one', '<p data-reveal-step="x">a</p>'))[1]))
        note = '<p data-reveal-step="1">a</p><aside class="speaker-notes"><p data-note-step="4">n</p></aside>'
        self.assertTrue(any('only 1 click' in w for w in self.warnings(slide('one', note))[1]))
        fine = '<p data-reveal-step="1">a</p><p data-reveal-step="2">b</p><aside class="speaker-notes"><p data-note-step="2">n</p></aside>'
        self.assertEqual(self.warnings(slide('one', fine))[1], [w for w in self.warnings(slide('one', fine))[1] if 'click' not in w])

    def test_a3_set_deck_checks_names_and_values(self):
        self.write(page([slide('one')]))
        code, said = self.run_deck('set-deck', self.path, 'data-footer=sideways')
        self.assertEqual(code, 1, said)
        self.assertNotIn('sideways', self.read())
        code, said = self.run_deck('set-deck', self.path, 'data-talk-minutes=0')
        self.assertEqual(code, 1, said)
        code, said = self.run_deck('set-deck', self.path, 'data-footre=both')
        self.assertEqual(code, 0, said)
        self.assertIn('not a deck setting', said)
        code, said = self.run_deck('set-deck', self.path, 'data-footer=both')
        self.assertEqual(code, 0, said)
        self.assertNotIn('not a deck setting', said)

    def test_a4_activate_theme(self):
        self.write(page([slide('one')]).replace('<script type="application/json" id="deckThemes">{"themes": {}}</script>',
                                                '<script type="application/json" id="deckThemes">{"active": "Dark", "themes": {"Dark": {}, "Light": {}}}</script>'))
        code, said = self.run_deck('activate-theme', self.path, 'Light')
        self.assertEqual(code, 0, said)
        self.assertEqual(deckpy.Deck(self.path).block_json('themes')['active'], 'Light')
        code, said = self.run_deck('activate-theme', self.path, 'Nope')
        self.assertEqual(code, 1, said)
        self.assertIn('No theme', said)

    def test_a5_theme_colour_must_be_a_hex_colour_of_a_known_token(self):
        self.write(page([slide('one')]).replace('{"themes": {}}</script>', '{"active": "Dark", "themes": {"Dark": {"--color-accent": "#000000"}}}</script>', 1))
        self.assertEqual(self.run_deck('set-theme-color', self.path, 'color-accent', 'red')[0], 1)
        self.assertEqual(self.run_deck('set-theme-color', self.path, 'color-nothing', '#112233')[0], 1)
        self.assertEqual(self.run_deck('set-theme-color', self.path, 'color-nothing', '#112233', '--force')[0], 0)
        self.assertEqual(self.run_deck('set-theme-color', self.path, 'color-accent', '#e86a92')[0], 0)
        self.assertIn('#e86a92', self.read())

    def test_a6_motion_checks(self):
        _, warnings = self.warnings(slide('one', '<h2 data-morph="t">A</h2>', ' data-transition="swirl"'), slide('two', '<h2>B</h2>'))
        self.assertTrue(any('swirl' in w for w in warnings))
        self.assertTrue(any('data-morph="t"' in w for w in warnings))
        _, warnings = self.warnings(slide('one', '<h2 data-morph="t">A</h2>', ' data-transition="fade"'), slide('two', '<h2 data-morph="t">B</h2>'))
        self.assertEqual([w for w in warnings if 'morph' in w or 'transition' in w], [])

    def test_a7_dry_run_says_when_refused(self):
        self.write(page([slide('one'), slide('two', '<a href="#one">go</a>')]))
        code, said = self.run_deck('delete-slide', self.path, 'one', '--dry-run')
        self.assertEqual(code, 1, said)
        self.assertIn('Would be refused', said)
        self.assertNotIn('nothing written', said)
        code, said = self.run_deck('set-slide', self.path, 'two', 'data-estimate=5', '--dry-run')
        self.assertEqual(code, 0, said)
        self.assertIn('nothing written', said)

    def test_a8_chart_follows_its_table(self):
        tables = '<script type="application/json" id="deckTables">{"tables": [{"name": "t", "columns": ["Q", "N"], "rows": [["Q1", "12"], ["Q2", "20"]]}]}</script>'
        chart = '<figure class="chart" data-chart="bar" data-from-table="t" data-from-column="N"><table><tr><th>Q1</th><td>12</td></tr><tr><th>Q2</th><td>%s</td></tr></table></figure>'
        old = '<script type="application/json" id="deckTables">{"tables": [{"id": "t"}]}</script>'
        for value, expect in (('20', False), ('21', True)):
            self.write(page([slide('one', chart % value)]).replace(old, tables))
            errors, warnings = deckpy.validate(deckpy.Deck(self.path))
            self.assertEqual(errors, [])
            self.assertEqual(any('Q2' in w for w in warnings), expect, warnings)

    def test_a9_unknown_command_without_a_file(self):
        code, said = self.run_deck('frobnicate')
        self.assertEqual(code, 1, said)
        self.assertIn('Unknown command', said)
        self.assertIn('set-deck', said)

    def test_a10_empty_translations_are_refused(self):
        self.write(page([slide('one', '<h2>Hello</h2>')]))
        empty = os.path.join(self.folder.name, 'de.json')
        with open(empty, 'w', encoding='utf-8') as handle:
            json.dump([], handle)
        code, said = self.run_deck('set-translations', self.path, 'de', '--file', empty)
        self.assertEqual(code, 1, said)
        self.assertNotIn('data-languages', self.read().split('<div id="deck"')[1].split('>')[0])

    def test_a11_template_slide_title_is_capitalised(self):
        self.write(page([slide('one')], extra=''))
        code, said = self.run_deck('add-slide', self.path, '--template', 'x', '--after', 'one')
        self.assertEqual(code, 0, said)
        self.assertIn('data-name="x" data-title="X"', self.read())

    def test_add_chart(self):
        self.write(page([slide('one', '<h2>Hi</h2><aside class="speaker-notes"><p>n</p></aside>')]))
        code, said = self.run_deck('add-chart', self.path, 'one', '--type', 'bar', '--data', 'Q1=12,Q2=20', '--unit', '%')
        self.assertEqual(code, 0, said)
        text = self.read()
        self.assertIn('data-chart="bar" data-unit="%"><table><tr><th>Q1</th><td>12</td></tr><tr><th>Q2</th><td>20</td></tr></table></figure>\n<aside', text)
        self.assertEqual(self.run_deck('add-chart', self.path, 'one', '--type', 'cone', '--data', 'a=1')[0], 1)
        self.assertEqual(self.run_deck('add-chart', self.path, 'one', '--data', 'a=x')[0], 1)


if __name__ == '__main__':
    unittest.main()
