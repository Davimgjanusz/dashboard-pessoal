'use client';

import Link from 'next/link';
import { Email, Evento, Manchete } from '@/app/celo/componentes/rotina/Itens';
import { useAgora } from '@/app/celo/componentes/rotina/useAgora';
import { formatarFalta } from '@/app/celo/rotina/datas';
import { montarLinhaDoTempo } from '@/app/celo/rotina/linhaDoTempo';
import { avisarProblemas } from '@/app/celo/rotina/respostas';
import { sessao } from '@/app/celo/sessao';
import Cartao from './Cartao';

// O que a página precisa ler com useRotina para este bloco.
export const FONTES_DA_ROTINA_DO_DIA = ['ajustes', 'agenda', 'emails', 'noticias'];

const EVENTOS_NO_PAINEL = 6;
const EMAILS_NO_PAINEL = 5;
const MANCHETES_POR_ASSUNTO = 2;

// O link do cartão leva ao Celo já na aba certa.
const abrirNaAba = (aba) => ({
  href: '/celo',
  textoLink: 'Ver tudo',
  aoNavegar() {
    sessao.aba = aba;
  },
});

function Aviso({ children }) {
  return <p className="text-sm text-texto-fraco">{children}</p>;
}

function Conectar({ children }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm">{children}</p>
      <Link href="/celo?contas" className="botao-secundario">
        Conectar conta do Google
      </Link>
    </div>
  );
}

// Mostra o conteúdo quando a fonte já foi lida; antes disso, a espera ou o erro. O que não
// pôde ser atualizado vira um aviso abaixo do que já se sabia.
function Leitura({ leitura: { dados, erro } = {}, convite, children }) {
  if (!dados && !erro) return <Aviso>Lendo…</Aviso>;
  if (dados?.semConta) return <Conectar>{convite}</Conectar>;
  const falha = erro ?? avisarProblemas(dados.problemas);
  return (
    <div className="space-y-3">
      {dados && <div>{children(dados)}</div>}
      {falha && <p className="text-sm text-alerta">{falha}</p>}
    </div>
  );
}

function Hoje({ eventos, agora }) {
  const { hoje, proximo } = montarLinhaDoTempo(eventos, agora);
  const pendentes = hoje.filter(({ passou }) => !passou);
  return (
    <>
      {pendentes.length === 0 && (
        <Aviso>{hoje.length > 0 ? 'Os compromissos de hoje já terminaram.' : 'Nenhum compromisso hoje.'}</Aviso>
      )}
      <ul>
        {pendentes.slice(0, EVENTOS_NO_PAINEL).map((evento) => (
          <Evento key={evento.id} evento={evento} />
        ))}
      </ul>
      {proximo && (
        <p className="mt-2 text-xs text-texto-fraco">
          Próximo em {formatarFalta(new Date(proximo.inicio) - agora)}: {proximo.titulo}
        </p>
      )}
    </>
  );
}

function EmailsDeAcao({ emails, contas, agora }) {
  const deAcao = emails.filter(({ balde }) => balde === 'acao');
  if (deAcao.length === 0) return <Aviso>Nenhum e-mail pede ação agora.</Aviso>;
  return (
    <>
      <ul className="-mx-2">
        {deAcao.slice(0, EMAILS_NO_PAINEL).map((email) => (
          <Email key={email.id} email={email} conta={contas.find(({ id }) => id === email.contaId)} agora={agora} />
        ))}
      </ul>
      {deAcao.length > EMAILS_NO_PAINEL && <Aviso>E mais {deAcao.length - EMAILS_NO_PAINEL}.</Aviso>}
    </>
  );
}

function Manchetes({ assuntos, agora, emColunas }) {
  return (
    <div className={`grid gap-x-8 gap-y-3 ${emColunas ? 'sm:grid-cols-2' : ''}`}>
      {assuntos.map(({ assunto, manchetes, problema }) => (
        <section key={assunto}>
          <h3 className="meta font-normal">{assunto}</h3>
          {problema && <p className="text-sm text-alerta">{problema}</p>}
          <ul>
            {manchetes.slice(0, MANCHETES_POR_ASSUNTO).map((manchete) => (
              <Manchete key={manchete.link} manchete={manchete} agora={agora} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Agenda de hoje, e-mails de ação e manchetes, os mesmos que o Celo lê.
export default function RotinaDoDia({ leituras }) {
  const agora = useAgora();
  const { ajustes, agenda, emails, noticias } = leituras;
  const semNenhumaConta = Boolean(agenda?.dados?.semConta && emails?.dados?.semConta);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      {semNenhumaConta ? (
        <Cartao titulo="Agenda e e-mails">
          <Conectar>
            Conecte uma conta do Google e os compromissos de hoje e os e-mails que pedem ação aparecem aqui. O acesso é só
            de leitura.
          </Conectar>
        </Cartao>
      ) : (
        <>
          <Cartao titulo="Hoje" {...abrirNaAba('agenda')}>
            <Leitura leitura={agenda} convite="Falta liberar a leitura da agenda.">
              {({ eventos }) => <Hoje eventos={eventos} agora={agora} />}
            </Leitura>
          </Cartao>
          <Cartao titulo="E-mails de ação" {...abrirNaAba('emails')}>
            <Leitura leitura={emails} convite="Falta liberar a leitura dos e-mails.">
              {(dados) => <EmailsDeAcao emails={dados.emails} contas={ajustes?.dados?.contas ?? []} agora={agora} />}
            </Leitura>
          </Cartao>
        </>
      )}
      <Cartao titulo="Manchetes" classe={semNenhumaConta ? 'lg:col-span-2' : ''} {...abrirNaAba('noticias')}>
        <Leitura leitura={noticias}>
          {({ assuntos }) => <Manchetes assuntos={assuntos} agora={agora} emColunas={semNenhumaConta} />}
        </Leitura>
      </Cartao>
    </div>
  );
}
