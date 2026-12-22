// Round 327, effects and charts: sankey traces, lists with "1 200, 1 500", a microphone or screen prompt left open, a chart's unit, a cancelled drag, a donut tip, callouts on negative bars.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, plain, pageStub, readRepo, CHART_NUMBER_NAMES } from './helpers.mjs';

test('sankeyShares: a path that leaves a shared stage is not given to the other way out too', () => {
  const ctx = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'sankeyLines', 'sankeyFlows', 'sankeyPaths', 'sankeySources', 'sankeyLayout', 'sankeyShares'], pageStub('en'));
  const text = 'A > M > X: 100; B > M: 100; M > Y: 100';
  const layout = ctx.sankeyLayout(ctx.sankeyFlows(text), 1000, 500);
  const sources = ctx.sankeySources(ctx.sankeyFlows(text)).map(name => layout.nodes.find(node => node.name === name));
  const link = (a, b) => layout.links.find(item => item.a.name === a && item.b.name === b);
  const { share } = ctx.sankeyShares(sources, layout.links, ctx.sankeyPaths(text));
  assert.equal(share[0].get(link('M', 'X')), 100);
  assert.equal(share[0].get(link('M', 'Y')), 0);
  assert.equal(share[1].get(link('M', 'Y')), 100);
});

test('multiplesCells: a list with ", " keeps thousands spaces, spaced units and names', () => {
  const { multiplesCells } = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'parseWrittenNumber', 'commaPieces', 'multiplesCells'], pageStub('fr'));
  assert.deepEqual(plain(multiplesCells('1 200, 1 500').values), [1200, 1500]);
  assert.deepEqual(plain(multiplesCells('42 %, 55 %').tokens), ['42 %', '55 %']);
  assert.deepEqual(plain(multiplesCells('12 €, 15 €').tokens), ['12 €', '15 €']);
  assert.deepEqual(plain(multiplesCells('Jan: 12, Mar: 18', ['Jan', 'Feb', 'Mar']).values), [12, null, 18]);
  // as before
  assert.deepEqual(plain(multiplesCells('12 15 18').values), [12, 15, 18]);
  assert.deepEqual(plain(multiplesCells('12, 15, 18').values), [12, 15, 18]);
  assert.deepEqual(plain(multiplesCells('12, , 18').values), [12, null, 18]);
  assert.deepEqual(plain(multiplesCells('12, – 18').values), [12, null, 18]);
  assert.deepEqual(plain(multiplesCells('12, 18 –').values), [12, 18, null]);
  assert.deepEqual(plain(multiplesCells('12 15, 18').values), [12, 15, 18]);
  assert.deepEqual(plain(multiplesCells('CHF 12, CHF 15').values), [12, 15]);
  assert.deepEqual(plain(multiplesCells('€ 1 200, -5, −7 %').values), [1200, -5, -7]);
  assert.deepEqual(plain(multiplesCells('1 200; 1 500').values), [1200, 1500]);
  assert.deepEqual(plain(multiplesCells('1,5 2,5').values), [1.5, 2.5]);
});

test('applause meter: leaving before the microphone prompt is answered lets the next visit ask again', async () => {
  const prompts = [], closed = [], scene = {};
  const ctx = load([['listen', '07-fx-applause.js'], ['stopListening', '07-fx-applause.js']], {
    microphone: { open: () => new Promise(done => prompts.push(done)), close: stream => closed.push(stream) },
    slideText: key => key, currentScene: () => scene, listenToLevel: () => () => {},
  });
  const said = [], el = { _ap: { token: 0, final: null }, closest: () => scene, classList: { add() {}, remove() {} } };
  const meter = { listen: ctx.listen, stopListening: ctx.stopListening, say: (x, text) => said.push(text), retryButton() {}, hear() {} };
  const first = meter.listen(el);
  meter.stopListening(el);
  assert.equal(said.at(-1), '');
  const second = meter.listen(el);
  assert.equal(prompts.length, 2);
  prompts[0]('old'); await first;
  assert.deepEqual(closed, ['old']);
  assert.equal(said.at(-1), 'applause.asking');
  assert.equal(el._ap.asking, true);
  prompts[1]('new'); await second;
  assert.equal(el._ap.mic, 'new');
});

test('live screen: one prompt at a time, and an answer after Stop is dropped', async () => {
  const prompts = [], scene = {};
  const method = name => new RegExp('^ {4}(?:async )?' + name + '\\(el\\) \\{$[\\s\\S]*?^ {4}\\},$', 'm').exec(readRepo('src/js/07-fx-live-screen.js').replace(/\r/g, ''))[0];   // (load finds "const start =" in render first)
  const ctx = vm.createContext({
    navigator: { mediaDevices: { getDisplayMedia: () => new Promise((done, fail) => prompts.push({ done, fail })) } },
    ui: key => key, liveErrorKey: () => 'denied', currentScene: () => scene, clearInterval() {},
  });
  vm.runInContext('globalThis.methods = ({' + method('start') + method('stop') + '})', ctx);
  const run = { stream: null }, messages = [];
  const el = { isConnected: true, closest: () => scene, querySelector: () => null };
  const screen = { start: ctx.methods.start, stop: ctx.methods.stop, supported: () => true, run: () => run, runs: { get: () => run },
    render: (x, message) => messages.push(message), corner: () => '', tell() {}, cropMode() {}, clearMedia() {} };
  const stream = () => { const track = { stopped: false, stop() { this.stopped = true; }, addEventListener() {} }; return { track, getTracks: () => [track], getVideoTracks: () => [track] }; };
  const first = screen.start(el);
  screen.start(el);   // (not awaited: a second prompt would never be answered)
  assert.equal(prompts.length, 1);
  screen.stop(el);   // (the slide goes)
  assert.equal(messages.at(-1), '');
  const second = screen.start(el);
  const old = stream(), now = stream();
  prompts[0].done(old); await first;
  assert.equal(old.track.stopped, true);
  assert.equal(run.stream, null);
  prompts[1].done(now); await second;
  assert.equal(run.stream, now);
  assert.equal(now.track.stopped, false);
});

test('chart unit: the target label takes the unit of a later cell when the first is empty or bare', () => {
  for (const first of ['', '0']) {
    const ctx = load([...CHART_NUMBER_NAMES, 'CHART_SCALE', 'chartCompactDiv', 'chartExactStep', 'chartSampleText', 'chartOneTarget'], {
      ...pageStub('en'), chartGroupFrom: 5, documentDecimalMark: () => '.', chartRowsOf: () => [{ valueText: first }, { valueText: '€120' }],
    });
    const figure = { getAttribute: name => ({ 'data-target': '100', 'data-target-label': 'Goal' }[name] ?? null) };
    assert.equal(ctx.chartOneTarget(figure, '').text, 'Goal €100');
    assert.equal(ctx.chartSampleText([first, '€120'], ''), '€120');
  }
  const { chartSampleText, chartUnits } = load(['chartUnits', 'chartSampleText']);
  assert.ok(chartUnits);
  assert.equal(chartSampleText(['', '12', '40k'], ' users'), '12');   // (with a data-unit the first number still decides)
});

test('before/after: a cancelled drag sends the divider where it was, not where the cancel happened', () => {
  const line = /^ *\['pointerup', 'pointercancel'\]\.forEach\(.*$/m.exec(readRepo('src/js/07-fx-text.js'))[0];
  const run = type => {
    const handlers = {}, calls = [];
    new Function('on', 'moveTo', 'setPlace', 'beforeAfterPlace', 'el', 'finger', 'dragging', line)(
      (name, handler) => { handlers[name] = handler; }, () => calls.push('event'), place => calls.push(place), own => parseFloat(own), { style: { getPropertyValue: () => '30.00%' } }, 1, true);
    handlers[type]({ pointerId: 1, stopPropagation() {} });
    return calls;
  };
  assert.deepEqual(run('pointercancel'), [30]);
  assert.deepEqual(run('pointerup'), ['event']);
});

test('donut tip: the percent sign follows the language', () => {
  const line = /^ *circle\.setAttribute\('data-tip', .*$/m.exec(readRepo('src/js/07-fx-charts.js'))[0];
  const { percentText } = load(['writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'percentText'], pageStub('en'));
  let tip;
  new Function('circle', 'labelValue', 'entry', 'el', 'share', 'percentText', line.replace(/this\.format/, 'String'))(
    { setAttribute: (name, value) => { tip = value; } }, (label, value) => label + ': ' + value, { label: 'A', value: 42 }, 42, 42, percentText);
  assert.ok(tip.endsWith('(42%)'), tip);
});

/** The stubs both horizontal bar drawings need; `boxes` collects the value labels' boxes. */
const barStubs = notes => ({
  CHART_SIZE: { width: 1000 }, CHART_LABEL: { size: 20, lineHeight: 1.2 }, chartCrowded: new Set(),
  chartTextWidth: text => String(text).length * 10, chartLabelLayout: () => ({ maxLines: 1, size: 20, lines: [['A']] }),
  chartTicks: (low, high) => ({ low: Math.min(0, low), high: Math.max(0, high), list: [] }), chartAxisTop: () => [], chartGroupAdd() {}, chartGridSvg: () => '', chartLabelSvg: () => '',
  chartShow() {}, chartTakeawaysOf: () => [], escapeHtml: text => text, chartNotesDraw: (figure, rows, anchors) => notes.push(...anchors),
});

test('horizontal bars: a negative value keeps the callout off its number, left of the bar', () => {
  const notes = [];
  const ctx = load(['chartLabelBox', 'drawHorizontalBars'], { ...barStubs(notes), chartOneTarget: () => null, chartShown: row => row.valueText,
    chartRowLabels: () => ({ column: 200, labels: { maxLines: 1, size: 20, lines: [['A']] } }), chartTip: () => '' });
  ctx.drawHorizontalBars({ getAttribute: () => null }, [{ label: 'A', value: -50, valueText: '-50', values: [] }], '');
  const [anchor] = notes;
  assert.ok(anchor.box.x + anchor.box.w <= anchor.x - 12 + 0.01, JSON.stringify(anchor));
});

test('several series as horizontal bars: the same for a negative value', () => {
  const notes = [];
  const ctx = load(['chartLabelBox', 'drawMultiHBars'], { ...barStubs(notes), chartRowLabels: () => ({ column: 200, labels: { maxLines: 1, size: 20, lines: [['A']] } }),
    chartHBarSize: () => 30, chartLegendSvg: () => ({ height: 0, rows: 1, svg: '' }), chartDeltaSeries: () => -1, chartTargetSvg: () => ({ line: '', label: '' }), clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    chartStagger: () => 0, chartSeriesLayers: () => '', chartSeriesStep: () => '', chartSeriesGroup: () => '', slideText: key => key });
  const setup = { rows: [{ label: 'A', values: [{ value: -50 }] }], series: [{ name: 'S' }], target: null, sample: () => '-50', lead: 0, labels: '', value: () => -50, text: () => '-50', delta: () => null, tip: () => '' };
  ctx.drawMultiHBars({ getAttribute: () => null, hasAttribute: () => false }, setup);
  const [anchor] = notes;
  assert.ok(anchor.box.x + anchor.box.w <= anchor.x - 10 + 0.01, JSON.stringify(anchor));
});
