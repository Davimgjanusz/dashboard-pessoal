'use client';

import { CalendarDays, LoaderCircle, Mail, Newspaper, RefreshCw, Settings2, Sunrise } from 'lucide-react';
import { formatarFalta, formatarHaQuanto } from '../../rotina/datas';
import { montarLinhaDoTempo } from '../../rotina/linhaDoTempo';
import { PainelAgenda, PainelDigest, PainelEmails, PainelNoticias } from './Paineis';
import { useAgora } from './useAgora';

const ABAS = [
  { valor: 'agenda', rotulo: 'Agenda', Icone: CalendarDays },
  { valor: 'emails', rotulo: 'E-mails', Icone: Mail },
  { valor: 'noticias', rotulo: 'Notícias', Icone: Newspaper },
  { valor: 'digest', rotulo: 'Digest', Icone: Sunrise },
];

const CONVITES = {
  agenda: 'Conecte uma conta do Google e a agenda de hoje e dos próximos 7 dias aparece aqui.',
  emails: 'Conecte uma conta do Google e os e-mails mais recentes aparecem aqui, separados em ação, info e ruído.',
};

function SemConta({ aba, aoAbrirContas }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="max-w-xl text-sm">{CONVITES[aba]} O acesso é só de leitura.</p>
      <button type="button" className="botao-primario" onClick={aoAbrirContas}>
        Conectar conta do Google
      </button>
    </div>
  );
}

// Agenda, e-mails, notícias e o resumo do dia, em abas logo abaixo do palco.
export default function Rotina({
  leituras,
  aba,
  digest,
  montandoDigest,
  buscaDeNoticias,
  aoTrocarAba,
  aoAtualizar,
  aoMontarDigest,
  aoAbrirContas,
}) {
  const agora = useAgora();
  const { dados, erro, buscando } = leituras[aba] ?? {};
  const contas = leituras.ajustes?.dados?.contas ?? [];

  const { proximo } = montarLinhaDoTempo(leituras.agenda?.dados?.eventos ?? [], agora);
  const deAcao = leituras.emails?.dados?.emails.filter(({ balde }) => balde === 'acao').length ?? 0;
  const avisos = {
    agenda: proximo && `em ${formatarFalta(new Date(proximo.inicio) - agora)}`,
    emails: deAcao > 0 && `${deAcao} de ação`,
  };

  return (
    <>
      <header className="flex flex-wrap-reverse items-end justify-between gap-x-6 gap-y-3 border-b border-borda px-4 pt-3 sm:px-6">
        <div role="tablist" aria-label="Rotina" className="barra-abas border-b-0">
          {ABAS.map(({ valor, rotulo, Icone }) => (
            <button
              key={valor}
              type="button"
              role="tab"
              id={`aba-${valor}`}
              aria-selected={aba === valor}
              aria-controls="painel-da-rotina"
              className={`aba ${aba === valor ? 'aba-ativa' : ''}`}
              onClick={() => aoTrocarAba(valor)}
            >
              <Icone className="size-4" aria-hidden="true" />
              {rotulo}
              {avisos[valor] && <span className="selo selo-destaque">{avisos[valor]}</span>}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 pb-2">
          {dados?.atualizadoEm && <span className="meta mr-1">lido {formatarHaQuanto(dados.atualizadoEm, agora)}</span>}
          {aba !== 'digest' && (
            <button
              type="button"
              className="botao-icone"
              aria-label="Atualizar agora"
              title="Atualizar agora"
              disabled={buscando}
              onClick={() => aoAtualizar(aba)}
            >
              <RefreshCw className={`size-4 ${buscando ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="botao-icone" aria-label="Contas e rotina" title="Contas e rotina" onClick={aoAbrirContas}>
            <Settings2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div role="tabpanel" id="painel-da-rotina" aria-labelledby={`aba-${aba}`} key={aba} className="palco-surgir px-4 py-5 sm:px-6">
        {erro && (
          <p role="alert" className="mb-4 text-sm text-alerta">
            {erro}
          </p>
        )}
        {dados?.problemas?.map(({ contaId, apelido, mensagem }) => (
          <p key={`${contaId}-${mensagem}`} role="status" className="mb-4 text-sm text-alerta">
            {apelido}: {mensagem}
          </p>
        ))}

        {aba === 'digest' && <PainelDigest digest={digest} montando={montandoDigest} aoMontar={aoMontarDigest} />}
        {aba !== 'digest' && !dados && !erro && (
          <p className="flex items-center gap-2 text-sm text-texto-fraco">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Lendo…
          </p>
        )}
        {dados?.semConta && <SemConta aba={aba} aoAbrirContas={aoAbrirContas} />}
        {aba === 'agenda' && dados && !dados.semConta && <PainelAgenda dados={dados} agora={agora} />}
        {aba === 'emails' && dados && !dados.semConta && <PainelEmails dados={dados} contas={contas} agora={agora} />}
        {aba === 'noticias' && dados && <PainelNoticias dados={dados} busca={buscaDeNoticias} agora={agora} />}
      </div>
    </>
  );
}
