'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, LoaderCircle, Pencil, Search, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import { excluirSpec, listarSpecs, obterSpec } from '../actions';
import { MODELOS_GEMINI, normalizarTexto, obterRotulo } from '../constantes';
import { baixarMarkdown } from './ResultadoSpec';

function formatarData(texto) {
  return new Date(texto).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

export default function HistoricoSpecs({ projetoId, versao, idAberta, aoAbrir, aoExcluida }) {
  const [specs, definirSpecs] = useState([]);
  const [carregando, definirCarregando] = useState(false);
  const [idOcupado, definirIdOcupado] = useState(null);
  const [busca, definirBusca] = useState('');
  const confirmar = useConfirmacao();

  // Recarrega quando o projeto muda ou quando uma spec é gerada (versao muda).
  useEffect(() => {
    if (!projetoId) {
      definirSpecs([]);
      return undefined;
    }

    let cancelado = false;
    async function carregar() {
      definirCarregando(true);
      const resultado = await executarAcao(listarSpecs, projetoId);
      if (cancelado) return;
      definirSpecs(resultado.sucesso ? resultado.dados : []);
      definirCarregando(false);
    }
    carregar();
    return () => {
      cancelado = true;
    };
  }, [projetoId, versao]);

  const filtradas = useMemo(() => {
    const termo = normalizarTexto(busca.trim());
    if (!termo) return specs;
    return specs.filter((spec) =>
      normalizarTexto(`${spec.titulo_spec} ${(spec.arquivos_utilizados ?? []).join(' ')}`).includes(termo),
    );
  }, [specs, busca]);

  async function baixar(spec) {
    definirIdOcupado(spec.id);
    const resultado = await executarAcao(obterSpec, spec.id);
    definirIdOcupado(null);
    if (resultado.sucesso) baixarMarkdown(resultado.dados.titulo_spec, resultado.dados.spec_gerado);
  }

  async function excluir(spec) {
    const confirmou = await confirmar({
      titulo: 'Excluir spec?',
      mensagem: `A spec "${spec.titulo_spec}" será excluída do histórico. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    definirIdOcupado(spec.id);
    const resultado = await executarAcao(excluirSpec, spec.id);
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    definirSpecs((atuais) => atuais.filter(({ id }) => id !== spec.id));
    aoExcluida(spec.id);
    toast.success('Spec excluída.');
  }

  if (!projetoId) {
    return <p className="py-4 text-center text-xs text-texto-fraco">Selecione um projeto para ver o histórico.</p>;
  }

  if (carregando) {
    return (
      <p className="flex items-center gap-2 py-4 text-xs text-texto-fraco">
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        Carregando histórico…
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <label htmlFor="busca-historico" className="sr-only">
          Buscar no histórico de specs
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-texto-fraco" aria-hidden="true" />
        <input
          id="busca-historico"
          type="search"
          className="campo-entrada campo-busca py-1.5 text-xs"
          placeholder="Buscar spec…"
          value={busca}
          onChange={(evento) => definirBusca(evento.target.value)}
        />
      </div>

      {filtradas.length === 0 ? (
        <p className="py-4 text-center text-xs text-texto-fraco">
          {specs.length === 0 ? 'Nenhuma spec gerada para este projeto.' : 'Nenhuma spec corresponde à busca.'}
        </p>
      ) : (
        <ul className="max-h-80 space-y-1 overflow-y-auto pr-0.5">
          {filtradas.map((spec) => {
            const ocupada = idOcupado === spec.id;
            const aberta = idAberta === spec.id;
            return (
              <li
                key={spec.id}
                className={`rounded-md border p-2.5 transition-colors ${
                  aberta ? 'border-destaque bg-destaque-suave' : 'border-borda hover:border-borda-forte'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    className="min-w-0 flex-1 cursor-pointer text-left"
                    onClick={() => aoAbrir(spec.id, 'leitura')}
                    disabled={ocupada}
                  >
                    <span className="block text-sm font-medium wrap-anywhere text-texto">{spec.titulo_spec}</span>
                    <span className="meta mt-0.5 block">
                      {formatarData(spec.created_at)}
                      {spec.modelo && ` · ${obterRotulo(MODELOS_GEMINI, spec.modelo).split(' (')[0]}`}
                      {` · ${spec.arquivos_utilizados?.length ?? 0} arq.`}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label={`Editar ${spec.titulo_spec}`}
                      onClick={() => aoAbrir(spec.id, 'edicao')}
                      disabled={ocupada}
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label={`Baixar ${spec.titulo_spec}`}
                      onClick={() => baixar(spec)}
                      disabled={ocupada}
                    >
                      <Download className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="botao-perigo"
                      aria-label={`Excluir ${spec.titulo_spec}`}
                      onClick={() => excluir(spec)}
                      disabled={ocupada}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
