"""Unit tests of the AI skill packed into src/data/ai-skill.html (build.py skill_files, skill_part, --check, --extract) (python -m unittest discover -s tests -p "test_*.py")."""
import io
import os
import shutil
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build  # noqa: E402


def folder_files(root):
    """Every file of the skill folder as {path with /: text}, evals/ and __pycache__/ left out (read here without build.py)."""
    found = {}
    for folder, subfolders, names in os.walk(root):
        subfolders[:] = [name for name in subfolders if name not in ('evals', '__pycache__')]
        for name in names:
            if name.endswith(('.pyc', '.bak')):
                continue
            path = os.path.join(folder, name)
            with open(path, 'rb') as handle:
                found[os.path.relpath(path, root).replace(os.sep, '/')] = handle.read().decode('utf-8').replace('\r\n', '\n')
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
        with redirect_stdout(io.StringIO()) as out:
            build.extract(build.OUTPUT, [])
        with open(part, 'rb') as handle:
            self.assertEqual(handle.read(), before)
        self.assertNotIn('ai-skill', out.getvalue())


if __name__ == '__main__':
    unittest.main()
