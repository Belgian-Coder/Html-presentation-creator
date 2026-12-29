"""scripts/lint.py: the pinned Biome is used, and no line of the joined script is lost."""
import io
import json
import os
import pathlib
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'scripts'))
import check
import lint


class Lint(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = pathlib.Path(folder.name)
        patch = mock.patch.object(lint, 'ROOT', folder.name)
        patch.start()
        self.addCleanup(patch.stop)

    def file(self, path, text):
        (self.root / path).parent.mkdir(parents=True, exist_ok=True)
        (self.root / path).write_text(text, encoding='utf-8', newline='\n')

    def test_a_syntax_error_stays_beside_the_other_findings(self):
        said = 'a.py:2:1: invalid-syntax: Expected an expression\nb.py:1:1: F401 unused import\n'
        ruff = lint.subprocess.CompletedProcess([], 1, said)
        with io.TextIOWrapper(io.BytesIO()) as printed, mock.patch.object(sys, 'stdout', printed), mock.patch.object(sys, 'argv', ['lint.py', 'ruff']), \
                mock.patch.object(lint, 'ruff_program', return_value='ruff'), mock.patch.object(lint.subprocess, 'run', return_value=ruff):
            lint.main()
            printed.flush()
            found = check.findings(printed.buffer.getvalue().decode('utf-8'), self.root)
        self.assertEqual([(one.file, one.line) for one in found], [('a.py', 2), ('b.py', 1)])

    def test_a_javascript_syntax_error_is_a_finding(self):
        said = lint.readable('src/js/a.js:3:5: parse: Expected a statement\n')
        self.assertEqual([(one.file, one.line) for one in check.findings(said, self.root)], [('src/js/a.js', 3)])

    def test_only_the_pinned_biome_counts_as_installed(self):
        self.file('package.json', json.dumps({'devDependencies': {'@biomejs/biome': '2.0.0'}}))
        self.file('node_modules/@biomejs/biome/package.json', json.dumps({'version': '1.0.0'}))
        self.file(lint.BIOME, '')
        self.file('node_modules/@biomejs/cli-any/biome', '')
        self.assertFalse(lint.biome_is_pinned(), 'another version')
        self.file('node_modules/@biomejs/biome/package.json', json.dumps({'version': '2.0.0'}))
        self.assertTrue(lint.biome_is_pinned())
        os.remove(self.root / 'node_modules/@biomejs/cli-any/biome')
        self.assertFalse(lint.biome_is_pinned(), 'no program')

    def test_a_last_line_without_a_newline_is_checked_and_mapped(self):
        parts = ['shell/script-open.html', 'js/a.js', 'shell/end.html']
        for part, text in zip(parts, ('<script>\n', '// a\ndebugger;', '</script>\n'), strict=True):
            self.file('src/' + part, text)
        with mock.patch.object(lint, 'manifest_items', return_value=parts):
            places = lint.join_script()
        self.assertIn('debugger;', (self.root / lint.JOINED).read_text(encoding='utf-8'))
        self.assertEqual(lint.placed('.checks/main.js:3:1: lint/x/y: said', places), 'src/js/a.js:2:1: lint/x/y: said')
        warning = '! %s:3:1: lint/x/y: said' % (self.root / 'My Deck' / lint.JOINED)
        self.assertEqual(lint.placed(warning, places), 'src/js/a.js:2:1: warning lint/x/y: said')


if __name__ == '__main__':
    unittest.main()
