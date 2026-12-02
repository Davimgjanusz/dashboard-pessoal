'use client';

import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle, Search, Sparkles } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'react-toastify';
import { gerarSpec, obterSpec } from '../actions';
import {
  AREAS_FERRAMENTA,
  LIMITE_BYTES_ARQUIVOS_NA_SPEC,
  LIMITE_BYTES_ENVIO_EM_LINHA,
  MODELOS_GEMINI,
  MODELO_PADRAO,
  TIPOS_ARQUIVO,
  formatarTamanho,
  obterRotulo,
} from '../constantes';
import { caminhoDoArquivo, chaveDeId, normalizarTexto, ordenarPorNome } from '../diretorioUtils';
import { esquemaGeracaoSpec } from '../esquemas';
import { executarAcao } from '../executarAcao';
import { montarPrompt } from '../montarPrompt';
import CampoFormulario from './CampoFormulario';
import GerenciadorProjetos from './GerenciadorProjetos';
import HistoricoSpecs from './HistoricoSpecs';
import MensagemVazia from './MensagemVazia';
import ModelosIntuito from './ModelosIntuito';
import ResultadoSpec from './ResultadoSpec';
import Paginacao, { usePaginacao } from './Paginacao';
import { useConfirmacao } from './ProvedorConfirmacao';

function alternarItem(lista, item) {
  return lista.includes(item) ? lista.filter((valor) => valor !== item) : [...lista, item];
}

function tipoDoArquivo(arquivo) {
  return TIPOS_ARQUIVO.find(({ mime }) => mime === arquivo.tipo_mime);
}

function montarSpecAberta(dados) {
  return { ...dados, chave: `${dados.id ?? 'nova'}-${Date.now()}-${Math.random()}` };
}

function SeletorFerramentas({ ferramentas, selecionadas, aoAlterar }) {
  // Lista plana ordenada por área e nome; a área aparece em cada item.
  const ordenadas = [...ferramentas].sort(
    (a, b) => (a.area ?? '').localeCompare(b.area ?? '', 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'),
  );
  const [busca, definirBusca] = useState('');
  const termo = normalizarTexto(busca.trim());
  const filtradas = termo ? ordenadas.filter((f) => normalizarTexto(f.nome).includes(termo)) : ordenadas;
  const { itensPagina, paginaAtual, totalPaginas, inicio, total, irPara } = usePaginacao(filtradas);

  return (
    <div>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
        <input
          type="search"
          aria-label="Buscar ferramentas"
          placeholder="Buscar ferramenta…"
          className="campo-entrada pl-9"
          value={busca}
          onChange={(evento) => {
            definirBusca(evento.target.value);
            irPara(1);
          }}
        />
      </div>
      {total === 0 && <p className="py-4 text-center text-sm text-slate-500">Nenhuma ferramenta encontrada.</p>}
      <ul className="grid gap-2">
        {itensPagina.map((ferramenta) => {
          const idTexto = String(ferramenta.id);
          const rotuloArea = AREAS_FERRAMENTA.find((area) => area.valor === ferramenta.area)?.rotulo ?? 'Sem área';
          return (
            <li key={idTexto}>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950 p-3 transition-colors hover:border-slate-600 has-checked:border-indigo-500 has-checked:bg-indigo-500/10">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-indigo-500"
                  checked={selecionadas.includes(idTexto)}
                  onChange={() => aoAlterar(alternarItem(selecionadas, idTexto))}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium wrap-anywhere text-slate-100">{ferramenta.nome}</span>
                  <span className="block text-xs text-slate-500">{rotuloArea}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <Paginacao
        nomeLista="ferramentas"
        paginaAtual={paginaAtual}
        totalPaginas={totalPaginas}
        inicio={inicio}
        total={total}
        irPara={irPara}
      />
    </div>
  );
}

function SeletorArquivos({ pastas, arquivos, selecionados, aoAlterar }) {
  if (arquivos.length === 0) {
    return (
      <MensagemVazia
        titulo="Nenhum arquivo no diretório"
        descricao="Envie arquivos na aba Diretório para que a Spec os considere."
      />
    );
  }

  const ordenados = [...arquivos].sort((a, b) =>
    caminhoDoArquivo(pastas, a).localeCompare(caminhoDoArquivo(pastas, b), 'pt-BR'),
  );
  const [busca, definirBusca] = useState('');
  const termo = normalizarTexto(busca.trim());
  const filtrados = termo
    ? ordenados.filter((a) => normalizarTexto(caminhoDoArquivo(pastas, a)).includes(termo))
    : ordenados;
  const { itensPagina, paginaAtual, totalPaginas, inicio, total, irPara } = usePaginacao(filtrados);

  return (
    <div>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
        <input
          type="search"
          aria-label="Buscar arquivos"
          placeholder="Buscar arquivo…"
          className="campo-entrada pl-9"
          value={busca}
          onChange={(evento) => {
            definirBusca(evento.target.value);
            irPara(1);
          }}
        />
      </div>
      {total === 0 && <p className="py-4 text-center text-sm text-slate-500">Nenhum arquivo encontrado.</p>}
      <ul className="space-y-2">
        {itensPagina.map((arquivo) => {
          const idTexto = String(arquivo.id);
          const rotuloTipo = tipoDoArquivo(arquivo)?.rotulo ?? arquivo.tipo_mime;
          return (
            <li key={idTexto}>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950 p-3 transition-colors hover:border-slate-600 has-checked:border-indigo-500 has-checked:bg-indigo-500/10">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-indigo-500"
                  checked={selecionados.includes(idTexto)}
                  onChange={() => aoAlterar(alternarItem(selecionados, idTexto))}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium wrap-anywhere text-slate-100">{caminhoDoArquivo(pastas, arquivo)}</span>
                  <span className="block text-xs text-slate-500">
                    {rotuloTipo} · {formatarTamanho(Number(arquivo.tamanho_bytes))}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <Paginacao
        nomeLista="arquivos"
        paginaAtual={paginaAtual}
        totalPaginas={totalPaginas}
        inicio={inicio}
        total={total}
        irPara={irPara}
      />
    </div>
  );
}

export default function AbaProducao({ projetos, definirProjetos, ferramentas, pastas, arquivos }) {
  const [specAberta, definirSpecAberta] = useState(null);
  const [versaoHistorico, definirVersaoHistorico] = useState(0);
  const [rascunhoAlterado, definirRascunhoAlterado] = useState(false);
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

  // Leva a pessoa até a spec aberta quando ela é gerada ou selecionada no histórico.
  useEffect(() => {
    if (specAberta) referenciaResultado.current?.scrollIntoView({ behavior: 'smooth' });
  }, [specAberta?.chave]);

  async function confirmarDescarteDoRascunho(titulo, mensagem) {
    if (!rascunhoAlterado) return true;
    return confirmar({ titulo, mensagem, textoConfirmar: 'Continuar', perigoso: true });
  }

  async function abrirSpec(id) {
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
      (arquivo) => tipoDoArquivo(arquivo)?.envio !== 'texto' && Number(arquivo.tamanho_bytes) <= LIMITE_BYTES_ENVIO_EM_LINHA,
    );
    const arquivosFilesApi = arquivosEscolhidos.filter(
      (arquivo) => tipoDoArquivo(arquivo)?.envio !== 'texto' && Number(arquivo.tamanho_bytes) > LIMITE_BYTES_ENVIO_EM_LINHA,
    );
    const promptEstimado = montarPrompt({
      projeto,
      ferramentas: ferramentasEscolhidas,
      tituloSpec: dados.titulo_spec,
      intuito: dados.intuito,
      arquivos: arquivosEscolhidos.map((arquivo) => ({ ...arquivo, caminho: caminhoDoArquivo(pastas, arquivo) })),
    });
    const caracteres = promptEstimado.length + arquivosTexto.reduce((total, arquivo) => total + Number(arquivo.tamanho_bytes), 0);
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
    <div className="grid items-start gap-6 xl:grid-cols-[19rem_minmax(0,1fr)_21rem]">
      <aside className="min-w-0 space-y-6">
        <section className="cartao p-5" aria-labelledby="titulo-projeto">
          <h2 id="titulo-projeto" className="titulo-secao">
            Projeto
          </h2>
          <GerenciadorProjetos
            projetos={projetos}
            definirProjetos={definirProjetos}
            projetoSelecionadoId={projetoId}
            aoSelecionar={(id) => setValue('projeto_id', chaveDeId(id), { shouldDirty: true })}
            erro={errors.projeto_id?.message}
          />
        </section>

        <section className="cartao flex flex-col p-5" aria-labelledby="titulo-historico">
          <h2 id="titulo-historico" className="titulo-secao">
            Histórico de specs
          </h2>
          <div className="max-h-[32rem] min-h-0 overflow-y-auto pr-1">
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

      <div className="min-w-0 space-y-6">
        <form onSubmit={handleSubmit(aoGerar)} noValidate className="cartao space-y-5 p-6">
          <input type="hidden" {...register('projeto_id')} />
          <div className="flex items-center justify-between gap-3">
            <h2 className="titulo-secao mb-0">Nova spec</h2>
            <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-400">
              {ferramentasSelecionadas.length} ferramenta(s) · {arquivosSelecionados.length} arquivo(s)
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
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
              rows={8}
              className="campo-entrada"
              placeholder="Descreva o que você quer construir e o resultado esperado."
              aria-invalid={Boolean(errors.intuito)}
              {...register('intuito')}
            />
          </CampoFormulario>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
            <p className="text-xs text-slate-500">A geração pede confirmação e mostra uma estimativa antes de começar.</p>
            <button type="submit" className="botao-primario" disabled={isSubmitting}>
              {isSubmitting ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
              {isSubmitting ? 'Gerando a spec…' : 'Gerar Spec'}
            </button>
          </div>
        </form>

        {specAberta ? (
          <div ref={referenciaResultado} className="scroll-mt-6">
            <ResultadoSpec
              key={specAberta.chave}
              spec={specAberta}
              aoConteudoSalvo={aoConteudoSalvo}
              aoFechar={fecharSpec}
              aoMudarRascunho={definirRascunhoAlterado}
            />
          </div>
        ) : (
          <div className="cartao flex flex-col items-center gap-2 px-6 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-slate-800">
              <Sparkles className="size-5 text-indigo-400" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-slate-200">Nenhuma spec aberta</p>
            <p className="max-w-sm text-sm text-slate-500">Gere uma nova spec ou escolha uma no histórico para visualizar aqui.</p>
          </div>
        )}
      </div>

      <aside className="min-w-0 space-y-6">
        <section className="cartao p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="titulo-secao mb-0">Ferramentas</h2>
            <span className="text-xs text-slate-500">{ferramentasSelecionadas.length} selecionada(s)</span>
          </div>
          {ferramentas.length === 0 ? (
            <MensagemVazia titulo="O catálogo está vazio" descricao="Cadastre tecnologias na aba Ferramentas para usá-las aqui." />
          ) : (
            <Controller
              control={control}
              name="ferramenta_ids"
              render={({ field }) => <SeletorFerramentas ferramentas={ferramentas} selecionadas={field.value} aoAlterar={field.onChange} />}
            />
          )}
          {errors.ferramenta_ids && (
            <p role="alert" className="mt-3 text-xs text-red-400">
              {errors.ferramenta_ids.message}
            </p>
          )}
        </section>

        <section className="cartao p-5">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="titulo-secao mb-0">Arquivos de referência</h2>
            <span className={`text-xs ${acimaDoLimite ? 'text-red-400' : 'text-slate-500'}`}>
              {formatarTamanho(tamanhoSelecionado)} de {formatarTamanho(LIMITE_BYTES_ARQUIVOS_NA_SPEC)}
            </span>
          </div>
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
        </section>

        <section className="cartao p-5" aria-labelledby="titulo-modelos-intuito">
          <h2 id="titulo-modelos-intuito" className="titulo-secao">
            Modelos de intuito
          </h2>
          <ModelosIntuito
            intuitoAtual={intuito}
            aoUsar={(texto) => setValue('intuito', texto, { shouldDirty: true, shouldValidate: true })}
          />
        </section>
      </aside>
    </div>
  );
}
