"""Round 317: deck.py keeps an unchanged translation byte for byte, replace-slide follows a new name, attribute edits stay out of other values,
a copied slide loses only real attributes, replace-text needs an OLD text, clicks are counted from elements, and a failed write leaves the file whole."""
import json
import os
import sys
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import deck as deckpy  # noqa: E402
from test_deck_253 import DeckFile, page, slide  # noqa: E402

# as Chrome and the editor save attributes: double quotes, entities
LANGUAGES = ' data-languages="[{&quot;code&quot;:&quot;nl&quot;,&quot;name&quot;:&quot;Nederlands&quot;}]"'
LISTS = (' data-optional-chapters="[&quot;two&quot;]"'
         ' data-routes="[{&quot;name&quot;:&quot;Short&quot;,&quot;slides&quot;:[&quot;one&quot;,&quot;two&quot;]}]"')


class Round317(DeckFile):
    """The findings of the round."""

    def deck_attr(self, name):
        """An attribute of #deck, decoded."""
        return next(n for n in deckpy.Deck(self.path).nodes if n.get('id') == 'deck').get(name)

    def translate(self, *slides, deck_attrs=LANGUAGES, rows=None):
        """translations, then set-translations of those rows (or of `rows`): the output of the second."""
        self.write(page(list(slides), deck_attrs=deck_attrs))
        if rows is None:
            code, said = self.run_deck('translations', self.path, 'nl')
            self.assertEqual(code, 0, said)
            rows = json.loads(said)
        given = os.path.join(self.folder.name, 'nl.json')
        with open(given, 'w', encoding='utf-8') as handle:
            json.dump(rows, handle)
        code, said = self.run_deck('set-translations', self.path, 'nl', '--file', given)
        self.assertEqual(code, 0, said)
        return said

    def test_1_entity_json_attributes_are_read(self):
        self.write(page([slide('one'), slide('two')], deck_attrs=LANGUAGES + LISTS))
        self.assertEqual([e for e in deckpy.validate(deckpy.Deck(self.path))[0] if '#deck' in e], [])
        code, said = self.run_deck('set-slide', self.path, 'two', 'data-name=three')
        self.assertEqual(code, 0, said)
        self.assertEqual(json.loads(self.deck_attr('data-optional-chapters')), ['three'])
        self.assertEqual(json.loads(self.deck_attr('data-routes'))[0]['slides'], ['one', 'three'])

    def test_2_round_trip_is_byte_for_byte(self):
        body = ('<h2 data-tr-nl="A&nbsp;B &amp; &lt;strong&gt;C&lt;/strong&gt;">A &amp; B</h2>'
                "<p data-tr-nl='<b>vet</b>'><b>bold</b></p><p>Not yet</p>")
        source = slide('one', body, ' data-tr-nl="V &amp; A"').replace('data-title="T"', 'data-title="Q &amp; A"')
        self.translate(source)
        self.assertEqual(self.read(), page([source], deck_attrs=LANGUAGES))

    def test_2_a_machine_translation_sent_back_unchanged_counts_as_checked(self):
        self.translate(slide('one', '<h2 data-tr-nl="A&nbsp;B" data-trans-state="nl:abc:mt fr:abd">A B</h2>'))
        self.assertIn('<h2 data-tr-nl="A&nbsp;B" data-trans-state="fr:abd">A B</h2>', self.read())   # (its text stays as written)

    def test_2_an_unfilled_list_of_missing_texts_changes_nothing(self):
        source = slide('one', '<h2 data-tr-nl="Hallo">Hello</h2><p>More</p>')
        self.translate(source, rows={'one#2': 'Hallo', 'one#3': ''})
        self.assertEqual(self.read(), page([source], deck_attrs=LANGUAGES))

    def test_2_a_changed_translation_is_escaped_once(self):
        self.translate(slide('one', '<h2 data-tr-nl="old" data-trans-state="nl:abc:mt">Hello</h2>'), rows={'one#1': 'Q & A', 'one#2': '<b>A&nbsp;&amp; B</b>'})
        heading = next(n for n in deckpy.Deck(self.path).nodes if n.tag == 'h2')
        self.assertEqual(heading.get('data-tr-nl'), '<b>A&nbsp;&amp; B</b>')
        self.assertIsNone(heading.get('data-trans-state'))
        self.assertIn('data-tr-nl="Q &amp; A"', self.read())

    def test_2_a_copied_title_is_escaped_once(self):
        self.write(page([slide('one').replace('data-title="T"', 'data-title="Q&amp;A"')]))
        code, said = self.run_deck('duplicate-slide', self.path, 'one')
        self.assertEqual(code, 0, said)
        self.assertEqual(self.read().count('data-title="Q&amp;A"'), 2)

    def test_3_replace_slide_follows_a_new_name(self):
        self.write(page([slide('one', '<a href="#two">go</a><p data-goto="two">x</p>'), slide('two')], deck_attrs=LISTS))
        code, said = self.run_deck('replace-slide', self.path, 'two', '--text', slide('three'))
        self.assertEqual(code, 0, said)
        self.assertIn('<a href="#three">go</a><p data-goto="three">x</p>', self.read())
        self.assertEqual(json.loads(self.deck_attr('data-optional-chapters')), ['three'])
        self.assertEqual(json.loads(self.deck_attr('data-routes'))[0]['slides'], ['one', 'three'])

    def test_3_replace_slide_with_links_in_the_slide_itself(self):
        self.write(page([slide('one'), slide('two', '<p data-goto="two">again</p>')]))
        code, said = self.run_deck('replace-slide', self.path, 'two', '--text', slide('three', '<p data-goto="three">again</p>'))
        self.assertEqual(code, 0, said)
        self.assertIn(slide('three', '<p data-goto="three">again</p>') + '\n</div></div>', self.read())

    def test_4_a_name_inside_another_value_is_left_alone(self):
        note = ' data-editor-note="fix data-estimate=old and data-skip too"'
        self.write(page([slide('one', attrs=note + ' data-estimate="5" data-skip')]))
        code, said = self.run_deck('set-slide', self.path, 'one', 'data-estimate=9', '--remove', 'data-skip')
        self.assertEqual(code, 0, said)
        self.assertIn('data-title="T"%s data-estimate="9">' % note, self.read())

    def test_4_attributes_without_a_space_between_them(self):
        node = lambda raw: type('Node', (), {'start': 0, 'open_end': len(raw)})()
        tag = lambda raw, changes, removals=(): deckpy.start_tag_with(type('Deck', (), {'text': raw})(), node(raw), changes, removals)
        self.assertEqual(tag('<section data-skip=""class="scene">', {}, ['data-skip']), '<section class="scene">')
        self.assertEqual(tag('<section data-skip="1"class="scene">', {'data-skip': None}), '<section data-skip class="scene">')
        self.assertEqual(tag('<a href=/a/ id="x">', {}, ['id']), '<a href=/a/>')
        self.assertEqual(tag('<a id=x href=/a/>', {}, ['href']), '<a id=x>')   # (the last "/" belongs to the address)
        self.assertEqual(tag('<a href=/a/b id="x">', {}, ['id']), '<a href=/a/b>')
        self.assertEqual(tag('<p hidden id="x" class="a">', {}, ['id']), '<p hidden class="a">')

    def test_5_a_copy_loses_real_attributes_only(self):
        kept = ('<script type="text/plain" data-slide-js>var a = \'<i id="x" data-morph="m">\';</script>'
                '<!-- <i id="y" data-category="c"> --><p title=\'say data-keywords="k"\'>t</p>')
        self.write(page([slide('one', "<i id='chart' data-morph='m' data-category='c' data-keywords=k></i>" + kept)]))
        code, said = self.run_deck('duplicate-slide', self.path, 'one')
        self.assertEqual(code, 0, said)
        copy = deckpy.Deck(self.path)
        text = copy.outer(copy.slide('one-2'))
        self.assertIn('<i></i>' + kept, text)

    def test_6_replace_text_needs_an_old_text(self):
        self.write(page([slide('one')]))
        for more in ([], ['--all']):
            code, said = self.run_deck('replace-text', self.path, '', 'X', *more)
            self.assertEqual(code, 1, said)
            self.assertEqual(self.read(), page([slide('one')]))

    def test_7_clicks_come_from_elements(self):
        body = ("<p data-reveal-step='2'>a</p><!-- data-reveal-step=\"5\" -->"
                '<script type="text/plain">data-reveal-step="6"</script><p title=\'data-reveal-step="7"\'>b</p>')
        self.write(page([slide('one', body)]))
        deck = deckpy.Deck(self.path)
        self.assertEqual(deckpy.clicks_of(deck, deck.slide('one')), 2)

    def no_leftovers(self, *names):
        """The folder holds these files only (no temporary file left)."""
        self.assertEqual(sorted(os.listdir(self.folder.name)), sorted(names))

    def test_8_a_failed_save_leaves_the_deck_whole(self):
        self.write(page([slide('one')]))
        with mock.patch.object(deckpy, 'validate', lambda deck: ([], [])), self.assertRaises(UnicodeEncodeError):   # (validate would meet the bad character first)
            self.run_deck('set-deck', self.path, 'data-footer-text=\udcff')
        self.assertEqual(self.read(), page([slide('one')]))
        self.no_leftovers('deck.html', 'deck.html.bak', 'deck.html.orig')

    def test_8_a_failed_export_leaves_the_copy_whole(self):
        self.write(page([slide('one')]))
        copy = os.path.join(self.folder.name, 'copy.html')
        with open(copy, 'w', encoding='utf-8') as handle:
            handle.write('older copy')
        real = deckpy.export_text
        with mock.patch.object(deckpy, 'export_text', lambda *args: real(*args) + '<!-- \udcff -->'), mock.patch.object(deckpy, 'validate', lambda deck: ([], [])):
            with self.assertRaises(UnicodeEncodeError):
                self.run_deck('export', self.path, '--kind', 'view', '--out', copy)
        self.assertEqual(self.read(copy), 'older copy')
        self.no_leftovers('deck.html', 'copy.html')

    def test_8_a_damaged_asset_leaves_the_file_whole(self):
        assets = '<script type="application/json" id="deckAssets">{"a.png": "data:image/png;base64,abc"}</script>'
        self.write(page([slide('one')]).replace('<script type="application/json" id="deckAssets">{}</script>', assets))
        out = os.path.join(self.folder.name, 'a.png')
        with open(out, 'wb') as handle:
            handle.write(b'older')
        with self.assertRaises(ValueError):
            self.run_deck('extract-asset', self.path, 'a.png', out)
        with open(out, 'rb') as handle:
            self.assertEqual(handle.read(), b'older')
        self.no_leftovers('deck.html', 'a.png')


if __name__ == '__main__':
    unittest.main()
