import { useCallback, useEffect, useRef, useState } from "react";
import {
  Boxes,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Gauge,
  Loader2,
  Mail,
  Paperclip,
  Plus,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAtivos } from "@/hooks/useAtivos";
import { useManutencoes, usePrestadores } from "@/hooks/usePrestadores";
import { useOrdensServico } from "@/hooks/useOrdensServico";
import {
  dataCurta,
  duracaoTexto,
  frequenciaTexto,
  prazoTexto,
} from "@/lib/format";
import { gerarRelatorioXlsx } from "@/lib/exportarRelatorio";
import { lerComoDataUrl } from "@/lib/arquivo";
import {
  baixarModeloPlanosPdf,
  lerModeloPlanosPdf,
} from "@/lib/importarPlanos";
import { ResultadoImportacao } from "@/components/shared/ResultadoImportacao";
import { LABEL } from "@/types/condominio";
import type {
  Ativo,
  Manutencao,
  OrdemServico,
  OrdemServicoAnexo,
  Prestador,
  TipoAnexoOs,
} from "@/types/condominio";
import { FormModal } from "@/components/shared/FormModal";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Field } from "@/components/shared/Field";
import { DatePicker } from "@/components/shared/DatePicker";
import { StatusBadge, PrioridadeBadge } from "@/components/shared/StatusBadge";
import { AsyncConfirmDialog } from "@/components/shared/AsyncConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ListSkeleton } from "@/components/shared/ListSkeleton";
import { BuscaInput, bate } from "@/components/shared/BuscaInput";
import { FilterPills } from "@/components/shared/FilterPills";
import { AbaPrestadores } from "@/components/manutencao/AbaPrestadores";
import { AbaRegulamentacao } from "@/components/manutencao/AbaRegulamentacao";

const selectCls =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function moeda(v: number | null | undefined) {
  return (v ?? 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

const ATIVO_VAZIO = {
  codigo: "",
  nome: "",
  categoria: "outros",
  localizacao: "",
  fabricanteModelo: "",
  numeroSerie: "",
  dataInstalacao: "",
  vidaUtil: "",
  vidaUtilUnidade: "anos",
  responsavel: "",
  observacoes: "",
};

const PLANO_VAZIO = {
  prestadorIds: [] as string[],
  ativoId: "",
  titulo: "",
  descricao: "",
  ultimaManutencao: "",
  frequenciaUnidade: "mensal",
  frequenciaIntervalo: "1",
  diasAntecedencia: "7",
  tipo: "preventiva",
  prioridade: "media",
  statusManual: "programada",
  custoPrevisto: "",
  numeroOs: "",
};

const ABAS = [
  "dashboard",
  "ativos",
  "prestadores",
  "plano",
  "ordens",
  "regulamentacao",
];

// Mais urgente primeiro; planos sem próxima data vão para o fim.
function porUrgencia(a: Manutencao, b: Manutencao) {
  return (a.diasParaProxima ?? Infinity) - (b.diasParaProxima ?? Infinity);
}

const osVazia = () => ({
  numeroOs: "",
  dataAbertura: new Date().toLocaleDateString("sv-SE"), // hoje no fuso do aparelho (toISOString é UTC)
  dataExecucao: "",
  ativoId: "",
  tipo: "corretiva",
  descricao: "",
  diagnostico: "",
  acaoExecutada: "",
  responsavel: "",
  prioridade: "media",
  status: "programada",
  custoMaterial: "",
  custoMaoDeObra: "",
  observacoes: "",
});

export default function ManutencaoPredial() {
  const {
    ativos,
    carregando: carregandoAtivos,
    recarregar: recarregarAtivos,
    criar: criarAtivo,
    atualizar: atualizarAtivo,
    remover: removerAtivo,
  } = useAtivos();
  const {
    manutencoes,
    carregando: carregandoPlanos,
    recarregar: recarregarPlanos,
    criar: criarPlano,
    atualizar: atualizarPlano,
    concluir: concluirPlano,
    notificar: notificarPlano,
    remover: removerPlano,
  } = useManutencoes();
  const prestadoresHook = usePrestadores();
  const { prestadores, carregando: carregandoPrestadores } = prestadoresHook;
  const {
    ordens,
    carregando: carregandoOrdens,
    recarregar: recarregarOrdens,
    criar: criarOrdem,
    atualizar: atualizarOrdem,
    remover: removerOrdem,
    listarAnexos,
    adicionarAnexo,
    removerAnexo,
    anexoUrl,
  } = useOrdensServico();

  const [gerando, setGerando] = useState(false);
  const [params, setParams] = useSearchParams();
  const aba = ABAS.includes(params.get("aba") ?? "")
    ? params.get("aba")!
    : "dashboard";
  const irPara = (v: string) => setParams({ aba: v }, { replace: true });
  const carregando =
    carregandoAtivos ||
    carregandoPlanos ||
    carregandoPrestadores ||
    carregandoOrdens;

  async function baixarRelatorio() {
    setGerando(true);
    try {
      await gerarRelatorioXlsx({ ativos, manutencoes, ordens });
      toast.success("Relatório gerado");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao gerar relatório"
      );
    } finally {
      setGerando(false);
    }
  }

  return (
    <Tabs value={aba} onValueChange={irPara} className="space-y-6">
      <PageHeader
        title="Manutenção Predial"
        description="Equipamentos/áreas, prestadores, plano de manutenção e registro de serviços — mesmo modelo da planilha de controle predial."
        actions={
          <Button variant="brand" onClick={baixarRelatorio} disabled={gerando}>
            {gerando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Baixar relatório (.xlsx)
          </Button>
        }
      >
        <TabsList className="h-auto max-w-full flex-wrap justify-start">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="ativos">Cadastro</TabsTrigger>
          <TabsTrigger value="prestadores">Prestadores</TabsTrigger>
          <TabsTrigger value="plano">Plano de Manutenção</TabsTrigger>
          <TabsTrigger value="ordens">Registro de Serviços</TabsTrigger>
          <TabsTrigger value="regulamentacao">Regulamentação</TabsTrigger>
        </TabsList>
      </PageHeader>

      {carregando ? (
        <ListSkeleton count={4} />
      ) : (
        <>
          <TabsContent value="dashboard">
            <PainelDashboard
              ativos={ativos}
              manutencoes={manutencoes}
              ordens={ordens}
              verPlano={() => irPara("plano")}
            />
          </TabsContent>

          <TabsContent value="ativos">
            <AbaAtivos
              ativos={ativos}
              criar={criarAtivo}
              atualizar={atualizarAtivo}
              remover={removerAtivo}
              recarregar={recarregarAtivos}
            />
          </TabsContent>

          <TabsContent value="prestadores">
            <AbaPrestadores
              {...prestadoresHook}
              // remover prestador só tira ele dos planos (não apaga o plano): o plano recarrega junto
              recarregar={async () => {
                await Promise.all([
                  prestadoresHook.recarregar(),
                  recarregarPlanos(),
                ]);
              }}
            />
          </TabsContent>

          <TabsContent value="plano">
            <AbaPlano
              manutencoes={manutencoes}
              ativos={ativos}
              prestadores={prestadores}
              criar={criarPlano}
              atualizar={atualizarPlano}
              concluir={concluirPlano}
              notificar={notificarPlano}
              remover={removerPlano}
              recarregar={recarregarPlanos}
              irParaPrestadores={() => irPara("prestadores")}
            />
          </TabsContent>

          <TabsContent value="ordens">
            <AbaOrdens
              ordens={ordens}
              ativos={ativos}
              criar={criarOrdem}
              atualizar={atualizarOrdem}
              remover={removerOrdem}
              recarregar={recarregarOrdens}
              listarAnexos={listarAnexos}
              adicionarAnexo={adicionarAnexo}
              removerAnexo={removerAnexo}
              anexoUrl={anexoUrl}
            />
          </TabsContent>

          <TabsContent value="regulamentacao">
            <AbaRegulamentacao />
          </TabsContent>
        </>
      )}
    </Tabs>
  );
}

/* ==================================================================== */
/*  Dashboard                                                            */
/* ==================================================================== */
function PainelDashboard({
  ativos,
  manutencoes,
  ordens,
  verPlano,
}: {
  ativos: Ativo[];
  manutencoes: Manutencao[];
  ordens: OrdemServico[];
  verPlano: () => void;
}) {
  const vencidas = manutencoes.filter((m) => m.status === "vencida").length;
  const vencem30 = manutencoes.filter(
    (m) => (m.diasParaProxima ?? 999) >= 0 && (m.diasParaProxima ?? 999) <= 30
  ).length;
  const custoPrevisto = manutencoes.reduce(
    (s, m) => s + (m.custoPrevisto ?? 0),
    0
  );
  const custoRealizado = ordens.reduce((s, o) => s + o.custoTotal, 0);
  const porTipo = (tipo: string) =>
    manutencoes.filter((m) => m.tipo === tipo).length;
  // mesmo critério do lembrete por e-mail: só planos ativos e ainda em aberto
  const atencao = manutencoes
    .filter(
      (m) =>
        m.ativo &&
        !["concluida", "cancelada"].includes(m.statusManual) &&
        (m.diasParaProxima ?? 999) <= 30
    )
    .sort(porUrgencia);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Equipamentos / áreas cadastrados"
          value={ativos.length}
          icon={Boxes}
          tone="secondary"
        />
        <StatCard
          label="Manutenções planejadas"
          value={manutencoes.length}
          icon={CalendarClock}
          tone="info"
        />
        <StatCard
          label="Ordens de serviço"
          value={ordens.length}
          icon={ClipboardList}
          tone="secondary"
        />
        <StatCard
          label="Vencidas"
          value={vencidas}
          icon={Gauge}
          tone={vencidas ? "destructive" : "success"}
        />
        <StatCard
          label="Vencem em até 30 dias"
          value={vencem30}
          icon={Gauge}
          tone="warning"
        />
        <StatCard
          label="Custo previsto"
          value={moeda(custoPrevisto)}
          icon={Wallet}
          tone="secondary"
        />
      </div>

      {atencao.length > 0 && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Precisam de atenção</CardTitle>
            <Button size="sm" variant="outline" onClick={verPlano}>
              Ver plano
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {atencao.slice(0, 8).map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <span>
                  <strong>{m.titulo}</strong>
                  <span className="text-muted-foreground">
                    {m.ativoNome ? ` · ${m.ativoNome}` : ""} · {m.prestadorNome}
                  </span>
                </span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  {dataCurta(m.proximaManutencao)} (
                  {prazoTexto(m.diasParaProxima)})
                  <StatusBadge status={m.status ?? "em_dia"} />
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Manutenções por tipo</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          <div className="rounded-md bg-muted p-3 text-center">
            <p className="text-xs text-muted-foreground">Preventiva</p>
            <p className="font-heading text-2xl font-extrabold">
              {porTipo("preventiva")}
            </p>
          </div>
          <div className="rounded-md bg-muted p-3 text-center">
            <p className="text-xs text-muted-foreground">Corretiva</p>
            <p className="font-heading text-2xl font-extrabold">
              {porTipo("corretiva")}
            </p>
          </div>
          <div className="rounded-md bg-muted p-3 text-center">
            <p className="text-xs text-muted-foreground">Preditiva</p>
            <p className="font-heading text-2xl font-extrabold">
              {porTipo("preditiva")}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Custos</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          <div className="rounded-md bg-muted p-3">
            <p className="text-xs text-muted-foreground">
              Previsto (plano de manutenção)
            </p>
            <p className="font-heading text-xl font-extrabold">
              {moeda(custoPrevisto)}
            </p>
          </div>
          <div className="rounded-md bg-muted p-3">
            <p className="text-xs text-muted-foreground">
              Realizado (ordens de serviço)
            </p>
            <p className="font-heading text-xl font-extrabold">
              {moeda(custoRealizado)}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ==================================================================== */
/*  Cadastro de ativos                                                   */
/* ==================================================================== */
function AbaAtivos({
  ativos,
  criar,
  atualizar,
  remover,
  recarregar,
}: {
  ativos: Ativo[];
  criar: (d: any) => Promise<void>;
  atualizar: (id: string, d: any) => Promise<void>;
  remover: (id: string) => Promise<void>;
  recarregar: () => void;
}) {
  const [form, setForm] = useState<any>(ATIVO_VAZIO);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [saving, setSaving] = useState(false);

  function set(campo: string, valor: string) {
    setForm((f: any) => ({ ...f, [campo]: valor }));
  }

  function editar(a: Ativo) {
    setEditandoId(a.id);
    setForm({
      codigo: a.codigo,
      nome: a.nome,
      categoria: a.categoria,
      localizacao: a.localizacao,
      fabricanteModelo: a.fabricanteModelo,
      numeroSerie: a.numeroSerie,
      dataInstalacao: a.dataInstalacao ?? "",
      vidaUtil: a.vidaUtil?.toString() ?? "",
      vidaUtilUnidade: a.vidaUtilUnidade,
      responsavel: a.responsavel,
      observacoes: a.observacoes,
    });
    setAberto(true);
  }

  function cancelar() {
    setAberto(false);
    setEditandoId(null);
    setForm(ATIVO_VAZIO);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editandoId) {
        await atualizar(editandoId, form);
        toast.success("Ativo atualizado");
      } else {
        await criar(form);
        toast.success("Ativo cadastrado");
      }
      cancelar();
      recarregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="brand" onClick={() => setAberto(true)}>
          <Plus className="h-4 w-4" /> Novo equipamento / área
        </Button>
      </div>
      <FormModal
        aberto={aberto}
        titulo={
          editandoId ? "Editar equipamento / área" : "Novo equipamento / área"
        }
        onFechar={cancelar}
        salvando={saving}
        className="sm:max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Código" htmlFor="a-codigo">
              <Input
                id="a-codigo"
                value={form.codigo}
                onChange={(e) => set("codigo", e.target.value)}
                required
              />
            </Field>
            <Field label="Equipamento / Área" htmlFor="a-nome">
              <Input
                id="a-nome"
                value={form.nome}
                onChange={(e) => set("nome", e.target.value)}
                required
              />
            </Field>
            <Field label="Categoria" htmlFor="a-cat">
              <select
                id="a-cat"
                className={selectCls}
                value={form.categoria}
                onChange={(e) => set("categoria", e.target.value)}
              >
                {Object.entries(LABEL.categoria).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Localização" htmlFor="a-local">
              <Input
                id="a-local"
                value={form.localizacao}
                onChange={(e) => set("localizacao", e.target.value)}
              />
            </Field>
            <Field label="Fabricante / Modelo" htmlFor="a-fab">
              <Input
                id="a-fab"
                value={form.fabricanteModelo}
                onChange={(e) => set("fabricanteModelo", e.target.value)}
              />
            </Field>
            <Field label="Nº Série / Patrimônio" htmlFor="a-serie">
              <Input
                id="a-serie"
                value={form.numeroSerie}
                onChange={(e) => set("numeroSerie", e.target.value)}
              />
            </Field>
            <Field label="Data de instalação">
              <DatePicker
                value={form.dataInstalacao}
                onChange={(v) => set("dataInstalacao", v)}
              />
            </Field>
            <Field label="Vida útil" htmlFor="a-vida">
              <div className="flex gap-2">
                <Input
                  id="a-vida"
                  type="number"
                  min={0}
                  value={form.vidaUtil}
                  onChange={(e) => set("vidaUtil", e.target.value)}
                />
                <select
                  aria-label="Unidade da vida útil"
                  className={selectCls}
                  value={form.vidaUtilUnidade}
                  onChange={(e) => set("vidaUtilUnidade", e.target.value)}
                >
                  {Object.entries(LABEL.unidadeTempo).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </Field>
            <Field label="Responsável" htmlFor="a-resp">
              <Input
                id="a-resp"
                value={form.responsavel}
                onChange={(e) => set("responsavel", e.target.value)}
              />
            </Field>
          </div>
          <Field label="Observações" htmlFor="a-obs">
            <Textarea
              id="a-obs"
              rows={2}
              value={form.observacoes}
              onChange={(e) => set("observacoes", e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={cancelar}>
              Cancelar
            </Button>
            <Button type="submit" variant="brand" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editandoId ? "Salvar" : "Cadastrar"}
            </Button>
          </div>
        </form>
      </FormModal>

      {ativos.length === 0 ? (
        <EmptyState icon={Boxes} title="Nenhum equipamento/área cadastrado" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {ativos.map((a) => (
            <Card key={a.id}>
              <CardContent className="space-y-1.5 pt-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{a.nome}</p>
                  <Badge variant="outline">{a.codigo}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {LABEL.categoria[a.categoria] ?? a.categoria}
                  {a.localizacao ? ` · ${a.localizacao}` : ""}
                </p>
                {(a.fabricanteModelo || a.numeroSerie) && (
                  <p className="text-xs text-muted-foreground">
                    {[a.fabricanteModelo, a.numeroSerie]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {a.dataInstalacao
                    ? `Instalado em ${dataCurta(a.dataInstalacao)}`
                    : "Sem data de instalação"}
                  {a.vidaUtil
                    ? ` · vida útil ${duracaoTexto(
                        a.vidaUtil,
                        a.vidaUtilUnidade
                      )}`
                    : ""}
                </p>
                {a.responsavel && (
                  <p className="text-xs text-muted-foreground">
                    Responsável: {a.responsavel}
                  </p>
                )}
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="outline" onClick={() => editar(a)}>
                    Editar
                  </Button>
                  <AsyncConfirmDialog
                    trigger={
                      <Button size="sm" variant="ghost">
                        Remover
                      </Button>
                    }
                    title={`Remover ${a.nome}?`}
                    confirmLabel="Remover"
                    confirmVariant="destructive"
                    successMessage="Ativo removido"
                    onConfirm={() => remover(a.id).then(recarregar)}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================================================================== */
/*  Plano de manutenção                                                  */
/* ==================================================================== */
function AbaPlano({
  manutencoes,
  ativos,
  prestadores,
  criar,
  atualizar,
  concluir,
  notificar,
  remover,
  recarregar,
  irParaPrestadores,
}: {
  manutencoes: Manutencao[];
  ativos: Ativo[];
  prestadores: Prestador[];
  criar: (d: any) => Promise<void>;
  atualizar: (id: string, d: any) => Promise<void>;
  concluir: (id: string, data?: string) => Promise<void>;
  notificar: (id: string) => Promise<any>;
  remover: (id: string) => Promise<void>;
  recarregar: () => void;
  irParaPrestadores: () => void;
}) {
  const [form, setForm] = useState<any>(PLANO_VAZIO);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [enviandoId, setEnviandoId] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [prazo, setPrazo] = useState("");
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState<{
    sucesso: number;
    erros: { erro: string }[];
  } | null>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);

  async function importarPdf(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    setImportando(true);
    setResultado(null);
    try {
      const { planos, erros } = await lerModeloPlanosPdf(
        arquivo,
        ativos,
        prestadores
      );
      if (planos.length === 0 && erros.length === 0) {
        toast.info("O PDF não tem nenhuma linha preenchida.");
        return;
      }
      let sucesso = 0;
      for (const plano of planos) {
        try {
          await criar(plano);
          sucesso++;
        } catch (err) {
          erros.push({
            erro: `${plano.titulo}: ${
              err instanceof Error ? err.message : "erro ao cadastrar"
            }`,
          });
        }
      }
      setResultado({ sucesso, erros });
      recarregar();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Não foi possível ler o PDF"
      );
    } finally {
      setImportando(false);
    }
  }

  const qtd = (st: string) =>
    manutencoes.filter((m) => (m.status ?? "em_dia") === st).length;
  const filtrosPrazo = [
    { value: "", label: `Todos (${manutencoes.length})` },
    { value: "vencida", label: `Vencidos (${qtd("vencida")})` },
    { value: "proxima", label: `Próximos (${qtd("proxima")})` },
    { value: "em_dia", label: `Em dia (${qtd("em_dia")})` },
  ];
  const visiveis = manutencoes
    .filter((m) => !prazo || (m.status ?? "em_dia") === prazo)
    .filter((m) =>
      bate(
        busca,
        m.titulo,
        m.ativoNome,
        m.prestadorNome,
        m.numeroOs,
        m.descricao
      )
    )
    .sort(porUrgencia);

  function set(campo: string, valor: string) {
    setForm((f: any) => ({ ...f, [campo]: valor }));
  }

  function alternarPrestador(id: string) {
    setForm((f: any) => ({
      ...f,
      prestadorIds: f.prestadorIds.includes(id)
        ? f.prestadorIds.filter((p: string) => p !== id)
        : [...f.prestadorIds, id],
    }));
  }

  function editar(m: Manutencao) {
    setEditandoId(m.id);
    setForm({
      prestadorIds: m.prestadores.map((p) => p.id),
      ativoId: m.ativoId ?? "",
      titulo: m.titulo,
      descricao: m.descricao,
      ultimaManutencao: m.ultimaManutencao,
      frequenciaUnidade: m.frequenciaUnidade,
      frequenciaIntervalo: String(m.frequenciaIntervalo),
      diasAntecedencia: String(m.diasAntecedencia),
      tipo: m.tipo,
      prioridade: m.prioridade,
      statusManual: m.statusManual,
      custoPrevisto: m.custoPrevisto?.toString() ?? "",
      numeroOs: m.numeroOs ?? "",
    });
    setAberto(true);
  }

  function cancelar() {
    setAberto(false);
    setEditandoId(null);
    setForm(PLANO_VAZIO);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      frequenciaIntervalo: Number(form.frequenciaIntervalo),
      diasAntecedencia: Number(form.diasAntecedencia),
    };
    try {
      if (editandoId) {
        await atualizar(editandoId, payload);
        toast.success("Plano atualizado");
      } else {
        await criar(payload);
        toast.success("Plano de manutenção criado");
      }
      cancelar();
      recarregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {prestadores.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Cadastre um prestador primeiro"
          description="Todo plano de manutenção precisa de alguém responsável por executá-lo."
          action={
            <Button variant="brand" onClick={irParaPrestadores}>
              Cadastrar prestador
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() =>
                baixarModeloPlanosPdf(ativos, prestadores).catch(() =>
                  toast.error("Não foi possível gerar o modelo")
                )
              }
            >
              <Download className="h-4 w-4" /> Baixar modelo PDF
            </Button>
            <Button
              variant="outline"
              disabled={importando}
              onClick={() => arquivoRef.current?.click()}
            >
              {importando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Importar PDF
            </Button>
            <input
              ref={arquivoRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={importarPdf}
            />
            <Button variant="brand" onClick={() => setAberto(true)}>
              <Plus className="h-4 w-4" /> Novo plano de manutenção
            </Button>
          </div>
          {resultado && (
            <ResultadoImportacao
              sucesso={resultado.sucesso}
              erros={resultado.erros}
              onFechar={() => setResultado(null)}
            />
          )}
          <FormModal
            aberto={aberto}
            titulo={editandoId ? "Editar plano" : "Novo plano de manutenção"}
            onFechar={cancelar}
            salvando={saving}
            className="sm:max-w-3xl"
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Atividade / Serviço" htmlFor="p-titulo">
                  <Input
                    id="p-titulo"
                    value={form.titulo}
                    onChange={(e) => set("titulo", e.target.value)}
                    required
                  />
                </Field>
                <Field label="Equipamento / Área" htmlFor="p-ativo">
                  <select
                    id="p-ativo"
                    className={selectCls}
                    value={form.ativoId}
                    onChange={(e) => set("ativoId", e.target.value)}
                  >
                    <option value="">Sem vínculo</option>
                    {ativos.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.codigo} — {a.nome}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Última manutenção *"
                  hint="Base para calcular a próxima data."
                >
                  <DatePicker
                    value={form.ultimaManutencao}
                    onChange={(v) => set("ultimaManutencao", v)}
                  />
                </Field>
              </div>

              <Field
                label="Responsáveis / Empresas"
                htmlFor="p-prest-0"
                hint="Pode marcar mais de um (ex.: a empresa e o técnico)."
              >
                <div className="max-h-40 space-y-2 overflow-y-auto rounded-md border border-input p-3">
                  {prestadores.map((p, i) => (
                    <label
                      key={p.id}
                      htmlFor={`p-prest-${i}`}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        id={`p-prest-${i}`}
                        type="checkbox"
                        className="h-4 w-4 accent-primary"
                        checked={form.prestadorIds.includes(p.id)}
                        onChange={() => alternarPrestador(p.id)}
                      />
                      {p.nome}
                      {p.empresa && (
                        <span className="text-muted-foreground">
                          — {p.empresa}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Periodicidade" htmlFor="p-freq">
                  <select
                    id="p-freq"
                    className={selectCls}
                    value={form.frequenciaUnidade}
                    onChange={(e) => set("frequenciaUnidade", e.target.value)}
                  >
                    <option value="semanal">Semanal</option>
                    <option value="mensal">Mensal</option>
                    <option value="anual">Anual</option>
                  </select>
                </Field>
                <Field
                  label="A cada quantos"
                  htmlFor="p-int"
                  hint={frequenciaTexto(
                    form.frequenciaUnidade,
                    Number(form.frequenciaIntervalo)
                  )}
                >
                  <Input
                    id="p-int"
                    type="number"
                    min={1}
                    value={form.frequenciaIntervalo}
                    onChange={(e) => set("frequenciaIntervalo", e.target.value)}
                    required
                  />
                </Field>
              </div>

              <details className="group rounded-md border border-border px-4 py-3">
                <summary className="cursor-pointer select-none text-sm font-medium text-muted-foreground">
                  Mais opções{" "}
                  <span className="font-normal">
                    (tipo, prioridade, aviso, custo, observações)
                  </span>
                </summary>
                <div className="mt-4 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="Tipo" htmlFor="p-tipo">
                      <select
                        id="p-tipo"
                        className={selectCls}
                        value={form.tipo}
                        onChange={(e) => set("tipo", e.target.value)}
                      >
                        {Object.entries(LABEL.tipoManutencao).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Prioridade" htmlFor="p-prio">
                      <select
                        id="p-prio"
                        className={selectCls}
                        value={form.prioridade}
                        onChange={(e) => set("prioridade", e.target.value)}
                      >
                        {Object.entries(LABEL.prioridadeManutencao).map(
                          ([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          )
                        )}
                      </select>
                    </Field>
                    <Field label="Status" htmlFor="p-status">
                      <select
                        id="p-status"
                        className={selectCls}
                        value={form.statusManual}
                        onChange={(e) => set("statusManual", e.target.value)}
                      >
                        {Object.entries(LABEL.statusPlano).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      label="Avisar (dias de antecedência)"
                      htmlFor="p-ant"
                    >
                      <Input
                        id="p-ant"
                        type="number"
                        min={0}
                        value={form.diasAntecedencia}
                        onChange={(e) =>
                          set("diasAntecedencia", e.target.value)
                        }
                      />
                    </Field>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Custo previsto (R$)" htmlFor="p-custo">
                      <Input
                        id="p-custo"
                        type="number"
                        step="0.01"
                        min="0"
                        value={form.custoPrevisto}
                        onChange={(e) => set("custoPrevisto", e.target.value)}
                      />
                    </Field>
                    <Field label="Nº OS / Contrato" htmlFor="p-os">
                      <Input
                        id="p-os"
                        value={form.numeroOs}
                        onChange={(e) => set("numeroOs", e.target.value)}
                      />
                    </Field>
                  </div>
                  <Field label="Observações" htmlFor="p-desc">
                    <Textarea
                      id="p-desc"
                      rows={2}
                      value={form.descricao}
                      onChange={(e) => set("descricao", e.target.value)}
                    />
                  </Field>
                </div>
              </details>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={cancelar}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="brand"
                  disabled={
                    saving ||
                    !form.ultimaManutencao ||
                    form.prestadorIds.length === 0
                  }
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editandoId ? "Salvar" : "Criar plano"}
                </Button>
              </div>
            </form>
          </FormModal>
        </>
      )}

      {manutencoes.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Nenhum plano de manutenção cadastrado"
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <FilterPills
              options={filtrosPrazo}
              value={prazo}
              onChange={setPrazo}
            />
            <BuscaInput
              value={busca}
              onChange={setBusca}
              placeholder="Buscar por serviço, equipamento, prestador ou OS…"
            />
          </div>
          {visiveis.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum plano encontrado com esses filtros.
            </p>
          )}
          {visiveis.map((m) => (
            <Card key={m.id}>
              <CardContent className="space-y-2 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{m.titulo}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">
                      {LABEL.tipoManutencao[m.tipo]}
                    </Badge>
                    <PrioridadeBadge nivel={m.prioridade} />
                    <StatusBadge status={m.statusManual} />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {m.ativoNome ? `${m.ativoNome} · ` : ""}
                  {m.prestadorNome} ·{" "}
                  {frequenciaTexto(m.frequenciaUnidade, m.frequenciaIntervalo)}
                </p>
                <p className="text-sm">
                  Última: <strong>{dataCurta(m.ultimaManutencao)}</strong> ·
                  Próxima: <strong>{dataCurta(m.proximaManutencao)}</strong>{" "}
                  <span className="text-muted-foreground">
                    ({prazoTexto(m.diasParaProxima)})
                  </span>
                  {" · "}
                  <StatusBadge status={m.status ?? "em_dia"} />
                </p>
                {(m.custoPrevisto || m.numeroOs) && (
                  <p className="text-xs text-muted-foreground">
                    {m.custoPrevisto
                      ? `Custo previsto: ${moeda(m.custoPrevisto)}`
                      : ""}
                    {m.custoPrevisto && m.numeroOs ? " · " : ""}
                    {m.numeroOs ? `OS/Contrato: ${m.numeroOs}` : ""}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <AsyncConfirmDialog
                    trigger={
                      <Button size="sm">
                        <CheckCircle2 className="h-4 w-4" /> Registrar como
                        feita
                      </Button>
                    }
                    title="Registrar manutenção como feita hoje?"
                    description="A data da última manutenção passa a ser hoje e o ciclo de lembretes reinicia."
                    confirmLabel="Registrar"
                    successMessage="Manutenção registrada"
                    onConfirm={() => concluir(m.id).then(recarregar)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={enviandoId === m.id}
                    onClick={() => {
                      setEnviandoId(m.id);
                      notificar(m.id)
                        .then((r: any) => {
                          const para = Array.isArray(r?.para)
                            ? r.para.join(", ")
                            : r?.para;
                          toast.success(
                            r?.simulado
                              ? `E-mail simulado para ${para}`
                              : `E-mail enviado para ${para}`
                          );
                        })
                        .catch((err: unknown) =>
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Erro ao enviar"
                          )
                        )
                        .finally(() => setEnviandoId(null));
                    }}
                  >
                    {enviandoId === m.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Mail className="h-4 w-4" />
                    )}{" "}
                    Enviar e-mail agora
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => editar(m)}>
                    Editar
                  </Button>
                  <AsyncConfirmDialog
                    trigger={
                      <Button size="sm" variant="ghost">
                        Remover
                      </Button>
                    }
                    title={`Remover "${m.titulo}"?`}
                    confirmLabel="Remover"
                    confirmVariant="destructive"
                    successMessage="Plano removido"
                    onConfirm={() => remover(m.id).then(recarregar)}
                  />
                </div>
                {m.historico?.length > 0 && (
                  <details className="pt-1 text-xs text-muted-foreground">
                    <summary className="cursor-pointer select-none">
                      Histórico ({m.historico.length})
                    </summary>
                    <ul className="mt-1 space-y-1 border-l border-border pl-3">
                      {[...m.historico]
                        .reverse()
                        .slice(0, 8)
                        .map((h, i) => (
                          <li key={i}>
                            {h.tipo === "realizada"
                              ? "✅ Realizada"
                              : "✉️ Lembrete"}{" "}
                            — {dataCurta(h.data)} · {h.detalhe}
                          </li>
                        ))}
                    </ul>
                  </details>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================================================================== */
/*  Registro de serviços (ordens de serviço)                             */
/* ==================================================================== */
function AbaOrdens({
  ordens,
  ativos,
  criar,
  atualizar,
  remover,
  recarregar,
  listarAnexos,
  adicionarAnexo,
  removerAnexo,
  anexoUrl,
}: {
  ordens: OrdemServico[];
  ativos: Ativo[];
  criar: (d: any) => Promise<void>;
  atualizar: (id: string, d: any) => Promise<void>;
  remover: (id: string) => Promise<void>;
  recarregar: () => void;
  listarAnexos: (id: string) => Promise<OrdemServicoAnexo[]>;
  adicionarAnexo: (
    id: string,
    dados: { tipo: TipoAnexoOs; nome: string; arquivo: string }
  ) => Promise<void>;
  removerAnexo: (id: string, anexoId: string) => Promise<void>;
  anexoUrl: (id: string, anexoId: string) => Promise<string>;
}) {
  const [form, setForm] = useState<any>(osVazia);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [saving, setSaving] = useState(false);

  function set(campo: string, valor: string) {
    setForm((f: any) => ({ ...f, [campo]: valor }));
  }

  function editar(o: OrdemServico) {
    setEditandoId(o.id);
    setForm({
      numeroOs: o.numeroOs ?? "",
      dataAbertura: o.dataAbertura,
      dataExecucao: o.dataExecucao ?? "",
      ativoId: o.ativoId ?? "",
      tipo: o.tipo,
      descricao: o.descricao,
      diagnostico: o.diagnostico,
      acaoExecutada: o.acaoExecutada,
      responsavel: o.responsavel,
      prioridade: o.prioridade,
      status: o.status,
      custoMaterial: o.custoMaterial ? String(o.custoMaterial) : "",
      custoMaoDeObra: o.custoMaoDeObra ? String(o.custoMaoDeObra) : "",
      observacoes: o.observacoes,
    });
    setAberto(true);
  }

  function cancelar() {
    setAberto(false);
    setEditandoId(null);
    setForm(osVazia());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editandoId) {
        await atualizar(editandoId, form);
        toast.success("Ordem de serviço atualizada");
      } else {
        await criar(form);
        toast.success("Ordem de serviço registrada");
      }
      cancelar();
      recarregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="brand" onClick={() => setAberto(true)}>
          <Plus className="h-4 w-4" /> Nova ordem de serviço
        </Button>
      </div>
      <FormModal
        aberto={aberto}
        titulo={
          editandoId ? "Editar ordem de serviço" : "Nova ordem de serviço"
        }
        onFechar={cancelar}
        salvando={saving}
        className="sm:max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Nº OS/NF" htmlFor="o-numero">
              <Input
                id="o-numero"
                value={form.numeroOs}
                onChange={(e) => set("numeroOs", e.target.value)}
              />
            </Field>
            <Field label="Data de abertura">
              <DatePicker
                value={form.dataAbertura}
                onChange={(v) => set("dataAbertura", v)}
              />
            </Field>
            <Field label="Data de execução">
              <DatePicker
                value={form.dataExecucao}
                onChange={(v) => set("dataExecucao", v)}
              />
            </Field>
            <Field label="Equipamento / Área" htmlFor="o-ativo">
              <select
                id="o-ativo"
                className={selectCls}
                value={form.ativoId}
                onChange={(e) => set("ativoId", e.target.value)}
              >
                <option value="">Sem vínculo</option>
                {ativos.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.codigo} — {a.nome}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Descrição da ocorrência / serviço" htmlFor="o-desc">
            <Textarea
              id="o-desc"
              rows={2}
              value={form.descricao}
              onChange={(e) => set("descricao", e.target.value)}
              required
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Diagnóstico / Causa" htmlFor="o-diag">
              <Textarea
                id="o-diag"
                rows={2}
                value={form.diagnostico}
                onChange={(e) => set("diagnostico", e.target.value)}
              />
            </Field>
            <Field label="Ação executada" htmlFor="o-acao">
              <Textarea
                id="o-acao"
                rows={2}
                value={form.acaoExecutada}
                onChange={(e) => set("acaoExecutada", e.target.value)}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Tipo" htmlFor="o-tipo">
              <select
                id="o-tipo"
                className={selectCls}
                value={form.tipo}
                onChange={(e) => set("tipo", e.target.value)}
              >
                {Object.entries(LABEL.tipoManutencao).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Prioridade" htmlFor="o-prio">
              <select
                id="o-prio"
                className={selectCls}
                value={form.prioridade}
                onChange={(e) => set("prioridade", e.target.value)}
              >
                {Object.entries(LABEL.prioridadeManutencao).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status" htmlFor="o-status">
              <select
                id="o-status"
                className={selectCls}
                value={form.status}
                onChange={(e) => set("status", e.target.value)}
              >
                {Object.entries(LABEL.statusPlano).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Responsável / Empresa" htmlFor="o-resp">
              <Input
                id="o-resp"
                value={form.responsavel}
                onChange={(e) => set("responsavel", e.target.value)}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Custo material (R$)" htmlFor="o-mat">
              <Input
                id="o-mat"
                type="number"
                step="0.01"
                min="0"
                value={form.custoMaterial}
                onChange={(e) => set("custoMaterial", e.target.value)}
              />
            </Field>
            <Field label="Custo mão de obra (R$)" htmlFor="o-mao">
              <Input
                id="o-mao"
                type="number"
                step="0.01"
                min="0"
                value={form.custoMaoDeObra}
                onChange={(e) => set("custoMaoDeObra", e.target.value)}
              />
            </Field>
            <Field label="Custo total (R$)">
              <Input
                value={moeda(
                  Number(form.custoMaterial || 0) +
                    Number(form.custoMaoDeObra || 0)
                )}
                disabled
              />
            </Field>
          </div>

          <Field label="Observações" htmlFor="o-obs">
            <Textarea
              id="o-obs"
              rows={2}
              value={form.observacoes}
              onChange={(e) => set("observacoes", e.target.value)}
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={cancelar}>
              Cancelar
            </Button>
            <Button type="submit" variant="brand" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editandoId ? "Salvar" : "Registrar"}
            </Button>
          </div>
        </form>
      </FormModal>

      {ordens.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Nenhuma ordem de serviço registrada"
        />
      ) : (
        <div className="space-y-3">
          {ordens.map((o) => (
            <Card key={o.id}>
              <CardContent className="space-y-2 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {o.numeroOs ? `OS ${o.numeroOs} · ` : ""}
                    {o.descricao}
                  </p>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">
                      {LABEL.tipoManutencao[o.tipo]}
                    </Badge>
                    <PrioridadeBadge nivel={o.prioridade} />
                    <StatusBadge status={o.status} />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {o.ativoNome ? `${o.ativoNome} · ` : ""}
                  Aberta {dataCurta(o.dataAbertura)}
                  {o.dataExecucao
                    ? ` · executada ${dataCurta(o.dataExecucao)}`
                    : ""}
                  {o.responsavel ? ` · ${o.responsavel}` : ""}
                </p>
                {o.diagnostico && (
                  <p className="text-xs text-muted-foreground">
                    Diagnóstico: {o.diagnostico}
                  </p>
                )}
                {o.acaoExecutada && (
                  <p className="text-xs text-muted-foreground">
                    Ação: {o.acaoExecutada}
                  </p>
                )}
                <p className="text-sm font-medium">
                  Material {moeda(o.custoMaterial)} + mão de obra{" "}
                  {moeda(o.custoMaoDeObra)} = total {moeda(o.custoTotal)}
                </p>
                <Anexos
                  ordemId={o.id}
                  listarAnexos={listarAnexos}
                  adicionarAnexo={adicionarAnexo}
                  removerAnexo={removerAnexo}
                  anexoUrl={anexoUrl}
                />
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="outline" onClick={() => editar(o)}>
                    Editar
                  </Button>
                  <AsyncConfirmDialog
                    trigger={
                      <Button size="sm" variant="ghost">
                        Remover
                      </Button>
                    }
                    title="Remover esta ordem de serviço?"
                    confirmLabel="Remover"
                    confirmVariant="destructive"
                    successMessage="Ordem removida"
                    onConfirm={() => remover(o.id).then(recarregar)}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/** Notas fiscais / orçamentos anexados a uma ordem de serviço (PDF, JPG, PNG ou WEBP). */
function Anexos({
  ordemId,
  listarAnexos,
  adicionarAnexo,
  removerAnexo,
  anexoUrl,
}: {
  ordemId: string;
  listarAnexos: (id: string) => Promise<OrdemServicoAnexo[]>;
  adicionarAnexo: (
    id: string,
    dados: { tipo: TipoAnexoOs; nome: string; arquivo: string }
  ) => Promise<void>;
  removerAnexo: (id: string, anexoId: string) => Promise<void>;
  anexoUrl: (id: string, anexoId: string) => Promise<string>;
}) {
  const [anexos, setAnexos] = useState<OrdemServicoAnexo[] | null>(null);
  const [tipo, setTipo] = useState<TipoAnexoOs>("nota_fiscal");
  const [enviando, setEnviando] = useState(false);
  const [removendoId, setRemovendoId] = useState<string | null>(null);

  const recarregar = useCallback(() => {
    listarAnexos(ordemId)
      .then(setAnexos)
      .catch(() => setAnexos([]));
  }, [ordemId, listarAnexos]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  async function escolherArquivo(arquivo: File | undefined) {
    if (!arquivo) return;
    setEnviando(true);
    try {
      const dataUrl = await lerComoDataUrl(arquivo);
      await adicionarAnexo(ordemId, {
        tipo,
        nome: arquivo.name,
        arquivo: dataUrl,
      });
      recarregar();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao anexar arquivo"
      );
    } finally {
      setEnviando(false);
    }
  }

  async function remover(anexoId: string) {
    setRemovendoId(anexoId);
    try {
      await removerAnexo(ordemId, anexoId);
      recarregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover");
    } finally {
      setRemovendoId(null);
    }
  }

  async function abrir(anexoId: string) {
    try {
      window.open(await anexoUrl(ordemId, anexoId), "_blank");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao abrir o arquivo"
      );
    }
  }

  return (
    <div className="space-y-2 rounded-md border border-border p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Paperclip className="h-3.5 w-3.5" /> Notas fiscais / orçamentos
      </p>
      {anexos === null ? (
        <p className="text-xs text-muted-foreground">Carregando…</p>
      ) : (
        anexos.length > 0 && (
          <ul className="space-y-1">
            {anexos.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <button
                  type="button"
                  onClick={() => abrir(a.id)}
                  className="flex min-w-0 items-center gap-1 truncate text-left text-primary hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {LABEL.tipoAnexo[a.tipo]}: {a.nome}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => remover(a.id)}
                  disabled={removendoId === a.id}
                  aria-label={`Remover ${a.nome}`}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-destructive disabled:opacity-50"
                >
                  {removendoId === a.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <X className="h-3.5 w-3.5" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )
      )}
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={selectCls + " w-auto"}
          value={tipo}
          onChange={(e) => setTipo(e.target.value as TipoAnexoOs)}
        >
          <option value="nota_fiscal">Nota fiscal</option>
          <option value="orcamento">Orçamento</option>
        </select>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={enviando}
          asChild
        >
          <label htmlFor={`anexo-${ordemId}`} className="cursor-pointer">
            {enviando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Paperclip className="h-4 w-4" />
            )}
            Anexar arquivo
          </label>
        </Button>
        <input
          id={`anexo-${ordemId}`}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          className="sr-only"
          onChange={(e) => {
            escolherArquivo(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
