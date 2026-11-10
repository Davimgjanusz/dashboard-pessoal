'use client';

import { useEffect, useState } from 'react';
import { Download, Eye, FileText, LoaderCircle, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { excluirSpec, listarSpecs, obterSpec } from '../actions';
import { MODELOS_GEMINI, obterRotulo } from '../constantes';
import { executarAcao } from '../executarAcao';
import MensagemVazia from './MensagemVazia';
import { baixarMarkdown } from './ResultadoSpec';
import { useConfirmacao } from './ProvedorConfirmacao';

function formatarData(texto) {
  return new Date(texto).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export default function HistoricoSpecs({ projetoId, versao, idAberta, aoAbrir, aoExcluida }) {
  const [specs, definirSpecs] = useState([]);
  const [carregando, definirCarregando] = useState(false);
  const [idOcupado, definirIdOcupado] = useState(null);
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
    return <MensagemVazia titulo="Selecione um projeto" descricao="O histórico de specs aparece aqui." />;
  }

  if (carregando) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Carregando histórico…
      </div>
    );
  }

  if (specs.length === 0) {
    return <MensagemVazia titulo="Nenhuma spec gerada" descricao="As specs deste projeto aparecem aqui depois de geradas." />;
  }

  return (
    <ul className="space-y-2">
      {specs.map((spec) => {
        const quantidadeArquivos = spec.arquivos_utilizados?.length ?? 0;
        const ocupada = idOcupado === spec.id;
        return (
          <li
            key={spec.id}
            className={`space-y-3 rounded-xl border p-3.5 transition-colors ${
              idAberta === spec.id ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-800 bg-slate-950 hover:border-slate-700'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <FileText className="mt-0.5 size-4 shrink-0 text-indigo-400" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium wrap-anywhere text-slate-100">{spec.titulo_spec}</p>
                <p className="text-xs leading-relaxed text-slate-500">
                {formatarData(spec.created_at)}
                {spec.modelo && ` · ${obterRotulo(MODELOS_GEMINI, spec.modelo)}`}
                {` · ${quantidadeArquivos} arquivo(s)`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
            <button type="button" className="botao-secundario flex-1 py-2" onClick={() => aoAbrir(spec.id)} disabled={ocupada}>
              <Eye className="size-4" aria-hidden="true" />
              Abrir
            </button>
            <button
              type="button"
              className="botao-perigo"
              aria-label={`Baixar ${spec.titulo_spec}`}
              onClick={() => baixar(spec)}
              disabled={ocupada}
            >
              <Download className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="botao-perigo"
              aria-label={`Excluir ${spec.titulo_spec}`}
              onClick={() => excluir(spec)}
              disabled={ocupada}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
