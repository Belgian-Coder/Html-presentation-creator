// Picture from the web (src/js/19b-web-pictures.js): licences, result mapping and credits, on recorded answers (no network).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const recorded = JSON.parse(readFileSync(new URL('./fixtures/web-pictures.json', import.meta.url), 'utf8'));
const api = load(['escapeHtml', 'WEB_LICENCE_NAMES', 'webPictureLicence', 'webPlainText', 'openverseResults', 'commonsResults', 'webPictureCredit', 'webPictureCaption', 'creditHtml', 'pictureCreditsOf']);

test('licences: only CC0, public domain, CC BY and CC BY-SA pass', () => {
  const cases = { by: 'by', 'by-sa': 'by-sa', cc0: 'cc0', pdm: 'pdm', 'CC BY-SA 4.0': 'by-sa', 'CC BY 2.0': 'by', 'CC BY-SA 3.0 ee': 'by-sa', 'cc-by-sa-4.0': 'by-sa',
    CC0: 'cc0', 'Public domain': 'pdm', 'PD-US': 'pdm', 'by-nc': '', 'by-nd': '', 'by-nc-sa': '', 'CC BY-NC 2.0': '', 'CC BY-ND 4.0': '', GFDL: '', 'sampling+': '', '': '' };
  for (const [text, code] of Object.entries(cases)) assert.equal(api.webPictureLicence(text), code, text);
});

test('Openverse: NC and ND results are left out; each keeps its credit parts and download order', () => {
  const list = plain(api.openverseResults(recorded.openverse));
  const all = recorded.openverse.results.length;
  assert.ok(all > list.length && list.length > 0);
  assert.ok(list.every(item => ['cc0', 'pdm', 'by', 'by-sa'].includes(item.licence)));
  const first = list[0];
  assert.equal(first.title, 'Lighthouse');
  assert.equal(first.author, 'Kenneth Moore Photography');
  assert.equal(first.licenceName, 'CC BY 2.0');
  assert.equal(first.downloads[0], 'https://live.staticflickr.com/8530/8486376375_6ba6d387a8_b.jpg');
  assert.match(first.downloads[1], /\/thumb\/\?full_size=true$/);
  assert.match(first.downloads[2], /\/thumb\/$/);
});

test('Wikimedia Commons: HTML authors become plain text, large pictures download as 1920 px thumbnails first', () => {
  const list = plain(api.commonsResults(recorded.commons));
  assert.equal(list.length, 4);
  assert.equal(list[0].title, 'Leuchtturm in Westerheversand crop');   // (in the order the search ranked them: index 1 first)
  const first = list.find(item => item.id === '40139206');
  assert.equal(first.title, 'Osmussaar. Lighthouse.');
  assert.ok(!/[<>]/.test(first.author) && first.author.length > 0);
  assert.equal(first.licence, 'by-sa');
  assert.equal(first.licenceName, 'CC BY-SA 3.0 ee');
  assert.equal(first.page, 'https://commons.wikimedia.org/wiki/File:Osmussaar._Lighthouse..jpg');
  assert.match(first.downloads[0], /\/1920px-Osmussaar\._Lighthouse\.\.jpg$/);
  assert.ok(first.downloads.every(url => !url.includes('?')));
  assert.match(first.downloads[first.downloads.length - 1], /\/330px-/);
});

test('credits: full line with licence address and source, short caption, links in HTML', () => {
  const item = plain(api.openverseResults(recorded.openverse))[0];
  const credit = api.webPictureCredit(item);
  assert.equal(credit, 'Lighthouse · Kenneth Moore Photography · CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/) · https://www.flickr.com/photos/50276595@N03/8486376375');
  assert.equal(api.webPictureCaption(item), 'Lighthouse · Kenneth Moore Photography · CC BY 2.0');
  const html = api.creditHtml('A <b> · CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/).');
  assert.match(html, /^A &lt;b&gt; · CC BY 2\.0 \(<a href="https:\/\/creativecommons\.org\/licenses\/by\/2\.0\/" target="_blank" rel="noopener noreferrer">/);
  assert.match(html, /<\/a>\)\.$/);
});

test('pictureCreditsOf: each credit once, with the slides that use it', () => {
  const element = (credit, icon) => ({ getAttribute: name => (name === 'data-credit' ? credit : name === 'data-icon-credit' ? icon : null) });
  const scene = list => ({ querySelectorAll: () => list });
  const found = plain(api.pictureCreditsOf([scene([element('A'), element('A')]), scene([element(null, 'Icon B')]), scene([element('A')])]));
  assert.deepEqual(found, [{ text: 'A', slides: [0, 2] }, { text: 'Icon B', slides: [1] }]);
});
