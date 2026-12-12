"""Unit tests of tools/lint_shorthand_var.py: which lines it flags and which it lets through."""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import lint_shorthand_var as lint  # noqa: E402


def diff(path, added, removed=()):
    """A tiny unified diff of one file."""
    return '\n'.join(['--- a/%s' % path, '+++ b/%s' % path, '@@ -1,0 +1,%d @@' % len(added)] + ['-' + r for r in removed] + ['+' + a for a in added])


class Shorthand(unittest.TestCase):
    def test_flags_shorthand_with_var_among_words(self):
        for text in ('a { border: 1px solid var(--x); }', 'a { transition: opacity var(--t); }', 'a { margin: 0 var(--gap); }', 'a { background: var(--a) url(x.png); }'):
            self.assertTrue(lint.lint(diff('src/css/a.css', [text])), text)

    def test_lets_through_whole_value_longhand_and_plain(self):
        for text in ('a { transition: var(--state-transition); }', 'a { border-color: var(--x); }', 'a { padding-top: var(--x); }', 'a { border: 1px solid red; }', 'a { margin: 0 !important; }'):
            self.assertEqual(lint.lint(diff('src/css/a.css', [text])), [], text)

    def test_js_style_strings(self):
        self.assertTrue(lint.lint(diff('src/js/a.js', ["el.style.cssText = 'border: 1px solid var(--x)';"])))
        self.assertTrue(lint.lint(diff('src/js/a.js', ["el.style.setProperty('margin', '0 var(--g)');"])))
        self.assertEqual(lint.lint(diff('src/js/a.js', ["el.style.setProperty('transition', 'var(--t)');"])), [])
        self.assertEqual(lint.lint(diff('src/js/a.js', ["const x = 'border: 1px solid var(--x)';"])), [])

    def test_moved_lines_and_other_files_are_not_new(self):
        text = 'a { border: 1px solid var(--x); }'
        self.assertEqual(lint.lint(diff('src/css/b.css', [text], removed=[text])), [])
        self.assertEqual(lint.lint(diff('docs/a.css', [text])), [])

    def test_reports_file_and_line(self):
        self.assertEqual(lint.lint(diff('src/css/a.css', ['x', 'a { gap: 1px var(--g); }']))[0].split(' ')[0], 'src/css/a.css:2:')


if __name__ == '__main__':
    unittest.main()
