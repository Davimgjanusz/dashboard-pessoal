'use client';

import { useEffect, useState } from 'react';
import { LoaderCircle, Pencil, Plus, Trash2, Wand2, X, Check } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  atualizarIntuitoModelo,
  criarIntuitoModelo,
  excluirIntuitoModelo,
  listarIntuitoModelos,
} from '../actions';
import { chaveDeId } from '../diretorioUtils';
import { executarAcao } from '../executarAcao';
import MensagemVazia from './MensagemVazia';
import { useConfirmacao } from './ProvedorConfirmacao';

const FORMULARIO_VAZIO = { id: null, nome: '', texto: '' };

// Modelos de intuito reutilizáveis. "Usar" preenche o campo de intuito da Produção.
export default function ModelosIntuito({ intuitoAtual, aoUsar }) {
  const [modelos, definirModelos] = useState([]);
  const [carregando, definirCarregando] = useState(true);
  const [formulario, definirFormulario] = useState(null);
  const [salvando, definirSalvando] = useState(false);
  const [idOcupado, definirIdOcupado] = useState(null);
  const confirmar = useConfirmacao();

  useEffect(() => {
    let cancelado = false;
    async function carregar() {
      const resultado = await executarAcao(listarIntuitoModelos);
      if (cancelado) return;
      definirModelos(resultado.sucesso ? resultado.dados : []);
      definirCarregando(false);
    }
    carregar();
    return () => {
      cancelado = true;
    };
  }, []);

  async function salvarFormulario(evento) {
    evento.preventDefault();
    definirSalvando(true);
    const dados = { nome: formulario.nome, texto: formulario.texto };
    const resultado = formulario.id === null
      ? await executarAcao(criarIntuitoModelo, dados)
      : await executarAcao(atualizarIntuitoModelo, formulario.id, dados);
    definirSalvando(false);
    if (!resultado.sucesso) return;

    definirModelos((atuais) => {
      const semAnterior = atuais.filter(({ id }) => chaveDeId(id) !== chaveDeId(resultado.dados.id));
      return [...semAnterior, resultado.dados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    });
    definirFormulario(null);
    toast.success(formulario.id === null ? 'Modelo criado.' : 'Modelo atualizado.');
  }

  async function usar(modelo) {
    const atual = intuitoAtual?.trim() ?? '';
    if (atual && atual !== modelo.texto.trim()) {
      const confirmou = await confirmar({
        titulo: 'Substituir o intuito?',
        mensagem: 'O campo de intuito já tem texto. Ao usar este modelo, o texto atual será substituído.',
        textoConfirmar: 'Substituir',
        perigoso: true,
      });
      if (!confirmou) return;
    }
    aoUsar(modelo.texto);
  }

  async function excluir(modelo) {
    const confirmou = await confirmar({
      titulo: 'Excluir modelo de intuito?',
      mensagem: `O modelo "${modelo.nome}" será excluído. As specs já geradas não são alteradas.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    definirIdOcupado(modelo.id);
    const resultado = await executarAcao(excluirIntuitoModelo, modelo.id);
    definirIdOcupado(null);
    if (!resultado.sucesso) return;

    definirModelos((atuais) => atuais.filter(({ id }) => chaveDeId(id) !== chaveDeId(modelo.id)));
    toast.success('Modelo excluído.');
  }

  return (
    <div className="space-y-4">
      {!formulario && (
        <button type="button" className="botao-secundario" onClick={() => definirFormulario(FORMULARIO_VAZIO)}>
          <Plus className="size-4" aria-hidden="true" />
          Novo modelo
        </button>
      )}

      {formulario && (
        <form onSubmit={salvarFormulario} noValidate className="space-y-3 rounded-lg border border-slate-800 p-4">
          <h3 className="text-sm font-semibold text-slate-200">{formulario.id === null ? 'Novo modelo' : 'Editar modelo'}</h3>
          <div>
            <label htmlFor="modelo-intuito-nome" className="mb-1.5 block text-sm font-medium text-slate-300">
              Nome
            </label>
            <input
              id="modelo-intuito-nome"
              maxLength={80}
              className="campo-entrada"
              value={formulario.nome}
              onChange={(evento) => definirFormulario({ ...formulario, nome: evento.target.value })}
            />
          </div>
          <div>
            <label htmlFor="modelo-intuito-texto" className="mb-1.5 block text-sm font-medium text-slate-300">
              Texto do intuito
            </label>
            <textarea
              id="modelo-intuito-texto"
              rows={4}
              maxLength={10000}
              className="campo-entrada"
              value={formulario.texto}
              onChange={(evento) => definirFormulario({ ...formulario, texto: evento.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="botao-secundario" onClick={() => definirFormulario(null)}>
              <X className="size-4" aria-hidden="true" />
              Cancelar
            </button>
            <button type="submit" className="botao-primario" disabled={salvando}>
              {salvando ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
              Salvar
            </button>
          </div>
        </form>
      )}

      {carregando && (
        <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-400">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Carregando modelos…
        </div>
      )}

      {!carregando && modelos.length === 0 && (
        <MensagemVazia titulo="Nenhum modelo de intuito" descricao="Crie modelos para reaproveitar textos de objetivo." />
      )}

      {!carregando && modelos.length > 0 && (
        <ul className="space-y-2">
          {modelos.map((modelo) => {
            const ocupado = chaveDeId(idOcupado) === chaveDeId(modelo.id) && idOcupado !== null;
            return (
              <li key={modelo.id} className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium wrap-anywhere text-slate-100">{modelo.nome}</p>
                  <p className="line-clamp-2 text-xs wrap-anywhere text-slate-500">{modelo.texto}</p>
                </div>
                <button type="button" className="botao-secundario" onClick={() => usar(modelo)} disabled={ocupado}>
                  <Wand2 className="size-4" aria-hidden="true" />
                  Usar
                </button>
                <button
                  type="button"
                  className="botao-perigo"
                  aria-label={`Editar ${modelo.nome}`}
                  onClick={() => definirFormulario({ id: modelo.id, nome: modelo.nome, texto: modelo.texto })}
                  disabled={ocupado}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="botao-perigo"
                  aria-label={`Excluir ${modelo.nome}`}
                  onClick={() => excluir(modelo)}
                  disabled={ocupado}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
