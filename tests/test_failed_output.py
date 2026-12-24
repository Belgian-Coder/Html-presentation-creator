"""test.py prints a failed step short and keeps the whole output in a file."""
import importlib.util
import os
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


if __name__ == '__main__':
    unittest.main()
