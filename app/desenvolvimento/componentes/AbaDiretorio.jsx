'use client';

import { useState } from 'react';
import { Check, ChevronRight, Download, ExternalLink, FileText, Folder, FolderPlus, LoaderCircle, Move, Pencil, Search, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  criarPasta,
  enviarArquivo,
  excluirArquivo,
  excluirPasta,
  importarZip,
  listarDiretorio,
  moverArquivo,
  moverPasta,
  obterLinkArquivo,
  renomearArquivo,
  renomearPasta,
} from '../actions';
import {
  EXTENSOES_ACEITAS,
  FRACAO_ALERTA_ARMAZENAMENTO,
  LIMITE_ARMAZENAMENTO_BYTES,
  LIMITE_BYTES_ARQUIVO,
  TIPOS_ARQUIVO,
  formatarTamanho,
  identificarTipoArquivo,
} from '../constantes';
import { caminhoDaPasta, chaveDeId, montarTrilha, ordenarPorNome } from '../diretorioUtils';
import { executarAcao } from '@/biblioteca/executarAcao';
import { EXTENSOES_ACEITAS_COM_ZIP, LIMITE_BYTES_ZIP, ehArquivoZip } from '@/biblioteca/arquivos';
import { resumirImportacao } from '@/biblioteca/pacoteZip';
import MensagemVazia from '@/app/componentes/MensagemVazia';
import Modal from '@/app/componentes/Modal';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';

// Remove acentos e diferenças de maiúsculas para comparar nomes na busca.
function normalizarTexto(texto) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function IndicadorArmazenamento({ arquivos }) {
  const usado = arquivos.reduce((total, arquivo) => total + Number(arquivo.tamanho_bytes), 0);
  const fracao = Math.min(usado / LIMITE_ARMAZENAMENTO_BYTES, 1);
  const emAlerta = usado / LIMITE_ARMAZENAMENTO_BYTES > FRACAO_ALERTA_ARMAZENAMENTO;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-slate-300">Armazenamento</span>
        <span className={emAlerta ? 'font-medium text-amber-400' : 'text-slate-500'}>
          {formatarTamanho(usado)} de {formatarTamanho(LIMITE_ARMAZENAMENTO_BYTES)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Armazenamento usado"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fracao * 100)}
        className="h-2 overflow-hidden rounded-full bg-slate-800"
      >
        <div
          className={`h-full rounded-full transition-all ${emAlerta ? 'bg-amber-400' : 'bg-linear-to-r from-indigo-500 to-violet-500'}`}
          style={{ width: `${fracao * 100}%` }}
        />
      </div>
      {emAlerta && (
        <p className="text-xs text-amber-400">
          Mais de {Math.round(FRACAO_ALERTA_ARMAZENAMENTO * 100)}% do espaço em uso. Considere excluir arquivos antigos.
        </p>
      )}
    </div>
  );
}

// Árvore de pastas: cada nível é recuado e clicável para navegar.
function ArvorePastas({ pastas, pastaPaiId = null, nivel = 0, pastaAtualId, aoSelecionar }) {
  const filhas = pastas
    .filter((pasta) => chaveDeId(pasta.pasta_pai_id) === chaveDeId(pastaPaiId))
    .sort(ordenarPorNome);

  if (filhas.length === 0) return null;

  return (
    <ul className="space-y-0.5">
      {filhas.map((pasta) => {
        const ativa = chaveDeId(pasta.id) === chaveDeId(pastaAtualId);
        return (
          <li key={`arvore-${pasta.id}`}>
            <button
              type="button"
              aria-current={ativa ? 'location' : undefined}
              onClick={() => aoSelecionar(pasta.id)}
              style={{ paddingLeft: `${0.5 + nivel * 0.9}rem` }}
              className={`flex w-full cursor-pointer items-center gap-2 rounded-lg py-1.5 pr-2 text-left text-sm transition-colors ${
                ativa ? 'bg-indigo-500/15 font-medium text-slate-50' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Folder className={`size-4 shrink-0 ${ativa ? 'text-indigo-400' : 'text-slate-500'}`} aria-hidden="true" />
              <span className="min-w-0 truncate">{pasta.nome}</span>
            </button>
            <ArvorePastas
              pastas={pastas}
              pastaPaiId={pasta.id}
              nivel={nivel + 1}
              pastaAtualId={pastaAtualId}
              aoSelecionar={aoSelecionar}
            />
          </li>
        );
      })}
    </ul>
  );
}

function ModalMover({ item, pastas, aoCancelar, aoConfirmar }) {
  const [destino, definirDestino] = useState(item.pasta_atual_id ?? null);

  // Uma pasta não pode ir para dentro dela mesma nem para uma das suas subpastas.
  function destinoInvalido(pasta) {
    if (item.tipo !== 'pasta') return false;
    if (chaveDeId(pasta.id) === chaveDeId(item.id)) return true;
    return montarTrilha(pastas, pasta.id).some((ancestral) => chaveDeId(ancestral.id) === chaveDeId(item.id));
  }

  const opcoes = [
    { id: null, rotulo: 'Diretório (raiz)' },
    ...[...pastas]
      .sort((a, b) => caminhoDaPasta(pastas, a.id).localeCompare(caminhoDaPasta(pastas, b.id), 'pt-BR'))
      .map((pasta) => ({
        id: pasta.id,
        rotulo: caminhoDaPasta(pastas, pasta.id),
        desabilitada: destinoInvalido(pasta),
      })),
  ];

  return (
    <Modal
      titulo={`Mover "${item.nome}"`}
      descricao="Escolha a pasta de destino."
      aoFechar={aoCancelar}
      rodape={
        <>
          <button type="button" className="botao-secundario" onClick={aoCancelar}>
            Cancelar
          </button>
          <button
            type="button"
            className="botao-primario"
            disabled={chaveDeId(destino) === chaveDeId(item.pasta_atual_id)}
            onClick={() => aoConfirmar(destino)}
          >
            Mover aqui
          </button>
        </>
      }
    >
      <ul role="radiogroup" aria-label="Pastas de destino" className="space-y-0.5">
        {opcoes.map((opcao) => {
          const selecionada = chaveDeId(opcao.id) === chaveDeId(destino);
          return (
            <li key={`destino-${chaveDeId(opcao.id)}`}>
              <button
                type="button"
                role="radio"
                aria-checked={selecionada}
                disabled={opcao.desabilitada}
                onClick={() => definirDestino(opcao.id)}
                className={`linha linha-clicavel disabled:cursor-not-allowed disabled:opacity-40 ${
                  selecionada ? 'linha-ativa' : ''
                }`}
              >
                <Folder className="size-4 shrink-0 text-texto-fraco" aria-hidden="true" />
                <span className="min-w-0 wrap-anywhere">{opcao.rotulo}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

function LinhaDiretorio({
  Icone,
  nome,
  detalhe,
  aoAbrir,
  aoVisualizar,
  emEdicao,
  valorEdicao,
  aoAlterarEdicao,
  aoSalvarEdicao,
  aoCancelarEdicao,
  aoMover,
  aoRenomear,
  aoExcluir,
  ocupado,
}) {
  if (emEdicao) {
    return (
      <li className="flex items-center gap-2 px-3 py-2">
        <Icone className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
        <input
          autoFocus
          aria-label="Novo nome"
          className="campo-entrada py-1"
          value={valorEdicao}
          maxLength={200}
          onChange={(evento) => aoAlterarEdicao(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key === 'Enter') aoSalvarEdicao();
            if (evento.key === 'Escape') aoCancelarEdicao();
          }}
        />
        <button type="button" className="botao-icone" aria-label="Salvar nome" onClick={aoSalvarEdicao} disabled={ocupado}>
          <Check className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className="botao-icone" aria-label="Cancelar edição" onClick={aoCancelarEdicao}>
          <X className="size-4" aria-hidden="true" />
        </button>
      </li>
    );
  }

  const conteudo = (
    <>
      <Icone className="size-4 shrink-0 text-texto-fraco" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-texto">{nome}</span>
      {detalhe && <span className="meta shrink-0">{detalhe}</span>}
    </>
  );

  return (
    <li className="group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-superficie-2">
      {aoAbrir ? (
        <button type="button" onClick={aoAbrir} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left text-sm">
          {conteudo}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2.5 text-sm">{conteudo}</div>
      )}
      <div className="flex shrink-0 items-center">
        {aoVisualizar && (
          <button type="button" className="botao-icone" aria-label={`Abrir ${nome}`} onClick={aoVisualizar} disabled={ocupado}>
            <ExternalLink className="size-4" aria-hidden="true" />
          </button>
        )}
        <button type="button" className="botao-icone" aria-label={`Mover ${nome}`} onClick={aoMover} disabled={ocupado}>
          <Move className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className="botao-icone" aria-label={`Renomear ${nome}`} onClick={aoRenomear} disabled={ocupado}>
          <Pencil className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className="botao-perigo" aria-label={`Excluir ${nome}`} onClick={aoExcluir} disabled={ocupado}>
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export default function AbaDiretorio({ pastas, arquivos, definirPastas, definirArquivos }) {
  const [pastaAtualId, definirPastaAtualId] = useState(null);
  const [formularioPastaAberto, definirFormularioPastaAberto] = useState(false);
  const [nomeNovaPasta, definirNomeNovaPasta] = useState('');
  const [enviando, definirEnviando] = useState(false);
  const [edicao, definirEdicao] = useState(null); // { tipo: 'pasta' | 'arquivo', id, nome }
  const [idOcupado, definirIdOcupado] = useState(null);
  const [termoBusca, definirTermoBusca] = useState('');
  const [itemAMover, definirItemAMover] = useState(null);
  const confirmar = useConfirmacao();

  // Se a pasta atual foi excluída em outro lugar, volta para a raiz.
  const pastaAtualValida =
    pastaAtualId === null || pastas.some((pasta) => chaveDeId(pasta.id) === chaveDeId(pastaAtualId))
      ? pastaAtualId
      : null;

  const trilha = montarTrilha(pastas, pastaAtualValida);
  const pastasAtuais = pastas.filter((pasta) => chaveDeId(pasta.pasta_pai_id) === chaveDeId(pastaAtualValida));
  const arquivosAtuais = arquivos.filter((arquivo) => chaveDeId(arquivo.pasta_id) === chaveDeId(pastaAtualValida));

  const buscaAtiva = termoBusca.trim() !== '';
  const termoNormalizado = normalizarTexto(termoBusca.trim());
  const resultadosPastas = buscaAtiva ? pastas.filter((pasta) => normalizarTexto(pasta.nome).includes(termoNormalizado)) : [];
  const resultadosArquivos = buscaAtiva ? arquivos.filter((arquivo) => normalizarTexto(arquivo.nome).includes(termoNormalizado)) : [];

  function estaOcupado(id) {
    return idOcupado !== null && chaveDeId(idOcupado) === chaveDeId(id);
  }

  function estaEditando(tipo, id) {
    return edicao !== null && edicao.tipo === tipo && chaveDeId(edicao.id) === chaveDeId(id);
  }

  function navegarPara(id) {
    definirPastaAtualId(id);
    definirTermoBusca('');
  }

  async function aoCriarPasta(evento) {
    evento.preventDefault();
    const resultado = await executarAcao(criarPasta, {
      nome: nomeNovaPasta,
      pasta_pai_id: pastaAtualValida,
    });
    if (!resultado.sucesso) return;

    definirPastas((atuais) => [...atuais, resultado.dados].sort(ordenarPorNome));
    definirNomeNovaPasta('');
    definirFormularioPastaAberto(false);
    toast.success('Pasta criada.');
  }

  async function aoEscolherArquivo(evento) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo) return;

    // Valida antes de enviar, para dar feedback imediato sem esperar o servidor.
    const pacote = ehArquivoZip(arquivo.name);
    if (!pacote && !identificarTipoArquivo(arquivo.name)) {
      toast.error(`Tipo de arquivo não aceito. Use: ${EXTENSOES_ACEITAS_COM_ZIP.join(', ')}.`);
      return;
    }

    const limite = pacote ? LIMITE_BYTES_ZIP : LIMITE_BYTES_ARQUIVO;
    if (arquivo.size > limite) {
      toast.error(`O arquivo tem ${formatarTamanho(arquivo.size)}. O limite é ${formatarTamanho(limite)}.`);
      return;
    }

    const formulario = new FormData();
    formulario.append('arquivo', arquivo);
    formulario.append('pasta_id', pastaAtualValida === null ? '' : String(pastaAtualValida));

    definirEnviando(true);
    const resultado = await executarAcao(pacote ? importarZip : enviarArquivo, formulario);

    if (!resultado.sucesso) {
      definirEnviando(false);
      return;
    }

    if (pacote) {
      // O pacote pode ter criado pastas, então o diretório é recarregado inteiro.
      const diretorio = await executarAcao(listarDiretorio);
      if (diretorio.sucesso) {
        definirPastas(diretorio.dados.pastas);
        definirArquivos(diretorio.dados.arquivos);
      }
      definirEnviando(false);
      toast.success(
        resumirImportacao({
          importados: resultado.dados.importados,
          ignorados: resultado.dados.ignorados,
          pastasCriadas: resultado.dados.pastasCriadas,
        }),
      );
      return;
    }

    definirEnviando(false);
    definirArquivos((atuais) => [...atuais, resultado.dados].sort(ordenarPorNome));
    toast.success('Arquivo enviado.');
  }

  async function aoSalvarEdicao() {
    if (!edicao) return;
    const { tipo, id, nome } = edicao;

    definirIdOcupado(id);
    const resultado = await executarAcao(tipo === 'pasta' ? renomearPasta : renomearArquivo, id, { nome });
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    const substituir = (lista) =>
      lista.map((item) => (chaveDeId(item.id) === chaveDeId(id) ? resultado.dados : item)).sort(ordenarPorNome);

    if (tipo === 'pasta') definirPastas(substituir);
    else definirArquivos(substituir);
    definirEdicao(null);
    toast.success('Nome alterado.');
  }

  // Abre o arquivo em outra aba. A janela é criada antes do pedido ao servidor,
  // para que o navegador não bloqueie a aba como pop-up indesejado.
  async function aoVisualizarArquivo(arquivo) {
    const janela = window.open('', '_blank');
    definirIdOcupado(arquivo.id);
    const resultado = await executarAcao(obterLinkArquivo, arquivo.id);
    definirIdOcupado(null);

    if (!resultado.sucesso) {
      janela?.close();
      return;
    }
    if (janela) janela.location.href = resultado.dados;
    else window.open(resultado.dados, '_blank');
  }

  async function aoConfirmarMovimento(destinoId) {
    const item = itemAMover;
    definirItemAMover(null);
    const acao = item.tipo === 'pasta' ? moverPasta : moverArquivo;

    definirIdOcupado(item.id);
    const resultado = await executarAcao(acao, item.id, { pasta_destino_id: destinoId });
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    const substituir = (lista) =>
      lista.map((registro) => (chaveDeId(registro.id) === chaveDeId(item.id) ? resultado.dados : registro)).sort(ordenarPorNome);
    if (item.tipo === 'pasta') definirPastas(substituir);
    else definirArquivos(substituir);
    toast.success('Item movido.');
  }

  async function aoExcluirPasta(pasta) {
    const confirmou = await confirmar({
      titulo: 'Excluir pasta?',
      mensagem: `A pasta "${pasta.nome}" será excluída com tudo o que ela contém, incluindo subpastas e arquivos. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    definirIdOcupado(pasta.id);
    const resultado = await executarAcao(excluirPasta, pasta.id);
    if (!resultado.sucesso) {
      definirIdOcupado(null);
      return;
    }

    // Recarrega o diretório, porque a exclusão apaga também as subpastas.
    const diretorio = await executarAcao(listarDiretorio);
    definirIdOcupado(null);
    if (diretorio.sucesso) {
      definirPastas(diretorio.dados.pastas);
      definirArquivos(diretorio.dados.arquivos);
    }
    toast.success('Pasta excluída.');
  }

  async function aoExcluirArquivo(arquivo) {
    const confirmou = await confirmar({
      titulo: 'Excluir arquivo?',
      mensagem: `O arquivo "${arquivo.nome}" será excluído do diretório. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    definirIdOcupado(arquivo.id);
    const resultado = await executarAcao(excluirArquivo, arquivo.id);
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    definirArquivos((atuais) => atuais.filter(({ id }) => chaveDeId(id) !== chaveDeId(arquivo.id)));
    toast.success('Arquivo excluído.');
  }

  const vazia = pastasAtuais.length === 0 && arquivosAtuais.length === 0;
  const totalResultados = resultadosPastas.length + resultadosArquivos.length;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="cartao space-y-6 p-4 lg:sticky lg:top-6">
        <div>
          <h2 className="titulo-secao">
            <Folder className="size-4 text-indigo-400" aria-hidden="true" />
            Pastas
          </h2>
          <nav aria-label="Árvore de pastas" className="space-y-0.5">
            <button
              type="button"
              aria-current={pastaAtualValida === null ? 'location' : undefined}
              onClick={() => navegarPara(null)}
              className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium transition-colors ${
                pastaAtualValida === null ? 'bg-indigo-500/15 text-slate-50' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <FileText className="size-4 text-slate-500" aria-hidden="true" />
              Raiz do diretório
            </button>
            <ArvorePastas pastas={pastas} pastaAtualId={pastaAtualValida} aoSelecionar={navegarPara} />
          </nav>
        </div>

        <div className="space-y-4 border-t border-slate-800 pt-5">
          <IndicadorArmazenamento arquivos={arquivos} />
          <a href="/desenvolvimento/backup" download className="botao-secundario w-full">
            <Download className="size-4" aria-hidden="true" />
            Exportar backup (ZIP)
          </a>
        </div>
      </aside>

      <section className="min-w-0 space-y-4">
        <div className="cartao flex flex-wrap items-center justify-between gap-3 p-3">
          {buscaAtiva ? (
            <p className="px-2 text-sm text-slate-300">
              {totalResultados} resultado(s) para <span className="font-medium text-slate-50">&quot;{termoBusca.trim()}&quot;</span>
            </p>
          ) : (
            <nav aria-label="Caminho da pasta" className="flex min-w-0 flex-wrap items-center gap-1 px-1 text-sm text-slate-400">
              <button
                type="button"
                aria-current={pastaAtualValida === null ? 'location' : undefined}
                onClick={() => navegarPara(null)}
                className="cursor-pointer rounded-md px-1.5 py-0.5 hover:bg-slate-800 hover:text-slate-200"
              >
                Diretório
              </button>
              {trilha.map((pasta) => (
                <span key={pasta.id} className="flex items-center gap-1">
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                  <button
                    type="button"
                    aria-current={chaveDeId(pasta.id) === chaveDeId(pastaAtualValida) ? 'location' : undefined}
                    onClick={() => navegarPara(pasta.id)}
                    className="cursor-pointer rounded-md px-1.5 py-0.5 hover:bg-slate-800 hover:text-slate-200"
                  >
                    {pasta.nome}
                  </button>
                </span>
              ))}
            </nav>
          )}

          <div className="relative w-full sm:w-64">
            <label htmlFor="busca-diretorio" className="sr-only">
              Buscar no diretório
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              id="busca-diretorio"
              type="search"
              placeholder="Buscar por nome…"
              className="campo-entrada pl-9"
              value={termoBusca}
              onChange={(evento) => definirTermoBusca(evento.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className="botao-secundario" onClick={() => definirFormularioPastaAberto((aberto) => !aberto)}>
            <FolderPlus className="size-4" aria-hidden="true" />
            Nova pasta
          </button>
          <label className={`botao-primario ${enviando ? 'pointer-events-none opacity-60' : ''}`}>
            {enviando ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
            {enviando ? 'Enviando…' : 'Enviar arquivo ou .zip'}
            <input type="file" accept={EXTENSOES_ACEITAS_COM_ZIP.join(',')} className="sr-only" disabled={enviando} onChange={aoEscolherArquivo} />
          </label>
        </div>

        {formularioPastaAberto && (
          <form onSubmit={aoCriarPasta} className="cartao flex flex-wrap items-center gap-2 p-3">
            <label htmlFor="nova-pasta-nome" className="sr-only">
              Nome da nova pasta
            </label>
            <input
              id="nova-pasta-nome"
              autoFocus
              maxLength={200}
              placeholder="Nome da pasta"
              className="campo-entrada min-w-0 flex-1"
              value={nomeNovaPasta}
              onChange={(evento) => definirNomeNovaPasta(evento.target.value)}
            />
            <button type="submit" className="botao-primario">
              Criar
            </button>
            <button type="button" className="botao-secundario" onClick={() => definirFormularioPastaAberto(false)}>
              Cancelar
            </button>
          </form>
        )}

        <div className="cartao overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs text-slate-500">
            <span>
              {buscaAtiva
                ? 'Itens encontrados em todo o diretório'
                : `${pastasAtuais.length} pasta(s) · ${arquivosAtuais.length} arquivo(s) nesta pasta`}
            </span>
          </div>

          <div className="p-2">
            {buscaAtiva ? (
              totalResultados === 0 ? (
                <MensagemVazia titulo="Nada encontrado" descricao={`Nenhum item com o nome "${termoBusca.trim()}".`} />
              ) : (
                <ul className="space-y-1">
                  {resultadosPastas.map((pasta) => (
                    <li key={`resultado-pasta-${pasta.id}`} className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-slate-800/60">
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left text-sm"
                        onClick={() => navegarPara(pasta.id)}
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-800">
                          <Folder className="size-4 text-indigo-400" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block wrap-anywhere text-slate-100">{pasta.nome}</span>
                          <span className="block text-xs text-slate-500">{caminhoDaPasta(pastas, pasta.pasta_pai_id) || 'Diretório'}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="botao-icone"
                        aria-label={`Mover ${pasta.nome}`}
                        onClick={() => definirItemAMover({ tipo: 'pasta', id: pasta.id, nome: pasta.nome, pasta_atual_id: pasta.pasta_pai_id })}
                      >
                        <Move className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  {resultadosArquivos.map((arquivo) => (
                    <li key={`resultado-arquivo-${arquivo.id}`} className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-slate-800/60">
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left text-sm"
                        onClick={() => aoVisualizarArquivo(arquivo)}
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-800">
                          <FileText className="size-4 text-indigo-400" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block wrap-anywhere text-slate-100">{arquivo.nome}</span>
                          <span className="block text-xs text-slate-500">{caminhoDaPasta(pastas, arquivo.pasta_id) || 'Diretório'}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="botao-icone"
                        aria-label={`Mover ${arquivo.nome}`}
                        onClick={() => definirItemAMover({ tipo: 'arquivo', id: arquivo.id, nome: arquivo.nome, pasta_atual_id: arquivo.pasta_id })}
                      >
                        <Move className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : vazia ? (
              <MensagemVazia titulo="Esta pasta está vazia" descricao="Crie uma pasta ou envie um arquivo para começar." />
            ) : (
              <ul className="space-y-1">
                {pastasAtuais.map((pasta) => (
                  <LinhaDiretorio
                    key={`pasta-${pasta.id}`}
                    Icone={Folder}
                    nome={pasta.nome}
                    aoAbrir={() => navegarPara(pasta.id)}
                    emEdicao={estaEditando('pasta', pasta.id)}
                    valorEdicao={edicao?.nome ?? ''}
                    aoAlterarEdicao={(nome) => definirEdicao((atual) => ({ ...atual, nome }))}
                    aoSalvarEdicao={aoSalvarEdicao}
                    aoCancelarEdicao={() => definirEdicao(null)}
                    aoMover={() => definirItemAMover({ tipo: 'pasta', id: pasta.id, nome: pasta.nome, pasta_atual_id: pasta.pasta_pai_id })}
                    aoRenomear={() => definirEdicao({ tipo: 'pasta', id: pasta.id, nome: pasta.nome })}
                    aoExcluir={() => aoExcluirPasta(pasta)}
                    ocupado={estaOcupado(pasta.id)}
                  />
                ))}
                {arquivosAtuais.map((arquivo) => {
                  const rotuloTipo = TIPOS_ARQUIVO.find(({ mime }) => mime === arquivo.tipo_mime)?.rotulo ?? arquivo.tipo_mime;
                  return (
                    <LinhaDiretorio
                      key={`arquivo-${arquivo.id}`}
                      Icone={FileText}
                      nome={arquivo.nome}
                      detalhe={`${rotuloTipo} · ${formatarTamanho(Number(arquivo.tamanho_bytes))}`}
                      emEdicao={estaEditando('arquivo', arquivo.id)}
                      valorEdicao={edicao?.nome ?? ''}
                      aoAlterarEdicao={(nome) => definirEdicao((atual) => ({ ...atual, nome }))}
                      aoSalvarEdicao={aoSalvarEdicao}
                      aoCancelarEdicao={() => definirEdicao(null)}
                      aoVisualizar={() => aoVisualizarArquivo(arquivo)}
                      aoMover={() => definirItemAMover({ tipo: 'arquivo', id: arquivo.id, nome: arquivo.nome, pasta_atual_id: arquivo.pasta_id })}
                      aoRenomear={() => definirEdicao({ tipo: 'arquivo', id: arquivo.id, nome: arquivo.nome })}
                      aoExcluir={() => aoExcluirArquivo(arquivo)}
                      ocupado={estaOcupado(arquivo.id)}
                    />
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Aceitos: {TIPOS_ARQUIVO.map(({ rotulo }) => rotulo).join(', ')} e pacotes .zip, que são abertos na importação
          recriando as pastas de dentro. Limite de {formatarTamanho(LIMITE_BYTES_ARQUIVO)} por arquivo e{' '}
          {formatarTamanho(LIMITE_BYTES_ZIP)} por pacote.
        </p>
      </section>

      {itemAMover && (
        <ModalMover item={itemAMover} pastas={pastas} aoCancelar={() => definirItemAMover(null)} aoConfirmar={aoConfirmarMovimento} />
      )}
    </div>
  );
}
