"""B121: comments inside a translation do not stay in a copy for the audience."""
import html
import os
import unittest

from test_deck_253 import DeckFile, deckpy, page, slide


class TranslatedNotes(DeckFile):
    def test_the_audience_copy_has_no_comment_inside_a_translation(self):
        words = ['<b data-editor-note="geheim een">a</b>', "<b data-editor-note='geheim twee'>b</b>", '<b data-editor-note=geheim-drie title="A > B">c</b>', '<b DATA-EDITOR-NOTE = geheim-vier>d</b>']
        self.write(page([slide('one', '<h2 data-tr-nl="%s">Hi</h2>' % html.escape(''.join(words)))]))
        out = os.path.join(self.folder.name, 'audience.html')
        code, said = self.run_deck('export', self.path, '--kind', 'audience', '--out', out)
        self.assertEqual(code, 0, said)
        value = next(node.get('data-tr-nl') for node in deckpy.Deck(out).nodes if node.get('data-tr-nl'))
        self.assertNotIn('geheim', value)
        self.assertEqual(value, '<b>a</b><b>b</b><b title="A > B">c</b><b>d</b>')


if __name__ == '__main__':
    unittest.main()
