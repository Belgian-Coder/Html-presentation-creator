// Round 14 of the loop: clicker digit keys, modified Enter, videos, the one-name prize wheel, PowerPoint import and export.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, jsParts } from './helpers.mjs';

const press = (key, code = '', extra = {}) => ({ key, code, ...extra });

test('typed slide number: a digit a clicker was taught does its action, the other digits still type', () => {
  const { typedDigit, KEYS } = load(['typedDigit', 'KEYS']);
  const next = KEYS.next.length;
  KEYS.next.push('1');   // (what clicker.apply does with a taught key)
  assert.equal(typedDigit(press('1', 'Digit1')), '');
  assert.equal(typedDigit(press('1', 'Numpad1')), '');
  assert.equal(typedDigit(press('2', 'Digit2')), '2');
  KEYS.next.length = next;
  assert.equal(typedDigit(press('1', 'Digit1')), '1');
});

test('Ctrl, Alt or Meta with Enter never goes to the typed slide number', () => {
  const no = () => false;
  const { keyTakenFirst } = load(['keyTakenFirst'], {
    projectorCheck: { isOpen: no }, techCheckKey: no, editorIsOpen: no, deck: { classList: { contains: no } }, phoneSlideView: { isOpen: no }, narratedPlay: { onKey: no }, audienceIsHeld: no,
    sync: { kind: {} }, hasPresenterView: no, talkEnd: { onKey: no }, document: { activeElement: null }, slideNumberEntry: { digits: '3' }, textEditor: { isTyping: no },
    presenterFieldKey: no, settingsPanelKey: no, presenterSearchKey: no, presenterMoreKey: no,
    readAloud: { readsWords: no }, presenter: {},
  });
  assert.equal(keyTakenFirst(press('Enter', 'Enter')), false);
  ['ctrlKey', 'altKey', 'metaKey'].forEach(modifier => assert.equal(keyTakenFirst(press('Enter', 'Enter', { [modifier]: true })), true, modifier));
});

test('K plays the first video that has a file, not an empty placeholder before it', () => {
  const video = src => ({ paused: true, played: 0, currentSrc: '', getAttribute: () => src, querySelector: () => null, play() { this.played++; } });
  const empty = video(null), real = video('a.mp4');
  const { mediaKey } = load(['mediaKey'], { currentScene: () => ({ querySelectorAll: () => [empty, real] }) });
  assert.equal(mediaKey.available(), true);
  mediaKey.toggle();
  assert.deepEqual([empty.played, real.played], [0, 1]);
});

test('a prize wheel with one name draws a whole disc: no arc that ends where it starts', () => {
  const source = jsParts.find(part => part.name === '07-fx-audience.js').text;   // (the file has several build methods: the wheel's lines by their first and last)
  const code = source.slice(source.indexOf('const size = 360 / count'), source.indexOf("svg += '</g></svg>"));
  const draw = names => new Function('names', 'const count = names.length;\n' + code + '\nreturn svg;')(names);
  const d = /d="([^"]+)"/.exec(draw(['Ann']))[1];
  const points = [/^M(\S+ \S+)/.exec(d)[1], ...Array.from(d.matchAll(/A240 240 0 0 1 (\S+ \S+)/g), match => match[1])].map(point => point.replace(/-0\.00/g, '0.00'));
  assert.equal(points.length, 3);
  assert.notEqual(points[0], points[1]);
  assert.notEqual(points[1], points[2]);
  assert.match(draw(['Ann', 'Bo']), /d="M0 0 L/);
});

test('PowerPoint import: a subtitle beside a picture, points or a table comes in as the first point, once', () => {
  const { officeOutline } = load(['officeOutline']);
  const record = extra => ({ title: 'Cover', subtitle: 'Ann, May', points: [], pictures: [], notes: [], hidden: false, layout: 'title', table: null, ...extra });
  const points = extra => plain(officeOutline.plan([record(extra)], slide => { slide.kind = 'points'; })).flatMap(slide => slide.points);
  assert.deepEqual(points({ pictures: [{ path: 'a.png', alt: '' }] }), ['Ann, May']);
  assert.deepEqual(points({ points: [{ text: 'One', level: 0 }] }), ['Ann, May', 'One']);
  const table = { rows: [['a', 'b'], ['c', '1']] };
  assert.deepEqual(points({ table }), ['Ann, May']);
  assert.deepEqual(points({ table, points: [{ text: 'One', level: 1 }] }), ['Ann, May', 'One']);
  const title = plain(officeOutline.plan([record({})], () => {}));
  assert.deepEqual([title[0].kind, title[0].subtitle, title[0].points], ['title', 'Ann, May', []]);
});

test('PowerPoint export: a numeric entity that is no character does not stop it', () => {
  const { pptxLinesOf } = load(['pptxLinesOf']);
  assert.deepEqual(plain(pptxLinesOf('<p>a&#99999999;b&#0;&#x41;</p>')), ['abA']);
});

test('Translate: an impossible character code in a text is left out, never an error', () => {
  const { translateDecode } = load(['translateDecode'], {});
  assert.equal(translateDecode('A&#99999999;B&#0;C&#65;&#x42;'), 'ABCAB');
});
