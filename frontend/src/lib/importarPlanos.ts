import type { Ativo, Prestador } from '@/types/condominio';
import { LABEL } from '@/types/condominio';

/**
 * Plano de manutenção via PDF: o sistema gera um PDF com campos preenchíveis (formulário),
 * a pessoa preenche no leitor de PDF (Chrome, Edge, Adobe…), salva e importa de volta.
 * A leitura usa os campos do formulário — por isso só funciona com o modelo gerado aqui.
 */

export type PlanoImportado = {
  titulo: string;
  ativoId: string;
  prestadorIds: string[];
  ultimaManutencao: string; // aaaa-mm-dd
  frequenciaUnidade: string;
  frequenciaIntervalo: number;
  tipo: string;
  prioridade: string;
  statusManual: string;
  diasAntecedencia: number;
  custoPrevisto: string;
  numeroOs: string;
  descricao: string;
};

export type LinhaComErro = { erro: string };

const LINHAS_POR_PAGINA = 16;
const PAGINAS = 3;

const PERIODICIDADES: Record<string, string> = { semanal: 'Semanal', mensal: 'Mensal', anual: 'Anual' };

type Coluna = {
  chave: string;
  titulo: string;
  largura: number;
  opcoes?: string[];
  padrao?: string;
};

// As fontes padrão do PDF só codificam Latin-1: tira o que não der (emoji etc.) pra não quebrar a geração.
function latin1(texto: string) {
  return texto.replace(/[^\x20-\x7E -ÿ–—‘’“”]/g, '').trim();
}

function rotuloAtivo(a: Ativo) {
  return latin1(a.codigo ? `${a.codigo} — ${a.nome}` : a.nome);
}

function rotuloPrestador(p: Prestador) {
  return latin1(p.empresa ? `${p.nome} (${p.empresa})` : p.nome);
}

function colunas(ativos: Ativo[], prestadores: Prestador[]): Coluna[] {
  return [
    { chave: 'atividade', titulo: 'Atividade / Serviço *', largura: 138 },
    { chave: 'equipamento', titulo: 'Equipamento / Área', largura: 104, opcoes: ['', ...ativos.map(rotuloAtivo)] },
    { chave: 'responsavel', titulo: 'Responsável *', largura: 104, opcoes: ['', ...prestadores.map(rotuloPrestador)] },
    { chave: 'ultima', titulo: 'Última manut. * (dd/mm/aaaa)', largura: 62 },
    { chave: 'periodicidade', titulo: 'Periodicidade', largura: 58, opcoes: Object.values(PERIODICIDADES), padrao: 'Mensal' },
    { chave: 'intervalo', titulo: 'A cada', largura: 32 },
    { chave: 'tipo', titulo: 'Tipo', largura: 60, opcoes: Object.values(LABEL.tipoManutencao), padrao: 'Preventiva' },
    { chave: 'prioridade', titulo: 'Prioridade', largura: 52, opcoes: Object.values(LABEL.prioridadeManutencao), padrao: 'Média' },
    { chave: 'aviso', titulo: 'Avisar (dias)', largura: 34 },
    { chave: 'custo', titulo: 'Custo prev. (R$)', largura: 48 },
    { chave: 'os', titulo: 'Nº OS / Contrato', largura: 48 },
    { chave: 'obs', titulo: 'Observações', largura: 62 }
  ];
}

const nomeCampo = (linha: number, chave: string) => `plano_${linha}_${chave}`;

/** Gera o PDF modelo com os equipamentos e prestadores atuais nas listas de seleção. */
export async function baixarModeloPlanosPdf(ativos: Ativo[], prestadores: Prestador[]) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('Modelo - Plano de Manutenção Predial');
  const fonte = await doc.embedFont(StandardFonts.Helvetica);
  const negrito = await doc.embedFont(StandardFonts.HelveticaBold);
  const form = doc.getForm();
  const cols = colunas(ativos, prestadores);

  const LARGURA = 842;
  const ALTURA = 595;
  const MARGEM = 20;
  const ALT_CAB = 26;
  const ALT_LINHA = 26;
  const cinza = rgb(0.75, 0.75, 0.75);

  for (let pg = 0; pg < PAGINAS; pg++) {
    const page = doc.addPage([LARGURA, ALTURA]);
    let y = ALTURA - MARGEM - 14;
    page.drawText(`Plano de Manutenção Predial — modelo para importação (página ${pg + 1} de ${PAGINAS})`, {
      x: MARGEM, y, size: 13, font: negrito
    });
    y -= 15;
    page.drawText(
      'Preencha os campos e salve o arquivo (não use "Imprimir como PDF", isso apaga os campos). Depois importe em Manutenção Predial > Plano de Manutenção > Importar PDF.',
      { x: MARGEM, y, size: 7.5, font: fonte, color: rgb(0.3, 0.3, 0.3) }
    );
    y -= 10;
    page.drawText(
      '* obrigatório. Linhas sem atividade são ignoradas. "A cada" vazio = 1; "Avisar" vazio = 7 dias. Equipamentos e responsáveis vêm das listas cadastradas no sistema.',
      { x: MARGEM, y, size: 7.5, font: fonte, color: rgb(0.3, 0.3, 0.3) }
    );
    y -= 12;

    // cabeçalho da tabela
    const topoTabela = y;
    let x = MARGEM;
    for (const c of cols) {
      page.drawRectangle({ x, y: topoTabela - ALT_CAB, width: c.largura, height: ALT_CAB, color: rgb(0.92, 0.94, 0.97), borderColor: cinza, borderWidth: 0.5 });
      // quebra o título em até 2 linhas
      const palavras = c.titulo.split(' ');
      const linhasTitulo: string[] = [''];
      for (const p of palavras) {
        const atual = linhasTitulo[linhasTitulo.length - 1];
        const teste = atual ? `${atual} ${p}` : p;
        if (negrito.widthOfTextAtSize(teste, 6.5) > c.largura - 4 && atual) linhasTitulo.push(p);
        else linhasTitulo[linhasTitulo.length - 1] = teste;
      }
      linhasTitulo.slice(0, 2).forEach((t, i) =>
        page.drawText(t, { x: x + 2, y: topoTabela - 10 - i * 8, size: 6.5, font: negrito })
      );
      x += c.largura;
    }

    // linhas com os campos
    for (let l = 0; l < LINHAS_POR_PAGINA; l++) {
      const numLinha = pg * LINHAS_POR_PAGINA + l + 1;
      const yLinha = topoTabela - ALT_CAB - (l + 1) * ALT_LINHA;
      x = MARGEM;
      for (const c of cols) {
        const rect = { x: x + 1, y: yLinha + 1, width: c.largura - 2, height: ALT_LINHA - 2, font: fonte, borderColor: cinza, borderWidth: 0.5 };
        if (c.opcoes) {
          const dd = form.createDropdown(nomeCampo(numLinha, c.chave));
          dd.addOptions(c.opcoes);
          if (c.padrao) dd.select(c.padrao);
          dd.addToPage(page, rect);
          dd.setFontSize(7);
        } else {
          const tf = form.createTextField(nomeCampo(numLinha, c.chave));
          if (c.chave === 'atividade' || c.chave === 'obs') tf.enableMultiline();
          tf.addToPage(page, rect);
          tf.setFontSize(c.chave === 'atividade' || c.chave === 'obs' ? 6.5 : 7.5);
        }
        x += c.largura;
      }
    }
  }

  form.updateFieldAppearances(fonte);
  const bytes = await doc.save();
  const blob = new Blob([new Uint8Array(bytes)],{ type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'modelo_plano_manutencao.pdf';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** dd/mm/aaaa, dd/mm/aa ou aaaa-mm-dd → aaaa-mm-dd (ou null se não for uma data real). */
function paraIso(texto: string): string | null {
  const t = texto.trim();
  let d: number, m: number, a: number;
  let r = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (r) {
    d = +r[1]; m = +r[2]; a = +r[3];
    if (a < 100) a += 2000;
  } else if ((r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
    a = +r[1]; m = +r[2]; d = +r[3];
  } else return null;
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/**
 * Valor em reais como o brasileiro digita → "1234.56". Aceita "1.234,56", "1234,56", "1234.56"
 * e "1.500" (ponto como milhar: R$ 1.500, não R$ 1,50).
 */
export function paraValor(texto: string): string {
  const t = texto.replace(/R\$\s*/i, '').replace(/\s/g, '');
  if (t.includes(',')) return t.replace(/\./g, '').replace(',', '.');
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return t.replace(/\./g, '');
  return t;
}

function chavePorRotulo(mapa: Record<string, string>, rotulo: string) {
  const alvo = normalizar(rotulo);
  return Object.entries(mapa).find(([, l]) => normalizar(l) === alvo)?.[0];
}

/** Lê o PDF modelo preenchido. Linha ruim não derruba a importação — vira erro e segue. */
export async function lerModeloPlanosPdf(
  arquivo: File,
  ativos: Ativo[],
  prestadores: Prestador[]
): Promise<{ planos: PlanoImportado[]; erros: LinhaComErro[] }> {
  const { PDFDocument, PDFTextField, PDFDropdown, PDFOptionList } = await import('pdf-lib');
  let doc;
  try {
    doc = await PDFDocument.load(await arquivo.arrayBuffer(), { ignoreEncryption: true });
  } catch {
    throw new Error('Não foi possível abrir o PDF. Verifique se o arquivo não está corrompido.');
  }

  const valores = new Map<string, string>();
  for (const campo of doc.getForm().getFields()) {
    let v: string | undefined;
    if (campo instanceof PDFTextField) v = campo.getText();
    else if (campo instanceof PDFDropdown || campo instanceof PDFOptionList) v = campo.getSelected()[0];
    valores.set(campo.getName(), (v ?? '').trim());
  }
  if (!valores.has(nomeCampo(1, 'atividade'))) {
    throw new Error(
      'Este PDF não é o modelo do sistema (ou foi "impresso como PDF" e perdeu os campos). Baixe o modelo, preencha e salve.'
    );
  }

  const ativoPorRotulo = new Map(ativos.map((a) => [normalizar(rotuloAtivo(a)), a.id]));
  const ativoPorCodigo = new Map(ativos.filter((a) => a.codigo).map((a) => [normalizar(a.codigo), a.id]));
  const prestPorRotulo = new Map(prestadores.map((p) => [normalizar(rotuloPrestador(p)), p.id]));
  const prestPorNome = new Map(prestadores.map((p) => [normalizar(p.nome), p.id]));

  const planos: PlanoImportado[] = [];
  const erros: LinhaComErro[] = [];
  const total = LINHAS_POR_PAGINA * PAGINAS;

  for (let n = 1; n <= total; n++) {
    const v = (chave: string) => valores.get(nomeCampo(n, chave)) ?? '';
    const titulo = v('atividade').replace(/\s+/g, ' ');
    if (!titulo) continue;
    const ref = `Linha ${n} ("${titulo.slice(0, 40)}")`;
    const problemas: string[] = [];

    const equip = v('equipamento');
    let ativoId = '';
    if (equip) {
      ativoId = ativoPorRotulo.get(normalizar(equip)) ?? ativoPorCodigo.get(normalizar(equip.split('—')[0])) ?? '';
      if (!ativoId) problemas.push(`equipamento "${equip}" não encontrado`);
    }

    const resp = v('responsavel');
    const prestadorId = resp
      ? prestPorRotulo.get(normalizar(resp)) ?? prestPorNome.get(normalizar(resp.replace(/\s*\(.*\)\s*$/, '')))
      : undefined;
    if (!resp) problemas.push('responsável em branco');
    else if (!prestadorId) problemas.push(`responsável "${resp}" não encontrado`);

    const ultimaTxt = v('ultima');
    const ultimaManutencao = ultimaTxt ? paraIso(ultimaTxt) : null;
    if (!ultimaTxt) problemas.push('última manutenção em branco');
    else if (!ultimaManutencao) problemas.push(`data "${ultimaTxt}" inválida (use dd/mm/aaaa)`);

    const frequenciaUnidade = chavePorRotulo(PERIODICIDADES, v('periodicidade') || 'Mensal');
    if (!frequenciaUnidade) problemas.push(`periodicidade "${v('periodicidade')}" inválida`);

    const intervaloTxt = v('intervalo');
    const frequenciaIntervalo = intervaloTxt ? Number(intervaloTxt) : 1;
    if (!Number.isInteger(frequenciaIntervalo) || frequenciaIntervalo < 1) problemas.push(`"A cada" deve ser um número inteiro ≥ 1`);

    const avisoTxt = v('aviso');
    const diasAntecedencia = avisoTxt ? Number(avisoTxt) : 7;
    if (!Number.isInteger(diasAntecedencia) || diasAntecedencia < 0) problemas.push('"Avisar (dias)" deve ser um número inteiro');

    const custo = paraValor(v('custo'));
    if (custo && !(Number(custo) >= 0)) problemas.push(`custo "${v('custo')}" inválido`);

    if (problemas.length) {
      erros.push({ erro: `${ref}: ${problemas.join('; ')} — ignorada` });
      continue;
    }

    planos.push({
      titulo,
      ativoId,
      prestadorIds: [prestadorId!],
      ultimaManutencao: ultimaManutencao!,
      frequenciaUnidade: frequenciaUnidade!,
      frequenciaIntervalo,
      tipo: chavePorRotulo(LABEL.tipoManutencao, v('tipo')) ?? 'preventiva',
      prioridade: chavePorRotulo(LABEL.prioridadeManutencao, v('prioridade')) ?? 'media',
      statusManual: 'programada',
      diasAntecedencia,
      custoPrevisto: custo,
      numeroOs: v('os'),
      descricao: v('obs')
    });
  }

  return { planos, erros };
}
