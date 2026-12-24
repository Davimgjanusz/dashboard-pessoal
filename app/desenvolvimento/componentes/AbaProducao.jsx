'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, LoaderCircle, Search, Sparkles, Wand2, Wrench } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'react-toastify';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import Paginacao, { usePaginacao } from '@/app/componentes/Paginacao';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import { gerarSpec, obterSpec } from '../actions';
import {
  AREAS_FERRAMENTA,
  LIMITE_BYTES_ARQUIVOS_NA_SPEC,
  LIMITE_BYTES_ENVIO_EM_LINHA,
  MODELOS_GEMINI,
  MODELO_PADRAO,
  TIPOS_ARQUIVO,
  formatarTamanho,
  normalizarTexto,
  obterRotulo,
} from '../constantes';
import { caminhoDoArquivo, chaveDeId, ordenarPorNome } from '../diretorioUtils';
import { esquemaGeracaoSpec } from '../esquemas';
import { montarPrompt } from '../montarPrompt';
import GerenciadorProjetos from './GerenciadorProjetos';
import HistoricoSpecs from './HistoricoSpecs';
import ModelosIntuito from './ModelosIntuito';
import ResultadoSpec from './ResultadoSpec';

const ABAS_SELECAO = [
  { id: 'ferramentas', rotulo: 'Ferramentas', Icone: Wrench },
  { id: 'arquivos', rotulo: 'Arquivos', Icone: FileText },
  { id: 'modelos', rotulo: 'Modelos', Icone: Wand2 },
];

const POR_PAGINA = 6;

function alternarItem(lista, item) {
  return lista.includes(item) ? lista.filter((valor) => valor !== item) : [...lista, item];
}

function tipoDoArquivo(arquivo) {
  return TIPOS_ARQUIVO.find(({ mime }) => mime === arquivo.tipo_mime);
}

function montarSpecAberta(dados) {
  return { ...dados, chave: `${dados.id ?? 'nova'}-${Date.now()}` };
}

function CampoBusca({ id, rotulo, placeholder, valor, aoMudar }) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {rotulo}
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-texto-fraco" aria-hidden="true" />
      <input
        id={id}
        type="search"
        className="campo-entrada campo-busca py-1.5 text-xs"
        placeholder={placeholder}
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
      />
    </div>
  );
}

function SeletorFerramentas({ ferramentas, selecionadas, aoAlterar }) {
  const [busca, definirBusca] = useState('');

  const ordenadas = useMemo(
    () =>
      [...ferramentas].sort(
        (a, b) => (a.area ?? '').localeCompare(b.area ?? '', 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'),
      ),
    [ferramentas],
  );
  const termo = normalizarTexto(busca.trim());
  const filtradas = termo
    ? ordenadas.filter((f) => normalizarTexto(`${f.nome} ${f.area ?? ''}`).includes(termo))
    : ordenadas;
  const { itensPagina, paginaAtual, totalPaginas, inicio, total, irPara } = usePaginacao(filtradas, POR_PAGINA);

  return (
    <div className="space-y-2.5">
      <CampoBusca
        id="busca-ferramentas-spec"
        rotulo="Buscar ferramentas para a spec"
        placeholder="Buscar ferramenta…"
        valor={busca}
        aoMudar={(valor) => {
          definirBusca(valor);
          irPara(1);
        }}
      />

      {total === 0 ? (
        <p className="py-6 text-center text-xs text-texto-fraco">
          {ferramentas.length === 0 ? 'Cadastre tecnologias na aba Ferramentas.' : 'Nenhuma ferramenta encontrada.'}
        </p>
      ) : (
        <ul className="min-h-[15rem] space-y-1.5">
          {itensPagina.map((ferramenta) => {
            const idTexto = String(ferramenta.id);
            const rotuloArea = AREAS_FERRAMENTA.find((area) => area.valor === ferramenta.area)?.rotulo ?? 'Sem área';
            return (
              <li key={idTexto}>
                <label className="opcao">
                  <input
                    type="checkbox"
                    className="size-3.5 shrink-0"
                    checked={selecionadas.includes(idTexto)}
                    onChange={() => aoAlterar(alternarItem(selecionadas, idTexto))}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm wrap-anywhere text-texto">{ferramenta.nome}</span>
                    <span className="meta block">{rotuloArea}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <Paginacao
        nomeLista="ferramentas"
        paginaAtual={paginaAtual}
        totalPaginas={totalPaginas}
        inicio={inicio}
        total={total}
        tamanho={POR_PAGINA}
        irPara={irPara}
      />
    </div>
  );
}

function SeletorArquivos({ pastas, arquivos, selecionados, aoAlterar }) {
  const [busca, definirBusca] = useState('');

  const ordenados = useMemo(
    () => [...arquivos].sort((a, b) => caminhoDoArquivo(pastas, a).localeCompare(caminhoDoArquivo(pastas, b), 'pt-BR')),
    [arquivos, pastas],
  );
  const termo = normalizarTexto(busca.trim());
  const filtrados = termo
    ? ordenados.filter((a) => normalizarTexto(caminhoDoArquivo(pastas, a)).includes(termo))
    : ordenados;
  const { itensPagina, paginaAtual, totalPaginas, inicio, total, irPara } = usePaginacao(filtrados, POR_PAGINA);

  return (
    <div className="space-y-2.5">
      <CampoBusca
        id="busca-arquivos-spec"
        rotulo="Buscar arquivos para a spec"
        placeholder="Buscar arquivo…"
        valor={busca}
        aoMudar={(valor) => {
          definirBusca(valor);
          irPara(1);
        }}
      />

      {total === 0 ? (
        <p className="py-6 text-center text-xs text-texto-fraco">
          {arquivos.length === 0 ? 'Envie arquivos na aba Diretório.' : 'Nenhum arquivo encontrado.'}
        </p>
      ) : (
        <ul className="min-h-[15rem] space-y-1.5">
          {itensPagina.map((arquivo) => {
            const idTexto = String(arquivo.id);
            const rotuloTipo = tipoDoArquivo(arquivo)?.rotulo ?? arquivo.tipo_mime;
            return (
              <li key={idTexto}>
                <label className="opcao">
                  <input
                    type="checkbox"
                    className="size-3.5 shrink-0"
                    checked={selecionados.includes(idTexto)}
                    onChange={() => aoAlterar(alternarItem(selecionados, idTexto))}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm wrap-anywhere text-texto">{caminhoDoArquivo(pastas, arquivo)}</span>
                    <span className="meta block">
                      {rotuloTipo} · {formatarTamanho(Number(arquivo.tamanho_bytes))}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <Paginacao
        nomeLista="arquivos"
        paginaAtual={paginaAtual}
        totalPaginas={totalPaginas}
        inicio={inicio}
        total={total}
        tamanho={POR_PAGINA}
        irPara={irPara}
      />
    </div>
  );
}

export default function AbaProducao({ projetos, definirProjetos, ferramentas, pastas, arquivos }) {
  const [specAberta, definirSpecAberta] = useState(null);
  const [versaoHistorico, definirVersaoHistorico] = useState(0);
  const [rascunhoAlterado, definirRascunhoAlterado] = useState(false);
  const [abaSelecao, definirAbaSelecao] = useState('ferramentas');
  const referenciaResultado = useRef(null);
  const confirmar = useConfirmacao();

  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaGeracaoSpec),
    defaultValues: {
      projeto_id: '',
      modelo: MODELO_PADRAO,
      titulo_spec: '',
      ferramenta_ids: [],
      arquivo_ids: [],
      intuito: '',
    },
  });

  const projetoId = useWatch({ control, name: 'projeto_id' });
  const intuito = useWatch({ control, name: 'intuito' });
  const ferramentasSelecionadas = useWatch({ control, name: 'ferramenta_ids' });
  const arquivosSelecionados = useWatch({ control, name: 'arquivo_ids' });

  const tamanhoSelecionado = arquivos
    .filter(({ id }) => arquivosSelecionados.includes(String(id)))
    .reduce((total, arquivo) => total + Number(arquivo.tamanho_bytes), 0);
  const acimaDoLimite = tamanhoSelecionado > LIMITE_BYTES_ARQUIVOS_NA_SPEC;

  // Remove da seleção o que foi excluído nas outras abas.
  useEffect(() => {
    const idsExistentes = ferramentas.map(({ id }) => String(id));
    const selecionadas = getValues('ferramenta_ids');
    const validas = selecionadas.filter((id) => idsExistentes.includes(id));
    if (validas.length !== selecionadas.length) setValue('ferramenta_ids', validas);
  }, [ferramentas, getValues, setValue]);

  useEffect(() => {
    const idsExistentes = arquivos.map(({ id }) => String(id));
    const selecionados = getValues('arquivo_ids').map(String);
    const validos = selecionados.filter((id) => idsExistentes.includes(id));
    if (validos.length !== selecionados.length) setValue('arquivo_ids', validos);
  }, [arquivos, getValues, setValue]);

  useEffect(() => {
    if (specAberta) referenciaResultado.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [specAberta?.chave]);

  async function confirmarDescarteDoRascunho(titulo, mensagem) {
    if (!rascunhoAlterado) return true;
    return confirmar({ titulo, mensagem, textoConfirmar: 'Continuar', perigoso: true });
  }

  async function abrirSpec(id, modo = 'leitura') {
    const podeAbrir = await confirmarDescarteDoRascunho(
      'Abrir outra spec?',
      'A spec aberta tem alterações não salvas. Se continuar, elas serão perdidas.',
    );
    if (!podeAbrir) return;

    const resultado = await executarAcao(obterSpec, id);
    if (!resultado.sucesso) return;

    definirRascunhoAlterado(false);
    definirSpecAberta(
      montarSpecAberta({
        id: resultado.dados.id,
        titulo: resultado.dados.titulo_spec,
        conteudo: resultado.dados.spec_gerado,
        modelo: resultado.dados.modelo,
        modo,
      }),
    );
  }

  function fecharSpec() {
    definirRascunhoAlterado(false);
    definirSpecAberta(null);
  }

  function aoConteudoSalvo(id, conteudo) {
    definirSpecAberta((atual) => (atual && atual.id === id ? { ...atual, conteudo } : atual));
  }

  function aoSpecExcluida(id) {
    definirSpecAberta((atual) => (atual?.id === id ? null : atual));
  }

  async function aoGerar(dados) {
    const projeto = projetos.find((item) => chaveDeId(item.id) === chaveDeId(dados.projeto_id));
    const idsArquivos = dados.arquivo_ids.map(String);
    const arquivosEscolhidos = arquivos.filter(({ id }) => idsArquivos.includes(String(id)));
    const tamanhoEscolhido = arquivosEscolhidos.reduce((total, arquivo) => total + Number(arquivo.tamanho_bytes), 0);

    // Evita pedir confirmação para uma geração que o limite de tamanho já vai recusar.
    if (tamanhoEscolhido > LIMITE_BYTES_ARQUIVOS_NA_SPEC) {
      toast.error(
        `Os arquivos selecionados somam ${formatarTamanho(tamanhoEscolhido)}, acima do limite de ${formatarTamanho(LIMITE_BYTES_ARQUIVOS_NA_SPEC)} por geração.`,
      );
      return;
    }

    const podeGerar = await confirmarDescarteDoRascunho(
      'Gerar nova spec?',
      'A spec aberta tem alterações não salvas. Gerar uma nova spec vai substituí-la na tela.',
    );
    if (!podeGerar) return;

    // Estimativa aproximada: caracteres do prompt mais o texto dos arquivos de texto.
    const ferramentasEscolhidas = ferramentas.filter(({ id }) => dados.ferramenta_ids.includes(String(id)));
    const arquivosTexto = arquivosEscolhidos.filter((arquivo) => tipoDoArquivo(arquivo)?.envio === 'texto');
    const arquivosEmLinha = arquivosEscolhidos.filter(
      (a) => tipoDoArquivo(a)?.envio !== 'texto' && Number(a.tamanho_bytes) <= LIMITE_BYTES_ENVIO_EM_LINHA,
    );
    const arquivosFilesApi = arquivosEscolhidos.filter(
      (a) => tipoDoArquivo(a)?.envio !== 'texto' && Number(a.tamanho_bytes) > LIMITE_BYTES_ENVIO_EM_LINHA,
    );
    const promptEstimado = montarPrompt({
      projeto,
      ferramentas: ferramentasEscolhidas,
      tituloSpec: dados.titulo_spec,
      intuito: dados.intuito,
      arquivos: arquivosEscolhidos.map((arquivo) => ({ ...arquivo, caminho: caminhoDoArquivo(pastas, arquivo) })),
    });
    const caracteres =
      promptEstimado.length + arquivosTexto.reduce((total, arquivo) => total + Number(arquivo.tamanho_bytes), 0);
    const tokens = Math.ceil(caracteres / 4);

    const confirmou = await confirmar({
      titulo: 'Gerar a spec?',
      mensagem: [
        `Modelo: ${obterRotulo(MODELOS_GEMINI, dados.modelo)}.`,
        `Prompt: cerca de ${caracteres.toLocaleString('pt-BR')} caracteres (≈ ${tokens.toLocaleString('pt-BR')} tokens, estimativa aproximada).`,
        `Arquivos: ${arquivosEmLinha.length} enviado(s) junto da requisição e ${arquivosFilesApi.length} pela Files API (${formatarTamanho(tamanhoEscolhido)} no total).`,
        'A geração pode levar até um minuto.',
      ].join('\n'),
      textoConfirmar: 'Gerar Spec',
    });
    if (!confirmou) return;

    const resultado = await executarAcao(gerarSpec, dados);
    if (!resultado.sucesso) return;

    definirRascunhoAlterado(false);
    definirSpecAberta(
      montarSpecAberta({
        id: resultado.dados.idSpec,
        titulo: dados.titulo_spec,
        conteudo: resultado.dados.specGerado,
        modelo: resultado.dados.modelo,
        // A spec recém-gerada abre em leitura; editar é um passo consciente.
        modo: 'leitura',
      }),
    );
    definirVersaoHistorico((versao) => versao + 1);

    if (resultado.dados.salvo) {
      toast.success('Spec gerada e salva!');
    } else {
      toast.warning('A spec foi gerada, mas não foi salva no banco. Copie ou baixe o arquivo.');
    }
  }

  return (
    <div className="space-y-5">
      <section className="cartao" aria-labelledby="titulo-projeto">
        <h2 id="titulo-projeto" className="sr-only">
          Projeto
        </h2>
        <div className="cartao-corpo">
          <GerenciadorProjetos
            projetos={projetos}
            definirProjetos={definirProjetos}
            projetoSelecionadoId={projetoId}
            aoSelecionar={(id) => setValue('projeto_id', chaveDeId(id), { shouldDirty: true })}
            erro={errors.projeto_id?.message}
          />
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <form onSubmit={handleSubmit(aoGerar)} noValidate className="cartao">
            <input type="hidden" {...register('projeto_id')} />

            <div className="cartao-cabecalho">
              <h2 className="titulo-cartao">Nova spec</h2>
              <span className="meta">
                {ferramentasSelecionadas.length} ferramenta(s) · {arquivosSelecionados.length} arquivo(s)
                {arquivosSelecionados.length > 0 && ` · ${formatarTamanho(tamanhoSelecionado)}`}
              </span>
            </div>

            <div className="cartao-corpo space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <CampoFormulario rotulo="Modelo do Gemini" idCampo="spec-modelo" erro={errors.modelo}>
                  <select id="spec-modelo" className="campo-entrada" aria-invalid={Boolean(errors.modelo)} {...register('modelo')}>
                    {MODELOS_GEMINI.map(({ valor, rotulo }) => (
                      <option key={valor} value={valor}>
                        {rotulo}
                      </option>
                    ))}
                  </select>
                </CampoFormulario>

                <CampoFormulario rotulo="Título da spec" idCampo="spec-titulo" erro={errors.titulo_spec}>
                  <input
                    id="spec-titulo"
                    className="campo-entrada"
                    placeholder="Ex.: Autenticação com e-mail e senha"
                    aria-invalid={Boolean(errors.titulo_spec)}
                    {...register('titulo_spec')}
                  />
                </CampoFormulario>
              </div>

              <CampoFormulario rotulo="Intuito / objetivo" idCampo="spec-intuito" erro={errors.intuito}>
                <textarea
                  id="spec-intuito"
                  rows={12}
                  className="campo-entrada"
                  placeholder="Descreva o que você quer construir e o resultado esperado."
                  aria-invalid={Boolean(errors.intuito)}
                  {...register('intuito')}
                />
              </CampoFormulario>

              {errors.ferramenta_ids && (
                <p role="alert" className="text-xs text-perigo">
                  {errors.ferramenta_ids.message}
                </p>
              )}
              {acimaDoLimite && (
                <p role="alert" className="text-xs text-perigo">
                  Os arquivos selecionados somam {formatarTamanho(tamanhoSelecionado)}, acima do limite de{' '}
                  {formatarTamanho(LIMITE_BYTES_ARQUIVOS_NA_SPEC)} por geração.
                </p>
              )}
            </div>

            <div className="cartao-rodape">
              <p className="texto-apoio">A geração pede confirmação e mostra uma estimativa antes de começar.</p>
              <button type="submit" className="botao-primario" disabled={isSubmitting}>
                {isSubmitting ? (
                  <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="size-3.5" aria-hidden="true" />
                )}
                {isSubmitting ? 'Gerando a spec…' : 'Gerar Spec'}
              </button>
            </div>
          </form>

          {specAberta ? (
            <div ref={referenciaResultado} className="scroll-mt-6">
              <ResultadoSpec
                key={specAberta.chave}
                spec={specAberta}
                modo={specAberta.modo}
                aoEditar={(id) => abrirSpec(id, 'edicao')}
                aoConteudoSalvo={aoConteudoSalvo}
                aoFechar={fecharSpec}
                aoMudarRascunho={definirRascunhoAlterado}
              />
            </div>
          ) : (
            <div className="estado-vazio">
              <p className="text-sm font-medium text-texto">Nenhuma spec aberta</p>
              <p className="mt-1 text-sm text-texto-fraco">
                Gere uma nova spec ou escolha uma no histórico, ao lado, para visualizar aqui.
              </p>
            </div>
          )}
        </div>

        <aside className="min-w-0 space-y-5 xl:sticky xl:top-6">
          <section className="cartao">
            <div role="tablist" aria-label="O que entra na spec" className="flex border-b border-borda">
              {ABAS_SELECAO.map(({ id, rotulo, Icone }) => {
                const ativa = abaSelecao === id;
                const quantidade =
                  id === 'ferramentas'
                    ? ferramentasSelecionadas.length
                    : id === 'arquivos'
                      ? arquivosSelecionados.length
                      : 0;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={ativa}
                    onClick={() => definirAbaSelecao(id)}
                    className={`aba-interna ${ativa ? 'aba-interna-ativa' : ''}`}
                  >
                    <Icone className="size-3.5" aria-hidden="true" />
                    {rotulo}
                    {quantidade > 0 && <span className="selo selo-destaque">{quantidade}</span>}
                  </button>
                );
              })}
            </div>

            <div className="cartao-corpo">
              {abaSelecao === 'ferramentas' && (
                <Controller
                  control={control}
                  name="ferramenta_ids"
                  render={({ field }) => (
                    <SeletorFerramentas ferramentas={ferramentas} selecionadas={field.value} aoAlterar={field.onChange} />
                  )}
                />
              )}
              {abaSelecao === 'arquivos' && (
                <Controller
                  control={control}
                  name="arquivo_ids"
                  render={({ field }) => (
                    <SeletorArquivos
                      pastas={pastas}
                      arquivos={[...arquivos].sort(ordenarPorNome)}
                      selecionados={field.value.map(String)}
                      aoAlterar={field.onChange}
                    />
                  )}
                />
              )}
              {abaSelecao === 'modelos' && (
                <ModelosIntuito
                  intuitoAtual={intuito}
                  aoUsar={(texto) => setValue('intuito', texto, { shouldDirty: true, shouldValidate: true })}
                />
              )}
            </div>
          </section>

          <section className="cartao" aria-labelledby="titulo-historico">
            <div className="cartao-cabecalho">
              <h2 id="titulo-historico" className="titulo-cartao">
                Histórico
              </h2>
            </div>
            <div className="cartao-corpo">
              <HistoricoSpecs
                projetoId={projetoId}
                versao={versaoHistorico}
                idAberta={specAberta?.id ?? null}
                aoAbrir={abrirSpec}
                aoExcluida={aoSpecExcluida}
              />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
