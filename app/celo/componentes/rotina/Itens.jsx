import { ExternalLink } from 'lucide-react';
import { obterHexDaCor } from '../../constantes';
import { formatarHaQuanto } from '../../rotina/datas';
import { descreverHorario } from '../../rotina/linhaDoTempo';

// Linhas usadas nas abas do Celo e nos cartões do Painel central.

export function Evento({ evento, comFim = false }) {
  const { titulo, local, agenda, cor, passou, emAndamento, diaInteiro } = evento;
  return (
    <li className={`flex gap-3 py-1.5 ${passou ? 'opacity-50' : ''}`}>
      <span className={`w-24 shrink-0 pt-px font-mono text-xs leading-5 ${diaInteiro ? 'text-texto-fraco' : 'text-texto'}`}>
        {descreverHorario(evento, { comFim })}
      </span>
      <span className="w-0.75 shrink-0 self-stretch rounded-full" style={{ backgroundColor: cor }} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2 text-sm text-texto">
          <span className="min-w-0 wrap-anywhere">{titulo}</span>
          {emAndamento && <span className="selo selo-destaque shrink-0">agora</span>}
        </span>
        <span className="block truncate text-xs text-texto-fraco">{[agenda, local].filter(Boolean).join(' · ')}</span>
      </span>
    </li>
  );
}

// O clique abre o trecho original e o link para a conversa no Gmail.
export function Email({ email, conta, agora, destacado = false }) {
  const { remetente, endereco, assunto, resumo, trecho, data, naoLido, link } = email;
  return (
    <li className="@container">
      <details className={`rotina-email ${destacado ? 'rotina-email-destacado' : ''}`}>
        <summary>
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: obterHexDaCor(conta?.cor) }}
            title={conta?.apelido}
            aria-hidden="true"
          />
          <span className="flex min-w-0 flex-1 flex-col @lg:flex-row @lg:items-baseline @lg:gap-3">
            <span className={`truncate text-sm @lg:w-48 @lg:shrink-0 ${naoLido ? 'font-semibold text-texto' : 'text-texto-suave'}`}>
              {remetente}
              {naoLido && <span className="sr-only"> (não lido)</span>}
            </span>
            <span className="min-w-0 truncate text-sm text-texto-suave">{resumo ?? assunto}</span>
          </span>
          <time dateTime={data} className="meta shrink-0">
            {formatarHaQuanto(data, agora)}
          </time>
        </summary>
        <div className="space-y-2 pt-1 pb-3 pl-7 text-sm">
          <p className="meta">{[conta?.apelido, endereco].filter(Boolean).join(' · ')}</p>
          {resumo && <p className="font-medium text-texto">{assunto}</p>}
          <p className="max-w-3xl wrap-anywhere">{trecho || 'Sem texto para mostrar.'}</p>
          <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-destaque hover:underline">
            Abrir no Gmail
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </div>
      </details>
    </li>
  );
}

export function Manchete({ manchete: { titulo, fonte, link, data }, agora }) {
  return (
    <li>
      <a href={link} target="_blank" rel="noopener noreferrer" className="group -mx-2 block rounded-md px-2 py-1.5 hover:bg-superficie-2">
        <span className="block text-sm leading-snug text-texto group-hover:underline">{titulo}</span>
        <span className="text-xs text-texto-fraco">
          {fonte} · {formatarHaQuanto(data, agora)}
        </span>
      </a>
    </li>
  );
}
