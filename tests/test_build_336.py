"""Round 336: build.py never writes over work: a file the editor saved, an extract that would lose slides, a failed write."""
import io
import os
import shutil
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build

DECK = '<div class="deck" id="deck" data-sample-deck>'
SAVED_DECK = DECK.replace(' data-sample-deck', ' data-saved-at="2026-01-01"')


def section(name, order=False):
    attributes = 'data-name="%s" class="scene"' % name if order else 'class="scene" data-name="%s"' % name
    return '  <section %s>\n    <p>%s</p>\n  </section>\n' % (attributes, name)


class Extract336(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.folder, True)
        self.src = os.path.join(self.folder, 'src')
        self.output = os.path.join(self.folder, 'Presentation.html')
        head = '<!doctype html><html>\n<head><!-- head -->\n%s\n' % DECK
        for path, text in (('manifest.txt', 'head.html\n@slides\nend.html\n'), ('head.html', head), ('end.html', '</div><!-- end of the stage -->\n</html>\n'),
                           ('slides/order.txt', 'one.html\ntwo.html\n'), ('slides/one.html', section('one')), ('slides/two.html', section('two'))):
            build.write(os.path.join(self.src, path), text.encode('utf-8'))
        for name, value in (('SRC', self.src), ('OUTPUT', self.output)):
            patch = mock.patch.object(build, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def saved(self, sections, path=None, deck=SAVED_DECK):
        path = path or os.path.join(self.folder, 'saved.html')
        if 'data-built-from' not in deck:
            deck = deck.replace('>', ' data-built-from="%s">' % build.source_stamp())
        with open(path, 'w', encoding='utf-8', newline='\n') as handle:
            handle.write('<!doctype html><html>\n<head><!-- head -->\n%s\n%s</div><!-- end of the stage -->\n</html>\n' % (deck, ''.join(sections)))
        return path

    def extract(self, path, prefixes=()):
        with redirect_stdout(io.StringIO()):
            build.extract(path, list(prefixes))

    def slide(self, name):
        with open(os.path.join(self.src, 'slides', name), encoding='utf-8') as handle:
            return handle.read()

    def test_the_order_alone_never_takes_slides_in_or_out(self):
        with self.assertRaises(SystemExit):
            self.extract(self.saved([section('one'), section('three')]), ['slides/order.txt'])
        self.assertTrue(os.path.isfile(os.path.join(self.src, 'slides', 'two.html')))
        self.extract(self.saved([section('two'), section('one')]), ['slides/order.txt'])
        self.assertEqual(self.slide('order.txt'), 'two.html\none.html\n')

    def test_an_older_save_never_writes_over_newer_source(self):
        deck = DECK.replace(' data-sample-deck', ' data-built-from="%s"' % build.source_stamp())
        newer = section('one').replace('<p>one', '<p>newer')
        build.write(os.path.join(self.src, 'slides', 'one.html'), newer.encode('utf-8'))
        saved = self.saved([section('one'), section('two').replace('<p>two', '<p>edited')], deck=deck)
        with self.assertRaises(SystemExit) as stopped:
            self.extract(saved)
        self.assertIn('slides/one.html', str(stopped.exception))
        self.assertNotIn('slides/two.html', str(stopped.exception))
        self.assertEqual(self.slide('two.html'), section('two'))
        self.extract(saved, ['slides/two.html'])
        self.assertIn('edited', self.slide('two.html'))
        self.assertIn('newer', self.slide('one.html'))
        with redirect_stdout(io.StringIO()):
            build.extract(saved, [], force=True)
        self.assertNotIn('newer', self.slide('one.html'))

    def test_a_file_without_a_stamp_writes_over_nothing(self):
        saved = self.saved([section('one').replace('<p>one', '<p>changed'), section('two')], deck='<div class="deck" id="deck" data-built-from="">')
        with self.assertRaises(SystemExit) as stopped:
            self.extract(saved)
        self.assertIn('does not say which source', str(stopped.exception))
        self.assertEqual(self.slide('one.html'), section('one'))

    def test_a_file_saved_by_the_editor_is_recognised(self):
        fresh = DECK
        self.assertTrue(build.saved_by_editor(DECK.replace('>', ' data-saved-at="x">'), fresh))
        self.assertTrue(build.saved_by_editor('<div class="deck" id="deck">', fresh))
        self.assertFalse(build.saved_by_editor(DECK, fresh))

    def test_a_build_does_not_write_over_a_saved_file(self):
        build.write(self.output, b'<div class="deck" id="deck" data-saved-at="x">')
        with mock.patch.object(build, 'refresh_skill_part', return_value=False), mock.patch.object(build, 'build', return_value=DECK.encode()), \
                mock.patch.object(build, 'write_index'), mock.patch.object(build, 'part_info'), redirect_stdout(io.StringIO()):
            self.assertEqual(build.main([]), 1)
            self.assertIn(b'data-saved-at', build.read(self.output))
            self.assertEqual(build.main(['--force']), 0)
        self.assertEqual(build.read(self.output), DECK.encode())

    def test_extracting_the_built_file_itself_lets_the_next_build_write_it(self):
        self.extract(self.saved([section('one'), section('two')], self.output))
        self.assertFalse(build.saved_by_editor(build.read(self.output).decode('utf-8'), DECK))

    def test_two_slides_with_one_name_write_nothing(self):
        with self.assertRaises(SystemExit):
            self.extract(self.saved([section('one').replace('<p>one', '<p>changed'), section('one')]))
        self.assertEqual(self.slide('one.html'), section('one'))

    def test_attributes_in_another_order_still_split_the_slides(self):
        self.extract(self.saved([section('one'), section('two', order=True)]))
        self.assertEqual(self.slide('two.html'), section('two', order=True))
        self.assertEqual(self.slide('one.html'), section('one'))

    def test_a_prefix_that_matches_nothing_stops(self):
        with self.assertRaises(SystemExit):
            self.extract(self.saved([section('one'), section('two')]), ['slides/numbers'])

    def test_one_slide_by_its_path(self):
        self.extract(self.saved([section('one').replace('<p>one', '<p>changed'), section('two')]), ['src/slides/one.html'])
        self.assertIn('changed', self.slide('one.html'))

    def test_an_approved_translation_is_kept(self):
        build.write(os.path.join(self.src, 'slides', 'one.html'), section('one').replace('<p>', '<p data-trans-state="nl:a:mt">').encode())
        self.extract(self.saved([section('one').replace('<p>', '<p data-trans-state="nl:a">'), section('two')]))
        self.assertIn('data-trans-state="nl:a"', self.slide('one.html'))


class Build336(unittest.TestCase):
    def test_a_failed_write_keeps_the_old_file(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, 'a.txt')
            build.write(path, b'old')
            with mock.patch('os.replace', side_effect=OSError('disk full')), mock.patch('time.sleep'), self.assertRaises(OSError):
                build.write(path, b'new')
            self.assertEqual(build.read(path), b'old')
            self.assertEqual(os.listdir(folder), ['a.txt'])

    def test_a_failed_git_listing_in_a_checkout_stops(self):
        with mock.patch('subprocess.run', side_effect=OSError('no git')), self.assertRaises(SystemExit):
            build.skill_paths()

    def test_the_start_up_script_is_compared_too(self):
        built = '<script data-deck-unpack="">a()</script>'
        with mock.patch.object(build, 'skill_part_current', return_value=True), mock.patch.object(build, 'build', return_value=built.encode()), \
                mock.patch.object(build, 'read', return_value=built.replace('a()', 'b()').encode()), mock.patch.object(build, 'unpack_page', return_value='same'), redirect_stdout(io.StringIO()):
            self.assertEqual(build.main(['--check']), 1)

    def test_only_a_build_that_wrote_the_file_ends_with_the_analyzers(self):
        done = build.subprocess.CompletedProcess
        head, missing, ok, red = done([], 0, 'c0ffee\n'), done([], 1, ''), done([], 0, ''), done([], 1, '')
        rows = (('plain build without origin/main', [], 0, [head, missing, ok, ok, ok], 0),
                ('plain build, red', [], 0, [head, head, red], 1), ('forced build, red', ['--force'], 0, [head, head, red], 1),
                ('refused build', [], 1, [], 1), ('--check', ['--check'], 0, [], 0))
        for name, args, built, replies, status in rows:
            with self.subTest(name), mock.patch.object(build, 'main', return_value=built), mock.patch('os.path.exists', return_value=True), \
                    mock.patch.object(build.subprocess, 'run', side_effect=replies) as run:
                self.assertEqual(build.run_cli(args), status)
                self.assertEqual(run.call_count, len(replies))

    def test_a_build_of_a_source_archive_ends_without_the_analyzers(self):
        with mock.patch.object(build, 'main', return_value=0), mock.patch.object(build, 'in_checkout', return_value=False), \
                mock.patch.object(build.subprocess, 'run') as run:
            self.assertEqual(build.run_cli([]), 0)
            run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
