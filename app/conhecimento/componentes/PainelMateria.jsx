'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, FileText, LoaderCircle, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import {
  excluirArquivo,
  importarArquivo,
  importarZipNaMateria,
  listarConteudoDaMateria,
  obterDocumento,
  obterLinkArquivo,
  renomearArquivo,
} from '../actions';
import { EXTENSOES_ACEITAS_COM_ZIP, LIMITE_BYTES_ZIP, ehArquivoZip } from '@/biblioteca/arquivos';
import { resumirImportacao } from '@/biblioteca/pacoteZip';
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

export default function PainelMateria({ materia }) {
  const confirmar = useConfirmacao();
  const [arquivos, definirArquivos] = useState([]);
  const [documentos, definirDocumentos] = useState([]);
  const [carregando, definirCarregando] = useState(true);
  const [enviando, definirEnviando] = useState(false);
  const [arrastando, definirArrastando] = useState(false);
  const [idOcupado, definirIdOcupado] = useState(null);
  const [edicaoNome, definirEdicaoNome] = useState(null);
  const [busca, definirBusca] = useState('');
  const [editor, definirEditor] = useState(null);
  const temRascunho = useRef(false);
  const campoArquivo = useRef(null);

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
    definirBusca('');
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

  async function abrirDocumento(id) {
    if (!(await confirmarDescarte())) return;

    definirIdOcupado(id);
    const resultado = await executarAcao(obterDocumento, id);
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    temRascunho.current = false;
    definirEditor({ documento: resultado.dados });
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
  }

  // Importa um arquivo, venha ele do seletor ou de um arrastar e soltar.
  // Um .zip é aberto no servidor: o que vem dentro entra como arquivo normal.
  async function importar(arquivo) {
    if (!arquivo) return;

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
    formulario.append('materia_id', String(materia.id));

    definirEnviando(true);
    const resultado = await executarAcao(pacote ? importarZipNaMateria : importarArquivo, formulario);
    definirEnviando(false);
    if (!resultado.sucesso) return;

    const novos = pacote ? resultado.dados.arquivos : [resultado.dados];
    definirArquivos((atuais) => [...atuais, ...novos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));

    if (pacote) {
      toast.success(resumirImportacao({ importados: resultado.dados.importados, ignorados: resultado.dados.ignorados }));
      return null;
    }

    toast.success('Arquivo importado.');
    // Devolvido para quem precisa do registro logo em seguida, como o editor
    // de documento ao inserir uma imagem recém-enviada.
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

  async function salvarNomeArquivo() {
    const { id, nome } = edicaoNome;
    definirIdOcupado(id);
    const resultado = await executarAcao(renomearArquivo, id, { nome });
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    definirArquivos((atuais) =>
      atuais
        .map((a) => (chaveDeId(a.id) === chaveDeId(id) ? resultado.dados : a))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    );
    definirEdicaoNome(null);
    toast.success('Nome alterado.');
  }

  async function removerArquivo(arquivo) {
    const confirmou = await confirmar({
      titulo: 'Excluir arquivo?',
      mensagem: `O arquivo "${arquivo.nome}" será excluído desta matéria. Essa ação não pode ser desfeita.`,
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
  const arquivosFiltrados = termo ? arquivos.filter((a) => normalizarTexto(a.nome).includes(termo)) : arquivos;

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
            <p className="meta mt-1.5">
              {documentos.length} documento(s) · {arquivos.length} arquivo(s)
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <label htmlFor="busca-materia" className="sr-only">
                Buscar nesta matéria
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-texto-fraco" aria-hidden="true" />
              <input
                id="busca-materia"
                type="search"
                placeholder="Buscar nesta matéria…"
                className="campo-entrada campo-busca py-1.5 text-xs"
                value={busca}
                onChange={(evento) => definirBusca(evento.target.value)}
              />
            </div>
            <button type="button" className="botao-secundario" onClick={abrirNovoDocumento}>
              <Plus className="size-3.5" aria-hidden="true" />
              Documento
            </button>
            <button
              type="button"
              className="botao-primario"
              disabled={enviando}
              onClick={() => campoArquivo.current?.click()}
            >
              {enviando ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="size-3.5" aria-hidden="true" />
              )}
              {enviando ? 'Importando…' : 'Importar arquivo'}
            </button>
            <input
              ref={campoArquivo}
              type="file"
              accept={EXTENSOES_ACEITAS_COM_ZIP.join(',')}
              className="sr-only"
              disabled={enviando}
              onChange={(evento) => {
                const [arquivo] = evento.target.files ?? [];
                evento.target.value = '';
                importar(arquivo);
              }}
            />
          </div>
        </div>

        {arrastando && (
          <div className="area-solta area-solta-ativa m-3 mt-0 px-4 py-6 text-center text-sm font-medium text-destaque">
            Solte o arquivo para importar nesta matéria
          </div>
        )}
      </header>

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

      <div className="grid items-start gap-4 lg:grid-cols-2">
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
                  const aberto = chaveDeId(editor?.documento?.id) === chaveDeId(documento.id);
                  return (
                    <li key={`doc-${documento.id}`}>
                      <button
                        type="button"
                        className={`linha linha-clicavel ${aberto ? 'linha-ativa' : ''}`}
                        onClick={() => abrirDocumento(documento.id)}
                        disabled={chaveDeId(idOcupado) === chaveDeId(documento.id)}
                      >
                        <FileText className="size-4 shrink-0 text-texto-fraco" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{documento.titulo}</span>
                        <span className="meta shrink-0">{formatarData(documento.atualizado_em)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section className="cartao" aria-labelledby="titulo-arquivos">
          <div className="cartao-cabecalho">
            <h3 id="titulo-arquivos" className="titulo-cartao">
              Arquivos importados
            </h3>
            <span className="meta">{arquivosFiltrados.length}</span>
          </div>
          <div className="cartao-corpo">
            {arquivosFiltrados.length === 0 ? (
              <div className="area-solta px-4 py-6 text-center">
                <p className="text-sm text-texto-suave">
                  {termo ? `Nada com o nome "${busca.trim()}".` : 'Arraste um arquivo para cá'}
                </p>
                {!termo && (
                  <>
                    <p className="texto-apoio mt-1">ou use o botão “Importar arquivo” acima.</p>
                    <button type="button" className="botao-secundario mt-3" onClick={() => campoArquivo.current?.click()}>
                      <Upload className="size-3.5" aria-hidden="true" />
                      Escolher arquivo
                    </button>
                  </>
                )}
              </div>
            ) : (
              <ul className="space-y-0.5">
                {arquivosFiltrados.map((arquivo) => {
                  const ocupado = chaveDeId(idOcupado) === chaveDeId(arquivo.id);
                  const rotuloTipo = TIPOS_ARQUIVO.find(({ mime }) => mime === arquivo.tipo_mime)?.rotulo ?? arquivo.tipo_mime;
                  const editando = edicaoNome !== null && chaveDeId(edicaoNome.id) === chaveDeId(arquivo.id);

                  if (editando) {
                    return (
                      <li key={`arq-${arquivo.id}`} className="flex items-center gap-1.5 px-2 py-1.5">
                        <input
                          autoFocus
                          aria-label="Novo nome"
                          className="campo-entrada py-1"
                          maxLength={200}
                          value={edicaoNome.nome}
                          onChange={(evento) => definirEdicaoNome({ ...edicaoNome, nome: evento.target.value })}
                          onKeyDown={(evento) => {
                            if (evento.key === 'Enter') salvarNomeArquivo();
                            if (evento.key === 'Escape') definirEdicaoNome(null);
                          }}
                        />
                        <button type="button" className="botao-icone" aria-label="Salvar nome" onClick={salvarNomeArquivo} disabled={ocupado}>
                          <Check className="size-4" aria-hidden="true" />
                        </button>
                        <button type="button" className="botao-icone" aria-label="Cancelar edição" onClick={() => definirEdicaoNome(null)}>
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  }

                  return (
                    <li key={`arq-${arquivo.id}`} className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-superficie-2">
                      <FileText className="size-4 shrink-0 text-texto-fraco" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm text-texto">{arquivo.nome}</span>
                      <span className="meta shrink-0">
                        {rotuloTipo} · {formatarTamanho(Number(arquivo.tamanho_bytes))}
                      </span>
                      <span className="flex shrink-0 items-center">
                        <button type="button" className="botao-icone" aria-label={`Abrir ${arquivo.nome}`} onClick={() => visualizarArquivo(arquivo)} disabled={ocupado}>
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="botao-icone"
                          aria-label={`Renomear ${arquivo.nome}`}
                          onClick={() => definirEdicaoNome({ id: arquivo.id, nome: arquivo.nome })}
                          disabled={ocupado}
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                        </button>
                        <button type="button" className="botao-perigo" aria-label={`Excluir ${arquivo.nome}`} onClick={() => removerArquivo(arquivo)} disabled={ocupado}>
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="texto-apoio mt-3">
              Aceitos: {TIPOS_ARQUIVO.map(({ rotulo }) => rotulo).join(', ')} e pacotes .zip (abertos na importação). Limite de{' '}
              {formatarTamanho(LIMITE_BYTES_ARQUIVO)} por arquivo e {formatarTamanho(LIMITE_BYTES_ZIP)} por pacote.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
