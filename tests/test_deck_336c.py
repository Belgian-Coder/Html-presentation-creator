"""Round 336c: the last tool findings: deck.py's notes, media, effects, clicks, renames and title translation; the finder and lints; some texts."""
import json
import os
import re
import sys
import unittest

import test_deck as base
from test_deck import DeckFile, deckpy, page, slide

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import find_unused  # noqa: E402
import lint_css_props  # noqa: E402
import lint_shorthand_var  # noqa: E402
import lint_test_sleeps  # noqa: E402


class Tools336c(DeckFile):
    run_cmd = base.Commands.run_cmd

    def read(self, path):
        with open(path, encoding='utf-8') as handle:
            return handle.read()

    def test_empty_notes_add_no_aside(self):
        deck = self.open(page([slide('one')]))
        deckpy.main(['set-notes', deck.path, 'one', '--text', ''])
        self.assertNotIn('speaker-notes', self.read(deck.path))

    def test_a_recorded_webm_is_sound(self):
        deck = self.open(page([slide('one')]))
        for name, codec, kind in (('a.webm', b'A_OPUS', 'audio'), ('v.webm', b'V_VP9 A_OPUS', 'video')):
            path = os.path.join(self.folder.name, name)
            with open(path, 'wb') as handle:
                handle.write(b'\x1aE\xdf\xa3' + codec + b'x' * 60)
            deckpy.main(['add-asset', deck.path, name, path])
            self.assertIn('"%s": "data:%s/webm;' % (name, kind), self.read(deck.path))

    def test_the_code_diff_style_is_not_the_code_style(self):
        text = page([slide('one', body='<div class="fx-code-diff">x</div>')])
        deck = self.open(text)
        real = deckpy.packed_css_texts
        packed = {'css': ['.fx-code { color: red }'], 'js': ["{ selector: '.fx-code' }, { selector: '.fx-code-diff' }"]}
        deckpy.packed_css_texts = lambda t, name='css': packed[name]
        try:
            deck.nodes.append(type('N', (), {'tag': 'script', 'get': lambda self, key, d=None: {'data-pack': 'css', 'data-fx': 'fx-code'}.get(key, d)})())
            warnings = []
            deckpy.check_lean_effects(deck, deck.slides(), [], warnings)
        finally:
            deckpy.packed_css_texts = real
        self.assertTrue(any('fx-code-diff' in w for w in warnings), warnings)

    def test_clicks_count_video_and_chart_steps(self):
        chart = ('<figure class="chart" data-reveal-series><table><tr><th>a</th><th>b</th><th>c</th><th>d</th></tr></table></figure>')
        for body, clicks in (('<video data-play-step="2"></video>', 2), (chart, 2),
                             ('<figure class="chart"><table><tr><td data-focus-step="3">1</td></tr></table></figure>', 3),
                             ('<p data-reveal-step="\u00b2">x</p>', 0)):
            deck = self.open(page([slide('one', body=body)]))
            self.assertEqual(deckpy.clicks_of(deck, deck.slides()[0]), clicks, body)
        deck = self.open(page([slide('one', body='<p data-reveal-step="\u00b2">x</p>')]))
        warnings = []
        deckpy.check_click_steps(deck, deck.slides()[0], 'one', warnings)
        self.assertEqual(len(warnings), 1)

    def test_a_rename_leaves_the_layouts(self):
        layouts = '<template id="slideTemplates"><a href="#one">x</a></template>'
        deck = self.open(page([slide('one'), slide('two', body='<a href="#one">y</a>')]).replace('</body>', layouts + '</body>'))
        deckpy.main(['set-slide', deck.path, 'one', 'data-name=first'])
        written = self.read(deck.path)
        self.assertIn(layouts, written)
        self.assertIn('<a href="#first">y</a>', written)

    def test_the_title_is_translated(self):
        deck = self.open(page([slide('one')]).replace('<body>', '<head><title>Talk</title></head><body>'))
        rows = deckpy.translation_rows(deck, 'fr', [])
        self.assertEqual(rows[0]['id'], 'deck-title')
        path = os.path.join(self.folder.name, 'fr.json')
        with open(path, 'w', encoding='utf-8') as handle:
            json.dump({'deck-title': 'Titre & fin'}, handle)
        deckpy.main(['set-translations', deck.path, 'fr', '--file', path])
        self.assertRegex(self.read(deck.path), r'<title data-tr-fr="Titre &amp; fin">')
        self.assertIn('--font-numbers', deckpy.OPTIONAL_THEME_KEYS)

    def test_the_finder_sees_long_keys_and_markup_keys(self):
        self.assertEqual(find_unused.ui_call_keys("ui('copy.receipt.slids')"), ['copy.receipt.slids'])
        real = find_unused.parts
        find_unused.parts = lambda *kinds: [('markup/x.html', '<b data-ui="controls.nextt" data-ui-title="fx.set.titls"></b>')] if '.html' in kinds else []
        try:
            found = find_unused.check_ui()[0]
        finally:
            find_unused.parts = real
        for key in ('controls.nextt', 'fx.set.titls'):
            self.assertIn('missing from the texts: ' + key, found)

    def test_a_sleep_with_two_arguments_is_seen(self):
        self.assertEqual(lint_test_sleeps.long_sleeps('await sleep(2000, true);'), ['sleep(2000)'])

    def test_a_later_bracket_is_not_part_of_the_value(self):
        self.assertEqual(lint_shorthand_var.problems_in("el.style.setProperty('margin', 'var(--m)'); fn(x)", True), [])
        self.assertTrue(lint_shorthand_var.problems_in("el.style.setProperty('margin', '1px var(--m)'); fn(x)", True))

    def test_an_escaped_quote_stays_in_its_string(self):
        names = [name for name, _ in lint_css_props.css_declaration_names('a { content: "\\"q"; colr: red; }')]
        self.assertIn('colr', names)

    def test_texts_name_real_menu_rows(self):
        text = self.read(os.path.join(ROOT, 'src', 'data', 'ui-texts.html'))
        for wrong in ('Delete this slide (Ctrl', 'Slide \\u203a Delete this slide"', 'Insert \\u203a Insert a picture', 'Undo for nothing', 'Chrome built-in model (', '20 GB'):
            self.assertNotIn(wrong, text)


if __name__ == '__main__':
    unittest.main()
