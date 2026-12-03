'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, LoaderCircle, Search, Upload } from 'lucide-react';
import { normalizarTexto } from '@/biblioteca/arquivos';
import { executarAcao } from '@/biblioteca/executarAcao';
import { marcacaoDeImagem } from '@/biblioteca/textoNoCursor';
import { listarImagensDisponiveis } from '@/app/acoesImagens';
import Modal from './Modal';

const EXTENSOES_IMAGEM = '.png,.jpg,.jpeg,.webp';

// Escolhe uma imagem guardada em qualquer módulo (ou envia uma nova) e devolve
// a marcação Markdown pronta para ser inserida no texto.
export default function SeletorImagemMarkdown({ aoEnviar, aoInserir, aoFechar }) {
  const [imagens, definirImagens] = useState([]);
  const [carregando, definirCarregando] = useState(true);
  const [busca, definirBusca] = useState('');
  const [enviando, definirEnviando] = useState(false);
  const campoArquivo = useRef(null);

  useEffect(() => {
    let cancelado = false;
    async function carregar() {
      const resultado = await executarAcao(listarImagensDisponiveis);
      if (cancelado) return;
      definirImagens(resultado.sucesso ? resultado.dados : []);
      definirCarregando(false);
    }
    carregar();
    return () => {
      cancelado = true;
    };
  }, []);

  const filtradas = useMemo(() => {
    const termo = normalizarTexto(busca.trim());
    if (!termo) return imagens;
    return imagens.filter((imagem) => normalizarTexto(`${imagem.nome} ${imagem.origem}`).includes(termo));
  }, [imagens, busca]);

  function escolher({ nome, url }) {
    aoInserir(marcacaoDeImagem(nome, url));
    aoFechar();
  }

  async function enviarNova(evento) {
    const [arquivo] = evento.target.files ?? [];
    evento.target.value = '';
    if (!arquivo || !aoEnviar) return;

    definirEnviando(true);
    const criada = await aoEnviar(arquivo);
    definirEnviando(false);
    if (criada) escolher(criada);
  }

  return (
    <Modal
      titulo="Inserir imagem"
      descricao="Escolha uma imagem guardada no dashboard ou envie uma nova. Ela entra no texto como Markdown."
      tamanho="grande"
      aoFechar={aoFechar}
      rodape={
        <>
          {aoEnviar && (
            <button
              type="button"
              className="botao-secundario mr-auto"
              disabled={enviando}
              onClick={() => campoArquivo.current?.click()}
            >
              {enviando ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="size-3.5" aria-hidden="true" />
              )}
              {enviando ? 'Enviando…' : 'Enviar nova imagem'}
            </button>
          )}
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
        </>
      }
    >
      <input
        ref={campoArquivo}
        type="file"
        accept={EXTENSOES_IMAGEM}
        className="sr-only"
        disabled={enviando}
        onChange={enviarNova}
      />

      {imagens.length > 0 && (
        <div className="relative mb-3">
          <label htmlFor="busca-imagem" className="sr-only">
            Buscar imagem
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-texto-fraco" aria-hidden="true" />
          <input
            id="busca-imagem"
            type="search"
            className="campo-entrada campo-busca py-1.5 text-xs"
            placeholder="Buscar por nome ou origem…"
            value={busca}
            onChange={(evento) => definirBusca(evento.target.value)}
          />
        </div>
      )}

      {carregando && (
        <p className="flex items-center justify-center gap-2 py-8 text-sm text-texto-fraco">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Procurando imagens…
        </p>
      )}

      {!carregando && filtradas.length === 0 && (
        <div className="estado-vazio text-center">
          <ImagePlus className="mx-auto mb-2 size-5 text-texto-fraco" aria-hidden="true" />
          <p className="text-sm text-texto-suave">
            {imagens.length === 0
              ? 'Nenhuma imagem guardada no dashboard ainda.'
              : 'Nenhuma imagem com esse nome ou origem.'}
          </p>
          {imagens.length === 0 && (
            <p className="texto-apoio mt-1">
              Importe imagens pelo Diretório ou por uma matéria{aoEnviar ? ', ou use “Enviar nova imagem”' : ''}.
            </p>
          )}
        </div>
      )}

      {!carregando && filtradas.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {filtradas.map((imagem) => (
            <li key={imagem.chave ?? imagem.url}>
              <button
                type="button"
                onClick={() => escolher(imagem)}
                className="cartao cartao-interativo w-full cursor-pointer overflow-hidden p-0 text-left"
              >
                <img
                  src={imagem.url}
                  alt={imagem.nome}
                  className="h-24 w-full bg-superficie-2 object-contain"
                />
                <span className="block border-t border-borda px-2 py-1.5">
                  <span className="block truncate text-xs text-texto">{imagem.nome}</span>
                  <span className="meta block truncate">{imagem.origem}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
