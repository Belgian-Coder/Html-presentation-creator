"""Unit tests of eng/full_check.py: which names it reports after a failed full check."""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'eng'))
import full_check  # noqa: E402


class FailedNames(unittest.TestCase):
    def test_reports_what_failed_twice_and_leaves_flaky_parts_out(self):
        log = ('--- unit tests: ok in 3.0 s\n--- ui_flows:r307a: FAILED in 60.0 s\n--- ui_flows:r319: FAILED in 60.0 s\n'
               '--- ui_flows:r307a: FLAKY: failed in the full run, passed again in 50.0 s\n--- ui_flows:r319: FAILED again alone in 55.0 s\n')
        self.assertEqual(full_check.failed_names(log), ['ui_flows:r319'])

    def test_reports_a_quick_step_and_its_unit_tests_once(self):
        log = '--- unit tests: FAILED (exit 1) in 31.1 s\n\u2716 a name: with words (61.7597ms)\n\u2716 failing tests:\n\u2716 a name: with words (61.7597ms)\n'
        self.assertEqual(full_check.failed_names(log), ['unit tests', 'a name: with words'])


if __name__ == '__main__':
    unittest.main()
