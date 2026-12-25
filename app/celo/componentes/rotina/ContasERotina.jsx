'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, Pencil, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import Modal from '@/app/componentes/Modal';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import { CORES, NOME_ASSISTENTE, obterHexDaCor } from '../../constantes';
import { desconectarConta, entrarNaConta, salvarConta, salvarRotina } from '../../rotina/actions';
import { esquemaAjustesDaRotina, esquemaDadosDaConta, esquemaNovaConta } from '../../rotina/esquemas';

const ENDERECO_DO_ACESSO = 'https://console.cloud.google.com/auth/overview/personal';
const ENDERECO_DO_GMAIL = 'https://console.cloud.google.com/apis/library/gmail.googleapis.com';
const ENDERECO_DA_AGENDA = 'https://console.cloud.google.com/apis/library/calendar-json.googleapis.com';

const NOMES_DAS_PERMISSOES = { agenda: 'agenda', emails: 'e-mails' };

// Sai do dashboard para a página de entrada do Google. A espera mantém o botão ocupado
// enquanto o navegador troca de página.
async function irParaOGoogle(endereco) {
  window.location.assign(endereco);
  await new Promise((resolver) => setTimeout(resolver, 5000));
}

function LinkExterno({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-destaque underline underline-offset-2">
      {children}
    </a>
  );
}

function CamposDaConta({ register, errors }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <CampoFormulario rotulo="Apelido" idCampo="conta-apelido" erro={errors.apelido}>
        <input
          id="conta-apelido"
          autoComplete="off"
          className="campo-entrada"
          placeholder="Pessoal, Trabalho, Faculdade…"
          aria-invalid={Boolean(errors.apelido)}
          {...register('apelido')}
        />
      </CampoFormulario>
      <CampoFormulario rotulo="Cor" idCampo="conta-cor" erro={errors.cor}>
        <select id="conta-cor" className="campo-entrada" {...register('cor')}>
          {CORES.map(({ valor, rotulo }) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </select>
      </CampoFormulario>
    </div>
  );
}

/* ---- Conta nova ---- */

function NovaConta({ corSugerida, aoCancelar }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaNovaConta),
    defaultValues: { apelido: '', cor: corSugerida, clienteId: '', clienteSegredo: '' },
  });

  async function guardarEEntrar(dados) {
    // Vai por uma rota, e não por uma ação, para a chave secreta não aparecer no terminal.
    const resultado = await executarAcao(async () => {
      const resposta = await fetch('/api/celo/contas', { method: 'POST', body: JSON.stringify(dados) });
      return resposta.json();
    });
    if (resultado.sucesso) await irParaOGoogle(resultado.dados.endereco);
  }

  return (
    <form onSubmit={handleSubmit(guardarEEntrar)} noValidate className="cartao space-y-4 p-4">
      <div className="space-y-2 text-sm">
        <p className="font-medium text-texto">Como conectar uma conta</p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            No navegador, entre na conta do Google que você quer conectar e abra a{' '}
            <LinkExterno href={ENDERECO_DO_ACESSO}>página de acesso pessoal do Google</LinkExterno>.
          </li>
          <li>Crie um projeto (pode chamar de {NOME_ASSISTENTE}) e escolha o tipo “App para computador”.</li>
          <li>Copie o ID do cliente e a chave secreta e cole abaixo. O Google mostra a chave uma vez só.</li>
          <li>
            No mesmo projeto, ative a <LinkExterno href={ENDERECO_DO_GMAIL}>Gmail API</LinkExterno> e a{' '}
            <LinkExterno href={ENDERECO_DA_AGENDA}>Google Calendar API</LinkExterno>.
          </li>
          <li>Clique em “Salvar e entrar com o Google” e aceite as duas permissões de leitura.</li>
        </ol>
        <p className="texto-apoio">
          Se a conta for do trabalho ou da faculdade, confirme antes com a TI se esse tipo de acesso é permitido.
        </p>
      </div>

      <CamposDaConta register={register} errors={errors} />
      <CampoFormulario rotulo="ID do cliente" idCampo="conta-cliente-id" erro={errors.clienteId}>
        <input
          id="conta-cliente-id"
          autoComplete="off"
          spellCheck={false}
          className="campo-entrada"
          placeholder="…apps.googleusercontent.com"
          aria-invalid={Boolean(errors.clienteId)}
          {...register('clienteId')}
        />
      </CampoFormulario>
      <CampoFormulario rotulo="Chave secreta do cliente" idCampo="conta-cliente-segredo" erro={errors.clienteSegredo}>
        <input
          id="conta-cliente-segredo"
          type="password"
          autoComplete="new-password"
          className="campo-entrada"
          aria-invalid={Boolean(errors.clienteSegredo)}
          {...register('clienteSegredo')}
        />
      </CampoFormulario>

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="botao-secundario" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="submit" className="botao-primario" disabled={isSubmitting}>
          {isSubmitting ? 'Abrindo o Google…' : 'Salvar e entrar com o Google'}
        </button>
      </div>
    </form>
  );
}

/* ---- Conta guardada ---- */

function EditarConta({ conta, aoCancelar, aoSalvar }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaDadosDaConta), defaultValues: conta });

  return (
    <form onSubmit={handleSubmit(aoSalvar)} noValidate className="cartao space-y-4 p-4">
      <CamposDaConta register={register} errors={errors} />
      <label className="opcao">
        <input type="checkbox" {...register('liberadaParaIA')} />
        <span className="text-sm">
          <span className="block text-texto">Liberar esta conta para a IA</span>
          <span className="texto-apoio block">
            A agenda e os e-mails de ação passam a acompanhar as suas perguntas, e a IA separa e resume os e-mails. O
            conteúdo vai para a empresa do modelo. No plano gratuito do Gemini, o Google pode usá-lo para melhorar os
            produtos dele, e revisores humanos podem ler. Desligado, tudo é feito neste computador.
          </span>
        </span>
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="botao-secundario" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="submit" className="botao-primario" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : 'Salvar conta'}
        </button>
      </div>
    </form>
  );
}

function descreverSituacao({ conectada, email, permissoes, liberadaParaIA }) {
  if (!conectada) return 'Falta entrar com o Google.';
  const leituras = permissoes.map((permissao) => NOMES_DAS_PERMISSOES[permissao]).join(' e ');
  return `${email ? `${email} · ` : ''}lê ${leituras}${liberadaParaIA ? ' · liberada para a IA' : ''}`;
}

function Conta({ conta, entrando, aoEntrar, aoEditar, aoRemover }) {
  const { apelido, cor, conectada } = conta;
  return (
    <div className="cartao flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: obterHexDaCor(cor) }} aria-hidden="true" />
      <div className="min-w-40 flex-1">
        <p className="text-sm font-medium text-texto">{apelido}</p>
        <p className={`text-xs wrap-anywhere ${conectada ? 'text-texto-fraco' : 'text-alerta'}`}>{descreverSituacao(conta)}</p>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" className={conectada ? 'botao-sutil' : 'botao-primario'} disabled={entrando} onClick={aoEntrar}>
          <LogIn className="size-4" aria-hidden="true" />
          {entrando ? 'Abrindo…' : conectada ? 'Entrar de novo' : 'Entrar com o Google'}
        </button>
        <button type="button" className="botao-icone" aria-label={`Editar ${apelido}`} title="Editar" onClick={aoEditar}>
          <Pencil className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className="botao-perigo" aria-label={`Remover ${apelido}`} title="Remover" onClick={aoRemover}>
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* ---- Cidade, assuntos e resumo ---- */

function Preferencias({ ajustes, aoSalvar }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    // O servidor valida de novo o mesmo texto, por isso ele vai como foi digitado.
    resolver: zodResolver(esquemaAjustesDaRotina, undefined, { raw: true }),
    values: {
      cidade: ajustes.cidade,
      assuntos: ajustes.assuntos.join(', '),
      digestAutomatico: ajustes.digestAutomatico,
    },
  });

  return (
    <form onSubmit={handleSubmit(aoSalvar)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoFormulario rotulo="Cidade da previsão do tempo" idCampo="rotina-cidade" erro={errors.cidade}>
          <input id="rotina-cidade" autoComplete="off" className="campo-entrada" {...register('cidade')} />
        </CampoFormulario>
        <CampoFormulario rotulo="Assuntos das notícias, separados por vírgula" idCampo="rotina-assuntos" erro={errors.assuntos}>
          <input
            id="rotina-assuntos"
            autoComplete="off"
            className="campo-entrada"
            aria-invalid={Boolean(errors.assuntos)}
            {...register('assuntos')}
          />
        </CampoFormulario>
      </div>
      <label className="opcao">
        <input type="checkbox" {...register('digestAutomatico')} />
        <span className="text-sm text-texto">Dar o resumo do dia na primeira vez que eu ativar o {NOME_ASSISTENTE}</span>
      </label>
      <div className="flex justify-end">
        <button type="submit" className="botao-secundario" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : 'Salvar preferências'}
        </button>
      </div>
    </form>
  );
}

// Contas do Google e preferências da rotina. resultado é o que aconteceu na volta do Google.
export default function ContasERotina({ ajustes, resultado, aoFechar, aoMudarContas, aoMudarPreferencias }) {
  const confirmar = useConfirmacao();
  const [adicionando, definirAdicionando] = useState(false);
  const [idEmEdicao, definirIdEmEdicao] = useState(null);
  const [idEntrando, definirIdEntrando] = useState(null);
  const { contas } = ajustes;

  async function entrar(id) {
    definirIdEntrando(id);
    const { sucesso, dados: endereco } = await executarAcao(entrarNaConta, id);
    if (sucesso) await irParaOGoogle(endereco);
    definirIdEntrando(null);
  }

  async function editar(id, dados) {
    const resposta = await executarAcao(salvarConta, id, dados);
    if (!resposta.sucesso) return;
    definirIdEmEdicao(null);
    aoMudarContas(resposta.dados);
  }

  async function remover({ id, apelido }) {
    const confirmou = await confirmar({
      titulo: 'Remover conta?',
      mensagem: `O ${NOME_ASSISTENTE} deixa de ler a conta "${apelido}" e a permissão é retirada no Google.`,
      textoConfirmar: 'Remover',
      perigoso: true,
    });
    if (!confirmou) return;
    const resposta = await executarAcao(desconectarConta, id);
    if (resposta.sucesso) aoMudarContas(resposta.dados);
  }

  async function salvarPreferencias(dados) {
    const resposta = await executarAcao(salvarRotina, dados);
    if (!resposta.sucesso) return;
    toast.success('Preferências salvas.');
    aoMudarPreferencias(resposta.dados);
  }

  return (
    <Modal titulo="Contas e rotina" tamanho="grande" aoFechar={aoFechar}>
      <div className="space-y-6 py-1">
        {resultado && (
          <p role="status" className={`text-sm ${resultado.sucesso ? 'text-sucesso' : 'text-alerta'}`}>
            {resultado.mensagem}
          </p>
        )}

        <section>
          <h3 className="titulo-secao">Contas do Google</h3>
          <div className="space-y-2">
            {contas.map((conta) =>
              conta.id === idEmEdicao ? (
                <EditarConta
                  key={conta.id}
                  conta={conta}
                  aoCancelar={() => definirIdEmEdicao(null)}
                  aoSalvar={(dados) => editar(conta.id, dados)}
                />
              ) : (
                <Conta
                  key={conta.id}
                  conta={conta}
                  entrando={idEntrando === conta.id}
                  aoEntrar={() => entrar(conta.id)}
                  aoEditar={() => definirIdEmEdicao(conta.id)}
                  aoRemover={() => remover(conta)}
                />
              ),
            )}
            {adicionando ? (
              <NovaConta
                corSugerida={CORES[contas.length % CORES.length].valor}
                aoCancelar={() => definirAdicionando(false)}
              />
            ) : (
              <button type="button" className="botao-secundario" onClick={() => definirAdicionando(true)}>
                <Plus className="size-4" aria-hidden="true" />
                Adicionar conta
              </button>
            )}
          </div>
          <p className="texto-apoio mt-3">
            O {NOME_ASSISTENTE} só lê: não envia, não responde, não apaga e não marca nada como lido. O acesso fica em um
            arquivo deste computador, fora do Supabase e do Git.
          </p>
        </section>

        <section>
          <h3 className="titulo-secao">Tempo, notícias e resumo do dia</h3>
          <Preferencias ajustes={ajustes} aoSalvar={salvarPreferencias} />
        </section>
      </div>
    </Modal>
  );
}
