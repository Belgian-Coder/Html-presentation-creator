"""Round 336b: the tools lose no work: deck.py's options, assets, copies, layouts, ids and links; the browser sweep, the CSS fixer and translated links."""
import base64
import json
import os
import shutil
import subprocess
import sys
import unittest
from unittest import mock

import test_deck as base
from test_deck import DeckFile, deckpy, page, slide

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import find_unused  # noqa: E402

PNG = 'data:image/png;base64,' + base64.b64encode(b'x' * 90).decode('ascii')


def holding(assets):
    """A one-slide page whose ASSETS block holds `assets`."""
    return page([slide('one')]).replace('id="deckAssets">{}', 'id="deckAssets">' + json.dumps(assets))


def node_run(script):
    """The output of a small node script run in the repository."""
    result = subprocess.run(['node', '--input-type=module', '-e', script], cwd=ROOT, check=False, capture_output=True, text=True, encoding='utf-8', timeout=120, stdin=subprocess.DEVNULL)
    if result.returncode:
        raise AssertionError(result.stderr)
    return result.stdout.strip()


class Tools336b(DeckFile):
    run_cmd = base.Commands.run_cmd

    def file(self, name, data):
        path = os.path.join(self.folder.name, name)
        with open(path, 'wb') as handle:
            handle.write(data)
        return path

    def test_a_mistyped_option_is_refused(self):
        deck = self.open(page([slide('one'), slide('two')]))
        with self.assertRaises(SystemExit) as caught:
            deckpy.main(['move-slide', deck.path, 'one', '--befor', 'two'])
        self.assertIn('--befor', str(caught.exception))

    def test_a_utf16_slide_file(self):
        self.assertEqual(deckpy.read_input({'--file': self.file('s.html', 'é\r\nx'.encode('utf-16'))}), 'é\nx')

    def test_extract_asset_keeps_the_presentation_and_honours_dry_run(self):
        deck = self.open(holding({'a.png': PNG}))
        with self.assertRaises(SystemExit):
            self.run_cmd(deck, 'extract-asset', ['a.png', deck.path], {})
        out = self.file('keep.png', b'old')
        self.run_cmd(deck, 'extract-asset', ['a.png', out], {'--dry-run': True})
        with open(out, 'rb') as handle:
            self.assertEqual(handle.read(), b'old')

    def test_the_assets_block_is_shown_whole_and_a_cut_file_is_refused(self):
        deck = self.open(holding({'a.png': PNG}))
        self.assertIn(PNG, self.run_cmd(deck, 'block', ['assets'], {}))
        with self.assertRaises(SystemExit):
            self.run_cmd(deck, 'set-block', ['assets'], {'--text': '{"a.png": "%s…"}' % PNG[:60]})
        self.assertFalse(deckpy.media_value(PNG[:60] + '…'))

    def test_fonts_are_known_by_their_type(self):
        self.assertFalse(deckpy.is_font('data:audio/mpeg;base64,AAAA'))
        deck = self.open(holding({'font-interview.mp3': 'data:audio/mpeg;base64,AAAA'}))
        self.assertNotIn('font-interview', deckpy.without_unused_assets(deck.text, deck.path, deck).split('id="deckAssets">')[1].split('</script>')[0])

    def test_an_unreadable_assets_block_is_emptied_in_a_copy(self):
        deck = self.open(holding({'a.png': PNG}))
        broken = deck.text.replace(PNG + '"', PNG + '",,')
        self.assertNotEqual(broken, deck.text)
        self.assertNotIn(PNG, deckpy.without_unused_assets(broken, deck.path))

    def test_wav_needs_no_system_type_list(self):
        deck = self.open(holding({}))
        with mock.patch('mimetypes.guess_type', return_value=('audio/x-wav', None)):
            deckpy.cmd_add_or_remove_asset(deck, 'add-asset', ['a.wav', self.file('a.wav', b'RIFF')], {})
        self.assertIn('data:audio/wav;base64,', deckpy.Deck(deck.path).text)

    def test_a_new_slide_keeps_the_ids_its_drawing_points_to(self):
        drawing = '<svg><linearGradient id="g"></linearGradient><rect id="unused" fill="url(#g)"></rect></svg>'
        deck = self.open(page([slide('one', body=drawing)]))
        deckpy.cmd_add_or_duplicate_slide(deck, 'add-slide', [], {'--file': self.file('s.html', slide('two', body=drawing).encode('utf-8'))})
        text = deckpy.Deck(deck.path).text
        self.assertIn('id="g-2"', text)
        self.assertIn('url(#g-2)', text)
        self.assertEqual(text.count('id="unused"'), 1)

    def test_a_layout_slide_has_no_example_notes_and_points_on(self):
        fragment = deckpy.from_layout('<section class="scene" data-then="template-b"><button data-goto="template-cards">a</button><button data-goto="template-x">b</button><aside class="speaker-notes"><p>Welcome</p></aside></section>', ['next'])
        self.assertNotIn('Welcome', fragment)
        self.assertIn('data-goto="next"', fragment)
        self.assertNotIn('template-', fragment)

    def test_a_section_without_its_end_tag_is_refused(self):
        with self.assertRaises(SystemExit):
            deckpy.parse_section('<section class="scene" data-name="a"><p>x</p>')

    def test_links_in_translations_follow_a_rename(self):
        deck = self.open(page([slide('old'), slide('two', body='<p data-tr-nl=\'<a href="#old">x</a>\'>x</p>')]))
        self.run_cmd(deck, 'set-slide', ['old', 'data-name=new'], {})
        self.assertNotIn('#old', deckpy.Deck(deck.path).text)

    def test_a_damaged_packed_piece_is_an_error(self):
        deck = self.open(page([slide('one')]).replace('</body>', '<script type="application/x-gzip-base85" data-pack="js">broken</script></body>'))
        self.assertTrue(any('damaged' in error for error in deckpy.validate(deck)[0]))

    def test_a_font_named_by_custom_javascript_stays(self):
        text = page([slide('one')])
        text = text.replace('</body>', '<style id="deckFonts">@font-face { font-family: \'Extra\'; }</style><script type="text/plain" id="deckCustomJs">x.style.fontFamily = "\'Extra\'";</script></body>')
        self.assertIn('@font-face', deckpy.only_used_fonts(text, 'x.html'))

    def test_the_css_fixer_keeps_a_rule_on_the_same_line(self):
        source = os.path.join(self.folder.name, 'src')
        os.makedirs(source)
        with open(os.path.join(source, 'a.css'), 'w', encoding='utf-8') as handle:
            handle.write('.live-one { display: block; } .dead-one { display: none; }\n')
        with mock.patch.object(find_unused, 'SRC', source), mock.patch.object(find_unused, 'everything_but_css', return_value='class="live-one"'), \
                mock.patch.object(find_unused, 'parts', return_value=[('a.css', '.live-one { display: block; } .dead-one { display: none; }\n')]), mock.patch('builtins.print'):
            find_unused.check_css(fix=True)
        with open(os.path.join(source, 'a.css'), encoding='utf-8') as handle:
            self.assertIn('.live-one { display: block; }', handle.read())

    def test_a_picture_that_only_the_joined_script_names_is_unused(self):
        for name, text in (('docs/old.png', ''), ('.checks/main.js', "'old.png'")):
            path = os.path.join(self.folder.name, name)
            os.makedirs(os.path.dirname(path))
            with open(path, 'w', encoding='utf-8') as handle:
                handle.write(text)
        with mock.patch.object(find_unused, 'ROOT', self.folder.name):
            self.assertEqual(find_unused.check_images()[0], ['old.png'])


@unittest.skipUnless(shutil.which('node'), 'node is not there')
class Node336b(unittest.TestCase):
    def test_the_sweep_deletes_only_marked_folders_in_temp(self):
        out = node_run("""
import { sweepable, MARKER } from './.claude/skills/animated-presentation/scripts/browser.mjs';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = mkdtempSync(join(tmpdir(), 'r336b-'));
const make = (name, marked) => { const dir = join(root, name); mkdirSync(dir, { recursive: true }); if (marked) writeFileSync(join(dir, MARKER), ''); return dir; };
console.log([sweepable(make('deck-test-personal', false), root), sweepable(make('deck-render-a', true), root), sweepable(make('deeper/deck-render-b', true), root)].join(' '));
rmSync(root, { recursive: true, force: true });
""")
        self.assertEqual(out, 'false true false')

    def test_links_in_translations_follow_a_rename_in_the_page(self):
        out = node_run("""
import { load } from './tests/helpers.mjs';
const { remapSlideRefs } = load(['remapSlideRefs', 'slideRefs', 'slideNameOf', 'SLIDE_REFS']);
let value = '<a href="#old">x</a>';
const node = { matches: () => false, attributes: [{ name: 'data-tr-nl', value }], ownerDocument: { getElementById: () => null }, getAttribute: () => null, setAttribute: (name, next) => { value = next; } };
const root = { ...node, attributes: [], querySelectorAll: selector => selector === '*' ? [node] : [] };
remapSlideRefs([root], name => name === 'old' ? 'new' : name);
console.log(value);
""")
        self.assertEqual(out, '<a href="#new">x</a>')


if __name__ == '__main__':
    unittest.main()
