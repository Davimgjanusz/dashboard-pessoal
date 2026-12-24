'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, FileText, LoaderCircle, Maximize2, Paperclip, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '@/app/componentes/Modal';
import VisualizadorRico from '@/app/componentes/VisualizadorRico';
import BotaoPdf from '@/app/componentes/BotaoPdf';
import LeitorTelaCheia from '@/app/componentes/LeitorTelaCheia';
import { paraHtml } from '@/biblioteca/conteudoDocumento';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { EXTENSOES_ACEITAS_COM_ZIP, LIMITE_BYTES_ZIP, ehArquivoZip } from '@/biblioteca/arquivos';
import { executarAcao } from '@/biblioteca/executarAcao';
import { resumirImportacao } from '@/biblioteca/pacoteZip';
import {
  excluirArquivo,
  excluirDocumento,
  importarArquivo,
  importarZipNaMateria,
  listarConteudoDaMateria,
  obterDocumento,
  obterLinkArquivo,
  renomearArquivo,
} from '../actions';
import {
  LIMITE_BYTES_ARQUIVO,
  TIPOS_ARQUIVO,
  chaveDeId,
  formatarTamanho,
  identificarTipoArquivo,
  normalizarTexto,
} from '../constantes';
import EditorDocumento from './EditorDocumento';

function formatarData(texto) {
  return new Date(texto).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

// Os arquivos saíram da tela principal: ficam aqui, a um clique, para a matéria
// mostrar o que importa, que são os documentos.
function JanelaArquivos({ arquivos, ocupadoId, aoAbrir, aoRenomear, aoExcluir, aoImportar, aoFechar }) {
  const [edicao, definirEdicao] = useState(null);
  const campoArquivo = useRef(null);

  return (
    <Modal
      titulo="Arquivos da matéria"
      descricao="Importados para esta matéria. As imagens daqui podem ser usadas nos documentos."
      tamanho="grande"
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao-secundario mr-auto" onClick={() => campoArquivo.current?.click()}>
            <Upload className="size-3.5" aria-hidden="true" />
            Importar arquivo
          </button>
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Fechar
          </button>
        </>
      }
    >
      <input
        ref={campoArquivo}
        type="file"
        accept={EXTENSOES_ACEITAS_COM_ZIP.join(',')}
        className="sr-only"
        onChange={(evento) => {
          const [arquivo] = evento.target.files ?? [];
          evento.target.value = '';
          aoImportar(arquivo);
        }}
      />

      {arquivos.length === 0 ? (
        <p className="py-6 text-center text-sm text-texto-fraco">Nenhum arquivo importado nesta matéria.</p>
      ) : (
        <ul className="space-y-0.5">
          {arquivos.map((arquivo) => {
            const ocupado = chaveDeId(ocupadoId) === chaveDeId(arquivo.id);
            const rotuloTipo = TIPOS_ARQUIVO.find(({ mime }) => mime === arquivo.tipo_mime)?.rotulo ?? arquivo.tipo_mime;
            const editando = edicao !== null && chaveDeId(edicao.id) === chaveDeId(arquivo.id);

            if (editando) {
              return (
                <li key={arquivo.id} className="flex items-center gap-1.5 px-2 py-1.5">
                  <input
                    autoFocus
                    aria-label="Novo nome"
                    className="campo-entrada py-1"
                    maxLength={200}
                    value={edicao.nome}
                    onChange={(evento) => definirEdicao({ ...edicao, nome: evento.target.value })}
                    onKeyDown={(evento) => {
                      if (evento.key === 'Enter') {
                        aoRenomear(edicao);
                        definirEdicao(null);
                      }
                      if (evento.key === 'Escape') definirEdicao(null);
                    }}
                  />
                  <button
                    type="button"
                    className="botao-icone"
                    aria-label="Salvar nome"
                    onClick={() => {
                      aoRenomear(edicao);
                      definirEdicao(null);
                    }}
                  >
                    <Check className="size-4" aria-hidden="true" />
                  </button>
                  <button type="button" className="botao-icone" aria-label="Cancelar edição" onClick={() => definirEdicao(null)}>
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              );
            }

            return (
              <li key={arquivo.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-superficie-2">
                <FileText className="size-4 shrink-0 text-texto-fraco" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm text-texto">{arquivo.nome}</span>
                <span className="meta shrink-0">
                  {rotuloTipo} · {formatarTamanho(Number(arquivo.tamanho_bytes))}
                </span>
                <button type="button" className="botao-icone" aria-label={`Abrir ${arquivo.nome}`} onClick={() => aoAbrir(arquivo)} disabled={ocupado}>
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="botao-icone"
                  aria-label={`Renomear ${arquivo.nome}`}
                  onClick={() => definirEdicao({ id: arquivo.id, nome: arquivo.nome })}
                  disabled={ocupado}
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                </button>
                <button type="button" className="botao-perigo" aria-label={`Excluir ${arquivo.nome}`} onClick={() => aoExcluir(arquivo)} disabled={ocupado}>
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="texto-apoio mt-3">
        Aceitos: {TIPOS_ARQUIVO.map(({ rotulo }) => rotulo).join(', ')} e pacotes .zip (abertos na importação). Limite de{' '}
        {formatarTamanho(LIMITE_BYTES_ARQUIVO)} por arquivo e {formatarTamanho(LIMITE_BYTES_ZIP)} por pacote.
      </p>
    </Modal>
  );
}

export default function PainelMateria({ materia }) {
  const confirmar = useConfirmacao();
  const [arquivos, definirArquivos] = useState([]);
  const [documentos, definirDocumentos] = useState([]);
  const [carregando, definirCarregando] = useState(true);
  const [enviando, definirEnviando] = useState(false);
  const [arrastando, definirArrastando] = useState(false);
  const [idOcupado, definirIdOcupado] = useState(null);
  const [busca, definirBusca] = useState('');
  const [editor, definirEditor] = useState(null);
  const [leitura, definirLeitura] = useState(null);
  const [janelaArquivos, definirJanelaArquivos] = useState(false);
  const [telaCheia, definirTelaCheia] = useState(false);
  const temRascunho = useRef(false);

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      definirCarregando(true);
      const resultado = await executarAcao(listarConteudoDaMateria, materia.id);
      if (cancelado) return;
      definirArquivos(resultado.sucesso ? resultado.dados.arquivos : []);
      definirDocumentos(resultado.sucesso ? resultado.dados.documentos : []);
      definirCarregando(false);
    }

    definirEditor(null);
    definirLeitura(null);
    definirBusca('');
    definirJanelaArquivos(false);
    carregar();
    return () => {
      cancelado = true;
    };
  }, [materia.id]);

  const aoMudarRascunho = useCallback((existe) => {
    temRascunho.current = existe;
  }, []);

  async function confirmarDescarte() {
    if (!temRascunho.current) return true;
    return confirmar({
      titulo: 'Descartar alterações?',
      mensagem: 'O documento aberto tem alterações não salvas. Se continuar, elas serão perdidas.',
      textoConfirmar: 'Continuar',
      perigoso: true,
    });
  }

  // Busca o documento inteiro: a lista só traz os dados de cabeçalho.
  async function carregarDocumento(id) {
    if (!(await confirmarDescarte())) return null;

    definirIdOcupado(id);
    const resultado = await executarAcao(obterDocumento, id);
    definirIdOcupado(null);
    return resultado.sucesso ? resultado.dados : null;
  }

  // Clique no título: abre a leitura, sem barra de ferramentas.
  async function abrirLeitura(id) {
    const documento = await carregarDocumento(id);
    if (!documento) return;

    temRascunho.current = false;
    definirEditor(null);
    definirLeitura({ documento });
  }

  // Clique no lápis: abre o editor com as ferramentas de formatação.
  async function abrirEdicao(id) {
    const documento = await carregarDocumento(id);
    if (!documento) return;

    temRascunho.current = false;
    definirTelaCheia(false);
    definirLeitura(null);
    definirEditor({ documento });
  }

  async function excluirDaLista(documento) {
    const confirmou = await confirmar({
      titulo: 'Excluir documento?',
      mensagem: `O documento "${documento.titulo}" será excluído. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    definirIdOcupado(documento.id);
    const resultado = await executarAcao(excluirDocumento, documento.id);
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    aoExcluirDocumento(documento.id);
    toast.success('Documento excluído.');
  }

  async function abrirNovoDocumento() {
    if (!(await confirmarDescarte())) return;
    temRascunho.current = false;
    definirEditor({ documento: null });
  }

  function aoSalvarDocumento(salvo) {
    definirDocumentos((atuais) => {
      const semAnterior = atuais.filter((d) => chaveDeId(d.id) !== chaveDeId(salvo.id));
      return [...semAnterior, salvo].sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
    });
    temRascunho.current = false;
    definirEditor({ documento: salvo });
  }

  function aoExcluirDocumento(id) {
    definirDocumentos((atuais) => atuais.filter((d) => chaveDeId(d.id) !== chaveDeId(id)));
    temRascunho.current = false;
    definirEditor(null);
    definirLeitura((atual) => (chaveDeId(atual?.documento?.id) === chaveDeId(id) ? null : atual));
  }

  // Importa um arquivo, venha do seletor, do arrastar ou de uma colagem no editor.
  async function importar(arquivo) {
    if (!arquivo) return null;

    const pacote = ehArquivoZip(arquivo.name);
    if (!pacote && !identificarTipoArquivo(arquivo.name)) {
      toast.error(`Tipo de arquivo não aceito. Use: ${EXTENSOES_ACEITAS_COM_ZIP.join(', ')}.`);
      return null;
    }

    const limite = pacote ? LIMITE_BYTES_ZIP : LIMITE_BYTES_ARQUIVO;
    if (arquivo.size > limite) {
      toast.error(`O arquivo tem ${formatarTamanho(arquivo.size)}. O limite é ${formatarTamanho(limite)}.`);
      return null;
    }

    const formulario = new FormData();
    formulario.append('arquivo', arquivo);
    formulario.append('materia_id', String(materia.id));

    definirEnviando(true);
    const resultado = await executarAcao(pacote ? importarZipNaMateria : importarArquivo, formulario);
    definirEnviando(false);
    if (!resultado.sucesso) return null;

    const novos = pacote ? resultado.dados.arquivos : [resultado.dados];
    definirArquivos((atuais) => [...atuais, ...novos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));

    if (pacote) {
      toast.success(resumirImportacao({ importados: resultado.dados.importados, ignorados: resultado.dados.ignorados }));
      return null;
    }

    toast.success('Arquivo importado.');
    return resultado.dados;
  }

  async function aoSoltar(evento) {
    evento.preventDefault();
    definirArrastando(false);
    const [arquivo] = evento.dataTransfer.files;
    await importar(arquivo);
  }

  async function visualizarArquivo(arquivo) {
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

  async function renomear({ id, nome }) {
    definirIdOcupado(id);
    const resultado = await executarAcao(renomearArquivo, id, { nome });
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    definirArquivos((atuais) =>
      atuais
        .map((a) => (chaveDeId(a.id) === chaveDeId(id) ? resultado.dados : a))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    );
    toast.success('Nome alterado.');
  }

  async function removerArquivo(arquivo) {
    const confirmou = await confirmar({
      titulo: 'Excluir arquivo?',
      mensagem: `O arquivo "${arquivo.nome}" será excluído desta matéria. Se ele aparecer em algum documento, a imagem deixará de carregar.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    definirIdOcupado(arquivo.id);
    const resultado = await executarAcao(excluirArquivo, arquivo.id);
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    definirArquivos((atuais) => atuais.filter((a) => chaveDeId(a.id) !== chaveDeId(arquivo.id)));
    toast.success('Arquivo excluído.');
  }

  const termo = normalizarTexto(busca.trim());
  const documentosFiltrados = termo ? documentos.filter((d) => normalizarTexto(d.titulo).includes(termo)) : documentos;

  if (carregando) {
    return (
      <p className="flex items-center justify-center gap-2 py-20 text-sm text-texto-fraco">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Carregando a matéria…
      </p>
    );
  }

  return (
    <div
      className="space-y-4"
      onDragOver={(evento) => {
        evento.preventDefault();
        if (!arrastando) definirArrastando(true);
      }}
      onDragLeave={(evento) => {
        if (evento.currentTarget.contains(evento.relatedTarget)) return;
        definirArrastando(false);
      }}
      onDrop={aoSoltar}
    >
      <header className="cartao">
        <div className="cartao-corpo flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold wrap-anywhere text-texto">{materia.nome}</h2>
            {materia.descricao && <p className="mt-1 text-sm wrap-anywhere text-texto-suave">{materia.descricao}</p>}
            <p className="meta mt-1.5">{documentos.length} documento(s)</p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <label htmlFor="busca-materia" className="sr-only">
                Buscar documento nesta matéria
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-texto-fraco" aria-hidden="true" />
              <input
                id="busca-materia"
                type="search"
                placeholder="Buscar documento…"
                className="campo-entrada campo-busca py-1.5 text-xs"
                value={busca}
                onChange={(evento) => definirBusca(evento.target.value)}
              />
            </div>
            <button type="button" className="botao-secundario" onClick={() => definirJanelaArquivos(true)} disabled={enviando}>
              {enviando ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Paperclip className="size-3.5" aria-hidden="true" />
              )}
              Arquivos
              <span className="selo">{arquivos.length}</span>
            </button>
            <button type="button" className="botao-primario" onClick={abrirNovoDocumento}>
              <Plus className="size-3.5" aria-hidden="true" />
              Documento
            </button>
          </div>
        </div>

        {arrastando && (
          <div className="area-solta area-solta-ativa m-3 mt-0 px-4 py-6 text-center text-sm font-medium text-destaque">
            Solte o arquivo para importar nesta matéria
          </div>
        )}
      </header>

      {leitura && (
        <article className="cartao" aria-label={`Leitura: ${leitura.documento.titulo}`}>
          <div className="cartao-cabecalho">
            <div className="min-w-0">
              <h3 className="text-base font-semibold wrap-anywhere text-texto">{leitura.documento.titulo}</h3>
              <p className="meta mt-0.5">Atualizado em {formatarData(leitura.documento.atualizado_em)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" className="botao-secundario" onClick={() => definirTelaCheia(true)}>
                <Maximize2 className="size-3.5" aria-hidden="true" />
                Tela cheia
              </button>
              <BotaoPdf
                titulo={leitura.documento.titulo}
                conteudo={paraHtml(leitura.documento.conteudo)}
                subtitulo={`Atualizado em ${formatarData(leitura.documento.atualizado_em)}`}
              />
              <button type="button" className="botao-secundario" onClick={() => abrirEdicao(leitura.documento.id)}>
                <Pencil className="size-3.5" aria-hidden="true" />
                Editar
              </button>
              <button type="button" className="botao-icone" aria-label="Fechar leitura" onClick={() => definirLeitura(null)}>
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="cartao-corpo">
            <VisualizadorRico conteudo={paraHtml(leitura.documento.conteudo)} />
          </div>
        </article>
      )}

      {telaCheia && leitura && (
        <LeitorTelaCheia
          titulo={leitura.documento.titulo}
          subtitulo={`Atualizado em ${formatarData(leitura.documento.atualizado_em)}`}
          conteudo={paraHtml(leitura.documento.conteudo)}
          aoEditar={() => abrirEdicao(leitura.documento.id)}
          aoFechar={() => definirTelaCheia(false)}
        />
      )}

      {editor && (
        <EditorDocumento
          key={editor.documento?.id ?? 'novo'}
          materiaId={materia.id}
          documento={editor.documento}
          aoEnviarImagem={importar}
          aoSalvar={aoSalvarDocumento}
          aoExcluir={aoExcluirDocumento}
          aoFechar={() => definirEditor(null)}
          aoMudarRascunho={aoMudarRascunho}
        />
      )}

      <section className="cartao" aria-labelledby="titulo-documentos">
        <div className="cartao-cabecalho">
          <h3 id="titulo-documentos" className="titulo-cartao">
            Documentos
          </h3>
          <span className="meta">{documentosFiltrados.length}</span>
        </div>
        <div className="cartao-corpo">
          {documentosFiltrados.length === 0 ? (
            <p className="py-6 text-center text-sm text-texto-fraco">
              {termo ? `Nada com o nome "${busca.trim()}".` : 'Nenhum documento ainda. Crie um para escrever na plataforma.'}
            </p>
          ) : (
            <ul className="space-y-0.5">
              {documentosFiltrados.map((documento) => {
                const abertoId = editor?.documento?.id ?? leitura?.documento?.id;
                const aberto = chaveDeId(abertoId) === chaveDeId(documento.id);
                const ocupado = chaveDeId(idOcupado) === chaveDeId(documento.id);
                return (
                  <li key={documento.id} className={`flex items-center gap-1 rounded-md ${aberto ? 'bg-destaque-suave' : ''}`}>
                    <button
                      type="button"
                      className="linha linha-clicavel"
                      onClick={() => abrirLeitura(documento.id)}
                      disabled={ocupado}
                    >
                      <FileText className="size-4 shrink-0 text-texto-fraco" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{documento.titulo}</span>
                      <span className="meta shrink-0">{formatarData(documento.atualizado_em)}</span>
                    </button>
                    <button
                      type="button"
                      className="botao-icone shrink-0"
                      aria-label={`Editar ${documento.titulo}`}
                      onClick={() => abrirEdicao(documento.id)}
                      disabled={ocupado}
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="botao-perigo shrink-0"
                      aria-label={`Excluir ${documento.titulo}`}
                      onClick={() => excluirDaLista(documento)}
                      disabled={ocupado}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {janelaArquivos && (
        <JanelaArquivos
          arquivos={arquivos}
          ocupadoId={idOcupado}
          aoAbrir={visualizarArquivo}
          aoRenomear={renomear}
          aoExcluir={removerArquivo}
          aoImportar={importar}
          aoFechar={() => definirJanelaArquivos(false)}
        />
      )}
    </div>
  );
}
