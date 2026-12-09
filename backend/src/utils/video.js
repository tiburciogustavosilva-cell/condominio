const HttpError = require('./httpError');
const { obrigatorio } = require('./validar');

const MAX_BYTES = 8 * 1024 * 1024; // 20s a ~1,2 Mbps ≈ 3 MB; folga pra celulares que ignoram o bitrate

// Confere a assinatura real (EBML pro webm, caixa "ftyp" pro mp4), não só o mime informado.
const TIPOS = {
  'video/webm': (b) => b.toString('hex', 0, 4) === '1a45dfa3',
  'video/mp4': (b) => b.toString('ascii', 4, 8) === 'ftyp'
};

/** Aceita data URL de vídeo webm/mp4 (com ou sem ";codecs=..."), como o MediaRecorder gera. */
function lerVideo(valor) {
  const match = String(obrigatorio(valor, 'video')).match(/^data:([^;,]+)[^,]*;base64,(.+)$/);
  if (!match) throw new HttpError(400, 'Vídeo inválido');
  const [, videoMime, base64] = match;
  const assinaturaValida = TIPOS[videoMime];
  if (!assinaturaValida) throw new HttpError(400, 'Formato de vídeo não aceito — use WEBM ou MP4');
  const video = Buffer.from(base64, 'base64');
  if (!assinaturaValida(video)) throw new HttpError(400, 'O vídeo não corresponde ao formato informado');
  if (video.length > MAX_BYTES) throw new HttpError(400, 'Vídeo muito grande (máx. 8 MB)');
  return { video, videoMime };
}

module.exports = { lerVideo };
