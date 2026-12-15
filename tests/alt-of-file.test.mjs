// The alt text made from a picture's file name (editorCanvas.altOfFile, src/js/18-editor-canvas-2.js): camera and screenshot names say nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { altOfFile } = load([['altOfFile', '18-editor-canvas-2.js']]);
const alt = name => altOfFile({ name });

test('a meaningful name becomes words', () => {
  assert.equal(alt('team-photo_2024.jpg'), 'team photo 2024');
  assert.equal(alt('Sales chart.png'), 'Sales chart');
});

test('a camera, scan or number name says nothing', () => {
  for (const name of ['IMG_1234.jpg', 'DSC0012.JPG', 'image (3).png', 'photo.png', '123.png', 'untitled.png']) assert.equal(alt(name), '', name);
});

test('a screenshot name in English, Dutch, German, French or Spanish says nothing', () => {
  for (const name of ['Screenshot 2024-01-02.png', 'Schermafbeelding 2024.png', 'Bildschirmfoto 2024.png', 'Capture d’écran 2024.png', 'Captura de pantalla 2024.png', 'WhatsApp Image 2024.jpeg'])
    assert.equal(alt(name), '', name);
});

test('a real description with a number keeps its words; a camera name with words after the number is still empty', () => {
  assert.equal(alt('Photo of our 2024 team.jpg'), 'Photo of our 2024 team');
  assert.equal(alt('image of chart 2023.png'), 'image of chart 2023');
  assert.equal(alt('IMG_1234 edited.jpg'), '');
  assert.equal(alt('DSC_0012 copy.jpg'), '');
});
