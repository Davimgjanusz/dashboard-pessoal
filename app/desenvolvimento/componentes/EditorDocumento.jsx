'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle, Save, Trash2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { esquemaConteudoDocumento } from '../esquemas';
import CampoFormulario from './CampoFormulario';
import MensagemVazia from './MensagemVazia';
import VisualizadorMarkdown from './VisualizadorMarkdown';

const MODOS = [
  { valor: 'editar', rotulo: 'Editar' },
  { valor: 'visualizar', rotulo: 'Visualizar' },
];

export default function EditorDocumento({
  documento,
  aoSalvar,
  aoExcluir,
  aoAlterarRascunho,
}) {
  const [modo, definirModo] = useState('editar');
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(esquemaConteudoDocumento),
    defaultValues: {
      titulo: documento?.titulo ?? '',
      conteudo: documento?.conteudo ?? '',
    },
  });
  const conteudo = useWatch({ control, name: 'conteudo' });

  // Informa à aba se existe um rascunho, para que ela confirme antes de descartá-lo.
  useEffect(() => {
    aoAlterarRascunho(isDirty);
    return () => aoAlterarRascunho(false);
  }, [isDirty, aoAlterarRascunho]);

  // Avisa também ao fechar ou recarregar a página com alterações não salvas.
  useEffect(() => {
    if (!isDirty) return undefined;

    function avisarSaida(evento) {
      evento.preventDefault();
    }
    window.addEventListener('beforeunload', avisarSaida);
    return () => window.removeEventListener('beforeunload', avisarSaida);
  }, [isDirty]);

  async function aoEnviar(dados) {
    const salvou = await aoSalvar(dados);
    if (salvou) reset(dados);
  }

  return (
    <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex min-w-0 flex-col gap-4">
      <CampoFormulario rotulo="Título" idCampo="documento-titulo" erro={errors.titulo}>
        <input
          id="documento-titulo"
          className="campo-entrada"
          aria-invalid={Boolean(errors.titulo)}
          {...register('titulo')}
        />
      </CampoFormulario>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="documento-conteudo" className="text-sm font-medium text-slate-300">
            Conteúdo em Markdown
          </label>
          <div className="flex rounded-lg border border-slate-700 p-0.5">
            {MODOS.map(({ valor, rotulo }) => (
              <button
                key={valor}
                type="button"
                aria-pressed={modo === valor}
                onClick={() => definirModo(valor)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  modo === valor
                    ? 'bg-slate-700 text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>

        {/* O campo só é ocultado para continuar registrado no formulário. */}
        <textarea
          id="documento-conteudo"
          rows={18}
          hidden={modo !== 'editar'}
          className="campo-entrada font-mono"
          placeholder="# Escreva aqui…"
          {...register('conteudo')}
        />

        {modo === 'visualizar' &&
          (conteudo.trim() ? (
            <div className="min-h-96 rounded-lg border border-slate-700 bg-slate-950 p-4">
              <VisualizadorMarkdown conteudo={conteudo} />
            </div>
          ) : (
            <MensagemVazia titulo="Nada para visualizar" descricao="Este documento ainda está vazio." />
          ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        {documento ? (
          <button
            type="button"
            className="botao-perigo"
            aria-label={`Excluir ${documento.titulo}`}
            onClick={aoExcluir}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className="botao-primario" disabled={isSubmitting}>
          {isSubmitting ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          Salvar
        </button>
      </div>
    </form>
  );
}
