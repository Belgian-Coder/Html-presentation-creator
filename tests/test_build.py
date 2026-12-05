"""Unit tests of build.py's extract helpers: canon, clean_saved, find_part (python -m unittest discover -s tests -p "test_*.py")."""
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


if __name__ == '__main__':
    unittest.main()
