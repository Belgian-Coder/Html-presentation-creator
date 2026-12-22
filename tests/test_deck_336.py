"""Round 336: deck.py after the full review: one validation of the old file, plain notes with a "<", a BOM, --keep-morph, translations of a slide that changed; the lints read new files."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

import test_deck as base
from test_deck import DeckFile, deckpy, page, slide

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import lint_shorthand_var  # noqa: E402
import lint_test_sleeps  # noqa: E402


class Commands336(DeckFile):
    run_cmd = base.Commands.run_cmd

    def write(self, name, text, encoding='utf-8'):
        path = os.path.join(self.folder.name, name)
        with open(path, 'w', encoding=encoding) as handle:
            handle.write(text)
        return path

    def test_the_old_file_is_validated_once(self):
        deck = self.open(page([slide('one', title='')] + [slide('s%d' % n, title='') for n in range(5)]))
        with mock.patch.object(deckpy, 'validate', side_effect=lambda which: (['old %d' % n for n in range(9)], ['w%d' % n for n in range(9)])) as counted:
            self.run_cmd(deck, 'set-notes', ['one'], {'--text': 'Hi'})
        self.assertEqual(counted.call_count, 2)

    def test_plain_notes_with_a_less_than_sign(self):
        deck = self.open(page([slide('one'), slide('two')]))
        self.run_cmd(deck, 'set-notes', ['one'], {'--text': 'Say: if a<b we stop.\\nThen point at the chart.'})
        self.assertIn('<p>Say: if a&lt;b we stop.</p><p>Then point at the chart.</p>', deckpy.Deck(deck.path).text)
        self.run_cmd(deckpy.Deck(deck.path), 'set-notes', ['two'], {'--text': '<p data-note-step="2">Two <b>words</b></p>'})
        self.assertIn('<p data-note-step="2">Two <b>words</b></p>', deckpy.Deck(deck.path).text)

    def test_a_slide_file_with_a_bom(self):
        deck = self.open(page([slide('one')]))
        deckpy.cmd_add_or_duplicate_slide(deck, 'add-slide', [], {'--file': self.write('s.html', slide('two'), 'utf-8-sig')})
        text = deckpy.Deck(deck.path).text
        self.assertIn('data-name="two"', text)
        self.assertNotIn('\ufeff', text)

    def test_keep_morph_takes_no_value(self):
        self.assertEqual(deckpy.parse_args(['F', 'intro', '--keep-morph', '--after', 'outro']), (['F', 'intro'], {'--keep-morph': True, '--after': 'outro'}))

    def test_translations_of_a_slide_that_changed_are_refused(self):
        deck = self.open(page([slide('one', body='<p>A</p><p>B</p>')]))
        rows = json.loads(self.run_cmd(deck, 'translations', ['de'], {}))
        for row in rows:
            row['de'] = 'de ' + row['original']
        path = self.write('t.json', json.dumps(rows))
        changed = self.open(page([slide('one', body='<p>New</p><p>A</p><p>B</p>')]))
        with self.assertRaises(SystemExit) as caught:
            self.run_cmd(changed, 'set-translations', ['de'], {'--file': path})
        self.assertIn('Make the list again', str(caught.exception))
        self.assertNotIn('data-tr-de', deckpy.Deck(changed.path).text)
        same = self.open(page([slide('one', body='<p>A</p><p>B</p>')]))
        self.run_cmd(same, 'set-translations', ['de'], {'--file': path})
        self.assertIn('data-tr-de="de A"', deckpy.Deck(same.path).text)


class LintsReadNewFiles(unittest.TestCase):
    def check(self, lint, path, line):
        """The lint's messages for a new file Git does not know yet."""
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(lint, 'ROOT', folder):
            subprocess.run(['git', 'init', '-q', folder], check=True)
            full = os.path.join(folder, *path.split('/'))
            os.makedirs(os.path.dirname(full))
            with open(full, 'w', encoding='utf-8') as handle:
                handle.write('first\n' + line + '\n')
            return lint.lint(lint.new_files(path.split('/')[0]))

    def test_a_new_css_part_and_a_new_test(self):
        self.assertEqual(len(self.check(lint_shorthand_var, 'src/css/new.css', '.a { border: 1px solid var(--x); }')), 1)
        self.assertEqual(self.check(lint_test_sleeps, 'tests/new.mjs', 'await sleep(900);'), ['tests/new.mjs:2: sleep(900)'])

    def test_a_git_that_fails_is_no_pass(self):
        for lint in (lint_shorthand_var, lint_test_sleeps):
            with mock.patch.object(lint, 'git', side_effect=lambda *args: 'abc' if args[0] == 'merge-base' else None), mock.patch('builtins.print'):
                self.assertEqual(lint.main(), 1)


if __name__ == '__main__':
    unittest.main()
