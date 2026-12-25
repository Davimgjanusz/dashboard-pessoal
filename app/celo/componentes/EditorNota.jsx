'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import Modal from '@/app/componentes/Modal';
import { AREAS, obterArea } from '../constantes';
import { esquemaNota } from '../esquemas';
import { idsLigados } from '../grafo';

const ID_FORMULARIO = 'formulario-nota';

// Cria ou edita uma nota do segundo cérebro. Sem "nota", é uma nova.
export default function EditorNota({ nota, notas, ligacoes, aoFechar, aoSalvar, aoExcluir }) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaNota),
    defaultValues: {
      area: nota?.area ?? AREAS[0].valor,
      titulo: nota?.titulo ?? '',
      conteudo: nota?.conteudo ?? '',
      ligacoes: nota ? idsLigados(ligacoes, nota.id) : [],
    },
  });
  const [area, idsMarcados] = useWatch({ control, name: ['area', 'ligacoes'] });
  const outrasNotas = notas.filter(({ id }) => id !== nota?.id);

  function alternarLigacao(id) {
    setValue(
      'ligacoes',
      idsMarcados.includes(id) ? idsMarcados.filter((marcado) => marcado !== id) : [...idsMarcados, id],
    );
  }

  return (
    <Modal
      titulo={nota ? 'Editar nota' : 'Nova nota'}
      tamanho="grande"
      aoFechar={aoFechar}
      rodape={
        <>
          {nota && (
            <button type="button" className="botao-sutil mr-auto" disabled={isSubmitting} onClick={() => aoExcluir(nota)}>
              <Trash2 className="size-4" aria-hidden="true" />
              Excluir
            </button>
          )}
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form={ID_FORMULARIO} className="botao-primario" disabled={isSubmitting}>
            {isSubmitting ? 'Salvando…' : 'Salvar'}
          </button>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={handleSubmit(aoSalvar)} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <CampoFormulario rotulo="Título" idCampo="nota-titulo" erro={errors.titulo}>
            <input
              id="nota-titulo"
              autoFocus
              autoComplete="off"
              className="campo-entrada"
              aria-invalid={Boolean(errors.titulo)}
              {...register('titulo')}
            />
          </CampoFormulario>

          <CampoFormulario rotulo="Área" idCampo="nota-area" erro={errors.area}>
            <select id="nota-area" className="campo-entrada" aria-invalid={Boolean(errors.area)} {...register('area')}>
              {AREAS.map(({ valor, rotulo }) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </select>
          </CampoFormulario>
        </div>

        <CampoFormulario rotulo="Conteúdo" idCampo="nota-conteudo" erro={errors.conteudo}>
          <textarea
            id="nota-conteudo"
            rows={6}
            className="campo-entrada"
            placeholder={`Por exemplo: ${obterArea(area).assunto}.`}
            aria-invalid={Boolean(errors.conteudo)}
            {...register('conteudo')}
          />
        </CampoFormulario>

        {outrasNotas.length > 0 && (
          <fieldset>
            <legend className="rotulo-campo">Ligada a</legend>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {outrasNotas.map((outra) => {
                const marcada = idsMarcados.includes(outra.id);
                return (
                  <button
                    key={outra.id}
                    type="button"
                    aria-pressed={marcada}
                    className={`chip ${marcada ? 'chip-ativo' : ''}`}
                    onClick={() => alternarLigacao(outra.id)}
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: obterArea(outra.area).cor }}
                      aria-hidden="true"
                    />
                    {outra.titulo}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
      </form>
    </Modal>
  );
}
