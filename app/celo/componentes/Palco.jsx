'use client';

import { useRef, useState } from 'react';
import { BrainCircuit, Mic, MicOff, RotateCcw, SendHorizontal, Settings2, Square, Undo2, Volume2, VolumeX } from 'lucide-react';
import { LIMITE_PERGUNTA, NOME_ASSISTENTE } from '../constantes';
import Orbe from './Orbe';

const SUGESTOES = [
  'Bom dia',
  'Minha agenda',
  'Meus e-mails',
  'Notícias',
  'Me entreviste',
  'O que você sabe sobre mim?',
  'Como estão meus projetos?',
];

// Acima disto, como no resumo do dia, o texto fica um pouco menor.
const TEXTO_LONGO = 280;

function descreverEstado(estado, palavraAtivacao) {
  return {
    ocioso: 'Microfone desligado',
    ouvindo: `Diga "${palavraAtivacao}"`,
    comando: 'Pode falar',
    pensando: 'Pensando',
    falando: 'Falando',
  }[estado];
}

// A tela do Celo depois de ativado: o orbe, o que foi dito e as formas de responder.
export default function Palco({
  estado,
  palavraAtivacao,
  escutaDisponivel,
  microfoneLigado,
  comSom,
  troca,
  aviso,
  aoTocarOrbe,
  aoAlternarMicrofone,
  aoAlternarSom,
  aoPerguntar,
  aoInterromper,
  aoRecomecar,
  aoAbrirAjustes,
  aoDesfazer,
}) {
  const [texto, definirTexto] = useState('');
  const campo = useRef(null);
  const ocupado = estado === 'pensando' || estado === 'falando';

  function enviar(evento) {
    evento.preventDefault();
    if (texto.trim() === '' || estado === 'pensando') return;
    aoPerguntar(texto);
    definirTexto('');
  }

  function tocarOrbe() {
    if (escutaDisponivel) aoTocarOrbe();
    else campo.current.focus();
  }

  return (
    <div className="flex flex-col items-center px-4 pt-3 pb-6 sm:px-6">
      <div className="flex w-full items-center justify-between gap-2">
        <p role="status" className="flex items-center gap-2 font-mono text-xs text-texto-suave">
          <span className="palco-luz" data-estado={estado} aria-hidden="true" />
          {descreverEstado(estado, palavraAtivacao)}
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            className="botao-icone"
            aria-pressed={comSom}
            aria-label="Falar as respostas em voz alta"
            title={comSom ? 'Respostas em voz alta' : 'Respostas só por escrito'}
            onClick={aoAlternarSom}
          >
            {comSom ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="botao-icone"
            aria-label="Começar uma conversa nova"
            title="Conversa nova"
            disabled={!troca}
            onClick={aoRecomecar}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="botao-icone"
            aria-label={`Ajustes do ${NOME_ASSISTENTE}`}
            title="Ajustes"
            onClick={aoAbrirAjustes}
          >
            <Settings2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <button
        type="button"
        className="palco-orbe"
        aria-label={ocupado ? 'Interromper e falar' : 'Falar agora'}
        onClick={tocarOrbe}
      >
        <Orbe estado={estado} />
      </button>
      <h2 className="palco-nome text-xl">{NOME_ASSISTENTE}</h2>

      <div className="mt-4 flex min-h-28 w-full max-w-2xl flex-col items-center text-center">
        {troca?.pergunta && <p className="text-sm text-texto-fraco">“{troca.pergunta}”</p>}

        <div aria-live="polite" className="w-full">
          {troca?.resposta && (
            <p
              className={`mt-2 leading-relaxed ${troca.resposta.length > TEXTO_LONGO ? 'text-base' : 'text-lg text-balance'} ${
                troca.falhou ? 'text-alerta' : 'text-texto'
              }`}
            >
              {troca.resposta}
            </p>
          )}
          {troca?.erroMemoria && <p className="mt-2 text-sm text-alerta">{troca.erroMemoria}</p>}
        </div>

        {troca?.alteracoes.length > 0 && (
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {troca.alteracoes.map((alteracao) => (
              <li key={alteracao.id} className="palco-memoria">
                <BrainCircuit className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">
                  {alteracao.desfeita
                    ? 'Memória desfeita: '
                    : alteracao.tipo === 'criada'
                      ? 'Nova na memória: '
                      : 'Memória atualizada: '}
                  <span className="text-texto">{alteracao.titulo}</span>
                </span>
                {!alteracao.desfeita && (
                  <button type="button" className="palco-memoria-desfazer" onClick={() => aoDesfazer(alteracao)}>
                    <Undo2 className="size-3" aria-hidden="true" />
                    Desfazer
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {!troca?.pergunta && !ocupado && (
          <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Sugestões">
            {SUGESTOES.map((sugestao) => (
              <li key={sugestao}>
                <button type="button" className="chip" onClick={() => aoPerguntar(sugestao)}>
                  {sugestao}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={enviar} className="mt-5 flex w-full max-w-2xl items-center gap-2">
        {escutaDisponivel && (
          <button
            type="button"
            className={microfoneLigado ? 'botao-primario px-2.5' : 'botao-secundario px-2.5'}
            aria-pressed={microfoneLigado}
            aria-label="Microfone"
            title={microfoneLigado ? 'Desligar o microfone' : 'Ligar o microfone'}
            onClick={aoAlternarMicrofone}
          >
            {microfoneLigado ? <Mic className="size-4.5" aria-hidden="true" /> : <MicOff className="size-4.5" aria-hidden="true" />}
          </button>
        )}
        <input
          ref={campo}
          type="text"
          className="campo-entrada"
          aria-label={`Pergunta para o ${NOME_ASSISTENTE}`}
          placeholder={escutaDisponivel ? 'ou digite e tecle Enter' : 'digite e tecle Enter'}
          autoComplete="off"
          maxLength={LIMITE_PERGUNTA}
          value={texto}
          onChange={(evento) => definirTexto(evento.target.value)}
        />
        {ocupado ? (
          <button
            type="button"
            className="botao-secundario px-2.5"
            aria-label="Interromper"
            title="Interromper"
            onClick={aoInterromper}
          >
            <Square className="size-4.5 fill-current" aria-hidden="true" />
          </button>
        ) : (
          <button type="submit" className="botao-secundario px-2.5" aria-label="Enviar" title="Enviar" disabled={texto.trim() === ''}>
            <SendHorizontal className="size-4.5" aria-hidden="true" />
          </button>
        )}
      </form>

      {aviso && (
        <p role="alert" className="mt-3 max-w-2xl text-center text-sm text-alerta">
          {aviso}
        </p>
      )}
    </div>
  );
}
