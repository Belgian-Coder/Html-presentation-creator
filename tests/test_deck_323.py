"""Round 323: deck.py's replace-text leaves character references whole, keeps the files of blocks it cannot read and of a block's narration,
says which JSON block is damaged instead of crashing, writes "<" as \\u003c in JSON blocks and refuses translations of the wrong shape;
theme_check.mjs never passes a theme whose check did not finish."""
import json
import os
import re
import shutil
import subprocess
import sys
import unittest
import unittest.mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts')
sys.path.insert(0, SCRIPTS)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import deck as deckpy  # noqa: E402
from test_deck_253 import DeckFile, page, slide  # noqa: E402

PNG = 'data:image/png;base64,AAAA'
SOUND = 'data:audio/mpeg;base64,AAAA'

# browser.mjs for theme_check.mjs without a browser: one theme, and a check that finishes only when DONE is "1"
FAKE_BROWSER = r"""
export const sleep = async () => {};
export const parseOptions = () => ({ flag: (name, other) => (name === '--theme' && process.env.THEME) || other, withTemplates: false, width: 800, height: 600 });
export const openDeck = async () => true;
export async function launch() {
  const evaluate = async expression => {
    if (expression.includes('[data-action="check-deck"]') && expression.includes('.click()')) return true;
    if (expression.includes('.filter(row')) return [];
    if (expression.includes('.editor-check-summary')) return process.env.DONE === '1';
    if (expression.includes('.editor-slide-list > li')) return 3;
    if (expression.includes('[data-action="bar-theme"]')) return false;
    if (expression.includes('.map(tile')) return ['Light'];
    return true;
  };
  return { profile: '', call: async () => {}, evaluate, waitFor: async expression => !!(await evaluate(expression)), key: async () => {}, errors: [], close: async () => {} };
}
"""


class Round323(DeckFile):
    """The findings of the round."""

    def deck(self, body='', assets=None, blocks=None, extra_attrs=''):
        """Write a deck of one slide with these assets and this text of the deckBlocks block; returns the file's text."""
        text = page([slide('one', body or '<h2>Hi</h2>', extra_attrs)])
        if assets is not None:
            text = text.replace('id="deckAssets">{}<', 'id="deckAssets">%s<' % (assets if isinstance(assets, str) else json.dumps(assets)))
        if blocks is not None:
            text = text.replace('id="deckBlocks">{}<', 'id="deckBlocks">%s<' % blocks)
        self.write(text)
        return text

    def assets_left(self, path):
        """The names in a file's ASSETS block."""
        return sorted(deckpy.Deck(path).assets())

    def export(self, kind='no-presenter'):
        """export: the copy's path."""
        copy = os.path.join(self.folder.name, 'copy.html')
        code, said = self.run_deck('export', self.path, '--kind', kind, '--out', copy)
        self.assertEqual(code, 0, said)
        return copy

    def test_1_replace_text_leaves_references_whole(self):
        self.deck('<p>Q&amp;A 10&nbsp;% &#169; &ampx</p><p>a map</p>')
        code, said = self.run_deck('replace-text', self.path, 'a', 'o', '--all')
        self.assertEqual(code, 0, said)
        self.assertIn('<p>Q&amp;A 10&nbsp;% &#169; &ampx</p><p>o mop</p>', self.read())
        code, said = self.run_deck('replace-text', self.path, 'amp', 'x')
        self.assertEqual(code, 1, said)
        for old, new, want in (('nbsp', 'space', None), ('169', '1', None), ('Q&A', 'FAQ', '<p>FAQ 10&nbsp;%'), ('x', 'y', '&ampy</p>'), (';', ',', None)):
            code, said = self.run_deck('replace-text', self.path, old, new, '--all')
            self.assertEqual(code, 0 if want else 1, '%s: %s' % (old, said))
            self.assertIn(want or '10&nbsp;% &#169;', self.read())

    def test_2_unreadable_blocks_keep_every_file(self):
        self.deck(assets={'img/master.png': PNG}, blocks='{"blocks": [')
        self.assertEqual(self.assets_left(self.export()), ['img/master.png'])
        code, said = self.run_deck('remove-asset', self.path, 'img/master.png')
        self.assertEqual(code, 1, said)
        self.assertEqual(self.assets_left(self.path), ['img/master.png'])
        self.assertNotIn('not used by any slide', self.run_deck('validate', self.path, '--all')[1])

    def test_2_unreadable_blocks_do_not_keep_a_private_recording(self):
        self.deck(assets={'img/master.png': PNG, 'audio/voice.webm': SOUND}, blocks='{"blocks": [')
        with open(self.path, encoding='utf-8') as file:
            text = file.read()
        kept = json.dumps([{'id': 'r1', 'asset': 'audio/voice.webm', 'at': 1, 'ms': 1000, 'size': 3, 'cues': []}])
        with open(self.path, 'w', encoding='utf-8', newline='') as file:
            file.write(text.replace('id="deck"', "id=\"deck\" data-rehearsal-audio='" + kept + "'", 1))
        for kind in ('no-presenter', 'view'):
            out = self.path + '.' + kind + '.html'
            code, said = self.run_deck('export', self.path, '--kind', kind, '--out', out)
            self.assertEqual(code, 0, said)
            self.assertNotIn('audio/voice.webm', self.assets_left(out), kind)

    def test_2_a_blocks_narration_is_used(self):
        master = ('<div data-narration="a/s.mp3" data-narration-captions="a/s.vtt"><i data-narration-nl="a/nl.mp3"></i></div>')
        assets = {'a/s.mp3': SOUND, 'a/s.vtt': 'data:text/vtt;base64,AAAA', 'a/nl.mp3': SOUND}
        self.deck(assets=assets, blocks=json.dumps({'blocks': [{'name': 'talk', 'html': master}]}))
        self.assertEqual(self.assets_left(self.export()), sorted(assets))
        code, said = self.run_deck('remove-asset', self.path, 'a/nl.mp3')
        self.assertEqual(code, 1, said)
        self.assertIn('block "talk"', said)

    def test_3_damaged_json_is_said_not_crashed_on(self):
        for bad in ('{"a": ', '[]', 'null', '123'):
            before = self.deck(assets=bad)
            code, said = self.run_deck('validate', self.path)
            self.assertEqual(code, 1, said)
            self.assertIn('assets block', said)
            self.assertEqual(self.run_deck('info', self.path)[0], 0)
            picture = os.path.join(self.folder.name, 'p.png')
            with open(picture, 'wb') as handle:
                handle.write(b'x')
            for args in (['assets'], ['block', 'assets'], ['extract-asset', 'a', picture + '.out'], ['add-asset', 'a', picture], ['remove-asset', 'a']):
                code, said = self.run_deck(args[0], self.path, *args[1:])
                self.assertEqual(code, 1, said)
                self.assertIn('assets block', said)
                self.assertEqual(self.read(), before, args)   # (a damaged block is never overwritten as if it were empty)
            self.export()

    def test_3_other_damaged_blocks(self):
        for bad in ('{', '[]'):
            text = page([slide('one')], deck_attrs=' data-languages="5"')
            text = text.replace('{"themes": {}}', bad).replace('id="deckAnimations">{}<', 'id="deckAnimations">%s<' % bad)
            self.write(text.replace('id="deckBlocks">{}<', 'id="deckBlocks">{"blocks": 5}<'))
            self.assertEqual(self.run_deck('info', self.path)[0], 0)
            self.assertEqual(self.run_deck('validate', self.path)[0], 1)
            for args in (['block', 'themes'], ['activate-theme', 'Dark'], ['set-theme-color', 'color-accent', '#112233']):
                code, said = self.run_deck(args[0], self.path, *args[1:])
                self.assertEqual(code, 1, said)
                self.assertIn('themes block', said)

    def test_5_json_blocks_never_hold_a_bare_less_than(self):
        theme = '{"active": "A", "themes": {"A": {"--color-accent": "#000000", "x": "\\u003c/script>"}, "B": {"x": "\\u003c/script>"}}}'
        assets = '{"\\u003c/script>.png": "%s", "font-x": "data:font/woff2;base64,AAAA"}' % PNG
        self.write(page([slide('one', '<img data-asset="&lt;/script>.png">')]).replace('{"themes": {}}', theme).replace('id="deckAssets">{}<', 'id="deckAssets">%s<' % assets))
        picture = os.path.join(self.folder.name, 'p.png')
        with open(picture, 'wb') as handle:
            handle.write(b'x')
        for args in (['set-theme-color', 'color-accent', '#112233'], ['activate-theme', 'B'], ['add-asset', 'y</script>.png', picture], ['remove-asset', 'y</script>.png']):
            code, said = self.run_deck(args[0], self.path, *args[1:])
            self.assertEqual(code, 0, said)
        self.assertEqual(deckpy.Deck(self.path).block_json('themes')['themes']['A']['x'], '</script>')
        self.assertIn('</script>.png', self.assets_left(self.export()))   # (export rewrites the block: font-x stays, the used one too)
        code, said = self.run_deck('set-block', self.path, 'animations', '--text', '{"a": "\\u003c/script>"}')
        self.assertEqual(code, 0, said)
        self.assertEqual(deckpy.Deck(self.path).block_json('animations'), {'a': '</script>'})

    def test_5_export_that_drops_a_file_escapes_the_rest(self):
        self.deck('<img data-asset="&lt;/script>.png">', assets='{"\\u003c/script>.png": "%s", "gone.png": "%s"}' % (PNG, PNG))
        self.assertEqual(self.assets_left(self.export()), ['</script>.png'])

    def test_7_translations_of_the_wrong_shape(self):
        before = self.deck()
        given = os.path.join(self.folder.name, 'nl.json')
        for bad in ('null', '123', 'true', '"hello"', '{"one#1": {"nl": "x"}}', '{'):
            with open(given, 'w', encoding='utf-8') as handle:
                handle.write(bad)
            code, said = self.run_deck('set-translations', self.path, 'nl', '--file', given)
            self.assertEqual(code, 1, '%s: %s' % (bad, said))
            self.assertIn('nl.json', said)
            self.assertEqual(self.read(), before)


@unittest.skipUnless(shutil.which('node'), 'node is not installed')
class Round323ThemeCheck(DeckFile):
    """Finding 4: theme_check.mjs against a browser stand-in."""

    def theme_check(self, done):
        """Run theme_check.mjs; (exit code, output)."""
        script = os.path.join(self.folder.name, 'theme_check.mjs')
        shutil.copy(os.path.join(SCRIPTS, 'theme_check.mjs'), script)
        with open(os.path.join(self.folder.name, 'browser.mjs'), 'w', encoding='utf-8') as handle:
            handle.write(FAKE_BROWSER)
        run = subprocess.run(['node', script, self.path], check=False, capture_output=True, text=True, encoding='utf-8', timeout=60, env=dict(os.environ, DONE=done))
        return run.returncode, run.stdout + run.stderr

    def test_4_an_unfinished_check_is_not_a_pass(self):
        code, said = self.theme_check('0')
        self.assertEqual(code, 2, said)
        self.assertNotIn('no problems', said)
        self.assertIn('Light: NOT CHECKED', said)

    def test_a_theme_that_is_not_there_is_not_a_pass(self):
        with unittest.mock.patch.dict(os.environ, THEME='Light,Nope'):
            code, said = self.theme_check('1')
        self.assertEqual(code, 2, said)
        self.assertIn('No theme "Nope". Themes: Light', said)

    def test_4_a_finished_check_passes(self):
        code, said = self.theme_check('1')
        self.assertEqual(code, 0, said)
        self.assertIn('Light: no problems', said)


class Round323Damaged(DeckFile):
    """From the long review: a damaged theme or file gives a message, not a traceback."""

    def said(self, *arguments):
        """What deck.py says on standard error or as its exit message; it must stop by itself."""
        run = subprocess.run([sys.executable, os.path.join(SCRIPTS, 'deck.py')] + list(arguments), check=False, capture_output=True, text=True, encoding='utf-8', timeout=60, env=dict(os.environ, PYTHONIOENCODING='utf-8'))
        self.assertNotIn('Traceback', run.stderr)
        return run.stdout + run.stderr

    def test_a_damaged_theme(self):
        text = page([slide('one', '<h2>Hi</h2>')])
        self.write(re.sub(r'(id="deckThemes">)[^<]*<', r'\1{"active": "Dark", "themes": {"Dark": null}}<', text))
        before = self.read()
        self.assertIn('damaged', self.said('set-theme-color', self.path, '--color-accent', '#112233'))
        self.assertIn('damaged', self.said('activate-theme', self.path, 'Dark'))
        self.assertEqual(self.read(), before)

    def test_a_damaged_file_is_not_written(self):
        text = page([slide('one', '<h2>Hi</h2>')])
        out = os.path.join(self.folder.name, 'out.png')
        for value in ('123', '"not-a-data-url"', '"data:image/png;base64,a"', '"data:image/png;base64,"', '"data:image/png;base64,%%%%"'):
            self.write(text.replace('id="deckAssets">{}<', 'id="deckAssets">{"img/a.png": %s}<' % value))
            self.assertIn('damaged', self.said('extract-asset', self.path, 'img/a.png', out))
            self.assertFalse(os.path.exists(out))

    def test_a_damaged_assets_block_blames_no_recording(self):
        text = page([slide('one', '<h2>Hi</h2>')]).replace('id="deckAssets">{}<', 'id="deckAssets">{broken<')
        text = re.sub(r'(<div[^>]*id="deck")', r"""\1 data-rehearsal-audio='[{"id": "r1", "asset": "audio/r1.webm"}]'""", text)
        self.write(text)
        self.assertNotIn('is not a sound', self.said('validate', self.path))

    def test_set_translations_without_a_list_says_how(self):
        self.write(page([slide('one', '<h2>Hi</h2>')]))
        self.assertIn('--file', self.said('set-translations', self.path, 'nl'))

    def test_assets_does_not_call_a_file_unused_when_the_blocks_cannot_be_read(self):
        text = page([slide('one', '<h2>Hi</h2>')]).replace('id="deckAssets">{}<', 'id="deckAssets">{"img/a.png": "data:image/png;base64,AAAA"}<')
        self.write(text)
        self.assertIn('NOT USED', self.said('assets', self.path))
        self.write(text.replace('id="deckBlocks">{}<', 'id="deckBlocks">{broken<'))
        said = self.said('assets', self.path)
        self.assertNotIn('NOT USED', said)
        self.assertIn('cannot be read', said)

    def test_a_key_name_stays_in_its_sentence(self):
        self.write(page([slide('one', '<p>Press <kbd>E</kbd> to edit</p>')]))
        self.assertIn('Press <kbd>E</kbd> to edit', self.said('translations', self.path, 'nl'))


if __name__ == '__main__':
    unittest.main()
