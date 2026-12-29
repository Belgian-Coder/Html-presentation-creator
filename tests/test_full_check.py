"""Unit tests of eng/full_check.py: which names it reports after a failed full check."""
import os
import sys
import unittest
from unittest import mock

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

    def test_adds_the_first_problems_of_a_part_that_failed_again(self):
        log = ('--- ui_flows:r319: FAILED again alone in 55.0 s\n  r319: no box\n  WARN slow\nLAP r319\n  r319: two\n'
               '  r319: three\n  r319: four\n--- calm_loops: ok in 1.0 s\n  not ours\n')
        self.assertEqual(full_check.failed_names(log), ['ui_flows:r319', 'ui_flows:r319: r319: no box', 'ui_flows:r319: r319: two', 'ui_flows:r319: r319: three'])

    def test_names_a_missing_origin_main_for_one_run_only(self):
        ref = 'refs/remotes/origin/main'
        for code, changes in ((0, []), (1, [['update-ref', ref, 'HEAD', ''], ['update-ref', '-d', ref, 'HEAD']])):
            with mock.patch.object(full_check.subprocess, 'run', return_value=mock.Mock(returncode=code)) as run:
                with full_check.keep_base():
                    pass
            self.assertEqual([call.args[0][3:] for call in run.call_args_list[1:]], changes, 'rev-parse exit %d' % code)


if __name__ == '__main__':
    unittest.main()
