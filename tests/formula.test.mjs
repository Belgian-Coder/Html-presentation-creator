// Unit tests of latexToMathml, the LaTeX reader of Insert › Formula (19e-formula-latex.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { latexToMathml } = load(['LATEX', 'latexToMathml']);
const read = source => plain(latexToMathml(source));
const inner = source => read(source).html.replace(/^<math display="block">|<\/math>$/g, '').replace(/<\/?mrow>/g, '');

test('latexToMathml: letters, numbers and operators', () => {
  assert.equal(inner('x + 1 = 2'), '<mi>x</mi><mo>+</mo><mn>1</mn><mo>=</mo><mn>2</mn>');
  assert.equal(inner('a-b'), '<mi>a</mi><mo>−</mo><mi>b</mi>');
  assert.equal(inner('3.14'), '<mn>3.14</mn>');
  assert.equal(read('x + 1 = 2').words, 'x plus 1 equals 2');
});

test('latexToMathml: always one block math element, empty source too', () => {
  assert.equal(read('').html, '<math display="block"></math>');
  assert.deepEqual(read('').errors.length, 0);
  assert.equal(read(null).html, '<math display="block"></math>');
  assert.match(read('x').html, /^<math display="block">.*<\/math>$/);
});

test('latexToMathml: fractions and binomials', () => {
  assert.equal(inner('\\frac{a}{b}'), '<mfrac><mi>a</mi><mi>b</mi></mfrac>');
  assert.equal(read('\\frac{a}{b}').words, 'a over b');
  assert.equal(read('\\frac{a+1}{b}').words, 'the fraction a plus 1 over b, end fraction');
  assert.equal(inner('\\dfrac12'), '<mfrac><mn>1</mn><mn>2</mn></mfrac>');
  assert.match(read('\\binom{n}{k}').html, /<mfrac linethickness="0">/);
  assert.equal(read('\\binom{n}{k}').words, 'n choose k');
});

test('latexToMathml: powers and subscripts', () => {
  assert.equal(inner('x^2'), '<msup><mi>x</mi><mn>2</mn></msup>');
  assert.equal(inner('x_i'), '<msub><mi>x</mi><mi>i</mi></msub>');
  assert.equal(inner('x_i^2'), '<msubsup><mi>x</mi><mi>i</mi><mn>2</mn></msubsup>');
  assert.equal(inner('x^2_i'), '<msubsup><mi>x</mi><mi>i</mi><mn>2</mn></msubsup>');
  assert.equal(read('x^2').words, 'x squared');
  assert.equal(read('x^3').words, 'x cubed');
  assert.equal(read('x^{n+1}').words, 'x to the power n plus 1, end power');
  assert.equal(inner('x^10'), '<msup><mi>x</mi><mn>1</mn></msup><mn>0</mn>');   // (one digit, as LaTeX does)
  assert.equal(inner("f'(x)"), '<mi>f</mi><mo>′</mo><mo>(</mo><mi>x</mi><mo>)</mo>');
});

test('latexToMathml: roots', () => {
  assert.equal(inner('\\sqrt{x}'), '<msqrt><mi>x</mi></msqrt>');
  assert.equal(inner('\\sqrt[3]{8}'), '<mroot><mn>8</mn><mn>3</mn></mroot>');
  assert.equal(read('\\sqrt{x}').words, 'the square root of x');
  assert.equal(read('\\sqrt[3]{8}').words, 'the cube root of 8');
  assert.equal(read('\\sqrt[n]{x}').words, 'the root n of x');
});

test('latexToMathml: Greek letters and symbols', () => {
  assert.equal(inner('\\alpha\\beta\\Omega'), '<mi>α</mi><mi>β</mi><mi>Ω</mi>');
  assert.equal(inner('\\pi r^2').startsWith('<mi>π</mi>'), true);
  assert.equal(inner('\\infty'), '<mi>∞</mi>');
  assert.equal(read('\\alpha').words, 'alpha');
});

test('latexToMathml: the common operators', () => {
  const cases = { pm: '±', times: '×', cdot: '⋅', leq: '≤', geq: '≥', neq: '≠', approx: '≈', to: '→', in: '∈', div: '÷' };
  for (const [name, char] of Object.entries(cases)) assert.equal(inner('\\' + name), '<mo>' + char + '</mo>', name);
  assert.equal(read('a \\leq b').words, 'a is less than or equal to b');
  assert.equal(inner('a \\not= b'), '<mi>a</mi><mo>≠</mo><mi>b</mi>');
});

test('latexToMathml: sums, products and integrals with limits', () => {
  assert.equal(inner('\\sum_{i=1}^{n} i'), '<munderover><mo largeop="true">∑</mo><mi>i</mi><mo>=</mo><mn>1</mn><mi>n</mi></munderover><mi>i</mi>');
  assert.equal(read('\\sum_{i=1}^{n} i').words, 'the sum from i equals 1 to n of i');
  assert.match(read('\\prod_{k} a_k').html, /<munder><mrow><mo largeop="true">∏<\/mo>/);
  assert.match(read('\\int_0^1 x\\,dx').html, /<msubsup><mrow><mo largeop="true">∫<\/mo><\/mrow><mrow><mn>0<\/mn><\/mrow><mrow><mn>1<\/mn><\/mrow><\/msubsup>/);
  assert.equal(read('\\int_0^1 x\\,dx').words, 'the integral from 0 to 1 of x d x');
  assert.match(read('\\oint').html, /∮/);
});

test('latexToMathml: functions and limits', () => {
  assert.equal(inner('\\sin x'), '<mi>sin</mi><mo>&#x2061;</mo><mi>x</mi>');
  assert.equal(inner('\\log_2 n'), '<msub><mi>log</mi><mn>2</mn></msub><mo>&#x2061;</mo><mi>n</mi>');
  assert.equal(inner('\\lim_{x \\to 0}'), '<munder><mi>lim</mi><mi>x</mi><mo>→</mo><mn>0</mn></munder>');
  assert.equal(read('\\lim_{x \\to 0} f').words, 'the limit as x tends to 0 of f');
  assert.equal(inner('\\operatorname{sgn} x'), '<mi>sgn</mi><mo>&#x2061;</mo><mi>x</mi>');
});

test('latexToMathml: fences that grow with \\left and \\right', () => {
  assert.equal(inner('\\left( x \\right)'), '<mo fence="true" stretchy="true">(</mo><mi>x</mi><mo fence="true" stretchy="true">)</mo>');
  assert.equal(inner('\\left\\{ x \\right.'), '<mo fence="true" stretchy="true">{</mo><mi>x</mi>');
  assert.equal(inner('\\left| x \\right|'), '<mo fence="true" stretchy="true">|</mo><mi>x</mi><mo fence="true" stretchy="true">|</mo>');
  assert.equal(inner('\\left\\langle v \\right\\rangle'), '<mo fence="true" stretchy="true">⟨</mo><mi>v</mi><mo fence="true" stretchy="true">⟩</mo>');
});

test('latexToMathml: matrices and cases', () => {
  assert.equal(inner('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'),
    '<mo fence="true" stretchy="true">(</mo><mtable><mtr><mtd><mi>a</mi></mtd><mtd><mi>b</mi></mtd></mtr><mtr><mtd><mi>c</mi></mtd><mtd><mi>d</mi></mtd></mtr></mtable><mo fence="true" stretchy="true">)</mo>');
  assert.equal(read('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}').words, 'the matrix with 2 rows: a, b; c, d, end matrix');
  assert.match(read('\\begin{bmatrix} 1 \\end{bmatrix}').html, /\[.*\]/);
  assert.match(read('\\begin{vmatrix} 1 \\end{vmatrix}').html, /\|<\/mo><mtable>/);
  assert.match(read('\\begin{cases} 1 & x > 0 \\\\ 0 & \\text{else} \\end{cases}').html, /<mtable columnalign="left">/);
  assert.equal(read('\\begin{matrix} 1 \\\\ \\end{matrix}').html.match(/<mtr>/g).length, 1);   // (a \\ at the end adds no row)
});

test('latexToMathml: text keeps its spaces, styles and accents', () => {
  assert.equal(inner('\\text{if } x'), '<mtext>if\u00a0</mtext><mi>x</mi>');
  assert.equal(inner('\\text{a < b}'), '<mtext>a &lt; b</mtext>');
  assert.equal(inner('\\mathbb{R}'), '<mi>ℝ</mi>');
  assert.equal(inner('\\mathrm{d}x'), '<mi mathvariant="normal">d</mi><mi>x</mi>');
  assert.equal(inner('\\hat{x}'), '<mover accent="true"><mi>x</mi><mo>^</mo></mover>');
  assert.equal(inner('\\vec{v}'), '<mover accent="true"><mi>v</mi><mo>→</mo></mover>');
  assert.equal(inner('a\\quad b'), '<mi>a</mi><mspace width="1em"></mspace><mi>b</mi>');
  assert.equal(inner('\\{ \\% \\}'), '<mo>{</mo><mo>%</mo><mo>}</mo>');
});

test('latexToMathml: the special characters are escaped', () => {
  assert.equal(inner('a < b > c'), '<mi>a</mi><mo>&lt;</mo><mi>b</mi><mo>&gt;</mo><mi>c</mi>');
  assert.doesNotMatch(read('\\text{<script>}').html, /<script>/);
  assert.doesNotMatch(read('\\foo<img>').html, /<img>/);
});

test('latexToMathml: mistakes are shown in the formula and listed, never thrown', () => {
  const unknown = read('\\foo + 1');
  assert.deepEqual(unknown.errors.map(error => [error.code, error.text]), [['unknown', '\\foo']]);
  assert.match(unknown.html, /<merror><mtext>\\foo<\/mtext><\/merror>/);
  assert.deepEqual(read('\\frac{a}{b').errors.map(error => error.code), ['brace']);
  assert.deepEqual(read('a}').errors.map(error => error.code), ['extraBrace']);
  assert.deepEqual(read('\\left( x').errors.map(error => error.code), ['missingRight']);
  assert.deepEqual(read('x \\right)').errors.map(error => error.code), ['right']);
  assert.deepEqual(read('\\begin{pmatrix} a').errors.map(error => error.code), ['end']);
  assert.deepEqual(read('\\begin{foo} a \\end{foo}').errors[0].code, 'environment');
  assert.deepEqual(read('a & b').errors.map(error => error.code), ['stray']);
  assert.deepEqual(read('x^2^3').errors.map(error => error.code), ['double']);
  assert.deepEqual(read('\\frac{a}').errors.map(error => error.code), ['argument']);
  assert.deepEqual(read('x^').errors.map(error => error.code), ['argument']);
  assert.deepEqual(read('\\sqrt[3{x}').errors.map(error => error.code), ['bracket', 'argument']);
  assert.deepEqual(read('\\left x \\right)').errors.map(error => error.code), ['fence', 'right']);
  for (const nasty of ['{'.repeat(20000), '\\', '^_^_', '\\begin', '\\end{x}', '\\left', '\\sqrt[', '}}}{{{', '&&\\\\', '\\text{', '\\frac']) {
    assert.doesNotThrow(() => read(nasty), nasty.slice(0, 20));
    assert.match(read(nasty).html, /^<math display="block">[\s\S]*<\/math>$/);
  }
});
