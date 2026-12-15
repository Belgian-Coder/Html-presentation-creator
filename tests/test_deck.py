"""Unit tests of the skill's deck.py: validate on small files, slugify, unique_name and a byte-exact Edit.commit splice."""
import contextlib
import io
import os
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts'))
import deck as deckpy  # noqa: E402


def page(slides, nl='\n'):
    """A small presentation file: #deck, #stage and the given <section> texts."""
    blocks = ['<script type="application/json" id="deckThemes">{"themes": {}}</script>'] + ['<script type="application/json" id="%s">{}</script>' % name for name in ('deckAnimations', 'deckUiTexts', 'deckAssets')]
    return nl.join(['<!doctype html>', '<html lang="en"><body>', '<div id="deck"><div id="stage">'] + slides + ['</div></div>'] + blocks + ['</body></html>', ''])


def slide(name, title='Title', body='<h2>Hi</h2>'):
    """One slide's <section>."""
    return '<section class="scene" data-name="%s" data-title="%s">%s</section>' % (name, title, body)


class DeckFile(unittest.TestCase):
    """A temporary folder for the test's files."""

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.folder.cleanup()

    def open(self, text):
        """Write text as a file (bytes as given) and read it as a Deck."""
        path = os.path.join(self.folder.name, 'deck.html')
        with open(path, 'w', encoding='utf-8', newline='') as handle:
            handle.write(text)
        return deckpy.Deck(path)


class Validate(DeckFile):
    """validate finds the errors of a slide's name and the missing stage."""

    def test_clean_file(self):
        self.assertEqual(deckpy.validate(self.open(page([slide('one'), slide('two')])))[0], [])

    def test_no_stage(self):
        errors, _ = deckpy.validate(self.open('<html><body><p>no deck</p></body></html>'))
        self.assertEqual(len(errors), 1)
        self.assertIn('no <div id="stage">', errors[0])

    def test_name_twice_and_capitals(self):
        errors, _ = deckpy.validate(self.open(page([slide('one'), slide('one'), slide('Two')])))
        self.assertEqual(sum('is used by 2 slides' in error for error in errors), 2)
        self.assertTrue(any('lower-case' in error for error in errors))

    def test_missing_title_is_a_warning(self):
        errors, warnings = deckpy.validate(self.open(page(['<section class="scene" data-name="one"></section>'])))
        self.assertEqual(errors, [])
        self.assertTrue(any('no data-title' in warning for warning in warnings))

    def test_qr_code_without_a_link(self):
        codes = ['Your link', 'Jouw link', 'https://example.com/talk', 'www.site.be', 'mailto:a@b.be', 'anna@site.be', 'WIFI:T:WPA;S:My net;P:x;;']
        body = ''.join('<div class="qr-code" data-qr="%s"></div>' % code for code in codes)
        errors, warnings = deckpy.validate(self.open(page([slide('one', body=body)])))
        self.assertEqual(errors, [])
        found = [warning for warning in warnings if 'QR code' in warning]
        self.assertEqual(len(found), 2)
        self.assertIn('"Your link"', found[0])
        self.assertIn('"Jouw link"', found[1])

    def test_french_typography(self):
        body = "<h2>Pourquoi l'outil ?</h2><p>Co\u00fbt : 12:30 \u00ab Oui \u00bb</p><p>https://exemple.fr/l'a ?x</p><code>a ? b</code>"
        _, warnings = deckpy.validate(self.open(page([slide('one', body=body)]).replace('<html lang="en">', '<html lang="fr">')))
        found = [warning for warning in warnings if 'French typography' in warning]
        self.assertEqual(len(found), 1)
        for rule in ("straight '", 'before ; ? !', 'before :', 'inside'):
            self.assertIn(rule, found[0])
        good = "<h2>Pourquoi l\u2019outil\u202f?</h2><p>Co\u00fbt\u00a0: 12:30 \u00ab\u00a0Oui\u00a0\u00bb info@exemple.fr</p>"
        _, warnings = deckpy.validate(self.open(page([slide('one', body=good)]).replace('<html lang="en">', '<html lang="fr">')))
        self.assertFalse(any('French typography' in warning for warning in warnings))
        _, warnings = deckpy.validate(self.open(page([slide('one', body=body)])))   # (English slides: never)
        self.assertFalse(any('French typography' in warning for warning in warnings))
        tr = '<h2 data-tr-fr="Pourquoi l\'outil ?">Why the tool?</h2>'
        _, warnings = deckpy.validate(self.open(page([slide('one', body=tr)])))   # (a French translation: checked too)
        self.assertTrue(any('French typography' in warning for warning in warnings))

    def test_french_two_spaces_only_in_the_text(self):
        quiet = '<h1 data-tr-fr="<span>Merci</span> <span class=\'highlight\'>bien</span>">Thanks</h1><p>\n        Bonjour</p>'
        _, warnings = deckpy.validate(self.open(page([slide('one', body=quiet)]).replace('<html lang="en">', '<html lang="fr">')))
        self.assertFalse(any('French typography' in warning for warning in warnings), warnings)
        _, warnings = deckpy.validate(self.open(page([slide('one', body='<p data-tr-fr="Oui  non">Yes no</p>')])))
        self.assertTrue(any('two spaces' in warning for warning in warnings))

    def test_french_two_spaces_after_a_tag_and_br(self):
        fr = lambda body: [w for w in deckpy.validate(self.open(page([slide('one', body=body)]).replace('<html lang="en">', '<html lang="fr">')))[1] if 'two spaces' in w]
        self.assertTrue(fr('<p><b>gras</b>  ici</p>'))
        self.assertFalse(fr('<p>Voir <br> ici</p>'))
        self.assertFalse(fr('<p>Voir<br>\n        ici</p>'))
        _, warnings = deckpy.validate(self.open(page([slide('one', body='<p data-tr-fr="Voir <br> ici">x</p>')])))
        self.assertFalse(any('two spaces' in warning for warning in warnings), warnings)

    def test_anchor_links_to_slides(self):
        errors, _ = deckpy.validate(self.open(page([slide('one', body='<a href="#two">x</a><a href="#nope">y</a><a href="#">z</a>'), slide('two')])))
        self.assertEqual(len([e for e in errors if 'points to no slide' in e]), 1)
        self.assertIn('#nope', errors[0])

    def test_internet_script(self):
        errors, _ = deckpy.validate(self.open(page([slide('one', body='<img src="https://example.com/a.png">')])))
        self.assertTrue(any('offline' in error for error in errors))


    def test_narration_in_other_languages(self):
        text = page(['<section class="scene" data-name="one" data-title="T" data-narration-tts="Hi" data-narration-tts-nl="Hoi" data-narration-length-nl="0" data-narration-captions-fr="x.vtt"></section>'])
        text = text.replace('<div id="deck">', '<div id="deck" data-languages=\'[{"code":"nl","name":"Nederlands"}]\'>')
        errors, warnings = deckpy.validate(self.open(text))
        self.assertTrue(any('data-narration-length-nl="0"' in error for error in errors))
        self.assertTrue(any('"fr" is not in data-languages' in warning for warning in warnings))
        self.assertTrue(any('data-narration-captions-fr without data-narration-fr' in warning for warning in warnings))
        self.assertFalse(any('data-narration-tts' in line and 'nl' in line and 'not in data-languages' in line for line in warnings))

    def test_translation_state_and_glossary(self):
        body = '<h2 data-tr-nl="Hallo" data-trans-state="nl:1x2y:mt fr:3z bad">Hello</h2>'
        text = page([slide('one', body=body)]).replace('<div id="deck">', '<div id="deck" data-glossary=\'{"keep": ["Acme"], "terms": {"nl": [["slide"]]}, "register": {"nl": "jij"}}\' data-languages=\'[{"code":"nl","name":"Nederlands"}]\'>')
        errors, warnings = deckpy.validate(self.open(text))
        self.assertTrue(any('terms of "nl"' in error for error in errors))
        self.assertTrue(any('register of "nl"' in warning for warning in warnings))
        self.assertTrue(any('names "fr" but the element has no data-tr-fr' in warning for warning in warnings))
        self.assertTrue(any('"bad" is not "code:hash"' in warning for warning in warnings))
        self.assertFalse(any('"nl:1x2y:mt"' in warning for warning in warnings))

class PackedBlocks(DeckFile):
    """A block the build packed (gzip in base64) is read and written as its JSON, and stays packed."""

    def test_read_and_write(self):
        packed = '<script type="application/x-gzip-base64" id="deckStarters">%s</script>' % deckpy.pack_text('\n{"pitch": []}\n')
        path = os.path.join(self.folder.name, 'deck.html')
        deck = self.open(page([slide('one')]).replace('</body>', packed + '</body>'))
        self.assertEqual(deck.block_json('starters'), {'pitch': []})
        self.assertEqual(deckpy.validate(deck)[0], [])
        source = os.path.join(self.folder.name, 'new.json')
        with open(source, 'w', encoding='utf-8') as handle:
            handle.write('{"talk": [1]}')
        with contextlib.redirect_stdout(io.StringIO()):
            deckpy.cmd_set_block(deck, 'set-block', ['starters'], {'--file': source})
        again = deckpy.Deck(path)
        self.assertEqual(again.block('starters').get('type'), deckpy.PACKED_TYPE)
        self.assertEqual(again.block_json('starters'), {'talk': [1]})

    def test_missing_editor_blocks_are_fine(self):
        errors, warnings = deckpy.validate(self.open(page([slide('one')])))
        self.assertEqual(errors, [])
        self.assertFalse([warning for warning in warnings if 'starters' in warning or 'icon-library' in warning or 'sample-words' in warning])


class Names(DeckFile):
    """slugify and unique_name make valid slide names."""

    def test_slugify(self):
        self.assertEqual(deckpy.slugify('Café & Crème_Brûlée!'), 'cafe-creme-brulee')
        self.assertEqual(deckpy.slugify('***'), 'slide')
        self.assertTrue(deckpy.valid_name(deckpy.slugify('Key numbers 2026')))

    def test_unique_name(self):
        deck = self.open(page([slide('intro'), slide('intro-2')]))
        self.assertEqual(deckpy.unique_name(deck, 'intro'), 'intro-3')
        self.assertEqual(deckpy.unique_name(deck, 'outro'), 'outro')


class Commit(DeckFile):
    """Edit.commit changes only the spliced bytes, line ends included, and keeps a .bak."""

    def test_byte_exact_splice(self):
        before = page([slide('one', body='<h2>Old</h2>'), slide('two')], nl='\r\n')
        deck = self.open(before)
        at = deck.text.index('Old')
        edit = deckpy.Edit(deck, {})
        edit.replace(at, at + 3, 'New')
        with contextlib.redirect_stdout(io.StringIO()):
            edit.commit('changed')
        with open(deck.path, 'rb') as handle:
            self.assertEqual(handle.read(), before.replace('Old', 'New').encode('utf-8'))
        with open(deck.path + '.bak', 'rb') as handle:
            self.assertEqual(handle.read(), before.encode('utf-8'))

    def test_dry_run_writes_nothing(self):
        before = page([slide('one')])
        deck = self.open(before)
        edit = deckpy.Edit(deck, {'--dry-run': True})
        edit.replace(0, 0, 'x')
        with contextlib.redirect_stdout(io.StringIO()):
            edit.commit('changed')
        with open(deck.path, encoding='utf-8', newline='') as handle:
            self.assertEqual(handle.read(), before)


class Translations(DeckFile):
    """translations lists the editor's text units; set-translations writes data-tr-<code>, lists the language and drops its review token."""

    def test_units_and_round_trip(self):
        body = ('<h1 aria-label="Hi you"><span>Hi</span> <span>you</span></h1><p>Total: <b>12</b></p><span class="count-up">12</span>'
                '<img alt="A cat"><svg><text>x</text></svg><p data-trans-state="de:abc:mt nl:def">Old</p>'
                '<aside class="speaker-notes"><p>Say hi.</p></aside>')
        deck = self.open(page([slide('one', title='Start', body=body), slide('two')]))
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            deckpy.cmd_translations(deck, 'translations', ['de', 'one'], {})
        rows = __import__('json').loads(out.getvalue())
        self.assertEqual([(r['id'], r['kind']) for r in rows], [('one#1', 'title'), ('one#2', 'text'), ('one#3', 'text'), ('one#4', 'alt'), ('one#5', 'text'), ('one#6', 'notes')])
        self.assertEqual(rows[1]['original'], '<span>Hi</span> <span>you</span>')
        path = os.path.join(self.folder.name, 'de.json')
        with open(path, 'w', encoding='utf-8') as handle:
            __import__('json').dump({'one#1': 'Anfang', 'one#2': '<span>Hallo</span> "du"', 'one#5': 'Alt', 'one#6': '<p>Sag hallo.</p>'}, handle)
        with contextlib.redirect_stdout(io.StringIO()):
            deckpy.cmd_set_translations(deck, 'set-translations', ['de'], {'--file': path})
        deck = deckpy.Deck(deck.path)
        self.assertIn('data-tr-de="Anfang"', deck.text)
        self.assertIn('data-tr-de="&lt;span&gt;Hallo&lt;/span&gt; &quot;du&quot;"', deck.text)
        self.assertIn('data-trans-state="nl:def"', deck.text)
        self.assertIn('data-languages="[{&quot;code&quot;:&quot;de&quot;,&quot;name&quot;:&quot;Deutsch&quot;}]"', deck.text)
        self.assertEqual(deckpy.validate(deck)[0], [])
        with self.assertRaises(SystemExit):
            deckpy.cmd_translations(deck, 'translations', ['en'], {})   # (the original language)


class Commands(DeckFile):
    """delete-slide, set-slide, set-notes, translations and set-translations."""

    def run_cmd(self, deck, name, rest, options):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            getattr(deckpy, 'cmd_' + name.replace('-', '_'))(deck, name, rest, options)
        return out.getvalue()

    def test_delete_checks_names_first(self):
        deck = self.open(page([slide('one')]))
        with self.assertRaises(SystemExit) as caught:
            self.run_cmd(deck, 'delete-slide', ['nothere'], {})
        self.assertNotIn('last slide', str(caught.exception))

    def test_delete_refused_when_a_link_breaks_and_rename_follows(self):
        deck = self.open(page([slide('one', body='<a href="#two">x</a>'), slide('three')] + [slide('two')]))
        with self.assertRaises(SystemExit):
            self.run_cmd(deck, 'delete-slide', ['two'], {})
        self.run_cmd(deck, 'set-slide', ['two', 'data-name=deux'], {})
        again = deckpy.Deck(deck.path)
        self.assertIn('href="#deux"', again.text)
        self.assertEqual(deckpy.validate(again)[0], [])

    def test_notes_backslash_n_is_a_line_break(self):
        deck = self.open(page([slide('one')]))
        self.run_cmd(deck, 'set-notes', ['one'], {'--text': 'Intro.\\n2: Point.'})
        text = deckpy.Deck(deck.path).text
        self.assertIn('<p>Intro.</p><p data-note-step="2">Point.</p>', text)

    def test_translations_several_slides_and_bom(self):
        deck = self.open(page([slide('one', body='<p>A</p>'), slide('two', body='<p>B</p>'), slide('three', body='<p>C</p>')]))
        args, options = deckpy.parse_args(['de', '--slide', 'one', '--slide', 'two'])
        rows = __import__('json').loads(self.run_cmd(deck, 'translations', args, options))
        self.assertEqual({r['id'].split('#')[0] for r in rows}, {'one', 'two'})
        path = os.path.join(self.folder.name, 'bom.json')
        with open(path, 'w', encoding='utf-8-sig') as handle:
            handle.write('{"one#2": "Ah"}')
        self.run_cmd(deck, 'set-translations', ['de'], {'--file': path})
        self.assertIn('data-tr-de="Ah"', deckpy.Deck(deck.path).text)

    def test_json_output_is_compact_one_object_a_line(self):
        """Round 251 L6: texts --json and translations print one compact object a line, still one JSON document."""
        json = __import__('json')
        deck = self.open(page([slide('one', body='<p>A</p><p>B</p>'), slide('two', body='<p>C</p>')]))
        for name, rest, options in (('texts', [], {'--json': True}), ('translations', ['de'], {})):
            text = self.run_cmd(deck, name, rest, options)
            rows = json.loads(text)
            lines = text.strip().split('\n')
            self.assertEqual(lines[0], '[')
            self.assertEqual(lines[-1], ']')
            self.assertEqual(len(lines), len(rows) + 2, name)
            self.assertNotIn('\n ', text, name + ': no indentation')
            self.assertTrue(all(json.loads(line.rstrip(',')) == row for line, row in zip(lines[1:-1], rows)), name)

    def test_info_writes_bare_and_escaped_attributes(self):
        """Round 251 L5: deck settings show a bare attribute by its name and escape the JSON ones."""
        text = page([slide('one')]).replace('<div id="deck">', '<div id="deck" data-sample-deck data-languages=\'[{"code":"nl","name":"Nederlands"}]\'>')
        out = self.run_cmd(self.open(text), 'info', [], {})
        line = next(row for row in out.split('\n') if row.startswith('deck settings:'))
        self.assertIn('data-sample-deck ', line + ' ')
        self.assertNotIn('None', line)
        self.assertIn('data-languages="[{&quot;code&quot;:&quot;nl&quot;,&quot;name&quot;:&quot;Nederlands&quot;}]"', line)


if __name__ == '__main__':
    unittest.main()


class ExampleTexts252(DeckFile):
    """Round 252 (A15): a layout's example words (data-sample) are not offered for translation, and validate warns about them."""

    def test_samples_left_out_and_warned(self):
        body = '<h2>Our plan</h2><p data-sample="">Type your point here</p><p>Real words</p>'
        deck = self.open(page([slide('one', body=body)]))
        rows = deckpy.translation_rows(deck, 'nl', [])
        originals = [row['original'] for row in rows]
        self.assertNotIn('Type your point here', originals)
        self.assertIn('Real words', originals)
        self.assertEqual([row['id'] for row in rows if row['original'] == 'Real words'], ['one#4'], 'the ids of the other texts stay as they were')
        _, warnings = deckpy.validate(deck)
        self.assertTrue(any('slide one: 1 example text of the layout left (data-sample)' in warning for warning in warnings), warnings)

    def test_no_warning_without_samples(self):
        _, warnings = deckpy.validate(self.open(page([slide('one', body='<h2>Hi</h2><p>Words</p>')])))
        self.assertFalse(any('example text' in warning for warning in warnings), warnings)
