'use client';

import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import Modal from '@/app/componentes/Modal';
import { lerReais, paraCampo } from '../dinheiro';
import { useValores } from './Valores';

const VALOR_INVALIDO = { message: 'Escreva um valor como 1.500,00.' };

export default function FormularioMeta({ meta, contas, mesAtual, salvar, aoFechar }) {
  const { dinheiro } = useValores();
  const [campos, definirCampos] = useState({
    nome: meta?.nome ?? '',
    valor: meta ? paraCampo(meta.valor) : '',
    prazo: meta?.prazo ?? '',
    contaId: meta?.contaId ?? '',
    guardado: meta && !meta.contaId ? paraCampo(meta.guardado) : '',
  });
  const [erros, definirErros] = useState({});
  const [salvando, definirSalvando] = useState(false);
  const contaSumiu = campos.contaId && !contas.some(({ id }) => id === campos.contaId);

  const mudar = (campo) => (evento) => {
    const { value: valor } = evento.target;
    definirCampos((atuais) => ({ ...atuais, [campo]: valor }));
    definirErros((atuais) => ({ ...atuais, [campo]: undefined }));
  };

  async function enviar(evento) {
    evento.preventDefault();
    const valor = lerReais(campos.valor);
    const guardado = campos.contaId || !campos.guardado.trim() ? 0 : lerReais(campos.guardado);
    const encontrados = {
      ...(!campos.nome.trim() && { nome: { message: 'Dê um nome à meta.' } }),
      ...(!valor && { valor: VALOR_INVALIDO }),
      ...(!/^\d{4}-\d{2}$/.test(campos.prazo) && { prazo: { message: 'Escolha o mês do prazo.' } }),
      ...(guardado === null && { guardado: VALOR_INVALIDO }),
    };
    definirErros(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    definirSalvando(true);
    const salvou = await salvar({
      acao: 'salvarMeta',
      meta: { id: meta?.id ?? null, nome: campos.nome, valor, prazo: campos.prazo, guardado, contaId: campos.contaId || null },
    });
    definirSalvando(false);
    if (salvou) aoFechar();
  }

  return (
    <Modal
      titulo={meta ? 'Editar meta' : 'Nova meta'}
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="formulario-meta" className="botao-primario" disabled={salvando}>
            {salvando && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            Salvar
          </button>
        </>
      }
    >
      <form id="formulario-meta" onSubmit={enviar} noValidate className="space-y-4">
        <CampoFormulario rotulo="Nome" idCampo="meta-nome" erro={erros.nome}>
          <input id="meta-nome" autoFocus maxLength={80} className="campo-entrada" placeholder="Ex.: Reserva de emergência" aria-invalid={Boolean(erros.nome)} value={campos.nome} onChange={mudar('nome')} />
        </CampoFormulario>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoFormulario rotulo="Quanto juntar (R$)" idCampo="meta-valor" erro={erros.valor}>
            <input id="meta-valor" inputMode="decimal" className="campo-entrada" placeholder="10.000,00" aria-invalid={Boolean(erros.valor)} value={campos.valor} onChange={mudar('valor')} />
          </CampoFormulario>
          <CampoFormulario rotulo="Até quando" idCampo="meta-prazo" erro={erros.prazo}>
            <input id="meta-prazo" type="month" min={mesAtual} className="campo-entrada" placeholder="AAAA-MM" aria-invalid={Boolean(erros.prazo)} value={campos.prazo} onChange={mudar('prazo')} />
          </CampoFormulario>
        </div>
        <CampoFormulario rotulo="Onde está o que já guardei" idCampo="meta-conta">
          <select id="meta-conta" className="campo-entrada" value={campos.contaId} onChange={mudar('contaId')}>
            <option value="">Vou digitar o valor</option>
            {contas.map(({ id, nome, saldo }) => (
              <option key={id} value={id}>
                {nome} ({dinheiro(saldo)})
              </option>
            ))}
            {contaSumiu && <option value={campos.contaId}>Conta que não veio nesta leitura</option>}
          </select>
        </CampoFormulario>
        {!campos.contaId && (
          <CampoFormulario rotulo="Já guardado (R$)" idCampo="meta-guardado" erro={erros.guardado}>
            <input id="meta-guardado" inputMode="decimal" className="campo-entrada" placeholder="0,00" aria-invalid={Boolean(erros.guardado)} value={campos.guardado} onChange={mudar('guardado')} />
          </CampoFormulario>
        )}
      </form>
    </Modal>
  );
}
