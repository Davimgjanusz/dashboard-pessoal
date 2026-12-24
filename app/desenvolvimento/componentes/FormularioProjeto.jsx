'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import { STATUS_PROJETO } from '../constantes';
import { esquemaProjeto } from '../esquemas';

// Campos do projeto. Os botões ficam fora, no rodapé da janela que o contém:
// por isso o formulário recebe um id e o botão de salvar aponta para ele.
export default function FormularioProjeto({ idFormulario, projeto, aoSalvar, aoMudarEnvio }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(esquemaProjeto),
    defaultValues: {
      nome: projeto?.nome ?? '',
      descricao: projeto?.descricao ?? '',
      status: projeto?.status ?? STATUS_PROJETO[0].valor,
    },
  });

  async function enviar(dados) {
    aoMudarEnvio?.(true);
    try {
      await aoSalvar(dados);
    } finally {
      aoMudarEnvio?.(false);
    }
  }

  return (
    <form id={idFormulario} onSubmit={handleSubmit(enviar)} noValidate className="space-y-4">
      <CampoFormulario rotulo="Nome" idCampo="projeto-nome" erro={errors.nome}>
        <input id="projeto-nome" autoFocus className="campo-entrada" aria-invalid={Boolean(errors.nome)} {...register('nome')} />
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
        <select id="projeto-status" className="campo-entrada" aria-invalid={Boolean(errors.status)} {...register('status')}>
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
    </form>
  );
}
