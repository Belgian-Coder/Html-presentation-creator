"""Unit tests of tools/lint_shorthand_var.py: which lines it flags and which it lets through."""
import contextlib
import io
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


class Round239(unittest.TestCase):
    """The final review of round 239: JS style writes it missed, logical shorthands, and a diff's own lines that look like file headers."""

    def test_js_style_property_assignment(self):
        self.assertTrue(lint.lint(diff('src/js/a.js', ["el.style.margin = '0 var(--g)';"])))
        self.assertTrue(lint.lint(diff('src/js/a.js', ['el.style.marginInline = "0 var(--g)";'])))
        self.assertEqual(lint.lint(diff('src/js/a.js', ["el.style.marginTop = 'calc(var(--g) * 2)';"])), [])
        self.assertEqual(lint.lint(diff('src/js/a.js', ["el.style.margin = 'var(--g)';"])), [])

    def test_object_assign_on_style(self):
        self.assertTrue(lint.lint(diff('src/js/a.js', ["Object.assign(el.style, {margin: '0 var(--g)'});"])))
        self.assertTrue(lint.lint(diff('src/js/a.js', ["Object.assign(el.style, { 'padding-block': '4px var(--p)' });"])))
        self.assertEqual(lint.lint(diff('src/js/a.js', ["Object.assign(el.style, { left: 'var(--x)', paddingTop: '4px' });"])), [])

    def test_template_literal_with_placeholder_before_var(self):
        self.assertTrue(lint.lint(diff('src/js/a.js', ["el.style.cssText = `margin: ${top}px var(--g)`;"])))
        self.assertTrue(lint.lint(diff('src/js/a.js', ["el.style.border = `${width}px solid var(--line)`;"])))
        self.assertEqual(lint.lint(diff('src/js/a.js', ["el.style.cssText = `margin-top: ${top}px; color: var(--c)`;"])), [])

    def test_logical_shorthands(self):
        for text in ('a { margin-inline: 0 var(--g); }', 'a { padding-block: var(--p) 0; }', 'a { inset-inline: 0 var(--x); }', 'a { border-inline: 1px solid var(--c); }',
                     'a { border-block-start: 1px solid var(--c); }', 'a { border-inline-width: 1px var(--w); }', 'a { scroll-margin-block: 0 var(--s); }'):
            self.assertTrue(lint.lint(diff('src/css/a.css', [text])), text)
        for text in ('a { margin-inline-start: var(--g); }', 'a { padding-block-end: calc(var(--p) * 2); }', 'a { inset-inline-start: var(--x); }', 'a { margin-inline: var(--g); }'):
            self.assertEqual(lint.lint(diff('src/css/a.css', [text])), [], text)

    def test_base_falls_back_to_local_main(self):
        calls = []
        real = lint.git
        try:
            lint.git = lambda *args: calls.append(args) or (None if args[-1] == 'origin/main' else 'abc123\n' if args[0] == 'merge-base' else 'improve\n' if args[0] == 'rev-parse' else '')
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(lint.main(), 0)
        finally:
            lint.git = real
        self.assertIn(('merge-base', 'HEAD', 'main'), calls)
        self.assertTrue(any(args[0] == 'diff' and 'abc123' in args for args in calls), calls)


class DiffParsing(unittest.TestCase):
    """Only the ---/+++ file headers are skipped, never a line of a hunk."""

    def test_removed_line_starting_with_dashes_counts_as_removed(self):
        text = '--gap: 1px var(--g);'   # (a custom property: removed here, added in another file, so it only moved)
        moved = '\n'.join(['diff --git a/src/css/a.css b/src/css/a.css', '--- a/src/css/a.css', '+++ b/src/css/a.css', '@@ -1 +0,0 @@', '-' + text,
                           'diff --git a/src/css/b.css b/src/css/b.css', '--- a/src/css/b.css', '+++ b/src/css/b.css', '@@ -0,0 +1 @@', '+a { margin: 0 var(--g); } ' + text])
        lines = lint.added_lines(moved)
        self.assertEqual([(path, number) for path, number, _ in lines], [('src/css/b.css', 1)])
        self.assertTrue(lint.lint(moved))

    def test_added_line_starting_with_pluses_is_read(self):
        added = '\n'.join(['diff --git a/src/js/a.js b/src/js/a.js', '--- a/src/js/a.js', '+++ b/src/js/a.js', '@@ -0,0 +1,2 @@', '+x', "+++count; el.style.margin = '0 var(--g)';"])
        self.assertEqual(lint.added_lines(added)[1][:2], ('src/js/a.js', 2))
        self.assertEqual(len(lint.lint(added)), 1)

    def test_removed_dashes_line_makes_a_moved_line_not_new(self):
        line = '-- a { margin: 0 var(--g); }'
        moved = '\n'.join(['diff --git a/src/css/a.css b/src/css/a.css', '--- a/src/css/a.css', '+++ b/src/css/a.css', '@@ -1 +1 @@', '-' + line, '+' + line])
        self.assertEqual(lint.lint(moved), [])

    def test_second_file_header_after_a_hunk(self):
        two = '\n'.join(['diff --git a/src/css/a.css b/src/css/a.css', '--- a/src/css/a.css', '+++ b/src/css/a.css', '@@ -0,0 +1 @@', '+x',
                         'diff --git a/docs/b.css b/docs/b.css', '--- a/docs/b.css', '+++ b/docs/b.css', '@@ -0,0 +1 @@', '+a { margin: 0 var(--g); }'])
        self.assertEqual(lint.lint(two), [])


if __name__ == '__main__':
    unittest.main()
