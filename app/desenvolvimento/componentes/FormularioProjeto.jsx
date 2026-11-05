'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { STATUS_PROJETO } from '../constantes';
import { esquemaProjeto } from '../esquemas';
import CampoFormulario from './CampoFormulario';

// Serve tanto para criar quanto para editar um projeto.
export default function FormularioProjeto({ projeto, aoSalvar, aoCancelar }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaProjeto),
    defaultValues: {
      nome: projeto?.nome ?? '',
      descricao: projeto?.descricao ?? '',
      status: projeto?.status ?? STATUS_PROJETO[0].valor,
    },
  });

  return (
    <form onSubmit={handleSubmit(aoSalvar)} noValidate className="space-y-4">
      <CampoFormulario rotulo="Nome" idCampo="projeto-nome" erro={errors.nome}>
        <input
          id="projeto-nome"
          className="campo-entrada"
          aria-invalid={Boolean(errors.nome)}
          {...register('nome')}
        />
      </CampoFormulario>

      <CampoFormulario rotulo="Descrição (opcional)" idCampo="projeto-descricao" erro={errors.descricao}>
        <textarea
          id="projeto-descricao"
          rows={3}
          className="campo-entrada"
          aria-invalid={Boolean(errors.descricao)}
          {...register('descricao')}
        />
      </CampoFormulario>

      <CampoFormulario rotulo="Status" idCampo="projeto-status" erro={errors.status}>
        <select
          id="projeto-status"
          className="campo-entrada"
          aria-invalid={Boolean(errors.status)}
          {...register('status')}
        >
          {/* Mantém visível um status antigo que não esteja mais na lista. */}
          {projeto?.status && !STATUS_PROJETO.some(({ valor }) => valor === projeto.status) && (
            <option value={projeto.status}>{projeto.status}</option>
          )}
          {STATUS_PROJETO.map(({ valor, rotulo }) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </select>
      </CampoFormulario>

      <div className="flex justify-end gap-2">
        <button type="button" className="botao-secundario" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="submit" className="botao-primario" disabled={isSubmitting}>
          {isSubmitting && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          Salvar
        </button>
      </div>
    </form>
  );
}
