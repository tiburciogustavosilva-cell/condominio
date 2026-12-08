const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET;
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

if (!SECRET) throw new Error('JWT_SECRET não definido no .env');

function gerarToken(profile) {
  return jwt.sign({ sub: profile.id, papel: profile.papel }, SECRET, { expiresIn: EXPIRES_IN });
}

function verificarToken(token) {
  return jwt.verify(token, SECRET);
}

// Admin da plataforma "acessando como" o usuário (suporte). Curto de propósito.
// ponytail: não revalida o admin a cada request — rebaixado, o token ainda vale até expirar (2h).
function gerarTokenSuporte(profile, adminId) {
  return jwt.sign({ sub: profile.id, papel: profile.papel, suporte: adminId }, SECRET, { expiresIn: '2h' });
}

// Link de definir senha (convite): assinado com a hash atual da senha, então vale
// uma vez só — trocou a senha, o link morre. Não serve como token de sessão.
const segredoSenha = (profile) => SECRET + profile.senhaHash;

// `uso` separa o link de definir senha ('senha') do de confirmar e-mail ('confirmar'):
// um não serve no lugar do outro. Links antigos (sem `uso`) continuam valendo até expirar.
function gerarTokenSenha(profile, uso = 'senha') {
  return jwt.sign({ sub: profile.id, uso }, segredoSenha(profile), { expiresIn: '7d' });
}

/** Quem é o dono do link (sem validar ainda — a chave depende da senha dele). */
const idDoTokenSenha = (token) => jwt.decode(String(token))?.sub;

function verificarTokenSenha(token, profile, uso = 'senha') {
  const payload = jwt.verify(token, segredoSenha(profile));
  if (payload.uso && payload.uso !== uso) throw new Error('Token de outro uso');
  return payload;
}

// QR de retirada de encomenda: a portaria gera, o morador escaneia com o celular.
// Segredo próprio (não serve como token de login) e vida curta — é de uso único,
// já que a retirada marca a encomenda como entregue.
const segredoEncomenda = SECRET + ':encomenda';

function gerarTokenEncomendaQr(encomendaId, geradoPorId) {
  return jwt.sign({ enc: encomendaId, por: geradoPorId }, segredoEncomenda, { expiresIn: '3m' });
}

function verificarTokenEncomendaQr(token) {
  return jwt.verify(token, segredoEncomenda);
}

module.exports = {
  gerarToken,
  verificarToken,
  gerarTokenSuporte,
  gerarTokenSenha,
  idDoTokenSenha,
  verificarTokenSenha,
  gerarTokenEncomendaQr,
  verificarTokenEncomendaQr,
  EXPIRES_IN
};
