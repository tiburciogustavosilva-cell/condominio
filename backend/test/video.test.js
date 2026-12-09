// Validação do vídeo da encomenda (função pura). Rode: node test/video.test.js
const assert = require('assert');
const { lerVideo } = require('../src/utils/video');

const url = (mime, buf) => `data:${mime};base64,${buf.toString('base64')}`;
const webm = Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.alloc(20)]);
const mp4 = Buffer.concat([Buffer.alloc(4), Buffer.from('ftypisom'), Buffer.alloc(20)]);
const status = (fn) => { try { fn(); } catch (e) { return e.status ?? e.statusCode; } };

assert.equal(lerVideo(url('video/webm;codecs=vp8', webm)).videoMime, 'video/webm', 'codecs no mime');
assert.deepEqual(lerVideo(url('video/mp4', mp4)).video, mp4);
assert.equal(status(() => lerVideo(url('video/mp4', webm))), 400, 'assinatura não bate');
assert.equal(status(() => lerVideo(url('image/png', webm))), 400, 'mime não aceito');
assert.equal(status(() => lerVideo(url('video/webm', Buffer.concat([webm, Buffer.alloc(8 * 1024 * 1024)])))), 400, '> 8 MB');
assert.equal(status(() => lerVideo('')), 400, 'vazio');
console.log('video ok');
