"""Every script runs on Windows, macOS and Linux: a shell or Windows-only script needs a Python twin.

docs/scripts.md lists the scripts and where each one ran."""
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ONE_SYSTEM = ('.sh', '.bash', '.ps1', '.psm1', '.cmd', '.bat')
SKIPPED = {'.git', '.wt', '.work', 'node_modules', 'eng'}   # (eng/ holds copies of shared tools)
OTHER_TWIN = {'scripts/quick_check.cmd': 'test.py'}


def without_twin(files):
    """The one-system scripts in `files` (paths with /) with no Python script that does the same."""
    have = set(files)
    missing = []
    for path in sorted(have):
        stem, ending = os.path.splitext(path)
        if ending.lower() not in ONE_SYSTEM:
            continue
        folder, name = os.path.split(stem)
        twin = OTHER_TWIN.get(path, '/'.join(part for part in (folder, name.replace('-', '_') + '.py') if part))
        if twin not in have:
            missing.append(path)
    return missing


def project_files():
    for folder, folders, names in os.walk(ROOT):
        folders[:] = [name for name in folders if name not in SKIPPED]
        for name in names:
            yield os.path.relpath(os.path.join(folder, name), ROOT).replace(os.sep, '/')


class ScriptsArePortable(unittest.TestCase):
    def test_every_one_system_script_has_a_python_twin(self):
        self.assertEqual(without_twin(project_files()), [], 'write it in Python 3.12 (standard library only)')

    def test_a_new_shell_or_windows_script_is_found(self):
        files = ['a/go.sh', 'b.ps1', 'c/x-y.cmd', 'c/x_y.py']
        self.assertEqual(without_twin(files), ['a/go.sh', 'b.ps1'])


if __name__ == '__main__':
    unittest.main()
