'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ExternalLink, LoaderCircle, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { cadastrarFerramenta, excluirFerramenta } from '../actions';
import { CATEGORIAS_FERRAMENTA } from '../constantes';
import { esquemaFerramenta } from '../esquemas';
import { executarAcao } from '../executarAcao';
import CampoFormulario from './CampoFormulario';
import MensagemVazia from './MensagemVazia';

const VALORES_INICIAIS = {
  nome: '',
  categoria: '',
  descricao: '',
  documentacao_url: '',
};

function CartaoFerramenta({ ferramenta, aoExcluir, excluindo }) {
  return (
    <article className="cartao flex flex-col gap-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-medium wrap-anywhere text-slate-100">{ferramenta.nome}</h4>
        <button
          type="button"
          className="botao-perigo -mt-1 -mr-1 shrink-0"
          aria-label={`Excluir ${ferramenta.nome}`}
          disabled={excluindo}
          onClick={() => aoExcluir(ferramenta)}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
      {ferramenta.descricao && (
        <p className="text-sm wrap-anywhere text-slate-400">{ferramenta.descricao}</p>
      )}
      {ferramenta.documentacao_url && (
        <a
          href={ferramenta.documentacao_url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex items-center gap-1 pt-1 text-sm text-indigo-400 hover:underline"
        >
          Documentação
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      )}
    </article>
  );
}

export default function AbaFerramentas({ ferramentas, definirFerramentas }) {
  const [idEmExclusao, definirIdEmExclusao] = useState(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaFerramenta),
    defaultValues: VALORES_INICIAIS,
  });

  async function aoCadastrar(dados) {
    const resultado = await executarAcao(cadastrarFerramenta, dados);
    if (!resultado.sucesso) return;

    definirFerramentas((atuais) =>
      [...atuais, resultado.dados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    );
    reset(VALORES_INICIAIS);
    toast.success('Ferramenta cadastrada com sucesso!');
  }

  async function aoExcluir(ferramenta) {
    const confirmou = window.confirm(
      `Excluir "${ferramenta.nome}"? Ela também será removida dos projetos que a utilizam.`,
    );
    if (!confirmou) return;

    definirIdEmExclusao(ferramenta.id);
    const resultado = await executarAcao(excluirFerramenta, ferramenta.id);
    definirIdEmExclusao(null);
    if (!resultado.sucesso) return;

    definirFerramentas((atuais) => atuais.filter(({ id }) => id !== ferramenta.id));
    toast.success('Ferramenta excluída.');
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
      <form onSubmit={handleSubmit(aoCadastrar)} noValidate className="cartao space-y-4 p-5 lg:sticky lg:top-6">
        <h2 className="text-base font-semibold text-slate-100">Nova ferramenta</h2>

        <CampoFormulario rotulo="Nome" idCampo="ferramenta-nome" erro={errors.nome}>
          <input
            id="ferramenta-nome"
            className="campo-entrada"
            placeholder="Ex.: PostgreSQL"
            aria-invalid={Boolean(errors.nome)}
            {...register('nome')}
          />
        </CampoFormulario>

        <CampoFormulario rotulo="Categoria" idCampo="ferramenta-categoria" erro={errors.categoria}>
          <select
            id="ferramenta-categoria"
            className="campo-entrada"
            aria-invalid={Boolean(errors.categoria)}
            {...register('categoria')}
          >
            <option value="">Selecione…</option>
            {CATEGORIAS_FERRAMENTA.map(({ valor, rotulo }) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </CampoFormulario>

        <CampoFormulario rotulo="Descrição (opcional)" idCampo="ferramenta-descricao" erro={errors.descricao}>
          <textarea
            id="ferramenta-descricao"
            rows={3}
            className="campo-entrada"
            aria-invalid={Boolean(errors.descricao)}
            {...register('descricao')}
          />
        </CampoFormulario>

        <CampoFormulario rotulo="URL da documentação (opcional)" idCampo="ferramenta-url" erro={errors.documentacao_url}>
          <input
            id="ferramenta-url"
            type="url"
            className="campo-entrada"
            placeholder="https://"
            aria-invalid={Boolean(errors.documentacao_url)}
            {...register('documentacao_url')}
          />
        </CampoFormulario>

        <button type="submit" className="botao-primario w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="size-4" aria-hidden="true" />
          )}
          Cadastrar
        </button>
      </form>

      <div className="space-y-8">
        {ferramentas.length === 0 && (
          <MensagemVazia
            titulo="Nenhuma ferramenta cadastrada"
            descricao="Use o formulário para adicionar a primeira tecnologia ao catálogo."
          />
        )}

        {CATEGORIAS_FERRAMENTA.map(({ valor, rotulo }) => {
          const ferramentasDaCategoria = ferramentas.filter(({ categoria }) => categoria === valor);
          if (ferramentasDaCategoria.length === 0) return null;

          return (
            <section key={valor}>
              <h3 className="mb-3 text-sm font-semibold text-slate-400">
                {rotulo} ({ferramentasDaCategoria.length})
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {ferramentasDaCategoria.map((ferramenta) => (
                  <CartaoFerramenta
                    key={ferramenta.id}
                    ferramenta={ferramenta}
                    aoExcluir={aoExcluir}
                    excluindo={idEmExclusao === ferramenta.id}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
