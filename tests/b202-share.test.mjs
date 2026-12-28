
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

function share(editorNarration = {}) {
  let dialog = null;
  const read = new EventTarget(), pack = new EventTarget();
  read.isConnected = false;
  pack.isConnected = false;
  const document = { createElement: () => new EventTarget() };
  const editor = {
    element: { querySelector: () => dialog },
    closeDialog() {
      if (dialog) dialog.hidden = true;
      read.isConnected = false;
      pack.isConnected = false;
    },
  };
  const editorCommands = { runCommand(id) {
    if (!['reading-version', 'show-pack', 'print-cues'].includes(id)) return;
    const button = id === 'reading-version' ? read : id === 'show-pack' ? pack : null;
    if (button) button.isConnected = true;
    dialog = {
      hidden: false, classList: { add() {} },
      querySelector(selector) {
        if (selector === '.reading-save' && id === 'reading-version') return read;
        if (selector === '.pack-save' && id === 'show-pack') return pack;
        if (selector === '.editor-dialog-head') return { prepend() {} };
        return null;
      },
    };
  } };
  const { editorShare, SHARE_CARDS } = load(['COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'SHARE_PRIVATE', 'shareHolds', 'SHARE_CARDS', 'editorShare'], {
    editor, editorCommands, document, ui: key => key, hasPresenterView: () => true,
    editorNarration, runSafely: (name, work) => work(),
    readingVersion: {}, outputScope: { run: (choice, run) => run(), choice: () => null },
  });
  const run = (id, variant) => {
    const card = SHARE_CARDS.find(card => card.id === id);
    editorShare.chosen[id] = { variant, language: '' };
    editorShare.run(card);
  };
  const fileMade = () => editorShare.commit({ detail: { size: 15, download: true } });
  return { editorShare, SHARE_CARDS, editor, read, pack, run, fileMade };
}

test('36: the Narrated lesson card leaves the speaker notes choice open', () => {
  const { editorShare } = share();
  assert.equal(editorShare.contents({ narrated: true }).out.includes('share.privNotes'), false);
  assert.equal(editorShare.contents({ narrated: true, notesTranscript: false }).out.includes('share.privNotes'), true);
});

for (const [id, variant] of [['video', 'auto'], ['print', 'cues'], ['reading', 'plain'], ['elsewhere', 'one']]) {
  test('37: unrelated downloads are not attributed to an uncompleted ' + id + ' action', () => {
    const { editorShare, editor, run, fileMade } = share();
    run(id, variant);
    editor.closeDialog();
    fileMade();
    assert.equal(editorShare.made[id], undefined);
  });
}

test('37: reading and show pack saves update Last made from their own file, not from another download', () => {
  const { editorShare, editor, read, pack, run, fileMade } = share();
  run('reading', 'plain');
  read.dispatchEvent(new Event('click'));
  fileMade();
  assert.equal(editorShare.made.reading, undefined);
  read.shareMade(21, 'notes');
  assert.deepEqual([editorShare.made.reading.size, editorShare.made.reading.variant], [21, 'notes']);
  run('elsewhere', 'one');
  pack.dispatchEvent(new Event('click'));
  editor.closeDialog();
  fileMade();
  assert.equal(editorShare.made.elsewhere, undefined);
  pack.shareMade(42);
  assert.equal(editorShare.made.elsewhere.size, 42);
});

test('a copy refused while a narration is kept is not credited with a later download', () => {
  const { editorShare, run, fileMade } = share();
  const { beforeSave } = load(['beforeSave'], { editorShare, showToast() {}, ui: key => key });
  run('audience', 'notes');
  assert.equal(beforeSave.call({ state: 'idle', taking: 1 }), false);
  fileMade();
  assert.equal(editorShare.made.audience, undefined);
});

test('the Narrated lesson is credited with its own file only, not with a download while its question is open or after it', () => {
  let finish;
  const { editorShare, SHARE_CARDS, run, fileMade } = share({ exportCopy: made => { finish = made; } });
  run('selfrunning', 'one');
  fileMade();
  assert.equal(editorShare.made.selfrunning, undefined);
  finish(38, false);
  assert.equal(SHARE_CARDS.find(card => card.id === 'selfrunning').variants[0][2], 'narrated-copy', 'the assistant finds the card by its command');
  assert.deepEqual([editorShare.made.selfrunning.size, editorShare.made.selfrunning.download], [38, false]);
});

test('37: closing a reading window while its file is being built clears Last made tracking', () => {
  const { editorShare, editor, read, run, fileMade } = share();
  run('reading', 'plain');
  read.dispatchEvent(new Event('click'));
  editor.closeDialog();
  fileMade();
  assert.equal(editorShare.made.reading, undefined);
});
