"""Unit tests of the AI skill packed into src/data/ai-skill.html (build.py skill_files, skill_part, --check, --extract) (python -m unittest discover -s tests -p "test_*.py")."""
import io
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build


def folder_files(root):
    """The skill's files that git tracks as {path with /: text}, evals/ and __pycache__/ left out (read here without build.py)."""
    listed = subprocess.run(['git', 'ls-files', '-z', '--', '.'], cwd=root, capture_output=True, check=True, stdin=subprocess.DEVNULL, timeout=60).stdout.decode('utf-8').split('\0')
    found = {}
    for path in listed:
        if not path or path.split('/')[0] == 'evals' or '__pycache__' in path:
            continue
        with open(os.path.join(root, path), 'rb') as handle:
            found[path] = handle.read().decode('utf-8').replace('\r\n', '\n')
    return found


class PackedSkill(unittest.TestCase):
    """The part and the built file hold the skill folder as it is."""

    def test_part_matches_the_skill_folder(self):
        with open(os.path.join(build.SRC, build.SKILL_PART), encoding='utf-8') as handle:
            pack = build.packed_skill(handle.read())
        self.assertEqual(pack['name'], 'animated-presentation')
        self.assertEqual(dict(pack['files']), folder_files(build.SKILL_DIR))
        paths = [path for path, text in pack['files']]
        self.assertIn('SKILL.md', paths)
        self.assertIn('scripts/deck.py', paths)
        self.assertFalse([path for path in paths if path.startswith('evals/') or '__pycache__' in path])

    def test_part_is_base85_and_an_older_base64_part_still_reads(self):
        """Round 251 L7: the part is gzip in base85 (build.py's alphabet, no "<"), smaller than base64; a base64 part reads the same but is not current (the build writes it again)."""
        part = build.skill_part()
        self.assertIn('<script type="application/x-gzip-base85" id="deckAiSkill">', part)
        body = re.search(r'id="deckAiSkill">([^<]*)</script>', part).group(1)
        self.assertTrue(all(len(line) <= 120 for line in body.split('\n')))
        files = build.skill_files()
        old = '<script type="application/x-gzip-base64" id="deckAiSkill">\n%s\n</script>' % build.pack_text(json.dumps(files, ensure_ascii=False, separators=(',', ':')))
        self.assertLess(len(part), len(old))
        self.assertEqual(build.packed_skill(old, kind=True), (files, build.PACKED_TYPE))
        self.assertEqual(build.packed_skill(part, kind=True), (files, build.PACK_TYPE))
        self.assertEqual(build.packed_skill('<p>no skill</p>', kind=True), (None, None))
        src = tempfile.mkdtemp(prefix='skill-old-')
        saved = build.SRC
        try:
            os.makedirs(os.path.join(src, 'data'))
            with open(os.path.join(src, build.SKILL_PART), 'w', encoding='utf-8', newline='\n') as handle:
                handle.write(build.SKILL_HEAD + old + '\n')
            build.SRC = src
            self.assertFalse(build.skill_part_current(), 'a base64 part is made again in base85')
            self.assertTrue(build.refresh_skill_part())
            self.assertTrue(build.skill_part_current())
        finally:
            build.SRC = saved
            shutil.rmtree(src, ignore_errors=True)

    def test_packing_is_stable(self):
        self.assertEqual(build.skill_part(), build.skill_part())

    def test_built_file_holds_it_inside_the_editor_marks(self):
        with open(build.OUTPUT, encoding='utf-8') as handle:
            html = handle.read()
        at = html.index('id="deckAiSkill"')
        self.assertGreater(at, html.rindex('EDITOR-ONLY-START', 0, at))
        self.assertGreater(html.index('EDITOR-ONLY-END', at), at)
        self.assertLess(html.rfind('EDITOR-ONLY-END', 0, at), html.rindex('EDITOR-ONLY-START', 0, at))
        self.assertEqual(build.packed_skill(html), build.skill_files())


class CheckAndExtract(unittest.TestCase):
    """--check fails when the skill changed and the part was not made again; --extract leaves the part alone."""

    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix='skill-')
        self.saved = (build.SKILL_DIR, build.SRC)

    def tearDown(self):
        build.SKILL_DIR, build.SRC = self.saved
        shutil.rmtree(self.dir, ignore_errors=True)

    def test_check_fails_after_a_skill_change(self):
        skill = os.path.join(self.dir, 'animated-presentation')
        shutil.copytree(self.saved[0], skill, ignore=shutil.ignore_patterns('evals', '__pycache__'))
        build.SKILL_DIR = skill
        self.assertTrue(build.skill_part_current())
        with open(os.path.join(skill, 'SKILL.md'), 'a', encoding='utf-8', newline='\n') as handle:
            handle.write('\nOne more line.\n')
        self.assertFalse(build.skill_part_current())
        with redirect_stdout(io.StringIO()) as out:
            self.assertEqual(build.main(['--check']), 1)
        self.assertIn('ai-skill.html', out.getvalue())

    def test_a_copy_of_src_without_the_skill_keeps_its_part(self):
        build.SKILL_DIR = os.path.join(self.dir, 'missing')
        self.assertTrue(build.skill_part_current())

    def test_extract_leaves_the_part_alone(self):
        src = os.path.join(self.dir, 'src')
        shutil.copytree(self.saved[1], src)
        build.SRC = src
        part = os.path.join(src, build.SKILL_PART)
        with open(part, 'rb') as handle:
            before = handle.read()
        page = os.path.join(self.dir, 'Presentation.html')   # (a copy: extract of the built file itself writes it, and other checks read the real one at the same time)
        shutil.copy(build.OUTPUT, page)
        with mock.patch.object(build, 'OUTPUT', page), redirect_stdout(io.StringIO()) as out:
            build.extract(page, [])
        with open(part, 'rb') as handle:
            self.assertEqual(handle.read(), before)
        self.assertNotIn('ai-skill', out.getvalue())



class SkillFiles(unittest.TestCase):
    """skill_files takes what git tracks (no stray or untracked file), walks the folder only without git, and names a file that is not UTF-8."""

    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix='skill-git-')
        self.saved = build.SKILL_DIR
        build.SKILL_DIR = os.path.join(self.dir, 'animated-presentation')
        for path, data in (('SKILL.md', b'---\nname: x\n---\n'), ('scripts/deck.py', b'print(1)\r\n'), ('evals/case/prompt.md', b'eval'), ('scripts/__pycache__/deck.pyc', b'\x00\xff')):
            os.makedirs(os.path.dirname(os.path.join(build.SKILL_DIR, path)), exist_ok=True)
            with open(os.path.join(build.SKILL_DIR, path), 'wb') as handle:
                handle.write(data)

    def tearDown(self):
        build.SKILL_DIR = self.saved
        shutil.rmtree(self.dir, ignore_errors=True)

    def git(self, *args):
        subprocess.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', *args], cwd=self.dir, check=True, capture_output=True, stdin=subprocess.DEVNULL, timeout=60)

    def test_without_git_the_folder_is_walked(self):
        self.assertEqual(build.skill_files()['files'], [['SKILL.md', '---\nname: x\n---\n'], ['scripts/deck.py', 'print(1)\n']])

    def test_with_git_only_tracked_files(self):
        self.git('init', '-q')
        self.git('add', '-A')
        with open(os.path.join(build.SKILL_DIR, '.DS_Store'), 'wb') as handle:
            handle.write(b'\x00\x00\x00\x01Bud1\xff')   # (untracked and not text: left out, no crash)
        with open(os.path.join(build.SKILL_DIR, 'notes.md'), 'w') as handle:
            handle.write('untracked')
        self.assertEqual([path for path, text in build.skill_files()['files']], ['SKILL.md', 'scripts/deck.py'])

    def test_a_file_that_is_not_utf8_is_named(self):
        with open(os.path.join(build.SKILL_DIR, 'scripts', 'logo.bin'), 'wb') as handle:
            handle.write(b'\x89PNG\xff\xfe')
        with self.assertRaises(SystemExit) as stop:
            build.skill_files()
        self.assertIn('scripts/logo.bin', str(stop.exception))


class PluginLayout(unittest.TestCase):
    """The plugin root .claude/ holds only the two manifests and the skill; the manifests and the marketplace agree."""

    def test_only_the_plugin_is_committed_under_claude(self):
        listed = subprocess.run(['git', 'ls-files', '-z', '.claude'], cwd=build.ROOT, capture_output=True, check=True, stdin=subprocess.DEVNULL, timeout=60).stdout.decode('utf-8').split('\0')
        allowed = re.compile(r'^\.claude/(plugin\.json|\.claude-plugin/plugin\.json|skills/animated-presentation/.+)$')
        self.assertTrue([path for path in listed if path])
        self.assertEqual([path for path in listed if path and not allowed.match(path)], [])

    def test_manifests_agree(self):
        read = lambda path: json.loads(pathlib.Path(build.ROOT, path).read_text(encoding='utf-8'))
        codex, claude, market = read('.claude/plugin.json'), read('.claude/.claude-plugin/plugin.json'), read('.claude-plugin/marketplace.json')
        entry = market['plugins'][0]
        self.assertEqual(len(market['plugins']), 1)
        for key in ('name', 'description', 'version'):
            self.assertEqual(codex.get(key), claude.get(key), key)
        self.assertEqual((entry['name'], entry['description'], entry.get('version')), (claude['name'], claude['description'], claude.get('version')))
        self.assertEqual(entry['source'], './.claude')
        self.assertEqual(codex['skills'], './skills/')
        self.assertFalse(market['name'].startswith(('claude-', 'anthropic-')))

if __name__ == '__main__':
    unittest.main()
