"""Round 256, lean copies: build.py packs each effect's own block of the style sheet as a piece of its own (data-fx), and deck.py export drops the
pieces of the effects a copy without the editor does not name, as the app's dropUnusedEffectCss (tests/lean-copies.test.mjs reads the same fixture)."""
import os
import re
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts'))
import deck as deckpy  # noqa: E402

import build  # noqa: E402

FIXTURE = os.path.join(ROOT, 'tests', 'fixtures', 'lean-copy.html')


def read(path):
    """The text of a file."""
    with open(path, encoding='utf-8') as handle:
        return handle.read()


def fx_left(text):
    """The data-fx names of the pieces a text holds, in order."""
    return re.findall(r'data-fx="([a-z0-9-]+)"', text)


class LeanCopies(unittest.TestCase):
    def test_deck_py_drops_what_the_app_drops(self):
        """The same fixture as tests/lean-copies.test.mjs: the same pieces stay."""
        text = read(FIXTURE)
        out, count, size = deckpy.drop_unused_effect_css(text, FIXTURE)
        self.assertEqual(fx_left(out), ['fx-poll', 'fx-heatmap', 'fx-wheel', 'fx-chat'])
        self.assertEqual(count, 2)
        self.assertGreater(size, 100)
        built = text.replace('// show.onEnter = () => {}', "show.onEnter = () => { el.className = 'fx-' + kind; }")
        self.assertEqual(deckpy.drop_unused_effect_css(built, FIXTURE)[1:], (0, 0), 'code that builds an effect name keeps every effect')
        self.assertIsNone(deckpy.effect_names_in(['a `fx-${kind}` b']))

    def test_effect_blocks_of_the_style_sheet(self):
        """Every block build.py cuts out is the effect's own alone; a block that styles anything else, or names its keyframes elsewhere, stays shared."""
        page = build.join_parts().decode('utf-8')
        start = page.index('<style>') + 7
        css = page[start:page.index('</style>', start)]
        cuts = build.fx_css_cuts(css, page)
        self.assertGreater(len(cuts), 30)
        for begin, end, fx in cuts:
            block = css[begin:end]
            self.assertTrue(block.startswith('/* ---- ' + fx), fx)
            self.assertIsNone(build.fx_block_problem(block, fx, page.replace(block, '')), fx)
        self.assertNotIn('fx-livescreen', [fx for _, _, fx in cuts], 'its block styles the presenter view too')
        problem = build.fx_block_problem
        self.assertIsNone(problem('/* ---- fx-a */ .fx-a { color: red; } .s:has(.fx-a) .fx-a-x { top: 0; } @media (width < 9px) { .fx-a i { left: 0; } }', 'fx-a', ''))
        self.assertIn('styles', problem('.fx-a, .other { color: red; }', 'fx-a', ''))
        self.assertIn('styles', problem('.x:not(.fx-a) { color: red; }', 'fx-a', ''))
        self.assertIn('styles', problem(':is(.fx-a, .b) i { color: red; }', 'fx-a', ''))
        self.assertIn('keyframes', problem('.fx-a { animation: spin 1s; } @keyframes spin { to { rotate: 1turn; } }', 'fx-a', '.y { animation-name: spin; }'))
        self.assertIsNone(problem('.fx-a { animation: spin 1s; } @keyframes spin { to { rotate: 1turn; } }', 'fx-a', '.y { color: red; }'))
        self.assertIn('braces', problem('.fx-a { color: red;', 'fx-a', ''))
        self.assertEqual(build.required_part('.a:not(.fx-x) .b'), '.a .b')

    def test_packed_file_unpacks_with_its_effect_pieces(self):
        """The built file holds the effect pieces, and unpacks to the plain style sheet (extract and --check read it)."""
        built = read(os.path.join(ROOT, 'Presentation.html'))
        self.assertGreater(len(fx_left(built)), 30)
        self.assertTrue(build.code_is_current(build.unpack_code(built), build.join_parts().decode('utf-8')))

    def test_export_view_drops_unused_pieces_and_keeps_used_ones(self):
        """deck.py export: an audience copy (no editor) leaves out the unused effects' pieces; a copy that keeps the editor keeps them all."""
        deck = deckpy.Deck(os.path.join(ROOT, 'Presentation.html'))
        full = fx_left(deck.text)
        for kind, drops in (('audience', True), ('no-presenter', False)):
            text = deckpy.export_text(deck, kind, 'test')
            left = fx_left(text)
            if not drops:
                self.assertEqual(left, full, kind)
                continue
            self.assertLess(len(left), len(full), kind)
            for fx in full:
                named = re.search(r'class="[^"]*\b' + re.escape(fx) + r'(?:-[\w-]*)?\b', re.sub(r'<script type="application/x-gzip-base85"[^>]*>[^<]*</script>', '', text))
                self.assertEqual(fx in left, bool(named), '%s: %s' % (kind, fx))

    def test_validate_warns_for_an_effect_the_lean_copy_left_out(self):
        """deck.py validate: a slide pasted into a lean copy that names an effect whose style the copy left out is named; the full file and the copy as made are quiet."""
        deck = deckpy.Deck(os.path.join(ROOT, 'Presentation.html'))
        lean = deckpy.export_text(deck, 'audience', 'test')
        gone = [fx for fx in fx_left(deck.text) if fx not in fx_left(lean)]
        self.assertTrue(gone)
        self.assertIn('<!-- ==================== END OF THE SLIDES', lean)
        pasted = lean.replace('<!-- ==================== END OF THE SLIDES', '<section class="scene" data-name="pasted" data-title="Pasted"><div class="content"><h2>Pasted</h2><div class="%s"></div></div></section>\n<!-- ==================== END OF THE SLIDES' % gone[0], 1)
        lean_warnings = lambda text: [w for w in deckpy.validate(self.deck_of(text))[1] if 'no style for it' in w]
        self.assertEqual(lean_warnings(deck.text), [])
        self.assertEqual(lean_warnings(lean), [])
        said = lean_warnings(pasted)
        self.assertEqual(len(said), 1)
        self.assertIn('slide pasted: names ' + gone[0], said[0])

    def deck_of(self, text):
        """A Deck of `text`, written to a file of its own."""
        folder = tempfile.mkdtemp()
        path = os.path.join(folder, 'copy.html')
        with open(path, 'w', encoding='utf-8', newline='') as handle:
            handle.write(text)
        return deckpy.Deck(path)


if __name__ == '__main__':
    unittest.main()
