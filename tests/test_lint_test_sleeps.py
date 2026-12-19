"""Unit tests of tools/lint_test_sleeps.py: which new sleeps it flags and which it lets through."""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import lint_test_sleeps as lint  # noqa: E402


def diff(path, added, removed=()):
    """A tiny unified diff of one file."""
    return '\n'.join(['diff --git a/%s b/%s' % (path, path), '--- a/%s' % path, '+++ b/%s' % path, '@@ -1,%d +1,%d @@' % (len(removed), len(added))]
                     + ['-' + r for r in removed] + ['+' + a for a in added])


class TestSleeps(unittest.TestCase):
    def test_flags_a_new_long_sleep(self):
        self.assertEqual(lint.lint(diff('tests/ui_flows_x.mjs', ['  await click(a); await sleep(700);'])), ['tests/ui_flows_x.mjs:1: sleep(700)'])

    def test_lets_through_short_marked_moved_and_other_folders(self):
        self.assertEqual(lint.lint(diff('tests/ui_flows_x.mjs', ['await sleep(300); await sleep(120);'])), [])
        self.assertEqual(lint.lint(diff('tests/ui_flows_x.mjs', ['await sleep(2500);   // (fixed: the hint must not come within 2.5 s)'])), [])
        self.assertEqual(lint.lint(diff('tests/ui_flows_x.mjs', ['  await sleep(700); check(await waitFor(e, 2100), m);'], ['  await sleep(700); await sleep(500);', '  check(await evaluate(e), m);'])), [])
        self.assertEqual(lint.lint(diff('src/js/x.js', ['await sleep(900);'])), [])

    def test_a_second_copy_of_a_moved_sleep_is_new(self):
        self.assertEqual(len(lint.lint(diff('tests/touch_flows_x.mjs', ['await sleep(800);', 'await sleep(800);'], ['await sleep(800);']))), 1)


if __name__ == '__main__':
    unittest.main()
