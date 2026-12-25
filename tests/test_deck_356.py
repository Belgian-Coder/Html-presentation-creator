"""Review 16: deck.py takes a private attribute out of a translation however it follows the one before it, and leaves other values."""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts'))
import deck as deckpy  # noqa: E402


class Review16(unittest.TestCase):
    def test_translation_without(self):
        clean = lambda text: deckpy.translation_without(text, {'data-editor-note'})
        self.assertEqual(clean('<b DATA-EDITOR-NOTE="secret">c</b>'), '<b>c</b>')
        self.assertEqual(clean('<b/data-editor-note="secret">a</b>'), '<b>a</b>')
        self.assertEqual(clean('<b title="x"data-editor-note="secret">a</b>'), '<b title="x">a</b>')
        self.assertEqual(clean('<b title="x"data-editor-note="secret"class="y">a</b>'), '<b title="x" class="y">a</b>')
        self.assertEqual(clean('<b title="see data-editor-note=foo">a</b>'), '<b title="see data-editor-note=foo">a</b>')
        self.assertEqual(clean('<b data-editor-note=call?id=secret>a</b>'), '<b>a</b>')
        self.assertEqual(clean("<b data-editor-note=it's-secret>a</b>"), '<b>a</b>')
        self.assertEqual(clean('<a href=/x/data-editor-note>a</a>'), '<a href=/x/data-editor-note>a</a>')
        unclosed = '<b ' + 'a= ' * 5000 + 'data-x'   # (a tag that never closes is given up quickly)
        self.assertEqual(clean(unclosed), unclosed)


if __name__ == '__main__':
    unittest.main()
