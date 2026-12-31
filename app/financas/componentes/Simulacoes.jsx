'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import { lerReais } from '../dinheiro';
import { nomeDoMes } from '../meses';
import { Cartao, Vazio } from './Blocos';
import { useValores } from './Valores';

const PARCELAS_NO_MAXIMO = 60;
const TIPOS = {
  compra: { rotulo: 'Compra', valor: 'Valor total (R$)', mes: 'Mês da compra ou da primeira parcela' },
  gasto: { rotulo: 'Novo gasto todo mês', valor: 'Valor por mês (R$)', mes: 'A partir de' },
  corte: { rotulo: 'Corte de gasto todo mês', valor: 'Economia por mês (R$)', mes: 'A partir de' },
  rendaMensal: { rotulo: 'Renda extra todo mês', valor: 'Valor por mês (R$)', mes: 'A partir de' },
  rendaUnica: { rotulo: 'Renda extra uma vez', valor: 'Valor (R$)', mes: 'Mês em que entra' },
};

function descrever({ tipo, mes, parcelas }) {
  if (tipo === 'compra') return parcelas > 1 ? `em ${parcelas} parcelas, desde ${nomeDoMes(mes)}` : `à vista, em ${nomeDoMes(mes)}`;
  return tipo === 'rendaUnica' ? `em ${nomeDoMes(mes)}` : `a partir de ${nomeDoMes(mes)}`;
}

function Formulario({ mesAtual, aoAdicionar }) {
  const [campos, definirCampos] = useState({ tipo: 'compra', valor: '', mes: mesAtual, parcelas: '1' });
  const [erros, definirErros] = useState({});
  const rotulos = TIPOS[campos.tipo];

  const mudar = (campo) => (evento) => {
    const { value: valor } = evento.target;
    definirCampos((atuais) => ({ ...atuais, [campo]: valor }));
    definirErros((atuais) => ({ ...atuais, [campo]: undefined }));
  };

  function enviar(evento) {
    evento.preventDefault();
    const valor = lerReais(campos.valor);
    const parcelas = campos.tipo === 'compra' ? Number(campos.parcelas) : 1;
    const encontrados = {
      ...(!valor && { valor: { message: 'Escreva um valor como 1.500,00.' } }),
      ...((!/^\d{4}-\d{2}$/.test(campos.mes) || campos.mes < mesAtual) && { mes: { message: 'Escolha este mês ou um próximo.' } }),
      ...((!Number.isInteger(parcelas) || parcelas < 1 || parcelas > PARCELAS_NO_MAXIMO) && {
        parcelas: { message: `Use de 1 a ${PARCELAS_NO_MAXIMO}.` },
      }),
    };
    definirErros(encontrados);
    if (Object.keys(encontrados).length > 0) return;
    aoAdicionar({ id: crypto.randomUUID(), tipo: campos.tipo, valor, mes: campos.mes, parcelas });
    definirCampos((atuais) => ({ ...atuais, valor: '' }));
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <CampoFormulario rotulo="E se eu tiver…" idCampo="simulacao-tipo">
          <select id="simulacao-tipo" className="campo-entrada" value={campos.tipo} onChange={mudar('tipo')}>
            {Object.entries(TIPOS).map(([tipo, { rotulo }]) => (
              <option key={tipo} value={tipo}>{rotulo}</option>
            ))}
          </select>
        </CampoFormulario>
        <CampoFormulario rotulo={rotulos.valor} idCampo="simulacao-valor" erro={erros.valor}>
          <input id="simulacao-valor" inputMode="decimal" className="campo-entrada" placeholder="1.500,00" aria-invalid={Boolean(erros.valor)} value={campos.valor} onChange={mudar('valor')} />
        </CampoFormulario>
        <CampoFormulario rotulo={rotulos.mes} idCampo="simulacao-mes" erro={erros.mes}>
          <input id="simulacao-mes" type="month" min={mesAtual} className="campo-entrada" placeholder="AAAA-MM" aria-invalid={Boolean(erros.mes)} value={campos.mes} onChange={mudar('mes')} />
        </CampoFormulario>
        {campos.tipo === 'compra' && (
          <CampoFormulario rotulo="Parcelas (1 é à vista)" idCampo="simulacao-parcelas" erro={erros.parcelas}>
            <input id="simulacao-parcelas" type="number" min="1" max={PARCELAS_NO_MAXIMO} className="campo-entrada" aria-invalid={Boolean(erros.parcelas)} value={campos.parcelas} onChange={mudar('parcelas')} />
          </CampoFormulario>
        )}
      </div>
      <button type="submit" className="botao-secundario">
        <Plus className="size-4" aria-hidden="true" />
        Simular
      </button>
    </form>
  );
}

function EfeitoNasMetas({ metas, antes, depois }) {
  const quando = (mes) => (mes ? nomeDoMes(mes) : 'sem previsão');
  return (
    <div>
      <h3 className="text-sm font-medium text-texto">O que muda nas metas</h3>
      <ul className="mt-2 space-y-2">
        {metas.map(({ id, nome }) => (
          <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="min-w-0 wrap-anywhere text-texto-suave">{nome}</span>
            <span className="text-texto">
              {antes[id] === depois[id] ? `continua: ${quando(antes[id])}` : `de ${quando(antes[id])} para ${quando(depois[id])}`}
            </span>
          </li>
        ))}
      </ul>
      <p className="texto-apoio mt-2">Supõe que você guarda toda a sobra do mês, dividida entre as metas.</p>
    </div>
  );
}

export default function Simulacoes({ mesAtual, simulacoes, definirSimulacoes, metas, antes, depois }) {
  const { dinheiro } = useValores();
  return (
    <Cartao
      titulo="E se…?"
      apoio="Combine quantas simulações quiser. Nada é salvo: elas somem ao sair desta aba."
      acao={
        simulacoes.length > 0 && (
          <button type="button" className="botao-secundario" onClick={() => definirSimulacoes([])}>
            Limpar
          </button>
        )
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Formulario mesAtual={mesAtual} aoAdicionar={(nova) => definirSimulacoes((atuais) => [...atuais, nova])} />
        <div className="space-y-5">
          {simulacoes.length === 0 && <Vazio>Adicione uma simulação para comparar com o cenário de hoje.</Vazio>}
          {simulacoes.length > 0 && (
            <ul className="divide-y divide-borda">
              {simulacoes.map((simulacao) => (
                <li key={simulacao.id} className="flex items-center justify-between gap-3 py-2 first:pt-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-texto">
                      {TIPOS[simulacao.tipo].rotulo}: <span className="tabular-nums">{dinheiro(simulacao.valor)}</span>
                    </p>
                    <p className="text-xs text-texto-fraco">{descrever(simulacao)}</p>
                  </div>
                  <button
                    type="button"
                    className="botao-perigo"
                    aria-label={`Remover ${TIPOS[simulacao.tipo].rotulo}`}
                    onClick={() => definirSimulacoes((atuais) => atuais.filter(({ id }) => id !== simulacao.id))}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {simulacoes.length > 0 && metas.length > 0 && <EfeitoNasMetas metas={metas} antes={antes} depois={depois} />}
        </div>
      </div>
    </Cartao>
  );
}
