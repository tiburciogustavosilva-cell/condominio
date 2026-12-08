const HttpError = require('./httpError');

function obrigatorio(valor, campo) {
  if (valor === undefined || valor === null || String(valor).trim() === '') {
    throw new HttpError(400, `Campo obrigatório: ${campo}`);
  }
  return valor;
}

function umDe(valor, opcoes, campo) {
  if (!opcoes.includes(valor)) throw new HttpError(400, `${campo} inválido`);
  return valor;
}

// Campos @db.Date: o frontend manda "YYYY-MM-DD", o Prisma quer Date.
// Data inválida vira 400 aqui, e não erro 500 do Prisma lá na frente.
function paraData(valor) {
  if (!valor) return null;
  const data = new Date(String(valor).slice(0, 10));
  if (isNaN(data)) throw new HttpError(400, `Data inválida: ${String(valor).slice(0, 20)}`);
  return data;
}

function numeroOuNull(valor) {
  if (valor === '' || valor === null || valor === undefined) return null;
  const n = Number(valor);
  if (!Number.isFinite(n)) throw new HttpError(400, `Número inválido: ${String(valor).slice(0, 20)}`);
  return n;
}

// Copia só as chaves presentes (PATCH parcial), aplicando conversões por campo.
function parcial(dados, campos) {
  const saida = {};
  for (const [campo, converter] of Object.entries(campos)) {
    if (dados[campo] !== undefined) saida[campo] = converter ? converter(dados[campo]) : dados[campo];
  }
  return saida;
}

module.exports = { obrigatorio, umDe, paraData, numeroOuNull, parcial };
