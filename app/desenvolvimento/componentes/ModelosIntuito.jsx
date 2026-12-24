'use client';

import { useEffect, useMemo, useState } from 'react';
import { LoaderCircle, Pencil, Plus, Search, Trash2, Wand2 } from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '@/app/componentes/Modal';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import {
  atualizarIntuitoModelo,
  criarIntuitoModelo,
  excluirIntuitoModelo,
  listarIntuitoModelos,
} from '../actions';
import { normalizarTexto } from '../constantes';
import { chaveDeId } from '../diretorioUtils';

const FORMULARIO_VAZIO = { id: null, nome: '', texto: '' };

// Modelos de intuito reutilizáveis. "Usar" preenche o campo de intuito da Produção.
export default function ModelosIntuito({ intuitoAtual, aoUsar }) {
  const [modelos, definirModelos] = useState([]);
  const [carregando, definirCarregando] = useState(true);
  const [formulario, definirFormulario] = useState(null);
  const [salvando, definirSalvando] = useState(false);
  const [idOcupado, definirIdOcupado] = useState(null);
  const [busca, definirBusca] = useState('');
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

  const filtrados = useMemo(() => {
    const termo = normalizarTexto(busca.trim());
    if (!termo) return modelos;
    return modelos.filter((modelo) => normalizarTexto(`${modelo.nome} ${modelo.texto}`).includes(termo));
  }, [modelos, busca]);

  async function salvarFormulario(evento) {
    evento.preventDefault();
    definirSalvando(true);
    const dados = { nome: formulario.nome, texto: formulario.texto };
    const resultado =
      formulario.id === null
        ? await executarAcao(criarIntuitoModelo, dados)
        : await executarAcao(atualizarIntuitoModelo, formulario.id, dados);
    definirSalvando(false);
    if (!resultado.sucesso) return;

    definirModelos((atuais) => {
      const semAnterior = atuais.filter(({ id }) => chaveDeId(id) !== chaveDeId(resultado.dados.id));
      return [...semAnterior, resultado.dados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    });
    const criado = formulario.id === null;
    definirFormulario(null);
    toast.success(criado ? 'Modelo criado.' : 'Modelo atualizado.');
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
    toast.success(`Modelo "${modelo.nome}" aplicado ao intuito.`);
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
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="busca-modelos" className="sr-only">
            Buscar modelos de intuito
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-texto-fraco" aria-hidden="true" />
          <input
            id="busca-modelos"
            type="search"
            className="campo-entrada campo-busca py-1.5 text-xs"
            placeholder="Buscar modelo…"
            value={busca}
            onChange={(evento) => definirBusca(evento.target.value)}
          />
        </div>
        <button type="button" className="botao-secundario shrink-0" onClick={() => definirFormulario(FORMULARIO_VAZIO)}>
          <Plus className="size-3.5" aria-hidden="true" />
          Novo
        </button>
      </div>

      {carregando && (
        <p className="flex items-center gap-2 py-4 text-xs text-texto-fraco">
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          Carregando modelos…
        </p>
      )}

      {!carregando && filtrados.length === 0 && (
        <p className="py-4 text-center text-xs text-texto-fraco">
          {modelos.length === 0 ? 'Nenhum modelo salvo ainda.' : 'Nenhum modelo corresponde à busca.'}
        </p>
      )}

      {!carregando && filtrados.length > 0 && (
        <ul className="max-h-72 space-y-1 overflow-y-auto pr-0.5">
          {filtrados.map((modelo) => {
            const ocupado = idOcupado !== null && chaveDeId(idOcupado) === chaveDeId(modelo.id);
            return (
              <li key={modelo.id} className="group rounded-md border border-borda p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium wrap-anywhere text-texto">{modelo.nome}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs wrap-anywhere text-texto-fraco">{modelo.texto}</p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label={`Editar ${modelo.nome}`}
                      onClick={() => definirFormulario({ id: modelo.id, nome: modelo.nome, texto: modelo.texto })}
                      disabled={ocupado}
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="botao-perigo"
                      aria-label={`Excluir ${modelo.nome}`}
                      onClick={() => excluir(modelo)}
                      disabled={ocupado}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <button type="button" className="botao-sutil mt-1.5 px-2 py-1 text-xs" onClick={() => usar(modelo)} disabled={ocupado}>
                  <Wand2 className="size-3.5" aria-hidden="true" />
                  Usar
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {formulario && (
        <Modal
          titulo={formulario.id === null ? 'Novo modelo de intuito' : 'Editar modelo de intuito'}
          tamanho="grande"
          aoFechar={() => definirFormulario(null)}
          rodape={
            <>
              <button type="button" className="botao-secundario" onClick={() => definirFormulario(null)}>
                Cancelar
              </button>
              <button type="submit" form="formulario-modelo-intuito" className="botao-primario" disabled={salvando}>
                {salvando && <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />}
                Salvar
              </button>
            </>
          }
        >
          <form id="formulario-modelo-intuito" onSubmit={salvarFormulario} noValidate className="space-y-3">
            <div>
              <label htmlFor="modelo-intuito-nome" className="rotulo-campo">
                Nome
              </label>
              <input
                id="modelo-intuito-nome"
                autoFocus
                maxLength={80}
                className="campo-entrada"
                placeholder="Ex.: Nova funcionalidade"
                value={formulario.nome}
                onChange={(evento) => definirFormulario({ ...formulario, nome: evento.target.value })}
              />
            </div>
            <div>
              <label htmlFor="modelo-intuito-texto" className="rotulo-campo">
                Texto do intuito
              </label>
              <textarea
                id="modelo-intuito-texto"
                rows={14}
                maxLength={10000}
                className="campo-entrada font-mono text-xs"
                value={formulario.texto}
                onChange={(evento) => definirFormulario({ ...formulario, texto: evento.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
