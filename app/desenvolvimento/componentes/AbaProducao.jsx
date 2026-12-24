'use client';

import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy, Download, LoaderCircle, Sparkles } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'react-toastify';
import { gerarSpecAction } from '@/app/actions/gerar-spec';
import { CATEGORIAS_FERRAMENTA } from '../constantes';
import { esquemaGeracaoSpec } from '../esquemas';
import CampoFormulario from './CampoFormulario';
import MensagemVazia from './MensagemVazia';
import VisualizadorMarkdown from './VisualizadorMarkdown';

function gerarNomeArquivo(titulo) {
  const tituloNormalizado = titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return tituloNormalizado ? `spec-${tituloNormalizado}.md` : 'spec.md';
}

function SeletorFerramentas({ ferramentas, selecionadas, aoAlterar }) {
  function alternar(idTexto) {
    aoAlterar(
      selecionadas.includes(idTexto)
        ? selecionadas.filter((id) => id !== idTexto)
        : [...selecionadas, idTexto],
    );
  }

  return (
    <div className="space-y-5">
      {CATEGORIAS_FERRAMENTA.map(({ valor, rotulo }) => {
        const ferramentasDaCategoria = ferramentas.filter(({ categoria }) => categoria === valor);
        if (ferramentasDaCategoria.length === 0) return null;

        return (
          <fieldset key={valor}>
            <legend className="mb-2 text-xs font-semibold text-slate-400">{rotulo}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {ferramentasDaCategoria.map((ferramenta) => {
                const idTexto = String(ferramenta.id);
                return (
                  <label
                    key={idTexto}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-950 p-3 transition-colors hover:border-slate-600 has-checked:border-indigo-500 has-checked:bg-indigo-500/10"
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 shrink-0 accent-indigo-500"
                      checked={selecionadas.includes(idTexto)}
                      onChange={() => alternar(idTexto)}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium wrap-anywhere text-slate-100">
                        {ferramenta.nome}
                      </span>
                      {ferramenta.descricao && (
                        <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">
                          {ferramenta.descricao}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

function ResultadoSpec({ titulo, conteudo }) {
  const [copiou, definirCopiou] = useState(false);
  const temporizadorCopia = useRef(null);

  useEffect(() => () => clearTimeout(temporizadorCopia.current), []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(conteudo);
      definirCopiou(true);
      clearTimeout(temporizadorCopia.current);
      temporizadorCopia.current = setTimeout(() => definirCopiou(false), 2000);
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
  }

  function baixar() {
    const arquivo = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' });
    const endereco = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = endereco;
    link.download = gerarNomeArquivo(titulo);
    link.click();
    URL.revokeObjectURL(endereco);
  }

  return (
    <section className="cartao p-5" aria-label="Spec gerada">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <h2 className="min-w-0 text-base font-semibold wrap-anywhere text-slate-100">{titulo}</h2>
        <div className="flex gap-2">
          <button type="button" className="botao-secundario" onClick={copiar}>
            {copiou ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {copiou ? 'Copiado' : 'Copiar'}
          </button>
          <button type="button" className="botao-secundario" onClick={baixar}>
            <Download className="size-4" aria-hidden="true" />
            Baixar Arquivo .md
          </button>
        </div>
      </div>
      <VisualizadorMarkdown conteudo={conteudo} />
    </section>
  );
}

export default function AbaProducao({ projetos, ferramentas }) {
  const [specGerada, definirSpecGerada] = useState(null);
  const referenciaResultado = useRef(null);
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaGeracaoSpec),
    defaultValues: {
      projeto_id: '',
      titulo_spec: '',
      ferramenta_ids: [],
      intuito: '',
    },
  });
  const quantidadeSelecionada = useWatch({ control, name: 'ferramenta_ids' }).length;

  // Remove da seleção o que tiver sido excluído nas outras abas.
  useEffect(() => {
    const idsExistentes = ferramentas.map(({ id }) => String(id));
    const selecionadas = getValues('ferramenta_ids');
    const selecionadasValidas = selecionadas.filter((id) => idsExistentes.includes(id));
    if (selecionadasValidas.length !== selecionadas.length) {
      setValue('ferramenta_ids', selecionadasValidas);
    }
  }, [ferramentas, getValues, setValue]);

  useEffect(() => {
    const projetoId = getValues('projeto_id');
    if (projetoId && !projetos.some(({ id }) => String(id) === projetoId)) {
      setValue('projeto_id', '');
    }
  }, [projetos, getValues, setValue]);

  // Leva a pessoa até o resultado, que aparece abaixo do formulário.
  useEffect(() => {
    if (specGerada) referenciaResultado.current?.scrollIntoView({ behavior: 'smooth' });
  }, [specGerada]);

  async function aoGerar(dados) {
    try {
      const resultado = await gerarSpecAction(dados);
      if (!resultado.sucesso) {
        toast.error(resultado.erro || 'Erro ao gerar a spec.');
        return;
      }

      definirSpecGerada({ titulo: dados.titulo_spec, conteudo: resultado.specGerado });
      toast.success('Spec gerada com sucesso!');
    } catch (erro) {
      console.error('Erro ao gerar spec:', erro);
      toast.error('Não foi possível gerar a spec. Verifique o console para mais detalhes.');
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(aoGerar)} noValidate className="grid items-start gap-6 lg:grid-cols-2">
        <div className="cartao space-y-4 p-5">
          <h2 className="text-base font-semibold text-slate-100">Nova spec</h2>

          <CampoFormulario rotulo="Projeto" idCampo="spec-projeto" erro={errors.projeto_id}>
            <select
              id="spec-projeto"
              className="campo-entrada"
              aria-invalid={Boolean(errors.projeto_id)}
              {...register('projeto_id')}
            >
              <option value="">Selecione…</option>
              {projetos.map((projeto) => (
                <option key={projeto.id} value={String(projeto.id)}>
                  {projeto.nome}
                </option>
              ))}
            </select>
          </CampoFormulario>

          <CampoFormulario rotulo="Título da spec" idCampo="spec-titulo" erro={errors.titulo_spec}>
            <input
              id="spec-titulo"
              className="campo-entrada"
              placeholder="Ex.: Autenticação com e-mail e senha"
              aria-invalid={Boolean(errors.titulo_spec)}
              {...register('titulo_spec')}
            />
          </CampoFormulario>

          <CampoFormulario rotulo="Intuito / objetivo" idCampo="spec-intuito" erro={errors.intuito}>
            <textarea
              id="spec-intuito"
              rows={8}
              className="campo-entrada"
              placeholder="Descreva o que você quer construir e o resultado esperado."
              aria-invalid={Boolean(errors.intuito)}
              {...register('intuito')}
            />
          </CampoFormulario>

          <button type="submit" className="botao-primario w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="size-4" aria-hidden="true" />
            )}
            {isSubmitting ? 'Gerando a spec…' : 'Gerar Spec'}
          </button>
        </div>

        <div className="cartao p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">Ferramentas</h2>
            <span className="text-xs text-slate-400">
              {quantidadeSelecionada} selecionada{quantidadeSelecionada === 1 ? '' : 's'}
            </span>
          </div>

          {ferramentas.length === 0 ? (
            <MensagemVazia
              titulo="O catálogo está vazio"
              descricao="Cadastre tecnologias na aba Ferramentas para usá-las aqui."
            />
          ) : (
            <Controller
              control={control}
              name="ferramenta_ids"
              render={({ field }) => (
                <SeletorFerramentas
                  ferramentas={ferramentas}
                  selecionadas={field.value}
                  aoAlterar={field.onChange}
                />
              )}
            />
          )}

          {errors.ferramenta_ids && (
            <p role="alert" className="mt-3 text-xs text-red-400">
              {errors.ferramenta_ids.message}
            </p>
          )}
        </div>
      </form>

      {specGerada && (
        <div ref={referenciaResultado} className="scroll-mt-6">
          <ResultadoSpec titulo={specGerada.titulo} conteudo={specGerada.conteudo} />
        </div>
      )}
    </div>
  );
}
