'use client';

import { useState } from 'react';
import { LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '@/app/componentes/Modal';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import { atualizarProjeto, cadastrarProjeto, excluirProjeto } from '../actions';
import { STATUS_PROJETO, obterRotulo } from '../constantes';
import { chaveDeId } from '../diretorioUtils';
import FormularioProjeto from './FormularioProjeto';

const ID_FORMULARIO = 'formulario-projeto';

// Barra compacta: escolher o projeto e administrar a lista. O formulário abre
// em janela, para não empurrar o restante do conteúdo para baixo.
export default function GerenciadorProjetos({ projetos, definirProjetos, projetoSelecionadoId, aoSelecionar, erro }) {
  const [modo, definirModo] = useState(null); // null | 'criar' | 'editar'
  const [enviando, definirEnviando] = useState(false);
  const confirmar = useConfirmacao();

  const projetoSelecionado =
    projetos.find((projeto) => chaveDeId(projeto.id) === chaveDeId(projetoSelecionadoId)) ?? null;

  async function salvar(dados) {
    const resultado =
      modo === 'criar'
        ? await executarAcao(cadastrarProjeto, dados)
        : await executarAcao(atualizarProjeto, projetoSelecionado.id, dados);
    if (!resultado.sucesso) return;

    definirProjetos((atuais) => {
      const semAnterior = atuais.filter((p) => chaveDeId(p.id) !== chaveDeId(resultado.dados.id));
      return modo === 'criar' ? [resultado.dados, ...semAnterior] : atuais.map((p) => (chaveDeId(p.id) === chaveDeId(resultado.dados.id) ? resultado.dados : p));
    });
    if (modo === 'criar') aoSelecionar(resultado.dados.id);
    definirModo(null);
    toast.success(modo === 'criar' ? 'Projeto criado.' : 'Projeto atualizado.');
  }

  async function excluir() {
    const confirmou = await confirmar({
      titulo: 'Excluir projeto?',
      mensagem: `O projeto "${projetoSelecionado.nome}" será excluído, junto com as specs geradas para ele. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    const resultado = await executarAcao(excluirProjeto, projetoSelecionado.id);
    if (!resultado.sucesso) return;

    definirProjetos((atuais) => atuais.filter((p) => chaveDeId(p.id) !== chaveDeId(projetoSelecionado.id)));
    aoSelecionar('');
    toast.success('Projeto excluído.');
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <label htmlFor="seletor-projeto" className="rotulo-campo">
            Projeto
          </label>
          <select
            id="seletor-projeto"
            className="campo-entrada"
            value={chaveDeId(projetoSelecionadoId)}
            aria-invalid={Boolean(erro)}
            onChange={(evento) => aoSelecionar(evento.target.value)}
          >
            <option value="">
              {projetos.length === 0 ? 'Nenhum projeto cadastrado' : 'Selecione um projeto…'}
            </option>
            {projetos.map((projeto) => (
              <option key={projeto.id} value={chaveDeId(projeto.id)}>
                {projeto.nome} — {obterRotulo(STATUS_PROJETO, projeto.status)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 pb-0.5">
          <button type="button" className="botao-secundario" onClick={() => definirModo('criar')}>
            <Plus className="size-3.5" aria-hidden="true" />
            Novo
          </button>
          {projetoSelecionado && (
            <>
              <button type="button" className="botao-icone" aria-label={`Editar ${projetoSelecionado.nome}`} onClick={() => definirModo('editar')}>
                <Pencil className="size-4" aria-hidden="true" />
              </button>
              <button type="button" className="botao-perigo" aria-label={`Excluir ${projetoSelecionado.nome}`} onClick={excluir}>
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {projetoSelecionado?.descricao && (
          <p className="w-full text-sm text-texto-fraco">{projetoSelecionado.descricao}</p>
        )}
        {erro && (
          <p role="alert" className="w-full text-xs text-perigo">
            {erro}
          </p>
        )}
      </div>

      {modo && (
        <Modal
          titulo={modo === 'criar' ? 'Novo projeto' : 'Editar projeto'}
          aoFechar={() => definirModo(null)}
          rodape={
            <>
              <button type="button" className="botao-secundario" onClick={() => definirModo(null)}>
                Cancelar
              </button>
              <button type="submit" form={ID_FORMULARIO} className="botao-primario" disabled={enviando}>
                {enviando && <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />}
                Salvar
              </button>
            </>
          }
        >
          <FormularioProjeto
            key={modo === 'editar' ? projetoSelecionado.id : 'novo'}
            idFormulario={ID_FORMULARIO}
            projeto={modo === 'editar' ? projetoSelecionado : null}
            aoSalvar={salvar}
            aoMudarEnvio={definirEnviando}
          />
        </Modal>
      )}
    </>
  );
}
