/**
 * Types + enums + labels compartilhados entre páginas, hooks e componentes.
 * Espelha as respostas da API (backend/prisma/schema.prisma). IDs são uuid (string).
 */

export type Papel = 'sindico' | 'condomino' | 'administradora' | 'funcionario' | 'admin';

/** Cargos de funcionário (espelha CARGOS em backend/src/utils/acesso.js). */
export type Cargo = 'porteiro' | 'zelador' | 'limpeza' | 'jardineiro' | 'manutencao' | 'seguranca' | 'outro';
/** Cargos que usam Encomendas (espelha CARGOS_PORTARIA no backend). */
export const CARGOS_PORTARIA: Cargo[] = ['porteiro'];

export interface Funcionario {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  cargo: Cargo;
  criadoEm: string;
}

export type Recorrencia = 'diaria' | 'semanal' | 'mensal' | 'unica';

/** Tarefa recorrente atribuída a um cargo (cadastro do síndico). */
export interface Tarefa {
  id: string;
  titulo: string;
  descricao: string;
  cargo: Cargo;
  recorrencia: Recorrencia;
  /** semanal: 0=dom … 6=sáb */
  diasSemana: number[];
  diaMes: number | null;
  /** unica: "YYYY-MM-DD" */
  data: string | null;
  ativa: boolean;
  /** Quantas vezes já foi concluída (só no cadastro). */
  execucoes?: number;
}

export interface ExecucaoTarefa {
  id: string;
  data: string;
  concluidaEm: string;
  concluidaPor: PessoaComFuncao | null;
  observacao: string;
  /** ids das fotos (GET /tarefas/fotos/:id) */
  fotos: string[];
  tarefa?: { titulo: string; cargo: Cargo };
}

/** Tarefa no painel do dia, com a execução de hoje (se já feita). */
export interface TarefaDoDia extends Tarefa {
  devidaEm: string;
  atrasada: boolean;
  execucao: ExecucaoTarefa | null;
}

export type PessoaComFuncao = { nome: string; papel: Papel; cargo: Cargo | null };

export interface Administradora {
  id: string;
  nome: string;
  cnpj: string;
}

export interface Condominio {
  id: string;
  nome: string;
  endereco: string;
  cnpj: string;
  temBlocos: boolean;
  qtdBlocos: number | null;
  temComercio: boolean;
  qtdComercio: number | null;
  temAreasReserva: boolean;
  temPorteiro: boolean;
  onboardingConcluido: boolean;
  /** Preenchido pelo admin da plataforma = acesso travado (ex.: mensalidade atrasada). */
  bloqueadoMotivo: string | null;
  /** Qual campo da unidade decide o peso do voto/quórum nas assembleias. */
  pesoVotoPor: PesoVotoPor;
  plano: 'basic' | 'pro' | 'premium';
  /** Acesso agora: teste, assinatura e quais módulos. `bloqueadoMotivo` já inclui o fim do teste. */
  acesso: {
    emTeste: boolean;
    liberado: boolean;
    trialAte: string;
    pagoAte: string | null;
    recursos: string[];
  };
}

export type PesoVotoPor = 'peso' | 'fracaoIdeal' | 'pontos';

export interface RespostasOnboarding {
  temBlocos: boolean;
  qtdBlocos: number | null;
  temComercio: boolean;
  qtdComercio: number | null;
  temAreasReserva: boolean;
  temPorteiro: boolean;
}

/** Peça do mapa do condomínio. camada "geral" = terreno; "bloco:<nome>" = andares do bloco. */
export interface MapaItem {
  id: string;
  camada: string;
  tipo: string;
  unidadeId: string | null;
  bloco: string | null;
  rotulo: string;
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface Unidade {
  id: string;
  numero: string;
  bloco: string;
  tipo: string;
  fracaoIdeal: number;
  /** Peso do voto nas assembleias (padrão 1 = um voto normal; pode ser outro inteiro ou fração). */
  pesoVoto: number;
  /** Sistema de pontos (alternativa à fração ideal). Qual dos três conta é escolhido no condomínio. */
  pontos: number;
  moradores?: string[];
  /** Só vêm para o síndico. */
  encomendasAguardando?: number;
  ocorrenciasAbertas?: number;
}

export interface Area {
  id: string;
  nome: string;
  descricao: string;
  capacidade: number;
  taxa: number;
  horario: string;
}

/** Relação da pessoa com a unidade — só organizativo, não muda o acesso (todo mundo aqui é condômino). */
export type Vinculo = 'proprietario' | 'inquilino' | 'procurador';

export interface Morador {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  papel: Papel;
  vinculo: Vinculo;
  unidadeId: string | null;
}

export type StatusChamado = 'aberto' | 'em_andamento' | 'concluido';
export type Prioridade = 'baixa' | 'media' | 'alta';

export interface Comentario {
  id: string;
  autorId: string;
  autorNome: string;
  texto: string;
  criadoEm: string;
}

export interface Chamado {
  id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  status: StatusChamado;
  prioridade: Prioridade;
  usuarioId: string;
  unidadeId: string | null;
  autorNome?: string;
  comentarios?: Comentario[];
  criadoEm: string;
  atualizadoEm: string;
}

export interface OcorrenciaHistorico {
  id: string;
  status: StatusChamado;
  descricao: string;
  autorNome: string;
  criadoEm: string;
}

export interface Ocorrencia {
  id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  status: StatusChamado;
  historico: OcorrenciaHistorico[];
  usuarioId: string;
  unidadeId: string | null;
  autorNome?: string;
  unidadeLabel?: string;
  temFoto: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface Aviso {
  id: string;
  titulo: string;
  mensagem: string;
  fixado: boolean;
  expiraEm: string | null;
  autorId: string;
  autorNome?: string;
  criadoEm: string;
}

export type Periodo = 'manha' | 'tarde' | 'noite' | 'dia_todo';
export type StatusReserva = 'pendente' | 'aprovada' | 'rejeitada' | 'cancelada';

export interface Reserva {
  id: string;
  areaId: string;
  usuarioId: string;
  unidadeId: string | null;
  data: string;
  periodo: Periodo;
  status: StatusReserva;
  observacao: string;
  areaNome?: string;
  taxa?: number;
  solicitante?: string;
  unidadeLabel?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export type StatusEncomenda = 'aguardando' | 'entregue';

export interface EncomendaAutorizado {
  id: string;
  nome: string;
  criadoEm: string;
}

export interface Encomenda {
  id: string;
  unidadeId: string;
  observacao: string;
  remetente: string;
  status: StatusEncomenda;
  /** Quem retirou (nome registrado pela portaria junto com o código). */
  recebidoPor: string | null;
  unidadeLabel?: string;
  /** Código de rastreio da etiqueta (opcional). */
  codigoRastreio: string | null;
  /** Usuário (portaria/síndico) que registrou no sistema; null se foi removido. */
  registradoPor: PessoaComFuncao | null;
  /** Funcionário que liberou a retirada (conferiu o código). */
  liberadoPor: PessoaComFuncao | null;
  /** Travada após 5 códigos errados — só o síndico desbloqueia. */
  bloqueada: boolean;
  volumeGrande: boolean;
  perecivel: boolean;
  /** Só vem para o morador da unidade, e só enquanto aguardando. */
  codigoRetirada?: string | null;
  /** Terceiros que o morador autoriza a retirar (empregada, parente...) — só referência pra portaria. */
  autorizados: EncomendaAutorizado[];
  temFoto: boolean;
  /** Vídeo da chegada: apagado na retirada. */
  temVideo: boolean;
  criadoEm: string;
  entregueEm: string | null;
}

export interface Prestador {
  id: string;
  nome: string;
  email: string;
  servico: string;
  empresa: string;
  telefone: string;
  observacao: string;
  manutencoes?: number;
  criadoEm: string;
}

export type FrequenciaUnidade = 'semanal' | 'mensal' | 'anual';
export type StatusManutencao = 'em_dia' | 'proxima' | 'vencida';

export interface HistoricoManutencao {
  tipo: 'lembrete' | 'realizada';
  data: string;
  em: string;
  detalhe: string;
}

export type TipoManutencao = 'preventiva' | 'corretiva' | 'preditiva';
export type PrioridadeManutencao = 'baixa' | 'media' | 'alta' | 'critica';
export type StatusPlano = 'programada' | 'em_andamento' | 'concluida' | 'atrasada' | 'cancelada';
export type Categoria = 'eletrica' | 'hidraulica' | 'elevadores' | 'incendio' | 'climatizacao' | 'civil' | 'outros';

export interface Manutencao {
  id: string;
  /** Um plano pode ter mais de um prestador. */
  prestadores: { id: string; nome: string; email: string }[];
  titulo: string;
  descricao: string;
  ultimaManutencao: string;
  frequenciaUnidade: FrequenciaUnidade;
  frequenciaIntervalo: number;
  diasAntecedencia: number;
  ativo: boolean;
  ultimoLembreteCiclo: string | null;
  historico: HistoricoManutencao[];
  /** Nomes dos prestadores já juntos por vírgula, pra exibição. */
  prestadorNome?: string;
  proximaManutencao?: string | null;
  diasParaProxima?: number | null;
  /** Status calculado a partir do prazo (em_dia/proxima/vencida) — não confundir com statusManual. */
  status?: StatusManutencao;
  // Campos do "Plano de Manutenção" (ver planilha modelo)
  ativoId: string | null;
  ativoNome?: string;
  tipo: TipoManutencao;
  prioridade: PrioridadeManutencao;
  /** Status do fluxo de trabalho, definido manualmente pelo síndico. */
  statusManual: StatusPlano;
  custoPrevisto: number | null;
  numeroOs: string | null;
  criadoEm: string;
}

export interface Ativo {
  id: string;
  codigo: string;
  nome: string;
  categoria: Categoria;
  localizacao: string;
  fabricanteModelo: string;
  numeroSerie: string;
  dataInstalacao: string | null;
  vidaUtil: number | null;
  vidaUtilUnidade: string;
  responsavel: string;
  observacoes: string;
  criadoEm: string;
}

export interface OrdemServico {
  id: string;
  numeroOs: string | null;
  dataAbertura: string;
  dataExecucao: string | null;
  ativoId: string | null;
  ativoNome?: string;
  tipo: TipoManutencao;
  descricao: string;
  diagnostico: string;
  acaoExecutada: string;
  responsavel: string;
  prioridade: PrioridadeManutencao;
  status: StatusPlano;
  custoMaterial: number;
  custoMaoDeObra: number;
  custoTotal: number;
  observacoes: string;
  criadoEm: string;
}

export type TipoAnexoOs = 'nota_fiscal' | 'orcamento';

/** Nota fiscal ou orçamento anexado a uma ordem de serviço (sem os bytes — ver /anexos/:id pra baixar). */
export interface OrdemServicoAnexo {
  id: string;
  tipo: TipoAnexoOs;
  nome: string;
  mimeType: string;
  criadoEm: string;
}

export interface Perfil {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  papel: Papel;
  unidade: { bloco: string; numero: string } | null;
}

export interface DashboardResumo {
  chamados: { aberto: number; em_andamento: number; concluido: number };
  reservas: { pendentes: number; proximas: number };
  encomendas: { aguardando: number };
  manutencoes: { vencidas: number; proximas: number } | null;
  totais: { unidades: number; moradores: number; funcionarios: number; unidadesVazias: number } | null;
  /** Só para síndico/administradora; null para os demais. */
  sindico: {
    ocorrencias: {
      aberto: number;
      em_andamento: number;
      recentes: { id: string; titulo: string; categoria: string; status: string; criadoEm: string }[];
    };
    encomendasParadas: number;
    assembleiaAberta: { id: string; titulo: string } | null;
    tarefasHoje: { total: number; feitas: number; atrasadas: number };
    proximasManutencoes: { id: string; titulo: string; prestadorNome: string; proxima: string; dias: number; status: string }[];
    ordensAbertas: number;
    custoMes: number;
  } | null;
  avisos: Aviso[];
}

export interface RelatoriosResumo {
  meses: number;
  /** Período efetivo, "YYYY-MM-DD" inclusive. */
  de: string;
  ate: string;
  geral: {
    unidades: number;
    unidadesOcupadas: number;
    funcionarios: number;
    moradoresPorVinculo: { vinculo: string; total: number }[];
  };
  /** Cada seção é null quando o módulo não está no plano do condomínio. */
  ocorrencias: {
    porMes: { mes: string; abertas: number; concluidas: number }[];
    porCategoria: { categoria: string; total: number }[];
    total: number;
    abertasAgora: number;
    diasMedioResolucao: number | null;
  } | null;
  manutencoes: {
    custoPorMes: { mes: string; total: number }[];
    custoTotal: number;
    custoPorTipo: { tipo: string; total: number }[];
    ordensPorStatus: { status: string; total: number }[];
    planos: { em_dia: number; proxima: number; vencida: number };
  } | null;
  encomendas: {
    porMes: { mes: string; total: number }[];
    total: number;
    horasMediaRetirada: number | null;
    paradas: number;
  } | null;
  assembleias: { id: string; titulo: string; encerradaEm: string; presencas: number }[] | null;
}

export const LABEL = {
  papel: {
    sindico: 'Síndico',
    condomino: 'Condômino',
    administradora: 'Administradora',
    funcionario: 'Funcionário'
  } as Record<string, string>,
  vinculo: {
    proprietario: 'Proprietário',
    inquilino: 'Inquilino',
    procurador: 'Procurador'
  } as Record<string, string>,
  pesoVotoPor: {
    peso: 'Peso manual',
    fracaoIdeal: 'Fração ideal',
    pontos: 'Pontos'
  } as Record<string, string>,
  cargo: {
    porteiro: 'Porteiro',
    zelador: 'Zelador',
    limpeza: 'Limpeza / Faxina',
    jardineiro: 'Jardineiro',
    manutencao: 'Manutenção',
    seguranca: 'Segurança',
    outro: 'Outro'
  } as Record<string, string>,
  recorrencia: {
    diaria: 'Todo dia',
    semanal: 'Dias da semana',
    mensal: 'Mensal',
    unica: 'Uma vez'
  } as Record<string, string>,
  diaSemana: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  periodo: {
    manha: 'Manhã',
    tarde: 'Tarde',
    noite: 'Noite',
    dia_todo: 'Dia todo'
  } as Record<string, string>,
  unidadeTempo: {
    dias: 'Dias',
    semanas: 'Semanas',
    meses: 'Meses',
    anos: 'Anos'
  } as Record<string, string>,
  frequencia: {
    semanal: 'Semanal',
    mensal: 'Mensal',
    anual: 'Anual'
  } as Record<string, string>,
  tipoManutencao: {
    preventiva: 'Preventiva',
    corretiva: 'Corretiva',
    preditiva: 'Preditiva'
  } as Record<string, string>,
  tipoAnexo: {
    nota_fiscal: 'Nota fiscal',
    orcamento: 'Orçamento'
  } as Record<string, string>,
  prioridadeManutencao: {
    baixa: 'Baixa',
    media: 'Média',
    alta: 'Alta',
    critica: 'Crítica'
  } as Record<string, string>,
  statusPlano: {
    programada: 'Programada',
    em_andamento: 'Em andamento',
    concluida: 'Concluída',
    atrasada: 'Atrasada',
    cancelada: 'Cancelada'
  } as Record<string, string>,
  categoria: {
    eletrica: 'Elétrica',
    hidraulica: 'Hidráulica',
    elevadores: 'Elevadores',
    incendio: 'Incêndio',
    climatizacao: 'Climatização',
    civil: 'Civil',
    outros: 'Outros'
  } as Record<string, string>,
  categoriaOcorrencia: {
    barulho: 'Barulho',
    seguranca: 'Segurança',
    convivencia: 'Convivência',
    dano: 'Dano/Estrutura',
    outro: 'Outro'
  } as Record<string, string>
};

/** "Porteiro João", "Síndico Maria": cargo (funcionário) ou papel antes do nome. */
export function nomeComFuncao(p: { nome: string; papel: Papel; cargo?: Cargo | null }) {
  const funcao = (p.cargo && LABEL.cargo[p.cargo]) || LABEL.papel[p.papel];
  return funcao ? `${funcao} ${p.nome}` : p.nome;
}

/** "Toda seg, qua", "Todo dia 5", "Em 10/10/2026"… */
export function textoRecorrencia(t: Pick<Tarefa, 'recorrencia' | 'diasSemana' | 'diaMes' | 'data'>) {
  switch (t.recorrencia) {
    case 'diaria':
      return 'Todo dia';
    case 'semanal':
      return 'Toda ' + t.diasSemana.map((d) => LABEL.diaSemana[d].toLowerCase()).join(', ');
    case 'mensal':
      return `Todo dia ${t.diaMes} do mês`;
    case 'unica':
      return t.data ? `Em ${t.data.split('-').reverse().join('/')}` : 'Uma vez';
  }
}

// ---------- Votações (assembleias) ----------

export type StatusPauta = 'rascunho' | 'votando' | 'encerrada';

export interface AssembleiaResumo {
  id: string;
  titulo: string;
  status: 'aberta' | 'encerrada';
  criadoEm: string;
  encerradaEm: string | null;
  presentes: number;
  pautas: number;
}

export interface Pauta {
  id: string;
  titulo: string;
  descricao: string;
  ordem: number;
  status: StatusPauta;
  /**
   * Só o total por opção e só depois de encerrada: em votação, `votos`/`pesoVotos` vêm null (senão quem olha
   * a tela na hora de um voto descobre a escolha antes da hora). `votos` conta unidades (1 unidade = 1);
   * `pesoVotos` soma o peso do voto de cada unidade — é o que decide o resultado (ver `pesoVoto` da unidade).
   */
  opcoes: { id: string; texto: string; votos: number | null; pesoVotos: number | null }[];
  /** Quantas unidades já votaram. */
  votantes: number;
  /** Quem pode votar por conta própria (condômino, ou síndico pela própria unidade). Por padrão, todos. */
  vinculosPermitidos: Vinculo[];
  /** Só depois de encerrada: o voto não é mais secreto — qual unidade escolheu qual opção. */
  votosPorUnidade?: { unidade: { id: string; numero: string; bloco: string }; opcaoId: string | null }[];
}

/** Estado da assembleia (GET /assembleias/:id), recarregado a cada 2 s. */
export interface Assembleia extends Omit<AssembleiaResumo, 'pautas'> {
  totalUnidades: number;
  /** Qual campo da unidade decidiu pesoTotal/pesoPresente abaixo (peso | fracaoIdeal | pontos). */
  pesoVotoPor: PesoVotoPor;
  /** Soma do campo escolhido (pesoVotoPor) de todas as unidades do condomínio / das presentes — decide o quórum de verdade. */
  pesoTotal: number;
  pesoPresente: number;
  pautas: Pauta[];
  minhaUnidade: { presente: boolean; pautasVotadas: string[] } | null;
  /** Só síndico. */
  presencas?: { manual: boolean; criadoEm: string; unidade: { id: string; numero: string; bloco: string } }[];
  /** Só síndico: registro (ata) de procurações concedidas nessa assembleia. */
  procuracoes?: {
    id: string;
    criadoEm: string;
    unidadeOutorgante: { id: string; numero: string; bloco: string };
    procuradorNome: string;
    procuradorCpf: string;
  }[];
  /** Só síndico, com a assembleia aberta: código de check-in fixo (não muda). */
  codigo?: string;
  /** Só síndico: token do QR do telão (mesmo código, não expira). */
  qr?: string;
}
