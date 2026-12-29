"""test.py prints a failed step short and keeps the whole output in a file."""
import contextlib
import importlib.util
import io
import os
import sys
import tempfile
import unittest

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

    def test_a_warning_fails_a_check_but_not_a_unit_test(self):
        module = runner()
        said = [sys.executable, '-c', 'print("warning slide one: too small")']
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertFalse(module.run_all([('deck.py validate', said)], stagger=0))
            self.assertTrue(module.run_all([('unit tests', said)], stagger=0))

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
