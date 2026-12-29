"""Fails when a CSS declaration uses a property name that is not a known CSS property (a typo such as `bbottom: 6px`).

Checks every declaration in src/css/*.css and the style text in src/js and src/shell (cssText, style="...", <style> text,
setProperty and `.style.name =` assignments). Custom properties (--x) and vendor prefixes (-webkit-, -moz-, -ms-, -o-) pass.
A name that is missing from KNOWN but is real: add it to the list below. Run: python tools/lint_css_props.py
"""
import glob
import os
import pathlib
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

KNOWN = set('''
accent-color align-content align-items align-self all anchor-name animation animation-composition animation-delay animation-direction
animation-duration animation-fill-mode animation-iteration-count animation-name animation-play-state animation-range animation-range-end
animation-range-start animation-timeline animation-timing-function appearance aspect-ratio backdrop-filter backface-visibility background
background-attachment background-blend-mode background-clip background-color background-image background-origin background-position
background-position-x background-position-y background-repeat background-size block-size border border-block border-block-color
border-block-end border-block-end-color border-block-end-style border-block-end-width border-block-start border-block-start-color
border-block-start-style border-block-start-width border-block-style border-block-width border-bottom border-bottom-color
border-bottom-left-radius border-bottom-right-radius border-bottom-style border-bottom-width border-collapse border-color
border-end-end-radius border-end-start-radius border-image border-image-outset border-image-repeat border-image-slice border-image-source
border-image-width border-inline border-inline-color border-inline-end border-inline-end-color border-inline-end-style
border-inline-end-width border-inline-start border-inline-start-color border-inline-start-style border-inline-start-width
border-inline-style border-inline-width border-left border-left-color border-left-style border-left-width border-radius border-right
border-right-color border-right-style border-right-width border-spacing border-start-end-radius border-start-start-radius border-style
border-top border-top-color border-top-left-radius border-top-right-radius border-top-style border-top-width border-width bottom
box-decoration-break box-shadow box-sizing break-after break-before break-inside caption-side caret-color clear clip clip-path clip-rule
color color-interpolation color-interpolation-filters color-scheme column-count column-fill column-gap column-rule column-rule-color
column-rule-style column-rule-width column-span column-width columns contain contain-intrinsic-block-size contain-intrinsic-height
contain-intrinsic-inline-size contain-intrinsic-size contain-intrinsic-width container container-name container-type content
content-visibility counter-increment counter-reset counter-set cursor cx cy d direction display dominant-baseline empty-cells fill
fill-opacity fill-rule filter flex flex-basis flex-direction flex-flow flex-grow flex-shrink flex-wrap float flood-color flood-opacity
font font-family font-feature-settings font-kerning font-language-override font-optical-sizing font-palette font-size font-size-adjust
font-stretch font-style font-synthesis font-variant font-variant-alternates font-variant-caps font-variant-east-asian
font-variant-emoji font-variant-ligatures font-variant-numeric font-variant-position font-variation-settings font-weight forced-color-adjust
gap grid grid-area grid-auto-columns grid-auto-flow grid-auto-rows grid-column grid-column-end grid-column-gap grid-column-start grid-gap
grid-row grid-row-end grid-row-gap grid-row-start grid-template grid-template-areas grid-template-columns grid-template-rows
hanging-punctuation height hyphenate-character hyphenate-limit-chars hyphens image-orientation image-rendering inherits initial-letter
initial-value inline-size inset inset-block inset-block-end inset-block-start inset-inline inset-inline-end inset-inline-start isolation
justify-content justify-items justify-self left letter-spacing lighting-color line-break line-clamp line-height list-style
list-style-image list-style-position list-style-type margin margin-block margin-block-end margin-block-start margin-bottom margin-inline
margin-inline-end margin-inline-start margin-left margin-right margin-top marker marker-end marker-mid marker-start mask mask-clip
mask-composite mask-image mask-mode mask-origin mask-position mask-repeat mask-size mask-type max-block-size max-height max-inline-size
max-width min-block-size min-height min-inline-size min-width mix-blend-mode object-fit object-position object-view-box offset
offset-anchor offset-distance offset-path offset-position offset-rotate opacity order orphans outline outline-color outline-offset
outline-style outline-width overflow overflow-anchor overflow-block overflow-clip-margin overflow-inline overflow-wrap overflow-x
overflow-y overlay overscroll-behavior overscroll-behavior-block overscroll-behavior-inline overscroll-behavior-x overscroll-behavior-y
padding padding-block padding-block-end padding-block-start padding-bottom padding-inline padding-inline-end padding-inline-start
padding-left padding-right padding-top page page-break-after page-break-before page-break-inside paint-order perspective perspective-origin
place-content place-items place-self pointer-events position position-anchor position-area print-color-adjust quotes r resize right
rotate row-gap ruby-position rx ry scale scroll-behavior scroll-margin scroll-margin-block scroll-margin-block-end
scroll-margin-block-start scroll-margin-bottom scroll-margin-inline scroll-margin-inline-end scroll-margin-inline-start scroll-margin-left
scroll-margin-right scroll-margin-top scroll-padding scroll-padding-block scroll-padding-block-end scroll-padding-block-start
scroll-padding-bottom scroll-padding-inline scroll-padding-inline-end scroll-padding-inline-start scroll-padding-left scroll-padding-right
scroll-padding-top scroll-snap-align scroll-snap-stop scroll-snap-type scroll-timeline scroll-timeline-axis scroll-timeline-name
scrollbar-color scrollbar-gutter scrollbar-width shape-image-threshold shape-margin shape-outside shape-rendering size src stop-color
stop-opacity stroke stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width
syntax tab-size table-layout text-align text-align-last text-anchor text-combine-upright text-decoration text-decoration-color
text-decoration-line text-decoration-skip-ink text-decoration-style text-decoration-thickness text-emphasis text-emphasis-color
text-emphasis-position text-emphasis-style text-indent text-justify text-orientation text-overflow text-rendering text-shadow
text-size-adjust text-transform text-underline-offset text-underline-position text-wrap text-wrap-mode text-wrap-style top touch-action
transform transform-box transform-origin transform-style transition transition-behavior transition-delay transition-duration
transition-property transition-timing-function translate unicode-bidi unicode-range user-select vector-effect vertical-align
view-timeline view-timeline-axis view-timeline-name view-transition-name visibility white-space white-space-collapse widows width
will-change word-break word-spacing word-wrap writing-mode x y z-index zoom
field-sizing interpolate-size anchor-scope position-try position-try-fallbacks position-visibility reading-flow
'''.split())

PREFIXES = ('-webkit-', '-moz-', '-ms-', '-o-')
NAME = re.compile(r'^[a-z][a-z-]*$')
JS_DECLARATIONS = re.compile(r'(?:^|[;{\s])([a-z][a-z-]*)\s*:\s*[^;{}:]+?(?=;|\}|$)')


def known(name):
    """True for a known property, a custom property or a vendor-prefixed one."""
    return name in KNOWN or name.startswith('--') or name.startswith(PREFIXES)


def css_declaration_names(text):
    """[(name, line number)] of the declarations in CSS text (comments dropped; a chunk that ends in `{` is a selector or at-rule head)."""
    text = re.sub(r'/\*.*?\*/', lambda m: re.sub(r'[^\n]', ' ', m.group(0)), text, flags=re.S)
    names, start, parens, quote, escaped = [], 0, 0, '', False
    for i, ch in enumerate(text):
        if quote:
            if escaped:
                escaped = False
            elif ch == '\\':
                escaped = True
            elif ch == quote:
                quote = ''
            continue
        if ch in '"\'':
            quote = ch
        elif ch == '(':
            parens += 1
        elif ch == ')':
            parens -= 1
        elif parens <= 0 and ch in ';{}':
            chunk = text[start:i]
            first = start + len(chunk) - len(chunk.lstrip())
            start = i + 1
            head = chunk.strip()
            if ch == '{' or ':' not in head or head.startswith('@'):
                continue
            name = head.split(':', 1)[0].strip()
            if NAME.match(name) or name.startswith('-'):
                names.append((name, text.count('\n', 0, first) + 1))
    return names


def js_style_names(text):
    """[(name, line number)] of the CSS names in the style text of a script part: cssText, style="...", <style> text, setProperty and .style.x ="""
    found = []
    for number, line in enumerate(text.split('\n'), 1):
        for match in re.finditer(r'''setProperty\(\s*['"]([a-z][a-z-]*)['"]''', line):
            found.append((match.group(1), number))
        for match in re.finditer(r'\.style\.(?!cssText|textContent|innerHTML)([A-Za-z]+)\s*=(?!=)', line):
            found.append((re.sub(r'[A-Z]', lambda m: '-' + m.group(0).lower(), match.group(1)), number))
        if not re.search(r'''cssText\s*\+?=|style=["']|<style''', line):
            continue
        for literal in re.finditer(r'''(["'`])((?:\\.|(?!\1).)*)\1''', line):
            body = literal.group(2)
            if ';' not in body and '{' not in body and '}' not in body and not re.fullmatch(r'\s*[a-z-]+\s*:[^:]*', body):
                continue
            body = re.sub(r'\$\{[^{}]*\}', 'X', body)
            for part in JS_DECLARATIONS.finditer(body):
                if re.match(r'(?:https?|data|url|blob|file)$', part.group(1)):
                    continue
                found.append((part.group(1), number))
    return found


def check(paths_css, paths_js):
    """The messages (file:line: name) for every unknown property name."""
    messages = []
    for paths, finder in ((paths_css, css_declaration_names), (paths_js, js_style_names)):
        for path in paths:
            text = pathlib.Path(path).read_text(encoding='utf-8')
            for name, number in finder(text):
                if not known(name):
                    messages.append('%s:%d: unknown CSS property "%s"' % (os.path.relpath(path, ROOT), number, name))
    return messages


def main():
    """Checks the CSS parts and the style text of the script parts; returns the exit code."""
    css = sorted(glob.glob(os.path.join(ROOT, 'src', 'css', '*.css')))
    js = sorted(glob.glob(os.path.join(ROOT, 'src', 'js', '*.js')) + glob.glob(os.path.join(ROOT, 'src', 'shell', '*.js')))
    messages = check(css, js)
    for message in messages:
        print(message)
    if messages:
        print('lint_css_props: %d unknown CSS property name(s): fix the typo (or add a real property to KNOWN in this tool)' % len(messages))
        return 1
    print('lint_css_props: every CSS property name is known (%d CSS parts, %d script parts)' % (len(css), len(js)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
