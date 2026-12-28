// F16: Set up OBS. Its pure crop, fit, place and colour helpers, and the requests it makes to a stand-in OBS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

const pure = load(['OBS_MARK', 'obsFindMarks', 'obsPlaces', 'obsKeyValue', 'obsFreeName', 'obsCameras']);
const { obsFindMarks, obsPlaces, obsKeyValue, obsFreeName, obsCameras } = pure;

/** OBS's picture of a window: a grey bar of `top` px and a `side` px edge around the inside, with the four marks (`mark` px square). */
function picture({ inside: [w, h], top = 0, side = 0, mark = 12, skip = -1 }) {
  const width = w + side * 2, height = h + top + side, data = new Uint8Array(width * height * 4).fill(60);
  const paint = (x, y, colour) => data.set([...colour, 255], (y * width + x) * 4);
  [[0, 0], [w - mark, 0], [0, h - mark], [w - mark, h - mark]].forEach(([left, up], corner) => {
    if (corner !== skip) for (let y = 0; y < mark; y++) for (let x = 0; x < mark; x++) paint(side + left + x, top + up + y, [0, 254, 254]);
  });
  paint(3, 1, [0, 254, 254]);   // (a stray pixel of that colour in the bar)
  return { data, width, height };
}
const found = (shot, size) => plain(obsFindMarks(shot.data, shot.width, shot.height, size));

test('the marks give the crop: the browser bar at 100 %, at 150 %, and none with F11', () => {
  assert.deepEqual(found(picture({ inside: [640, 360], top: 70 }), { width: 640, height: 360 }),
    { cropLeft: 0, cropTop: 70, cropRight: 0, cropBottom: 0, width: 640, height: 360 });
  assert.deepEqual(found(picture({ inside: [960, 540], top: 105, side: 2, mark: 18 }), { width: 960, height: 540 }),
    { cropLeft: 2, cropTop: 105, cropRight: 2, cropBottom: 2, width: 960, height: 540 });
  assert.deepEqual(found(picture({ inside: [640, 360] }), { width: 641, height: 359 }),
    { cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0, width: 640, height: 360 });
});

test('a corner that is covered, or a window of another size, gives no crop', () => {
  for (let skip = 0; skip < 4; skip++) assert.equal(found(picture({ inside: [640, 360], top: 70, skip }), { width: 640, height: 360 }), null);
  assert.equal(found(picture({ inside: [640, 360], top: 70 }), { width: 800, height: 450 }), null);
  assert.equal(found({ data: new Uint8Array(64 * 64 * 4), width: 64, height: 64 }, { width: 64, height: 64 }), null);
});

const box = { x: 40, y: 450, width: 230, height: 230 };

test('the slides fill the canvas and the camera covers its opening, at every screen scale', () => {
  for (const ratio of [1, 1.5]) {
    const places = plain(obsPlaces({ width: 1920, height: 1080 }, { width: 1280 * ratio, height: 720 * ratio }, { width: 1280, height: 720, box }));
    assert.deepEqual(places.slides, { positionX: 960, positionY: 540, alignment: 0, boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsAlignment: 0, boundsWidth: 1920, boundsHeight: 1080 });
    assert.deepEqual(places.camera, { positionX: 60, positionY: 675, alignment: 5, boundsType: 'OBS_BOUNDS_SCALE_OUTER', boundsAlignment: 0, cropToBounds: true, boundsWidth: 345, boundsHeight: 345 });
  }
});

test('on a canvas of another shape the camera moves with the letterboxed slides', () => {
  const tall = obsPlaces({ width: 1080, height: 1920 }, { width: 1280, height: 720 }, { width: 1280, height: 720, box }).camera;
  assert.deepEqual([tall.positionX, tall.positionY, tall.boundsWidth], [33.75, 656.25 + 379.6875, 194.0625]);
  const wide = obsPlaces({ width: 2560, height: 1080 }, { width: 1280, height: 720 }, { width: 1280, height: 720, box }).camera;
  assert.deepEqual([wide.positionX, wide.positionY, wide.boundsWidth], [320 + 60, 675, 345]);
  assert.equal(obsPlaces({ width: 1920, height: 1080 }, { width: 1280, height: 720 }, {}).camera, null);
});

test('the key colour as OBS writes it, free names, and no camera of OBS\'s own', () => {
  assert.equal(obsKeyValue('#00b140'), 0x40B100);
  assert.equal(obsKeyValue('#0047bb'), 0xBB4700);
  assert.equal(obsFreeName('Talk slides', new Set()), 'Talk slides');
  assert.equal(obsFreeName('Talk slides', new Set(['Talk slides', 'Talk slides 2'])), 'Talk slides 3');
  assert.deepEqual(plain(obsCameras([{ itemName: 'OBS Virtual Camera', itemValue: 'v' }, { itemName: 'Webcam', itemValue: 'w' }, { itemName: 'Off', itemValue: 'o', itemEnabled: false }, { itemName: '', itemValue: '' }])),
    [{ itemName: 'Webcam', itemValue: 'w' }]);
});

// The request sequence, against a stand-in OBS that keeps its scenes and sources.
const TITLE = 'My talk · OBS slides';
function standIn({ way = 'opening', hasCamera = true, cameras = ['Webcam'], sources = [], windows = [TITLE], recording = false, streaming = false, fail = '', stored = '', video = 1080, mics = true, clash = false, uuids = false, changed = false, marks = true, groups = [], overlap = false, more = null } = {}) {
  const obs = { scenes: ['Scene'], inputs: sources.map(source => ({ ...source })), current: 'Scene', sent: [], stored, items: new Map() };
  const ids = new Map();
  let nextId = 0;
  const sceneOf = data => data.sceneName || obs.scenes.find(name => ids.get(name) === data.sceneUuid);
  const addItem = (data, sceneItemId) => {
    obs.items.get(data.sceneName).push({ sceneItemId, sourceName: data.sourceName || data.inputName });
    return { sceneItemId };
  };
  const report = { title: TITLE, way, box: hasCamera ? { x: 40, y: 250, width: 100, height: 100 } : null, width: 640, height: 360, ratio: 1, key: '#00b140', clash, ...(changed ? { changed } : {}), ...(overlap ? { overlap } : {}), ...(more ? { more } : {}) };
  const told = [];
  let refused = fail;
  const items = names => ({ propertyItems: names.map(name => ({ itemName: name, itemValue: name + ':value', itemEnabled: true })) });
  const answers = {
    GetRecordStatus: () => ({ outputActive: recording }),
    GetStreamStatus: () => ({ outputActive: streaming }),
    GetSceneList: () => ({ scenes: obs.scenes.map(sceneName => ({ sceneName, sceneUuid: ids.get(sceneName) })), currentProgramSceneName: obs.current }),
    GetInputList: data => ({ inputs: obs.inputs.filter(input => !data || !data.inputKind || input.inputKind === data.inputKind) }),
    CreateScene: data => {
      obs.scenes.push(data.sceneName);
      obs.items.set(data.sceneName, []);
      if (uuids) ids.set(data.sceneName, 'scene-' + ++nextId);
      return { sceneUuid: ids.get(data.sceneName) };
    },
    CreateInput: data => { obs.inputs.push({ inputName: data.inputName, inputKind: data.inputKind, settings: data.inputSettings }); return { ...addItem(data, obs.inputs.length), ...(uuids ? { inputUuid: 'input-' + obs.inputs.length } : {}) }; },
    CreateSceneItem: data => addItem(data, 77),
    GetGroupList: () => ({ groups }),
    GetSceneItemList: data => ({ sceneItems: obs.items.get(sceneOf(data)) || [] }),
    GetInputSettings: data => ({ inputSettings: obs.inputs.find(input => input.inputName === data.inputName).settings }),
    GetInputPropertiesListPropertyItems: data => data.propertyName === 'window' ? items(windows.map(name => '[chrome.exe]: ' + name + ' - Google Chrome')) : items(cameras),
    GetSourceScreenshot: () => ({ imageData: 'data:' }),
    GetVideoSettings: () => ({ baseWidth: 1920, baseHeight: 1080, outputWidth: video * 16 / 9, outputHeight: video }),
    GetSpecialInputs: () => ({ desktop1: null, mic1: mics ? 'Mic' : null }),
    SetCurrentProgramScene: data => { obs.current = data.sceneName; return {}; },
    GetCurrentProgramScene: () => ({ currentProgramSceneName: obs.current, sceneUuid: ids.get(obs.current) }),
    RemoveScene: data => { const name = sceneOf(data); obs.scenes = obs.scenes.filter(scene => scene !== name); obs.items.delete(name); return {}; },
    RemoveInput: data => { obs.inputs = obs.inputs.filter(input => input.inputName !== data.inputName); return {}; },
    SetInputSettings: data => {
      const input = obs.inputs.find(input => input.inputName === data.inputName);
      input.settings = { ...input.settings, ...data.inputSettings };
      return {};
    },
    SetSceneItemTransform: () => ({}), SetSceneItemIndex: () => ({}), CreateSourceFilter: () => ({}),
  };
  const context = load(['obsAuth', 'obsSceneAt', 'obsLink', 'OBS_MARK', 'obsFindMarks', 'obsPlaces', 'obsKeyValue', 'obsFreeName', 'obsCameras', 'obsSpot', 'obsShape', 'obsSetup'], {
    DECK_ID: 'x', ui: (key, values) => key + (values ? ' ' + JSON.stringify(values) : ''), presenter: {}, setTimeout, clearTimeout, clearInterval() {}, showToast() {},
    localStorage: { getItem: () => obs.stored, setItem: (key, value) => { obs.stored = value; } },
    postToWindow: (win, type, payload) => {
      told.push(payload);
      if (payload.cmd === 'setup') {
        if (overlap && !obs.silent && !context.obsSetup.latest) context.obsSetup.follow(word(report.box));
        context.obsSetup.onReport(report);
      }
    },
  });
  const { obsLink, obsSetup } = context;
  const socket = { OPEN: 1, readyState: 1, send: text => {
    const { d } = JSON.parse(text);
    obs.sent.push([d.requestType, d.requestData || {}]);
    const ok = typeof refused === 'function' ? !refused(d.requestType, d.requestData) : d.requestType !== refused;
    const sender = obsLink.socket;
    setImmediate(() => obsLink.receive(sender, { op: 7, d: { requestId: d.requestId, requestStatus: { result: ok, comment: ok ? undefined : 'no luck' }, responseData: ok ? answers[d.requestType](d.requestData) : undefined } }));
  }, close() {} };
  Object.assign(obsLink, { socket, linked: true, known: new Set() });
  obsSetup.pause = () => Promise.resolve();
  obsSetup.pixels = async () => picture({ inside: [640, 360], top: 70, skip: marks ? -1 : 0 });
  const types = () => obs.sent.map(([type]) => type);
  const data = type => obs.sent.filter(([name]) => name === type).map(([, value]) => value);
  return { obs, obsSetup, obsLink, told, types, data, run: () => obsSetup.run({}), refuse: type => { refused = type; }, note: () => obsSetup.note };
}

/** No request that changes or removes names a scene or source that was there before. */
function leavesAlone(stand, before) {
  for (const [type, data] of stand.obs.sent.filter(([type]) => /^(Set|Remove|CreateSourceFilter)/.test(type))) {
    if (type === 'SetCurrentProgramScene') continue;   // (showing a scene changes nothing in it)
    for (const name of [data.sceneName, data.inputName, data.sourceName].filter(Boolean)) assert.ok(!before.includes(name), type + ' names ' + name);
  }
}

test('the opening way: scene, window, camera, crop, fit, key and camera under the slides', async () => {
  const stand = standIn();
  await stand.run();
  assert.deepEqual(stand.types(), ['GetRecordStatus', 'GetStreamStatus', 'GetSceneList', 'GetInputList', 'GetGroupList', 'CreateScene', 'CreateInput',
    'GetInputPropertiesListPropertyItems', 'SetInputSettings', 'GetInputList', 'CreateInput', 'GetInputPropertiesListPropertyItems', 'SetInputSettings',
    'GetRecordStatus', 'GetStreamStatus', 'GetCurrentProgramScene', 'SetCurrentProgramScene', 'GetSourceScreenshot', 'GetVideoSettings', 'SetSceneItemTransform', 'CreateSourceFilter', 'SetSceneItemTransform', 'SetSceneItemIndex', 'GetSpecialInputs', 'GetSceneItemList', 'GetCurrentProgramScene']);
  assert.deepEqual(stand.data('CreateInput')[0], { sceneName: 'Talk slides', inputName: 'Talk slides window', inputKind: 'window_capture', inputSettings: { cursor: false, client_area: true } });
  assert.deepEqual(stand.data('SetInputSettings')[0].inputSettings, { window: '[chrome.exe]: ' + TITLE + ' - Google Chrome:value', priority: 1 });
  assert.deepEqual(stand.data('SetInputSettings')[1], { inputName: 'Talk slides camera', inputSettings: { video_device_id: 'Webcam:value' } });
  const [slides, camera] = stand.data('SetSceneItemTransform');
  assert.equal(slides.sceneItemTransform.cropTop, 70);
  assert.deepEqual([camera.sceneItemTransform.positionX, camera.sceneItemTransform.positionY, camera.sceneItemTransform.boundsWidth], [120, 750, 300]);
  assert.deepEqual(stand.data('CreateSourceFilter')[0].filterSettings, { key_color_type: 'custom', key_color: 0x40B100, similarity: 230, smoothness: 60 });
  assert.equal(stand.data('SetSceneItemIndex')[0].sceneItemIndex, 0);
  assert.equal(stand.obs.current, 'Talk slides');
  assert.deepEqual(plain(stand.told.filter(said => said.cmd === 'marks').at(-1)), { cmd: 'marks' });
  assert.equal(stand.note(), 'obslink.setup.done {"scene":"Talk slides"}\nobslink.setup.cue {"scene":"Talk slides"}');
  leavesAlone(stand, ['Scene']);
});

test('camera in the window, Add me later and a talk with no camera: the slides window only, no key', async () => {
  for (const options of [{ way: 'window' }, { way: 'later' }, { way: 'opening', hasCamera: false }, { way: 'window', hasCamera: false }]) {
    const stand = standIn(options);
    await stand.run();
    assert.deepEqual(stand.types(), ['GetRecordStatus', 'GetStreamStatus', 'GetSceneList', 'GetInputList', 'GetGroupList', 'CreateScene', 'CreateInput',
      'GetInputPropertiesListPropertyItems', 'SetInputSettings', 'GetRecordStatus', 'GetStreamStatus', 'GetCurrentProgramScene', 'SetCurrentProgramScene', 'GetSourceScreenshot', 'GetVideoSettings', 'SetSceneItemTransform', 'GetSpecialInputs', 'GetCurrentProgramScene'], JSON.stringify(options));
    assert.equal(stand.obs.current, 'Talk slides');
  }
});

test('taken names get a number, also a name a source has, and a second press makes a second scene', async () => {
  const stand = standIn({ way: 'window', sources: [{ inputName: 'Talk slides', inputKind: 'image_source' }] });
  await stand.run();
  assert.deepEqual(stand.data('CreateScene'), [{ sceneName: 'Talk slides 2' }]);
  await stand.run();
  assert.deepEqual(stand.obs.scenes, ['Scene', 'Talk slides 2', 'Talk slides 3']);
  assert.equal(stand.data('CreateInput')[1].inputName, 'Talk slides 3 window');
});

test('a camera source OBS already has is used again, not opened twice', async () => {
  const sources = [{ inputName: 'My cam', inputKind: 'dshow_input', settings: { video_device_id: 'Webcam:value' } }];
  const stand = standIn({ sources });
  await stand.run();
  assert.deepEqual(stand.data('CreateSceneItem'), [{ sceneName: 'Talk slides', sourceName: 'My cam' }]);
  assert.equal(stand.data('CreateInput').length, 1);
  assert.equal(stand.data('SetSceneItemTransform')[1].sceneItemId, 77);
  leavesAlone(stand, ['Scene', 'My cam']);
});

test('several cameras: the first press lists them and leaves nothing, the second takes the picked one', async () => {
  const stand = standIn({ cameras: ['Webcam', 'Capture card'] });
  await stand.run();
  assert.equal(stand.note(), 'obslink.setup.pick');
  assert.deepEqual(plain(stand.obsSetup.cameras.map(camera => camera.itemName)), ['Webcam', 'Capture card']);
  assert.deepEqual([stand.obs.scenes, stand.obs.inputs], [['Scene'], []]);
  assert.ok(!stand.types().includes('SetCurrentProgramScene'));
  stand.obsSetup.chooseCamera('Capture card:value');
  stand.obs.sent.length = 0;
  await stand.run();
  assert.equal(stand.obsSetup.cameras.length, 2);   // (the list stays: a wrong pick can be changed)
  assert.deepEqual(stand.data('SetInputSettings')[1].inputSettings, { video_device_id: 'Capture card:value' });
  assert.deepEqual(stand.obs.scenes, ['Scene', 'Talk slides']);
});

test('no camera in OBS, or only OBS\'s own virtual camera: the opening way stops and leaves nothing', async () => {
  for (const cameras of [[], ['OBS Virtual Camera']]) {
    const stand = standIn({ cameras });
    await stand.run();
    assert.equal(stand.note(), 'obslink.setup.failed {"step":"obslink.setup.step.camera","why":"obslink.setup.noCamera"}');
    assert.deepEqual([stand.obs.scenes, stand.obs.inputs, stand.obs.current], [['Scene'], [], 'Scene']);
  }
});

test('the window not listed, or listed twice, stops and removes only what was made', async () => {
  for (const [windows, why] of [[['Other page'], 'notListed'], [[TITLE, TITLE], 'twice']]) {
    const stand = standIn({ windows, sources: [{ inputName: 'Mine', inputKind: 'image_source' }] });
    await stand.run();
    assert.equal(stand.note(), 'obslink.setup.failed {"step":"obslink.setup.step.slides","why":"obslink.setup.' + why + '"}');
    assert.deepEqual([stand.obs.scenes, stand.obs.inputs.map(input => input.inputName)], [['Scene'], ['Mine']]);
    leavesAlone(stand, ['Scene', 'Mine']);
  }
});

test('OBS recording or streaming: nothing is made', async () => {
  for (const options of [{ recording: true }, { streaming: true }]) {
    const stand = standIn(options);
    await stand.run();
    assert.equal(stand.note(), 'obslink.setup.recording');
    assert.deepEqual(stand.types(), ['GetRecordStatus', 'GetStreamStatus']);
    assert.equal(stand.obsSetup.busy, false);
  }
});

test('a failure midway says the step and OBS\'s words, shows the scene from before and removes only its own', async () => {
  const sources = [{ inputName: 'My cam', inputKind: 'dshow_input', settings: { video_device_id: 'Webcam:value' } }];
  for (const [fail, step] of [['CreateSourceFilter', 'camera'], ['SetSceneItemTransform', 'fit'], ['CreateSceneItem', 'camera']]) {
    const stand = standIn({ fail, sources });
    await stand.run();
    assert.equal(stand.note(), 'obslink.setup.failed {"step":"obslink.setup.step.' + step + '","why":"no luck"}');
    assert.deepEqual([stand.obs.scenes, stand.obs.inputs.map(input => input.inputName), stand.obs.current], [['Scene'], ['My cam'], 'Scene'], fail);
    leavesAlone(stand, ['Scene', 'My cam']);
  }
});

test('marks OBS cannot see: the step says so, the marks go and nothing stays', async () => {
  const stand = standIn({ way: 'window', marks: false });
  await stand.run();
  assert.equal(stand.note(), 'obslink.setup.failed {"step":"obslink.setup.step.crop","why":"obslink.setup.noMarks"}');
  assert.deepEqual(plain(stand.told.filter(word => word.cmd !== 'revert').at(-1)), { cmd: 'marks' });
  assert.deepEqual([stand.obs.scenes, stand.obs.current], [['Scene'], 'Scene']);
});

test('what is left to do is named: a small output, no microphone, a key colour on the slides', async () => {
  const stand = standIn({ video: 720, mics: false, clash: true });
  await stand.run();
  assert.equal(stand.note(), 'obslink.setup.done {"scene":"Talk slides"}\nobslink.setup.small {"size":"1280 × 720"}\nobslink.setup.noMic\nobslink.setup.clash\nobslink.setup.cue {"scene":"Talk slides"}');
});

test('a blocked OBS window makes nothing; a link that closes midway does not leave the press hanging', async () => {
  const stand = standIn();
  await stand.obsSetup.run(null);
  assert.equal(stand.note(), 'obslink.setup.blocked');
  assert.deepEqual(stand.types(), []);
  stand.obsLink.socket.send = () => stand.obsLink.unlink();   // (the link closes on the first request)
  await stand.run();
  assert.equal(stand.note(), 'obslink.setup.lost {"step":"obslink.setup.step.check","why":"obslink.closed"}');
  assert.equal(stand.obsSetup.busy, false);
});

test('a group of OBS keeps its name, and storage that is blocked still keeps the picked camera', async () => {
  const stand = standIn({ way: 'window', groups: ['Talk slides'] });
  await stand.run();
  assert.deepEqual(stand.data('CreateScene'), [{ sceneName: 'Talk slides 2' }]);
  const blocked = load(['obsSetup'], { DECK_ID: 'x', localStorage: { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } } }).obsSetup;
  blocked.chooseCamera('Capture card:value');
  assert.equal(blocked.camera(), 'Capture card:value');
});

test('a recording that starts while the press runs stops it before the scene is shown', async () => {
  const stand = standIn({ way: 'window' });
  let asked = 0;
  const send = stand.obsLink.socket.send;
  stand.obsLink.socket.send = text => { if (JSON.parse(text).d.requestType === 'GetSceneList') asked = 1; send(text); };
  stand.obsSetup.idle = async () => !asked;
  await stand.run();
  assert.equal(stand.note(), 'obslink.setup.failed {"step":"obslink.setup.step.show","why":"obslink.setup.recording"}');
  assert.ok(!stand.types().includes('SetCurrentProgramScene'));
  assert.deepEqual(stand.obs.scenes, ['Scene']);
});

test('linked again while a press runs: the other OBS is asked nothing', async () => {
  const stand = standIn({ way: 'window' });
  const other = [];
  stand.obsSetup.pickWindow = async () => { Object.assign(stand.obsLink, { socket: { send: text => other.push(text), close() {} }, linked: true }); };
  await stand.run();
  assert.deepEqual(other, []);
  assert.match(stand.note(), /^obslink\.setup\.lost /);
});

test('C or Y pressed in the OBS window during the press: it stops and leaves nothing', async () => {
  const stand = standIn({ way: 'window' });
  const measure = stand.obsSetup.measure.bind(stand.obsSetup);
  stand.obsSetup.measure = async (...args) => { const found = await measure(...args); return { ...found, report: { ...found.report, way: 'later' } }; };
  await stand.run();
  assert.equal(stand.note(), 'obslink.setup.failed {"step":"obslink.setup.step.crop","why":"obslink.setup.changed"}');
  assert.deepEqual([stand.obs.scenes, stand.obs.current], [['Scene'], 'Scene']);
});

test('a scene OBS makes too late is still removed', async () => {
  const stand = standIn({ way: 'window' });
  const ask = stand.obsSetup.ask;
  stand.obsSetup.ask = function (type, data) {
    const done = ask.call(this, type, data);
    return type === 'CreateScene' ? done.then(() => { throw Object.assign(new Error('obslink.setup.noAnswer'), { late: true }); }) : done;
  };
  await stand.run();
  assert.deepEqual(stand.obs.scenes, ['Scene']);
});

// The OBS window's answer: the talk's camera place, and a key colour on the slides gives way to a free one.
function obsWindowStand(way, clashing, hasBox = true, scenes = []) {
  const { obsWindow } = load(['OBS_KEYS', 'obsWindow'], { document: { title: TITLE }, window: { innerWidth: 640, innerHeight: 360, devicePixelRatio: 1.5 },
    DECK_ID: 'x', deck: { getAttribute: () => hasBox ? 'bottom-right' : 'off' }, cameraPlaceOf: value => value, cameraPlaceFor: () => 'off',
    scenes, obsBandLayout: () => ({ box: hasBox ? box : null }) });
  Object.assign(obsWindow, { way, color: 0, clash() { return clashing.includes(this.color); }, keep() {}, update() {}, showEnd() {}, showCheck() {} });
  return obsWindow;
}

test('with the talk camera off and a camera on another slide, setup explains why it cannot key the opening', async () => {
  const slides = [false, true].map(placed => ({
    getAttribute: () => null,
    querySelector: selector => placed && selector === '.fx-webcam' ? {} : null,
  }));
  for (const way of ['opening', 'window', 'later']) {
    const obsWindow = obsWindowStand(way, [], false, slides);
    const stand = standIn({ hasCamera: false, way });
    const receive = stand.obsSetup.onReport.bind(stand.obsSetup);
    stand.obsSetup.onReport = () => receive({ ...obsWindow.setUpReport(), ratio: 1 });   // (the stand-in screenshot is at 1×)
    await stand.run();
    if (way === 'opening') {
      assert.match(stand.note(), /obslink\.setup\.placedCamera/);
      assert.deepEqual(stand.data('CreateScene'), []);
    } else {
      assert.match(stand.note(), /obslink\.setup\.done/);
      assert.deepEqual(stand.obs.inputs.map(input => input.inputKind), ['window_capture']);
    }
    assert.deepEqual(stand.data('CreateSourceFilter'), []);
  }
});

test('a talk camera beside a placed camera is still set up', () => {
  const slides = [{ getAttribute: () => null, querySelector: () => ({}) }];
  const obsWindow = obsWindowStand('opening', [], true, slides);
  assert.equal(obsWindow.setUpReport().placedCamera, undefined);
  assert.equal(obsWindow.setUpReport().overlap, true);   // (B163: the message asks to keep OBS linked)
});

test('the OBS window reports way, place, size and a key colour free of the slides', () => {
  const report = plain(obsWindowStand('opening', [0, 1]).setUpReport());
  assert.deepEqual(report, { title: TITLE, way: 'opening', box, width: 640, height: 360, ratio: 1.5, key: '#ff00ff', clash: false });
  assert.equal(obsWindowStand('later', [0]).setUpReport().key, '#0047bb');
  assert.deepEqual([obsWindowStand('opening', [0, 1, 2]).setUpReport().clash, obsWindowStand('opening', [0, 1, 2]).setUpReport().key], [true, '#00b140']);
  assert.equal(obsWindowStand('window', [0]).setUpReport().key, '#00b140');   // (no key is used)
  assert.equal(obsWindowStand('opening', [0], false).setUpReport().key, '#00b140');
});

test('the OBS window answers after the message that asked has been handled, or the answer would be dropped', async () => {
  const sent = [];
  let handling = true;
  const { obsWindow } = load(['OBS_KEYS', 'obsWindow'], { DECK_ID: 'x', setTimeout, sendToPeer: (type, payload) => { if (!handling) sent.push([type, payload]); } });
  Object.assign(obsWindow, { marks() {}, setUpReport: () => 'report' });
  obsWindow.command({ cmd: 'setup' });
  handling = false;
  await until(() => sent.length);
  assert.deepEqual(plain(sent), [['obs-setup', 'report']]);
});

test('a failed press takes its scene and source out by their ids, so another one renamed meanwhile stays', async () => {
  const stand = standIn({ way: 'window', fail: 'SetSceneItemTransform', uuids: true });
  await stand.run();
  assert.deepEqual([stand.data('RemoveInput'), stand.data('RemoveScene')], [[{ inputUuid: 'input-1' }], [{ sceneUuid: 'scene-1' }]]);
});

test('the OBS window closed during the press: it stops at once', async () => {
  const stand = standIn({ way: 'window' });
  const win = {};
  let asked = 0;
  stand.obsSetup.pause = async () => { if (++asked === 1) win.closed = true; stand.obsSetup.heard = null; };
  await stand.obsSetup.run(win);
  assert.equal(asked, 1);
  assert.match(stand.note(), /noWindow/);
});

test('a screenshot that cannot be read yet is tried again', async () => {
  const stand = standIn({ way: 'window' });
  const pixels = stand.obsSetup.pixels;
  let shots = 0;
  stand.obsSetup.pixels = async url => { if (++shots === 1) throw new Error('decode'); return pixels(url); };
  await stand.run();
  assert.match(stand.note(), /^obslink\.setup\.done/);
});

test('a press that fails gives the OBS window its key colour back', async () => {
  const stand = standIn({ fail: 'SetSceneItemTransform', changed: true });
  await stand.run();
  assert.equal(stand.told.at(-1).cmd, 'revert');
  const obsWindow = obsWindowStand('opening', [0]);
  obsWindow.marks = () => {};
  assert.equal(obsWindow.setUpReport(7).changed, true);
  obsWindow.obey({ cmd: 'revert', press: 6 });
  assert.equal(obsWindow.color, 1);   // (another press's word: nothing)
  obsWindow.obey({ cmd: 'revert', press: 7 });
  assert.equal(obsWindow.color, 0);
});

// B130
test('a scene picked while the press runs is the one a failed press shows again', async () => {
  const stand = standIn({ way: 'window', fail: 'SetSceneItemTransform' });
  stand.obs.scenes.push('Picked');
  const pick = stand.obsSetup.pickWindow.bind(stand.obsSetup);
  stand.obsSetup.pickWindow = (...args) => { stand.obs.current = 'Picked'; return pick(...args); };
  await stand.run();
  assert.equal(stand.obs.current, 'Picked');
});

test('a scene picked after the new one is shown stays when the press fails', async () => {
  for (const uuids of [false, true]) {
    const stand = standIn({ way: 'window', fail: 'SetSceneItemTransform', uuids });
    stand.obs.scenes.push('Picked');
    const measure = stand.obsSetup.measure.bind(stand.obsSetup);
    stand.obsSetup.measure = async (...args) => { const found = await measure(...args); stand.obs.current = 'Picked'; return found; };
    await stand.run();
    assert.equal(stand.obs.current, 'Picked');
    assert.deepEqual(stand.obs.scenes, ['Scene', 'Picked']);
  }
});

test('slow screenshots: the corner marks are asked to stay before each one', async () => {
  const stand = standIn({ way: 'window' });
  let shots = 0;
  const kept = [];
  stand.obsSetup.pixels = async () => { kept.push(stand.told.filter(word => word.cmd === 'marks' && word.on).length); return picture({ inside: [640, 360], top: 70, skip: ++shots < 4 ? 0 : -1 }); };
  await stand.run();
  assert.deepEqual(kept, [1, 2, 3, 4]);
  const obsWindow = obsWindowStand('window', []), asked = [];
  obsWindow.marks = on => asked.push(on);
  obsWindow.obey({ cmd: 'marks', on: true });
  obsWindow.obey({ cmd: 'marks' });
  assert.deepEqual(asked, [true, false]);
});

test('a screenshot OBS never answers, or a link lost there, is not reported as missing marks', async () => {
  for (const lost of [false, true]) {
    const stand = standIn({ way: 'window' });
    const ask = stand.obsSetup.ask;
    let shots = 0;
    stand.obsSetup.ask = function (type, data) {
      if (type !== 'GetSourceScreenshot') return ask.call(this, type, data);
      shots++;
      if (lost) stand.obsLink.unlink();
      return Promise.reject(Object.assign(new Error('obslink.setup.noAnswer'), { late: !lost }));
    };
    await stand.run();
    assert.equal(shots, 1);
    assert.match(stand.note(), lost ? /^obslink\.setup\.lost / : /noAnswer/);
  }
});

test('at 50 % browser zoom the marks are half as large and still found', () => {
  assert.deepEqual(found(picture({ inside: [640, 360], top: 35, mark: 6 }), { width: 640, height: 360, ratio: .5 }),
    { cropLeft: 0, cropTop: 35, cropRight: 0, cropBottom: 0, width: 640, height: 360 });
});

test('a talk with its camera off: the corners slides set are reported, each opening once', () => {
  const slide = (value, placed) => ({ getAttribute: () => value, querySelector: () => placed || null });
  const { obsWindow } = load(['OBS_KEYS', 'cameraPlaceOf', 'cameraPlaceFor', 'CAMERA_CORNERS', 'CAMERA_LOOK', 'CAMERA_PLACES', 'CAMERA_SIZES', 'CAMERA_SHAPES', 'CAMERA_FRAMES', 'obsLayout', 'obsBandLayout', 'obsWindow'], {
    document: { title: TITLE }, window: { innerWidth: 640, innerHeight: 360, devicePixelRatio: 1 }, DECK_ID: 'x', deck: { getAttribute: () => 'off' },
    scenes: [slide(null), slide('bottom-left'), slide('bottom-left l'), slide('top-right'), slide('off')] });
  Object.assign(obsWindow, { way: 'opening', color: 0, clash: () => false, keep() {}, update() {}, showEnd() {}, showCheck() {} });
  const report = plain(obsWindow.setUpReport());
  assert.ok(report.box.x < 320 && report.box.y > 180);   // (bottom left)
  assert.equal(report.more.length, 1);
  assert.ok(report.more[0].x > 320 && report.more[0].y < 180);
});

test('every further camera opening gets its own copy of the camera under the slides', async () => {
  const stand = standIn();
  const answer = stand.obsSetup.onReport.bind(stand.obsSetup);
  stand.obsSetup.onReport = report => answer({ ...report, more: [{ x: 500, y: 20, width: 100, height: 100 }] });
  await stand.run();
  assert.deepEqual(stand.data('CreateSceneItem'), [{ sceneName: 'Talk slides', sourceName: 'Talk slides camera' }]);
  const transforms = stand.data('SetSceneItemTransform');
  assert.equal(transforms.length, 3);
  assert.deepEqual([transforms[2].sceneItemId, transforms[2].sceneItemTransform.positionX], [77, 1500]);
  assert.deepEqual(stand.data('SetSceneItemIndex').map(item => [item.sceneItemId, item.sceneItemIndex]).at(-1), [77, 0]);
});

test('the OBS window closed while the marks are looked for: it says so, and nothing stays', async () => {
  const stand = standIn({ way: 'window', marks: false });
  const win = {};
  const pixels = stand.obsSetup.pixels;
  stand.obsSetup.pixels = async url => { win.closed = true; return pixels(url); };
  await stand.obsSetup.run(win);
  assert.match(stand.note(), /noWindow/);
  assert.deepEqual(stand.obs.scenes, ['Scene']);
});

test('a failed press asks for the key colour back, also when no answer with a change was heard', async () => {
  const stand = standIn({ fail: 'SetSceneItemTransform' });
  await stand.run();
  assert.equal(stand.told.at(-1).cmd, 'revert');
});

// B150: openings that overlap cannot each hold their own camera: the one camera on top follows the slide on show
const moves = stand => stand.data('SetSceneItemTransform').length;
const word = box => ({ way: 'opening', box, width: 640, height: 360 });

test('the camera moves to the opening of the slide on show, and back', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  const before = moves(stand), whole = { x: 0, y: 0, width: 640, height: 360, radius: '0' }, small = { x: 40, y: 250, width: 100, height: 100 };
  await stand.obsSetup.follow(word(small));   // (B205: the move's own end, not a fixed pause)
  assert.equal(moves(stand), before, 'the place it has: nothing sent, hand adjustments stay');
  const first = stand.obsSetup.follow(word(whole));
  stand.obsSetup.follow(word(whole));
  await first;
  assert.equal(moves(stand), before + 1);
  const moved = stand.data('SetSceneItemTransform').at(-1);
  assert.deepEqual([moved.sceneUuid, moved.sceneItemTransform.boundsWidth, moved.sceneItemTransform.boundsHeight], ['scene-1', 1920, 1080]);
  await stand.obsSetup.follow(word(small));   // (B205: the move's own end, not a fixed pause)
  assert.equal(moves(stand), before + 2);
});

test('the camera stays where it is without an opening, at another window size and after OBS lost its item', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  const before = moves(stand), box = { x: 0, y: 0, width: 640, height: 360 };
  for (const said of [word(null), { ...word(box), way: 'window' }, { ...word(box), width: 800 }]) await stand.obsSetup.follow(said);
  assert.equal(moves(stand), before);
  stand.refuse('SetSceneItemTransform');
  await stand.obsSetup.follow(word(box));   // (B205: the move's own end, not a fixed pause)
  assert.equal(moves(stand), before + 1);
  stand.refuse('');
  await stand.obsSetup.follow(word({ x: 40, y: 250, width: 100, height: 100, radius: '50%' }));   // (B205: the move's own end, not a fixed pause)
  assert.equal(moves(stand), before + 2, 'refused once: where the camera is stays unknown, so the next word sends again');
});

test('an opening with its own camera leaves the one on top; a place no camera has, as in a demo, takes it (review 24)', async () => {
  const other = { x: 500, y: 20, width: 100, height: 100 };
  const stand = standIn({ more: [other], uuids: true });
  await stand.run();
  const before = moves(stand);
  await stand.obsSetup.follow(word(other));   // (B205: the move's own end, not a fixed pause)
  assert.equal(moves(stand), before, 'at home, a copy shows: nothing to move');
  await stand.obsSetup.follow(word({ x: 0, y: 0, width: 640, height: 360 }));   // (B205: the move's own end, not a fixed pause)
  assert.equal(moves(stand), before + 1, 'a place no camera has');
  const home = () => stand.data('SetSceneItemTransform').at(-1).sceneItemTransform;
  await stand.obsSetup.follow(word(other));   // (B205: the move's own end, not a fixed pause)
  assert.equal(moves(stand), before + 2, 'then a copy shows: the one on top goes home, off the copy');
  assert.ok(home().boundsWidth < 1920 / 2, 'home is the small first opening');
  await stand.obsSetup.follow(word({ x: 40, y: 250, width: 100, height: 100 }));   // (B205: the move's own end, not a fixed pause)
  assert.equal(moves(stand), before + 2, 'home shows and the camera is there');
});

test('a link lost during a move does not stop the camera following for good; a failed second press keeps the first one\'s camera (review 24)', { timeout: 10000 }, async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  const { obsSetup, obsLink } = stand, socket = obsLink.socket, send = socket.send;
  socket.send = () => obsLink.unlink();
  await obsSetup.follow(word({ x: 0, y: 0, width: 640, height: 360 }));
  assert.equal(obsSetup.moving, false);
  Object.assign(obsLink, { socket, linked: true });
  socket.send = send;
  const target = obsSetup.target;
  stand.refuse('GetSpecialInputs');
  await stand.run();
  assert.equal(obsSetup.target, target);
});

test('another shape in the same place needs no move; a second press first takes the earlier camera home', async () => {
  const other = { x: 500, y: 20, width: 100, height: 100, radius: '4%' };
  const stand = standIn({ more: [other], uuids: true });
  await stand.run();
  const before = moves(stand);
  await stand.obsSetup.follow(word({ ...other, radius: '50%' }));
  assert.equal(moves(stand), before, 'its copy shows, whatever its shape');
  await stand.obsSetup.follow(word({ x: 0, y: 0, width: 640, height: 360 }));
  const sent = moves(stand);
  await stand.run();
  const home = stand.data('SetSceneItemTransform').slice(sent).filter(data => data.sceneUuid === 'scene-1');
  assert.ok(home.length && home.at(-1).sceneItemTransform.boundsWidth < 1920 / 2, 'the first scene\'s camera is home again');
});

test('a key pressed while OBS is asked for its picture size stops the press', async () => {
  const stand = standIn({ way: 'window' });
  const report = stand.obsSetup.windowReport.bind(stand.obsSetup);
  let asked = 0;
  stand.obsSetup.windowReport = async (...args) => { const answer = await report(...args); return ++asked > 2 ? { ...answer, way: 'opening' } : answer; };
  await stand.run();
  assert.match(stand.note(), /obslink\.setup\.changed/);
  assert.deepEqual(stand.obs.scenes, ['Scene']);
});

test('B pressed while OBS is asked for its picture size stops the press', async () => {
  const stand = standIn();
  const report = stand.obsSetup.windowReport.bind(stand.obsSetup);
  let asked = 0;
  stand.obsSetup.windowReport = async (...args) => { const answer = await report(...args); return ++asked > 2 ? { ...answer, key: '#0000ff' } : answer; };
  await stand.run();
  assert.match(stand.note(), /obslink\.setup\.changed/);
});

test('B pressed during a setup that makes no key does not stop it', async () => {
  const stand = standIn({ way: 'window' });
  const report = stand.obsSetup.windowReport.bind(stand.obsSetup);
  let asked = 0;
  stand.obsSetup.windowReport = async (...args) => { const answer = await report(...args); return ++asked > 2 ? { ...answer, key: '#0000ff' } : answer; };
  await stand.run();
  assert.match(stand.note(), /obslink\.setup\.done/);
});

const whole = { x: 0, y: 0, width: 640, height: 360 };

test('B176: a replacement with the same name, camera and item number on the same link cannot move', async () => {
  const stand = standIn({ overlap: true, uuids: false });
  await stand.run();
  assert.match(stand.note(), /obslink\.setup\.still/);
  assert.doesNotMatch(stand.note(), /obslink\.setup\.moves/);
  const before = moves(stand);
  stand.obs.items.set('Talk slides', stand.obs.items.get('Talk slides').map(item => ({ ...item })));
  stand.obsSetup.note = '';
  await stand.obsSetup.follow(word(whole));
  assert.equal(moves(stand), before);
  assert.match(stand.note(), /obslink\.setup\.still/);
});

test('B176: setup cannot promise a required camera move without a scene UUID', async () => {
  const stand = standIn({ overlap: true, uuids: false });
  await stand.obsSetup.follow(word(whole));
  await stand.run();
  assert.match(stand.note(), /^obslink\.setup\.failed.*setup\.still/);
  assert.equal(moves(stand), 2, 'only the initial slides and camera placement');
  assert.equal(stand.obsSetup.target, null);
});

test('B176: switching the program scene before readiness leaves the operator’s selection showing', async () => {
  const stand = standIn({ way: 'window', uuids: true });
  stand.obs.scenes.push('Picked');
  stand.refuse(type => { if (type === 'GetSpecialInputs') stand.obs.current = 'Picked'; });
  await stand.run();
  assert.match(stand.note(), /^obslink\.setup\.failed.*step\.show/);
  assert.equal(stand.obs.current, 'Picked');
});

test('B176: setup checks the camera even when it needs no move', async () => {
  const stand = standIn();
  stand.refuse(type => { if (type === 'GetSpecialInputs') stand.obs.items.get('Talk slides').pop(); });
  await stand.run();
  assert.match(stand.note(), /^obslink\.setup\.failed.*step\.camera/);
  assert.equal(stand.obsSetup.target, null);
  assert.equal(stand.obs.current, 'Scene');
});

test('B170: B does not stop an opening with no camera, and is seen while the earlier camera moves home', async () => {
  const none = standIn({ hasCamera: false });
  const report = none.obsSetup.windowReport.bind(none.obsSetup);
  let asked = 0;
  none.obsSetup.windowReport = async (...args) => { const answer = await report(...args); return ++asked > 2 ? { ...answer, key: '#0000ff' } : answer; };
  await none.run();
  assert.match(none.note(), /obslink\.setup\.done/);

  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  await stand.obsSetup.follow(word(whole));
  const ask = stand.obsSetup.windowReport.bind(stand.obsSetup), move = stand.obsSetup.move.bind(stand.obsSetup);
  let pressed = false;
  stand.obsSetup.move = (...args) => { pressed = true; return move(...args); };
  stand.obsSetup.windowReport = async (...args) => { const answer = await ask(...args); return pressed ? { ...answer, key: '#0000ff' } : answer; };
  stand.obsSetup.latest = null;
  await stand.run();
  assert.match(stand.note(), /obslink\.setup\.changed/);
  assert.equal(stand.obs.current, 'Talk slides');
  assert.deepEqual(stand.obs.scenes, ['Scene', 'Talk slides']);
  assert.equal(stand.data('SetSceneItemTransform').at(-1).sceneItemTransform.boundsWidth, 1920);
  assert.equal(stand.obsSetup.target.at, JSON.stringify(whole));
});

test('B180: another display scale during the press stops it', async () => {
  const stand = standIn();
  const report = stand.obsSetup.windowReport.bind(stand.obsSetup);
  let asked = 0;
  stand.obsSetup.windowReport = async (...args) => { const answer = await report(...args); return ++asked > 2 ? { ...answer, ratio: 1.25 } : answer; };
  await stand.run();
  assert.match(stand.note(), /obslink\.setup\.changed/);
});

test('B167, B176: a second press names the earlier scene whose camera stays away or no longer moves', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  await stand.obsSetup.follow(word(whole));
  stand.obsSetup.latest = null;
  const move = stand.obsSetup.move.bind(stand.obsSetup);
  let tries = 0;
  stand.obsSetup.move = () => { tries++; return Promise.resolve(null); };
  await stand.run();
  stand.obsSetup.move = move;
  assert.equal(tries, 2);
  assert.match(stand.note(), /obslink\.setup\.stuck \{"scene":"Talk slides"\}\nobslink\.setup\.still \{"scene":"Talk slides"\}/);
});

test('B177: the camera goes to the slide on show before setup says ready', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.obsSetup.follow(word(whole));
  await stand.run();
  assert.equal(stand.data('SetSceneItemTransform').at(-1).sceneItemTransform.boundsWidth, 1920);
});

test('I29, B184: replacing the camera item on the same connection invalidates the previous check', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  const before = moves(stand);
  stand.obs.items.get('Talk slides')[1].sourceName = 'Desktop';
  await stand.obsSetup.follow(word(whole));
  assert.equal(moves(stand), before);
});

test('I29: matching names and item numbers after reconnect need a matching scene UUID', async () => {
  for (const uuids of [false, true]) {
    const stand = standIn({ overlap: true, uuids });
    await stand.run();
    const before = moves(stand);
    stand.obsLink.socket = { ...stand.obsLink.socket };
    await stand.obsSetup.follow(word(whole));
    assert.equal(moves(stand), before + Number(uuids));
    if (uuids) assert.equal(stand.data('SetSceneItemTransform').at(-1).sceneUuid, 'scene-1');
    else {
      assert.match(stand.note(), /obslink\.setup\.still/);
      stand.obsSetup.latest = null;
      await stand.run();
      assert.match(stand.note(), /obslink\.setup\.stuck/);
      assert.ok(stand.data('SetSceneItemTransform').slice(before).every(data => data.sceneName === 'Talk slides 2'));
    }
  }
});

test('I29: a different scene UUID with matching item details does not establish ownership', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  stand.obsLink.socket = { ...stand.obsLink.socket };
  const tell = stand.obsSetup.tell.bind(stand.obsSetup), before = moves(stand);
  stand.obsSetup.tell = async (type, data) => type === 'GetSceneList'
    ? { scenes: [{ sceneName: 'Talk slides', sceneUuid: 'different' }] } : tell(type, data);
  await stand.obsSetup.follow(word(whole));
  assert.equal(moves(stand), before);
});

test('I29: a press cannot send a camera check or a move over a replacement link', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  await stand.obsSetup.follow(word(whole));
  const ask = stand.obsSetup.ask.bind(stand.obsSetup);
  let at;
  stand.obsSetup.ask = async (...args) => {
    const answer = await ask(...args);
    if (args[0] === 'GetSpecialInputs') {
      at = stand.types().length;
      stand.obsLink.socket = { ...stand.obsLink.socket };
    }
    return answer;
  };
  await stand.run();
  assert.ok(at);
  assert.deepEqual(stand.types().slice(at), []);
  assert.match(stand.note(), /obslink\.setup\.lost/);
});

test('I29: reconnecting at the final window check cannot place the new camera on another OBS', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  const setup = stand.obsSetup, report = setup.windowReport.bind(setup);
  await setup.follow(word(whole));
  let at;
  setup.windowReport = async (...args) => {
    const answer = await report(...args);
    if (stand.types().includes('GetSpecialInputs')) {
      at = stand.types().length;
      stand.obsLink.socket = { ...stand.obsLink.socket };
    }
    return answer;
  };
  await stand.run();
  assert.ok(at);
  assert.deepEqual(stand.types().slice(at), []);
  assert.equal(setup.target, null);
  assert.match(stand.note(), /obslink\.setup\.lost/);
});

test('B170: setup waits for the pending move, returns that camera home and follows the slide in the new scene', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  const setup = stand.obsSetup, move = setup.move.bind(setup);
  let release;
  const held = new Promise(done => { release = done; });
  setup.move = async (...args) => { await held; return move(...args); };
  const before = stand.types().length;
  const following = setup.follow(word(whole)), pressing = stand.run();
  const requests = stand.types().slice(before);
  release();
  await Promise.all([following, pressing]);
  assert.deepEqual(requests, []);
  const camera = stand.data('SetSceneItemTransform').filter(data => data.sceneItemId === 2 || data.sceneItemId === 77);
  assert.deepEqual(camera.filter(data => data.sceneName === 'Talk slides' || data.sceneUuid === 'scene-1').map(data => data.sceneItemTransform.boundsWidth), [300, 1920, 300]);
  assert.equal(camera.filter(data => data.sceneUuid === 'scene-2').at(-1).sceneItemTransform.boundsWidth, 1920);
  assert.match(stand.note(), /obslink\.setup\.done/);
});

test('B177: refusal of the current opening fails setup and keeps the previous scene and position', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  const setup = stand.obsSetup, previous = setup.target;
  await setup.follow(word(whole));
  stand.refuse((type, data) => type === 'SetSceneItemTransform' && data.sceneUuid === 'scene-2' && data.sceneItemId === 77 && data.sceneItemTransform.boundsWidth === 1920);
  await stand.run();
  assert.match(stand.note(), /obslink\.setup\.failed.*step\.camera.*no luck/);
  assert.doesNotMatch(stand.note(), /obslink\.setup\.(done|moves)/);
  assert.equal(setup.target, previous);
  assert.equal(stand.obs.current, 'Talk slides');
  assert.deepEqual(stand.obs.scenes, ['Scene', 'Talk slides']);
  assert.equal(stand.data('SetSceneItemTransform').filter(data => data.sceneUuid === 'scene-1').at(-1).sceneItemTransform.boundsWidth, 1920);
});

test('B177: setup waits for the last slide change during a move', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  const setup = stand.obsSetup, move = setup.move.bind(setup);
  await setup.follow(word(whole));
  setup.move = async (...args) => {
    const answer = await move(...args);
    await setup.follow(word({ ...whole, width: 320 }));
    return answer;
  };
  await stand.run();
  assert.match(stand.note(), /obslink\.setup\.done/);
  assert.equal(stand.data('SetSceneItemTransform').at(-1).sceneItemTransform.boundsWidth, 960);
});

test('B177: an unknown or mismatched opening cannot confirm an overlapping camera', async () => {
  for (const latest of [null, { ...word(whole), width: 800 }]) {
    const stand = standIn({ overlap: true, uuids: true });
    stand.obs.silent = true;
    stand.obsSetup.latest = latest;
    await stand.run();
    assert.match(stand.note(), /obslink\.setup\.failed/);
    assert.equal(stand.obs.current, 'Scene');
  }
});

test('B176: no earlier camera instructions for a deleted item or a scene whose name is reused', async () => {
  for (const deleted of ['item', 'scene']) {
    const stand = standIn({ overlap: true, uuids: true });
    await stand.run();
    await stand.obsSetup.follow(word(whole));
    if (deleted === 'scene') stand.obs.scenes.pop();
    else stand.obs.items.get('Talk slides').pop();
    await stand.run();
    assert.match(stand.note(), /obslink\.setup\.done/);
    assert.doesNotMatch(stand.note(), /obslink\.setup\.(stuck|still)/);
  }
});

test('B176: an older saved target has no source, name or moves flag', async () => {
  const stand = standIn({ overlap: true, uuids: true });
  await stand.run();
  await stand.obsSetup.follow(word(whole));
  const { source, name, moves: flag, ...saved } = stand.obsSetup.target;
  stand.obsSetup.keepTarget(saved);
  const before = moves(stand);
  await stand.run();
  assert.doesNotMatch(stand.note(), /undefined/);
  assert.match(stand.note(), /obslink\.setup\.stuck/);
  assert.ok(stand.data('SetSceneItemTransform').slice(before).every(data => data.sceneUuid !== 'scene-1'));
});
