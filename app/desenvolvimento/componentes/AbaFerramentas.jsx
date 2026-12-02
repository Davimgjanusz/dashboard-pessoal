'use client';

import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, ExternalLink, FilterX, LoaderCircle, Plus, Search, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import MensagemVazia from '@/app/componentes/MensagemVazia';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import { cadastrarFerramenta, excluirFerramenta } from '../actions';
import { AREAS_FERRAMENTA, CATEGORIAS_FERRAMENTA, normalizarTexto, obterRotulo } from '../constantes';
import { esquemaFerramenta } from '../esquemas';

const VALORES_INICIAIS = { nome: '', categoria: '', area: '', descricao: '', documentacao_url: '' };
const SEM_AREA = '__sem_area__';

function CartaoFerramenta({ ferramenta, aoExcluir, excluindo }) {
  return (
    <article className="painel cartao-interativo flex flex-col gap-2.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-medium wrap-anywhere text-texto">{ferramenta.nome}</h4>
          <span className="selo selo-destaque mt-1.5">
            {obterRotulo(CATEGORIAS_FERRAMENTA, ferramenta.categoria)}
          </span>
        </div>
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
        <p className="text-sm leading-relaxed wrap-anywhere text-texto-suave">{ferramenta.descricao}</p>
      )}
      {ferramenta.documentacao_url && (
        <a
          href={ferramenta.documentacao_url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex w-fit items-center gap-1.5 pt-1 text-sm font-medium text-destaque hover:underline"
        >
          <BookOpen className="size-3.5" aria-hidden="true" />
          Documentação
          <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      )}
    </article>
  );
}

export default function AbaFerramentas({ ferramentas, definirFerramentas }) {
  const [idEmExclusao, definirIdEmExclusao] = useState(null);
  const [busca, definirBusca] = useState('');
  const [areaFiltrada, definirAreaFiltrada] = useState('');
  const [categoriaFiltrada, definirCategoriaFiltrada] = useState('');
  const confirmar = useConfirmacao();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaFerramenta), defaultValues: VALORES_INICIAIS });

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
    const confirmou = await confirmar({
      titulo: 'Excluir ferramenta?',
      mensagem: `A ferramenta "${ferramenta.nome}" será removida do catálogo. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    definirIdEmExclusao(ferramenta.id);
    const resultado = await executarAcao(excluirFerramenta, ferramenta.id);
    definirIdEmExclusao(null);
    if (!resultado.sucesso) return;

    definirFerramentas((atuais) => atuais.filter(({ id }) => id !== ferramenta.id));
    toast.success('Ferramenta excluída.');
  }

  // A busca olha nome, descrição e área, sem diferenciar acento nem maiúscula.
  const filtradas = useMemo(() => {
    const termo = normalizarTexto(busca.trim());
    return ferramentas.filter((ferramenta) => {
      const semArea = !AREAS_FERRAMENTA.some((area) => area.valor === ferramenta.area);
      if (areaFiltrada === SEM_AREA && !semArea) return false;
      if (areaFiltrada && areaFiltrada !== SEM_AREA && ferramenta.area !== areaFiltrada) return false;
      if (categoriaFiltrada && ferramenta.categoria !== categoriaFiltrada) return false;
      if (!termo) return true;

      const alvo = normalizarTexto(
        `${ferramenta.nome} ${ferramenta.descricao ?? ''} ${ferramenta.area ?? ''}`,
      );
      return alvo.includes(termo);
    });
  }, [ferramentas, busca, areaFiltrada, categoriaFiltrada]);

  const semFiltroDeArea = useMemo(() => {
    const termo = normalizarTexto(busca.trim());
    return ferramentas.filter((ferramenta) => {
      if (categoriaFiltrada && ferramenta.categoria !== categoriaFiltrada) return false;
      if (!termo) return true;
      const alvo = normalizarTexto(`${ferramenta.nome} ${ferramenta.descricao ?? ''} ${ferramenta.area ?? ''}`);
      return alvo.includes(termo);
    });
  }, [ferramentas, busca, categoriaFiltrada]);

  const grupos = [
    ...AREAS_FERRAMENTA.map(({ valor, rotulo }) => ({
      chave: valor,
      rotulo,
      itens: filtradas.filter((f) => f.area === valor),
    })),
    {
      chave: SEM_AREA,
      rotulo: 'Sem área',
      itens: filtradas.filter((f) => !AREAS_FERRAMENTA.some((a) => a.valor === f.area)),
    },
  ].filter((grupo) => grupo.itens.length > 0);

  const filtroAtivo = busca.trim() !== '' || areaFiltrada !== '' || categoriaFiltrada !== '';

  function limparFiltros() {
    definirBusca('');
    definirAreaFiltrada('');
    definirCategoriaFiltrada('');
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
      <form onSubmit={handleSubmit(aoCadastrar)} noValidate className="cartao space-y-4 p-6 xl:sticky xl:top-6">
        <h2 className="titulo-secao">Nova ferramenta</h2>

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
          <select id="ferramenta-categoria" className="campo-entrada" aria-invalid={Boolean(errors.categoria)} {...register('categoria')}>
            <option value="">Selecione…</option>
            {CATEGORIAS_FERRAMENTA.map(({ valor, rotulo }) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </CampoFormulario>

        <CampoFormulario rotulo="Área (opcional)" idCampo="ferramenta-area" erro={errors.area}>
          <select id="ferramenta-area" className="campo-entrada" aria-invalid={Boolean(errors.area)} {...register('area')}>
            <option value="">Sem área</option>
            {AREAS_FERRAMENTA.map(({ valor, rotulo }) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </CampoFormulario>

        <CampoFormulario rotulo="Descrição (opcional)" idCampo="ferramenta-descricao" erro={errors.descricao}>
          <textarea id="ferramenta-descricao" rows={3} className="campo-entrada" aria-invalid={Boolean(errors.descricao)} {...register('descricao')} />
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
          {isSubmitting ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
          Cadastrar
        </button>
      </form>

      <div className="min-w-0 space-y-5">
        <section className="cartao space-y-3 p-4" aria-label="Busca no catálogo">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="busca-ferramentas" className="sr-only">
                Buscar ferramentas
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-texto-fraco" aria-hidden="true" />
              <input
                id="busca-ferramentas"
                type="search"
                className="campo-entrada campo-busca"
                placeholder="Buscar por nome, descrição ou área…"
                value={busca}
                onChange={(evento) => definirBusca(evento.target.value)}
              />
            </div>

            <label htmlFor="filtro-categoria" className="sr-only">
              Filtrar por categoria
            </label>
            <select
              id="filtro-categoria"
              className="campo-entrada sm:w-52"
              value={categoriaFiltrada}
              onChange={(evento) => definirCategoriaFiltrada(evento.target.value)}
            >
              <option value="">Todas as categorias</option>
              {CATEGORIAS_FERRAMENTA.map(({ valor, rotulo }) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por área">
            <button
              type="button"
              aria-pressed={areaFiltrada === ''}
              onClick={() => definirAreaFiltrada('')}
              className={`chip ${areaFiltrada === '' ? 'chip-ativo' : ''}`}
            >
              Todas as áreas
            </button>
            {AREAS_FERRAMENTA.map(({ valor, rotulo }) => {
              const quantidade = semFiltroDeArea.filter((f) => f.area === valor).length;
              if (quantidade === 0 && areaFiltrada !== valor) return null;
              return (
                <button
                  key={valor}
                  type="button"
                  aria-pressed={areaFiltrada === valor}
                  onClick={() => definirAreaFiltrada(valor)}
                  className={`chip ${areaFiltrada === valor ? 'chip-ativo' : ''}`}
                >
                  {rotulo}
                  <span className="selo">{quantidade}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="texto-apoio" aria-live="polite">
              {filtradas.length} de {ferramentas.length} ferramenta(s)
            </p>
            {filtroAtivo && (
              <button type="button" className="botao-sutil px-2.5 py-1 text-xs" onClick={limparFiltros}>
                <FilterX className="size-3.5" aria-hidden="true" />
                Limpar filtros
              </button>
            )}
          </div>
        </section>

        {ferramentas.length === 0 && (
          <MensagemVazia
            titulo="Nenhuma ferramenta cadastrada"
            descricao="Use o formulário ao lado para adicionar a primeira tecnologia ao catálogo."
          />
        )}

        {ferramentas.length > 0 && filtradas.length === 0 && (
          <MensagemVazia titulo="Nada encontrado" descricao="Nenhuma ferramenta corresponde à busca e aos filtros atuais." />
        )}

        {grupos.map((grupo) => (
          <section key={grupo.chave} aria-labelledby={`area-${grupo.chave}`} className="cartao p-5">
            <h3 id={`area-${grupo.chave}`} className="titulo-secao">
              {grupo.rotulo}
              <span className="selo">{grupo.itens.length}</span>
            </h3>
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {grupo.itens.map((ferramenta) => (
                <CartaoFerramenta
                  key={ferramenta.id}
                  ferramenta={ferramenta}
                  aoExcluir={aoExcluir}
                  excluindo={idEmExclusao === ferramenta.id}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
