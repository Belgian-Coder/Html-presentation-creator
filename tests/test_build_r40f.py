"""Round 40, full review: build.py --extract keeps real edits (code, checked translations, slides with their class anywhere)."""
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build  # noqa: E402


class Extract(unittest.TestCase):
    def test_empty_values_in_code_stay(self):
        self.assertNotEqual(build.canon('let label;'), build.canon('let label="";', False))
        self.assertNotEqual(build.canon('<script>a = b ="";</script>'), build.canon('<script>a = b;</script>'))
        self.assertEqual(build.canon('<p hidden="">x</p>'), build.canon('<p hidden>x</p>'))

    def test_a_checked_translation_is_extracted(self):
        old = '<p data-trans-state="nl:aaa">x</p>'
        self.assertFalse(build.keeps_marks(old, '<p data-trans-state="nl:bbb">x</p>'))
        self.assertTrue(build.keeps_marks(old, '<p data-trans-state="nl:aaa fr:ccc">x</p>'))

    def test_a_slide_with_scene_as_a_second_class_starts_a_slide(self):
        self.assertTrue(re.match(build.SCENE, '<section class="hero scene" data-name="two">'))
        self.assertFalse(re.match(build.SCENE, '<section class="heroscene" data-name="two">'))


if __name__ == '__main__':
    unittest.main()
