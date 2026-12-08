const prisma = require('../models/prisma');
const HttpError = require('../utils/httpError');
const { condominioDe, exigirAfetado, isSindico } = require('../utils/acesso');
const { obrigatorio } = require('../utils/validar');

// Pendências por unidade, pro mapa do síndico (morador não vê as das outras unidades).
const PENDENCIAS = {
  _count: {
    select: {
      encomendas: { where: { status: 'aguardando' } },
      ocorrencias: { where: { status: { not: 'concluido' } } }
    }
  }
};

async function listar(usuario) {
  const sindico = isSindico(usuario);
  const unidades = await prisma.unidade.findMany({
    where: { condominioId: condominioDe(usuario) },
    include: { profiles: { select: { nome: true } }, ...(sindico ? PENDENCIAS : {}) },
    orderBy: [{ bloco: 'asc' }, { numero: 'asc' }]
  });
  return unidades.map(({ profiles, _count, ...u }) => ({
    ...u,
    moradores: profiles.map((p) => p.nome),
    ...(_count ? { encomendasAguardando: _count.encomendas, ocorrenciasAbertas: _count.ocorrencias } : {})
  }));
}

function campos(d) {
  const pesoVoto = d.pesoVoto === undefined || d.pesoVoto === '' ? 1 : Number(d.pesoVoto);
  if (!(pesoVoto > 0)) throw new HttpError(400, 'Peso do voto precisa ser maior que zero');
  return {
    numero: String(obrigatorio(d.numero, 'numero')).trim(),
    bloco: String(d.bloco ?? '').trim() || '-',
    // minúsculo pra 'Casa' e 'casa' caírem no mesmo lugar (o mapa trata 'casa' à parte)
    tipo: String(d.tipo ?? '').trim().toLowerCase() || 'apartamento',
    fracaoIdeal: Number(d.fracaoIdeal) || 0,
    pontos: Number(d.pontos) || 0,
    pesoVoto
  };
}

// Mesmo bloco + número duas vezes inflaria o total de unidades e o quórum das assembleias.
// ponytail: checagem só na aplicação; criar índice único (condominio_id, lower(bloco), lower(numero))
// depois de limpar as duplicadas que já existirem no banco.
async function exigirUnica(condominioId, { numero, bloco }, ignorarId) {
  const existente = await prisma.unidade.findFirst({
    where: {
      condominioId,
      numero: { equals: numero, mode: 'insensitive' },
      bloco: { equals: bloco, mode: 'insensitive' },
      ...(ignorarId ? { id: { not: ignorarId } } : {})
    },
    select: { id: true }
  });
  if (existente) throw new HttpError(409, 'Já existe uma unidade com esse bloco e número');
}

async function criar(usuario, dados) {
  const condominioId = condominioDe(usuario);
  const data = campos(dados);
  await exigirUnica(condominioId, data);
  return prisma.unidade.create({ data: { ...data, condominioId } });
}

async function atualizar(usuario, id, dados) {
  const condominioId = condominioDe(usuario);
  const data = campos(dados);
  await exigirUnica(condominioId, data, id);
  exigirAfetado(await prisma.unidade.updateMany({ where: { id, condominioId }, data }));
}

async function remover(usuario, id) {
  exigirAfetado(await prisma.unidade.deleteMany({ where: { id, condominioId: condominioDe(usuario) } }));
}

module.exports = { listar, criar, atualizar, remover };
