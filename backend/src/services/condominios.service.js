const prisma = require('../models/prisma');
const HttpError = require('../utils/httpError');
const { condominioDe, PESO_VOTO_POR } = require('../utils/acesso');
const { obrigatorio, umDe } = require('../utils/validar');

function administradoraDe(usuario) {
  if (usuario.papel !== 'administradora' || !usuario.administradoraId) {
    throw new HttpError(403, 'Apenas uma administradora com empresa cadastrada pode fazer isso');
  }
  return usuario.administradoraId;
}

function listarDaAdministradora(usuario) {
  return prisma.condominio.findMany({ where: { administradoraId: administradoraDe(usuario) }, orderBy: { nome: 'asc' } });
}

/** Cria sob a administradora e já torna o condomínio ativo. */
async function criar(usuario, { nome, endereco, cnpj }) {
  const administradoraId = administradoraDe(usuario);
  return prisma.$transaction(async (tx) => {
    const { id } = await tx.condominio.create({
      data: { nome: obrigatorio(nome, 'nome'), endereco: endereco || '', cnpj: cnpj || '', administradoraId }
    });
    await tx.profile.update({ where: { id: usuario.id }, data: { condominioId: id } });
    return { id };
  });
}

async function ativar(usuario, id) {
  const administradoraId = administradoraDe(usuario);
  const condominio = await prisma.condominio.findFirst({ where: { id, administradoraId } });
  if (!condominio) throw new HttpError(404, 'Condomínio não pertence à sua administradora');
  await prisma.profile.update({ where: { id: usuario.id }, data: { condominioId: id } });
}

/** Perguntas de onboarding do condomínio ativo (+ cria as áreas de reserva escolhidas). */
function responderOnboarding(usuario, r) {
  const id = condominioDe(usuario);
  const qtd = (tem, valor) => (tem ? Number(valor) || 0 : null);
  const areas = (r.temAreasReserva ? r.areas || [] : []).map((n) => String(n).trim()).filter(Boolean);

  return prisma.$transaction(async (tx) => {
    const condominio = await tx.condominio.update({
      where: { id },
      data: {
        temBlocos: !!r.temBlocos,
        qtdBlocos: qtd(r.temBlocos, r.qtdBlocos),
        temComercio: !!r.temComercio,
        qtdComercio: qtd(r.temComercio, r.qtdComercio),
        temAreasReserva: !!r.temAreasReserva,
        temPorteiro: !!r.temPorteiro,
        onboardingConcluido: true
      }
    });
    // responder de novo não duplica as áreas que já existem
    const existentes = new Set(
      (await tx.area.findMany({ where: { condominioId: id }, select: { nome: true } })).map((a) => a.nome.toLowerCase())
    );
    const novas = [...new Set(areas)].filter((nome) => !existentes.has(nome.toLowerCase()));
    if (novas.length) await tx.area.createMany({ data: novas.map((nome) => ({ nome, condominioId: id })) });
    return condominio;
  });
}

/** Qual campo da unidade decide o peso do voto/quórum nas assembleias (peso | fracaoIdeal | pontos). */
async function atualizarPesoVoto(usuario, pesoVotoPor) {
  umDe(pesoVotoPor, PESO_VOTO_POR, 'pesoVotoPor');
  await prisma.condominio.update({ where: { id: condominioDe(usuario) }, data: { pesoVotoPor } });
}

module.exports = { listarDaAdministradora, criar, ativar, responderOnboarding, atualizarPesoVoto };
