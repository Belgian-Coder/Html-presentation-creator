"""Unit tests of build.py's extract helpers: canon, clean_saved, find_part, and the packed data blocks (python -m unittest discover -s tests -p "test_*.py")."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build  # noqa: E402


class Canon(unittest.TestCase):
    """canon: what the editor writes its own way counts as unchanged."""

    def test_self_closing_tags_open_and_close(self):
        self.assertEqual(build.canon('<path d="M0"/>'), build.canon('<path d="M0"></path>'))

    def test_void_tags_stay(self):
        self.assertEqual(build.canon('<br/>'), '<br/>')

    def test_empty_attributes_and_escapes(self):
        self.assertEqual(build.canon('<p hidden="">\\u003cb\\u003e &gt;</p>'), '<p hidden><b> ></p>')

    def test_tbody_is_left_out(self):
        self.assertEqual(build.canon('<table><tbody><tr></tr></tbody></table>'), '<table><tr></tr></table>')


class CleanSaved(unittest.TestCase):
    """clean_saved: the editor's file formatting and baked-in settings are taken out."""

    def test_saved_file(self):
        saved = '<!doctype html>\n<html lang="en"><div id="deck" data-spotlight="on" data-saved-at="2026"></div><script></script></body></html>'
        self.assertEqual(build.clean_saved(saved), '<!doctype html><html lang="en"><div id="deck"></div><script></script>\n</body></html>')


class FindPart(unittest.TestCase):
    """find_part: a part is found by its first two lines, or by its banner."""

    lines = ['one', 'start of the part', 'x', 'second line', '/* ==== banner ==== */', 'body']

    def test_first_lines(self):
        self.assertEqual(build.find_part(self.lines, ['start of the part', 'second line'], 0), 1)

    def test_from_the_given_line(self):
        with self.assertRaises(SystemExit):
            build.find_part(self.lines, ['start of the part', 'second line'], 2)

    def test_by_banner(self):
        self.assertEqual(build.find_part(self.lines, ['changed', 'lines', '/* ==== banner ==== */'], 0), 2)

    def test_missing(self):
        with self.assertRaises(SystemExit):
            build.find_part(self.lines, ['nothing', 'here'], 0)


class PackedBlocks(unittest.TestCase):
    """The editor's large JSON blocks: packed by the build (gzip in base64), unpacked by extract, the same bytes both ways."""

    page = ('<p>before</p>\n  <script type="application/json" id="deckIconLibrary">\n{"a": {"svg": "<path d=\\"M0\\"/>"}, "é": "œ « » \u202f €"}\n</script>\n'
            '<script type="application/json" id="deckThemes">{"themes": {}}</script>\n')

    def test_round_trip(self):
        packed = build.pack_blocks(self.page)
        self.assertIn('<script type="application/x-gzip-base64" id="deckIconLibrary">H4sI', packed)
        self.assertIn('<script type="application/json" id="deckThemes">', packed)   # (only the PACKED_IDS blocks)
        self.assertNotIn('svg', packed)
        self.assertEqual(build.unpack_blocks(packed), self.page)

    def test_same_text_same_bytes(self):
        self.assertEqual(build.pack_blocks(self.page), build.pack_blocks(self.page))

    def test_plain_json_in_a_packed_block(self):
        self.assertEqual(build.unpack_text('\n{}\n'), '\n{}\n')

    def test_built_file_holds_them_packed(self):
        data = build.build().decode('utf-8')
        for block_id in build.PACKED_IDS:
            self.assertIn('<script type="application/x-gzip-base64" id="%s">' % block_id, data)
        self.assertEqual(build.unpack_blocks(data), build.join_parts().decode('utf-8'))


if __name__ == '__main__':
    unittest.main()
