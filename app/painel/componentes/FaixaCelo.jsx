'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, SendHorizontal } from 'lucide-react';
import Orbe from '@/app/celo/componentes/Orbe';
import { LIMITE_PERGUNTA, NOME_ASSISTENTE, obterHexDaCor } from '@/app/celo/constantes';
import { saudar } from '@/app/celo/rotina/datas';
import { sessao } from '@/app/celo/sessao';

// Entrada do Celo no topo do painel: resume o momento e leva uma pergunta até ele.
export default function FaixaCelo({ celo, resumo }) {
  const roteador = useRouter();
  const [pergunta, definirPergunta] = useState('');
  const instalado = Boolean(celo?.instalado);

  function perguntar(evento) {
    evento.preventDefault();
    sessao.perguntaPendente = pergunta.trim() || null;
    roteador.push('/celo');
  }

  return (
    <section
      className="palco flex flex-wrap items-center gap-x-5 gap-y-4 p-4 sm:p-5"
      style={instalado ? { '--palco-cor': obterHexDaCor(celo.cor) } : undefined}
      aria-label={NOME_ASSISTENTE}
    >
      <Link href="/celo" className="size-20 shrink-0 rounded-full" aria-label={`Abrir o ${NOME_ASSISTENTE}`}>
        <Orbe estado="ocioso" />
      </Link>

      <div className="min-w-52 flex-1">
        <h2 className="text-lg">
          {saudar(new Date())}
          {instalado && `, ${celo.tratamento}`}.
        </h2>
        <p className="mt-0.5 text-sm">
          {celo?.instalado === false ? `O ${NOME_ASSISTENTE}, seu agente pessoal, ainda não foi ligado.` : resumo}
        </p>
      </div>

      {instalado ? (
        <form onSubmit={perguntar} className="flex w-full gap-2 lg:w-96">
          <input
            type="text"
            className="campo-entrada"
            aria-label={`Pergunta para o ${NOME_ASSISTENTE}`}
            placeholder={`Pergunte ao ${NOME_ASSISTENTE}`}
            autoComplete="off"
            maxLength={LIMITE_PERGUNTA}
            value={pergunta}
            onChange={(evento) => definirPergunta(evento.target.value)}
          />
          <button type="submit" className="botao-primario px-2.5" aria-label="Perguntar" title="Perguntar">
            <SendHorizontal className="size-4.5" aria-hidden="true" />
          </button>
        </form>
      ) : (
        <Link href="/celo" className="botao-primario">
          {celo ? `Ligar o ${NOME_ASSISTENTE}` : `Abrir o ${NOME_ASSISTENTE}`}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
