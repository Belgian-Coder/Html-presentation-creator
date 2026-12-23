"""Round 40, full review: deck.py keeps data safe (private leftovers, chapter marks, copies, names, mistyped options)."""
import io
import json
import os
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.claude', 'skills', 'animated-presentation', 'scripts'))
import deck  # noqa: E402

PAGE = """<!doctype html><html lang="en"><head><title>T</title></head><body>
<div class="deck" id="deck" data-sample-deck data-deck-id="d" data-optional-chapters='["a"]' data-routes='[{"id":"r","name":"R","slides":["a","c"]}]' data-transcripts='[{"marks":[[0,"c",0]],"lines":[]}]'>
<div id="stage">
<section class="scene" data-name="a" data-title="One" data-speaker="Anna"><h2>A</h2></section>
<section class="scene" data-name="b" data-title="One" data-editor-note="x" data-editor-note="y" data-narration="img/n.wav"><h2>B</h2></section>
<section class="scene" data-name="c" data-title="Two"><h2>C</h2></section>
</div></div></body></html>
"""


class Fixes(unittest.TestCase):
    def run_command(self, *args):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, 'p.html')
            with open(path, 'w', encoding='utf-8') as out:
                out.write(PAGE)
            with redirect_stdout(io.StringIO()):
                deck.main([args[0], path, *args[1:], '--force'])
            return deck.Deck(path)

    def attribute(self, found, name):
        return next(n for n in found.nodes if n.get('id') == 'deck').get(name)

    def test_delete_hands_the_chapter_marks_on(self):
        found = self.run_command('delete-slide', 'a')
        self.assertEqual(found.slide('b').get('data-speaker'), 'Anna')
        self.assertEqual(json.loads(self.attribute(found, 'data-optional-chapters')), ['b'])
        self.assertIsNone(self.attribute(found, 'data-sample-deck'))

    def test_move_hands_the_chapter_marks_on(self):
        found = self.run_command('move-slide', 'a', '--last')
        self.assertIsNone(found.slide('a').get('data-speaker'))
        self.assertEqual(found.slide('b').get('data-speaker'), 'Anna')

    def test_duplicate_leaves_private_marks_and_joins_versions(self):
        found = self.run_command('duplicate-slide', 'b', 'c')
        copy = found.slide('b-2')
        self.assertIsNone(copy.get('data-editor-note'))
        self.assertIsNone(copy.get('data-narration'))
        self.assertEqual(json.loads(self.attribute(found, 'data-routes'))[0]['slides'], ['a', 'c', 'c-2'])

    def test_rename_follows_in_transcripts(self):
        found = self.run_command('set-slide', 'c', 'data-name=z')
        self.assertEqual(json.loads(self.attribute(found, 'data-transcripts'))[0]['marks'], [[0, 'z', 0]])

    def test_every_copy_of_an_attribute_goes(self):
        self.assertNotIn('data-editor-note', deck.start_tag_with_text('<section data-editor-note="x" data-editor-note="y">', {}, ['data-editor-note']))

    def test_mistyped_options_write_nothing(self):
        for args in (['set-theme-color', 'x.html', 'color-accent', '#ffcc00', '--teme', 'Dark'], ['set-theme-color', 'x.html', '--color-accent', '#ffcc00', '--otu', 'y.html']):
            with self.assertRaises(SystemExit) as raised:
                deck.main(args)
            self.assertIn('Unknown option', str(raised.exception))

    def test_json_and_media_the_browser_cannot_read_are_refused(self):
        for text in ('{"a": NaN}', '{"a": 1e999}'):
            self.assertRaises(ValueError, deck.strict_json, text)
        self.assertFalse(deck.media_value('data:image/png;base64,'))
        self.assertFalse(deck.media_value('data:image/png;base64,A'))
        self.assertEqual(deck.translation_key('id'), 'translation')


if __name__ == '__main__':
    unittest.main()
