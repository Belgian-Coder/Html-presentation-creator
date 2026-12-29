"""test.py prints a failed step short and keeps the whole output in a file."""
import contextlib
import importlib.util
import io
import os
import tempfile
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def runner():
    spec = importlib.util.spec_from_file_location('suite_runner', os.path.join(ROOT, 'test.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class FailedOutput(unittest.TestCase):
    def test_short_output_is_printed_whole(self):
        self.assertEqual(runner().shorten('unit tests', 'one line'), 'one line')

    def test_long_output_shows_the_failing_tests_and_keeps_the_rest(self):
        module = runner()
        with tempfile.TemporaryDirectory() as folder:
            module.ROOT = folder
            output = 'passed\n' * 5000 + 'failing tests:\nthe broken one\n'
            printed = module.shorten('unit tests', output)
            self.assertIn('the broken one', printed)
            self.assertLess(len(printed), 7000)
            with open(os.path.join(folder, '.work', 'failed-unit-tests.log'), encoding='utf-8') as file:
                self.assertEqual(file.read(), output)

    def test_long_output_without_a_list_shows_its_end(self):
        module = runner()
        with tempfile.TemporaryDirectory() as folder:
            module.ROOT = folder
            self.assertIn('the last words', module.shorten('build --check', 'x' * 20000 + 'the last words'))

    def test_the_answer_of_the_analyzers_is_never_shortened(self):
        module, name = runner(), 'analyzers: Ruff and Biome (scripts/check.py)'
        for code, output in ((0, 'Older, in files you changed.\n' + 'finding\n' * 1000), (1, 'first finding\n' + 'finding\n' * 1000)):
            with self.subTest(code=code), mock.patch.object(module, 'run', return_value=(name, code, 0, output)), contextlib.redirect_stdout(io.StringIO()) as printed:
                module.run_all([(name, [])], stagger=0)
                self.assertIn(output, printed.getvalue())

    def test_a_missing_origin_main_is_named_for_one_run_only(self):
        module, ref = runner(), 'refs/remotes/origin/main'
        made = [['update-ref', ref, 'c0ffee', ''], ['update-ref', '-d', ref, 'c0ffee']]   # the commit HEAD was, not 'HEAD'
        for name, missing, changes in (('there', 0, []), ('missing', 1, made)):
            answers = lambda command, missing=missing, **_: module.subprocess.CompletedProcess(command, missing if command[-1] == ref else 0, 'c0ffee\n')
            with self.subTest(name), mock.patch.object(module.subprocess, 'run', side_effect=answers) as run:
                with module.keep_base():
                    pass
                self.assertEqual([call.args[0][3:] for call in run.call_args_list if 'update-ref' in call.args[0]], changes)

    def test_a_base_that_cannot_be_removed_is_reported(self):
        module = runner()
        done = module.subprocess.CompletedProcess
        head, moved = done([], 0, 'c0ffee\n'), done([], 0, 'abcdef\n')
        replies = [head, done([], 1, ''), done([], 0, ''), done([], 1, '', 'cannot lock ref')]
        for name, current, expected in (('locked', head, self.assertRaisesRegex(SystemExit, 'cannot lock ref')), ('fetched', moved, contextlib.nullcontext())):
            with self.subTest(name), mock.patch.object(module.subprocess, 'run', side_effect=replies + [current]), expected, module.keep_base():
                pass

    def test_a_computer_without_git_still_runs_the_checks(self):
        module, ran = runner(), []
        with mock.patch.object(module.subprocess, 'run', side_effect=FileNotFoundError('git')), module.keep_base():
            ran.append('checks')
        self.assertEqual(ran, ['checks'])

    def test_a_warning_fails_a_check_but_not_a_unit_test(self):
        module = runner()
        for name, stdout, stderr, passes in (('deck.py validate', 'warning slide one: too small', '', False), ('text floor', 'checking', 'WARN: stale entry', False),
                                             ('unit tests', 'warning slide one: too small', '', True)):
            result = module.subprocess.CompletedProcess([], 0, stdout, stderr)
            with self.subTest(name), mock.patch.object(module.subprocess, 'run', return_value=result), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(module.run_all([(name, [])], stagger=0), passes)

    def test_full_run_reports_browser_results_after_a_failed_quick_check(self):
        module = runner()
        with tempfile.TemporaryDirectory() as folder, mock.patch.dict(os.environ):
            module.SNAPSHOT = os.path.join(folder, 'snapshot.html')
            module.PAGE = os.path.join(folder, 'page.html')
            with open(module.PAGE, 'w', encoding='utf-8') as page:
                page.write('<html></html>')
            with mock.patch.object(module.sys, 'argv', ['test.py', '--full']), \
                    mock.patch.object(module, 'keep_base', contextlib.nullcontext), \
                    mock.patch.object(module, 'run_all', return_value=False), \
                    mock.patch.object(module, 'flow_parts', return_value=['example']), \
                    mock.patch.object(module, 'run_browser', return_value=True) as browser:
                self.assertEqual(module.main(), 1)
                browser.assert_called_once()

    def test_a_part_that_lost_its_browser_fails_the_run_without_another_try(self):
        module, tries = runner(), []
        lap = {'secs': 1, 'loads': 0, 'sleeps': 0, 'waits': 0, 'browserGone': True}

        def pool(jobs, *_, **__):
            tries.append([job[0] for job in jobs])
            return {'ui_flows:save': (False, 1.0, ['  save: the page crashed'], lap)}

        with tempfile.TemporaryDirectory() as folder, contextlib.redirect_stdout(io.StringIO()) as printed:
            module.pool, module.LAPS = pool, os.path.join(folder, 'laps.json')
            passed = module.run_browser([('ui_flows:save', 'ui_flows', 'save', None)])
        self.assertFalse(passed)
        self.assertEqual(tries, [['ui_flows:save']])
        self.assertIn('save: the page crashed', printed.getvalue())


if __name__ == '__main__':
    unittest.main()
