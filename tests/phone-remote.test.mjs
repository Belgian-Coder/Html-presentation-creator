// Unit tests of Phone as remote's codes (12d-phone-remote-codec.js): a description packed or deflated, split into QR chunks and joined, the typed code, the phone's messages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { remoteCodec } = load(['remoteCodec'], { TextEncoder, TextDecoder, btoa, atob, Blob, Response, CompressionStream, DecompressionStream, Uint8Array });

const FINGERPRINT = Array.from({ length: 32 }, (unused, index) => (index * 37 + 11) & 255).map(byte => byte.toString(16).toUpperCase().padStart(2, '0')).join(':');
// an offer as Chrome writes it for one data channel (host candidates only: no STUN)
const OFFER = ['v=0', 'o=- 8086219425316412089 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=extmap-allow-mixed', 'a=msid-semantic: WMS',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
  'a=candidate:1467250027 1 udp 2122260223 1f4712db-ea17-4bcf-a596-105139dfd8bf.local 54321 typ host generation 0 network-id 1',
  'a=candidate:1467250028 1 udp 2122194687 192.168.1.20 50000 typ host generation 0 network-id 2',
  'a=candidate:435653019 1 tcp 1518280447 192.168.1.20 9 typ host tcptype active generation 0 network-id 2',
  'a=candidate:2 1 udp 2122129151 fe80::1 50001 typ host generation 0',
  'a=ice-ufrag:Wz7q', 'a=ice-pwd:4Qn5Kp2sW9xY1bC8dE3fG6hJ', 'a=ice-options:trickle', 'a=fingerprint:sha-256 ' + FINGERPRINT,
  'a=setup:actpass', 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144'].join('\r\n') + '\r\n';

test('remoteCodec.parseSdp keeps ICE, fingerprint, setup and the UDP host candidates', () => {
  const info = plain(remoteCodec.parseSdp(OFFER));
  assert.equal(info.ufrag, 'Wz7q');
  assert.equal(info.pwd, '4Qn5Kp2sW9xY1bC8dE3fG6hJ');
  assert.equal(info.setup, 'actpass');
  assert.equal(info.fingerprint.length, 32);
  assert.deepEqual(info.candidates, [{ address: '1f4712db-ea17-4bcf-a596-105139dfd8bf.local', port: 54321 }, { address: '192.168.1.20', port: 50000 }, { address: 'fe80::1', port: 50001 }]);
});

test('remoteCodec.parseSdp gives null for a description with audio or another fingerprint', () => {
  assert.equal(remoteCodec.parseSdp(OFFER.replace('m=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'm=audio 9 UDP/TLS/RTP/SAVPF 111')), null);
  assert.equal(remoteCodec.parseSdp(OFFER.replace('sha-256', 'sha-1')), null);
  assert.equal(remoteCodec.parseSdp(OFFER.replace('a=mid:0', 'a=mid:data')), null);
});

test('remoteCodec.pack and unpack: the same parts back, a phone answer in under 90 bytes', () => {
  const info = remoteCodec.parseSdp(OFFER);
  assert.deepEqual(plain(remoteCodec.unpack(remoteCodec.pack(info))), plain(info));
  const answer = { ...info, setup: 'active', candidates: info.candidates.slice(0, 1) };
  assert.ok(remoteCodec.pack(answer).length < 90);
  assert.throws(() => remoteCodec.unpack(remoteCodec.pack(info).slice(0, 20)));
});

test('remoteCodec.pack version 2: ICE texts as their base64 bytes, version 1 codes still read, odd texts fall back to version 1', () => {
  const info = remoteCodec.parseSdp(OFFER), answer = { ...info, setup: 'active', candidates: info.candidates.slice(0, 1) };
  const packed = remoteCodec.pack(answer);
  assert.equal(packed[0], 2 + 16 * 1);
  assert.ok(packed.length <= 76, packed.length + ' bytes');
  assert.deepEqual(plain(remoteCodec.unpack(packed)), plain(answer));
  // a version 1 code, as an older copy of the file makes it
  const text = value => { const bytes = Array.from(new TextEncoder().encode(value)); return [bytes.length, ...bytes]; };
  const v1 = Uint8Array.from([1, 1, ...text('Wz7q'), ...text('4Qn5Kp2sW9xY1bC8dE3fG6hJ'), ...answer.fingerprint, 1, 4, 192, 168, 1, 20, 195, 80]);
  assert.deepEqual(plain(remoteCodec.unpack(v1)), plain({ ...answer, candidates: [{ address: '192.168.1.20', port: 50000 }] }));
  const odd = { ...answer, ufrag: 'abc', pwd: 'x'.repeat(200) };   // (not base64 bytes, and too long for version 2)
  assert.equal(remoteCodec.pack(odd)[0], 1);
  assert.deepEqual(plain(remoteCodec.unpack(remoteCodec.pack(odd))), plain(odd));
});

test('remoteCodec.buildSdp writes a description that parses to the same parts', () => {
  const info = remoteCodec.parseSdp(OFFER);
  const again = remoteCodec.parseSdp(remoteCodec.buildSdp(info));
  assert.deepEqual(plain(again), plain(info));
  assert.match(remoteCodec.buildSdp(info), /^v=0\r\n[\s\S]*a=setup:actpass\r\n[\s\S]*\r\n$/);
});

test('remoteCodec.encode and decode: packed ("c") for a data channel, deflated ("z") for anything else', async () => {
  const body = await remoteCodec.encode(OFFER);
  assert.equal(body[0], 'c');
  assert.match(body, /^c[A-Za-z0-9_-]+$/);
  assert.deepEqual(plain(remoteCodec.parseSdp(await remoteCodec.decode(body))), plain(remoteCodec.parseSdp(OFFER)));
  const odd = OFFER.replace('a=mid:0', 'a=mid:data');
  const deflated = await remoteCodec.encode(odd);
  assert.equal(deflated[0], 'z');
  assert.ok(deflated.length < odd.length);
  assert.equal(await remoteCodec.decode(deflated), odd);
  await assert.rejects(() => remoteCodec.decode('xAAAA'));
});

test('packed phone codes reject line breaks and spaces in ICE fields and invalid ports', async () => {
  const info = remoteCodec.parseSdp(OFFER);
  for (const change of [
    { ufrag: 'abcd\r\na=extra' }, { pwd: info.pwd + ' more' },
    { candidates: [{ address: 'host.local\r\na=extra', port: 1234 }] },
    { candidates: [{ address: 'two words', port: 1234 }] },
    { candidates: [{ address: 'host.local', port: 0 }] },
  ]) {
    const body = 'c' + remoteCodec.toBase64url(remoteCodec.pack({ ...info, ...change }));
    await assert.rejects(remoteCodec.decode(body), /bad sdp|bad candidate/);
  }
});
test('deflated phone descriptions stop at 64 KiB of decoded bytes', async () => {
  const odd = OFFER.replace('a=mid:0', 'a=mid:data') + 'a=extra:';
  const limit = odd + 'x'.repeat(65536 - odd.length - 2) + '\r\n';
  assert.equal(await remoteCodec.decode(await remoteCodec.encode(limit)), limit);
  await assert.rejects(remoteCodec.decode(await remoteCodec.encode(limit.replace('xx', '€x'))), /code too large/);
});
test('packed descriptions stop at 64 KiB after rebuilding candidate lines', async () => {
  const info = remoteCodec.parseSdp(OFFER), address = ('a'.repeat(55) + '.').repeat(4) + 'local';
  info.candidates = Array.from({ length: 255 }, (_, index) => ({ address, port: 4000 + index }));
  const body = 'c' + remoteCodec.toBase64url(remoteCodec.pack(info));
  assert.ok(body.length < 96 * 1024 && remoteCodec.buildSdp(info).length > 64 * 1024);
  await assert.rejects(remoteCodec.decode(body), /code too large/);
});

test('256 candidates round trip without wrapping the packed count', async () => {
  const info = remoteCodec.parseSdp(OFFER);
  info.candidates = Array.from({ length: 256 }, (_, index) => ({ address: '192.168.1.1', port: 4000 + index }));
  const sdp = remoteCodec.buildSdp(info);
  assert.equal(await remoteCodec.decode(await remoteCodec.encode(sdp)), sdp);
});

test('a bare carriage return cannot hide another media line in a whole description', async () => {
  const bytes = await remoteCodec.deflate(OFFER + 'a=note:x\rm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n');
  await assert.rejects(remoteCodec.decode('z' + remoteCodec.toBase64url(bytes)), /bad sdp/);
});

test('typed codes bound raw paste and decoded body independently', async () => {
  const typed = remoteCodec.typedCode(await remoteCodec.encode(OFFER));
  assert.ok(remoteCodec.bodyOfTyped(typed.padEnd(256 * 1024, ' ')) === null);
  for (const prefix of [2, 122]) {
    const bytes = new Uint8Array(72 * 1024 + (prefix === 122 ? 1 : 0));
    bytes[0] = prefix;
    assert.ok(remoteCodec.bodyOfTyped(remoteCodec.toBase32(bytes)) === null);
  }
});

test('QR codes reject oversized links and combinations before saving to the phone', () => {
  const half = 'A'.repeat(48 * 1024), first = 'R1Oab12' + half, second = 'R1Oab22' + half + 'A';
  const writes = [], errors = [];
  const { phoneRemotePad: pad } = load(['phoneRemotePad'], {
    remoteCodec, DECK_ID: 'test', storage: { read() {}, write: (key, value) => writes.push(value) },
    remoteScanner: { stop() {} },
  });
  pad.say = key => errors.push(key);
  pad.answer = () => assert.fail('oversized offer');
  pad.takeOffer(first);
  pad.takeOffer(second);
  assert.equal(writes.length, 1);
  assert.equal(errors.at(-1), 'remote.badCode');
  assert.ok(!remoteCodec.parseChunk('#R1Oab11' + half + half + 'A'));
  assert.ok(!remoteCodec.join([first, second].map(text => remoteCodec.parseChunk(text)), 'O', 'ab'));
});

test('deflated phone codes must describe a data channel', async () => {
  for (const text of ['garbage', OFFER + 'm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n', OFFER.replace('Wz7q', 'two words')]) {
    await assert.rejects(remoteCodec.decode(await remoteCodec.encode(text)), /bad sdp/);
  }
});

test('remoteCodec.split and join: chunks of one code in any order, another code left out', async () => {
  const body = 'c' + 'A'.repeat(250);
  const chunks = remoteCodec.split('O', 'k3', body, 100);
  assert.equal(chunks.length, 3);
  assert.ok(chunks.every(chunk => chunk.startsWith('R1Ok3') && chunk.length <= 107));
  const parsed = chunks.map(chunk => remoteCodec.parseChunk(chunk));
  assert.equal(remoteCodec.join(parsed.slice(0, 2), 'O', 'k3'), null);
  const stranger = remoteCodec.parseChunk(remoteCodec.split('O', 'zz', 'cBBB', 100)[0]);
  assert.equal(remoteCodec.join([parsed[2], stranger, parsed[0], parsed[1]], 'O', 'k3'), body);
  assert.equal(remoteCodec.split('O', 'k3', 'c' + 'A'.repeat(2000), 100), null);
});

test('remoteCodec.parseChunk reads a chunk alone or at the end of an address', () => {
  assert.deepEqual(plain(remoteCodec.parseChunk('https://example.com/deck.html?view=remote#R1Ok312cAb_-')), { kind: 'O', id: 'k3', index: 1, count: 2, data: 'cAb_-' });
  assert.equal(remoteCodec.parseChunk('R1Ok331cAb'), null);
  assert.equal(remoteCodec.parseChunk('hello'), null);
});

test('remoteCodec.typedCode and bodyOfTyped: base32 in groups, typed in lower case with dashes', async () => {
  const info = { ...remoteCodec.parseSdp(OFFER), setup: 'active' };
  const body = 'c' + remoteCodec.toBase64url(remoteCodec.pack(info));
  const typed = remoteCodec.typedCode(body);
  assert.match(typed, /^[A-Z2-7]{1,4}( [A-Z2-7]{1,4})*$/);
  assert.equal(remoteCodec.bodyOfTyped(typed.toLowerCase().replace(/ /g, '-')), body);
  assert.equal(remoteCodec.bodyOfTyped('hello world!'), null);
  assert.equal(remoteCodec.bodyOfTyped('AAAA'), null);
  const answer = { ...info, candidates: info.candidates.slice(0, 1) };
  const short = remoteCodec.typedCode('c' + remoteCodec.toBase64url(remoteCodec.pack(answer))).replace(/ /g, '');
  assert.ok(short.length <= 122, short.length + ' letters to type for a phone answer');   // (version 1 with the "c": 136)
  const v1body = 'c' + remoteCodec.toBase64url(Uint8Array.from([1, 1, 4, 87, 122, 55, 113, 24, ...new TextEncoder().encode('4Qn5Kp2sW9xY1bC8dE3fG6hJ'), ...answer.fingerprint, 0]));
  assert.equal(remoteCodec.bodyOfTyped(remoteCodec.typedCode(v1body)), v1body);
});

test('remoteCodec.pairId: the same 2-letter id from the offer typed on the phone as on the laptop; a QR chunk carries it', async () => {
  const body = await remoteCodec.encode(OFFER), typed = remoteCodec.typedCode(body);
  const id = remoteCodec.pairId(body);
  assert.match(id, /^[a-z2-9]{2}$/);
  assert.equal(remoteCodec.pairId(remoteCodec.bodyOfTyped(typed)), id);
  assert.equal(remoteCodec.parseChunk(remoteCodec.split('O', id, body, 400)[0]).id, id);
  assert.equal(remoteCodec.parseChunk(typed.split(' ')[0]), null);   // (the phone tells a typed code from pasted chunks)
  assert.ok(typed.replace(/ /g, '').length < 200, typed.length + ' characters to type');
});

test('remoteCodec.action maps the phone messages and refuses the rest', () => {
  assert.deepEqual(plain(remoteCodec.action({ t: 'next' }, 10, 1600, 900)), { kind: 'next' });
  assert.deepEqual(plain(remoteCodec.action({ t: 'prev' }, 10, 1600, 900)), { kind: 'back' });
  assert.deepEqual(plain(remoteCodec.action({ t: 'go', index: 3 }, 10, 1600, 900)), { kind: 'go', index: 3 });
  assert.equal(remoteCodec.action({ t: 'go', index: 10 }, 10, 1600, 900), null);
  assert.equal(remoteCodec.action({ t: 'go', index: '2' }, 10, 1600, 900), null);
  assert.deepEqual(plain(remoteCodec.action({ t: 'black', on: true }, 10, 1600, 900)), { kind: 'blank', on: true });
  assert.deepEqual(plain(remoteCodec.action({ t: 'pointer', on: true, x: 0.5, y: 2 }, 10, 1600, 900)), { kind: 'pointer', on: true, x: 800, y: 900 });
  assert.deepEqual(plain(remoteCodec.action({ t: 'pointer', on: false }, 10, 1600, 900)), { kind: 'pointer', on: false });
  assert.deepEqual(plain(remoteCodec.action({ t: 'demo', on: true }, 10, 1600, 900)), { kind: 'demo', on: true });
  assert.equal(remoteCodec.action({ t: 'eval', code: 'x' }, 10, 1600, 900), null);
  assert.equal(remoteCodec.action(null, 10, 1600, 900), null);
});

test('the phone\'s finger lifted while the editor is open lets the pointer go', () => {
  let editorOpen = false;
  const pointerTools = { spotlight: false, changed() {}, render() {}, send() {} };
  const page = load(['remoteCodec', ['receive', '12d-phone-remote.js'], ['point', '12d-phone-remote.js']],
    { scenes: [], CONFIG: { stage: { width: 100, height: 100 } }, editorIsOpen: () => editorOpen, pointerTools });
  const remote = { pointerOn: false, sendState() {}, point: page.point, receive: page.receive };
  remote.receive(JSON.stringify({ t: 'pointer', on: true, x: 0.5, y: 0.5 }));
  assert.equal(pointerTools.spotlight, true);
  editorOpen = true;
  remote.receive(JSON.stringify({ t: 'pointer', on: false }));
  assert.equal(pointerTools.spotlight, false);
  assert.equal(remote.pointerOn, false);
});
