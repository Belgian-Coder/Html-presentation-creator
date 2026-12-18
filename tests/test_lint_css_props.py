"""Unit tests of tools/lint_css_props.py: a mistyped property name is found, real, custom and prefixed ones pass."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tools'))
import lint_css_props as lint  # noqa: E402


class CssNames(unittest.TestCase):
    """css_declaration_names and known."""

    def test_typo_is_unknown(self):
        names = lint.css_declaration_names('.a { bbottom: 6px; color: red; }')
        self.assertEqual([n for n, _ in names if not lint.known(n)], ['bbottom'])

    def test_custom_prefixed_and_selectors_pass(self):
        names = lint.css_declaration_names('a:hover, .b:has(.c) { --x: 1; -webkit-mask: none; margin: 0 }\n@media (min-width: 5px) { .d { top: 0 } }')
        self.assertEqual([n for n, _ in names if not lint.known(n)], [])

    def test_line_numbers(self):
        self.assertEqual(lint.css_declaration_names('.a {\n  bbottom: 1px;\n}'), [('bbottom', 2)])


class ScriptNames(unittest.TestCase):
    """js_style_names: style text in a script."""

    def test_css_text_typo(self):
        found = lint.js_style_names("el.style.cssText = 'position: fixed; bbottom: 4px;';")
        self.assertIn(('bbottom', 1), found)

    def test_style_assignment_and_set_property(self):
        found = lint.js_style_names("el.style.marginInline = '1px'; el.style.setProperty('z-index', 1);")
        self.assertIn(('margin-inline', 1), found)
        self.assertIn(('z-index', 1), found)

    def test_plain_strings_are_left_alone(self):
        self.assertEqual(lint.js_style_names("const note = 'Title: Intro'; font.style.textContent = 'x';"), [])


if __name__ == '__main__':
    unittest.main()
