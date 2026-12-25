'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarCog, Volume2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import Modal from '@/app/componentes/Modal';
import { MODELOS_CLAUDE, MODELOS_GEMINI } from '@/biblioteca/modelosIA';
import { AVISO_DE_PRIVACIDADE, CORES, NOME_ASSISTENTE, PERSONALIDADES, VOZES } from '../constantes';
import { esquemaConfiguracao } from '../esquemas';
import { consultarVoz } from '../fala';

const ID_FORMULARIO = 'formulario-ajustes-celo';

// Diz qual voz do navegador será usada, porque ela varia de um computador para outro.
function descreverVoz(vozEncontrada) {
  if (vozEncontrada === undefined) return 'Procurando as vozes do navegador…';
  if (vozEncontrada === null) return 'Este navegador não tem voz em português; as respostas podem sair com sotaque.';
  if (!vozEncontrada.ehDesejada) {
    return `Não há essa voz em português neste navegador. Será usada: ${vozEncontrada.nome}. O Edge costuma ter mais opções.`;
  }
  return `Voz usada: ${vozEncontrada.nome}.`;
}

export default function AjustesCelo({
  configuracao,
  claudeDisponivel,
  aoFechar,
  aoSalvar,
  aoOuvirAmostra,
  aoAbrirContas,
}) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaConfiguracao), defaultValues: configuracao });

  const [voz, tratamento, modelo] = useWatch({ control, name: ['voz', 'tratamento', 'modelo'] });
  const [vozEncontrada, definirVozEncontrada] = useState();

  useEffect(() => {
    let vigente = true;
    consultarVoz(voz).then((encontrada) => {
      if (vigente) definirVozEncontrada(encontrada);
    });
    return () => {
      vigente = false;
    };
  }, [voz]);

  return (
    <Modal
      titulo={`Ajustes do ${NOME_ASSISTENTE}`}
      tamanho="grande"
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao-sutil mr-auto" onClick={aoAbrirContas}>
            <CalendarCog className="size-4" aria-hidden="true" />
            Contas e rotina
          </button>
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form={ID_FORMULARIO} className="botao-primario" disabled={isSubmitting}>
            {isSubmitting ? 'Salvando…' : 'Salvar'}
          </button>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={handleSubmit(aoSalvar)} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoFormulario rotulo="Como ele chama você" idCampo="celo-tratamento" erro={errors.tratamento}>
            <input
              id="celo-tratamento"
              autoComplete="off"
              className="campo-entrada"
              placeholder="Seu nome, chefe, senhor, senhora…"
              aria-invalid={Boolean(errors.tratamento)}
              {...register('tratamento')}
            />
          </CampoFormulario>

          <CampoFormulario rotulo="Palavra de ativação" idCampo="celo-ativacao" erro={errors.palavra_ativacao}>
            <input
              id="celo-ativacao"
              autoComplete="off"
              className="campo-entrada"
              aria-invalid={Boolean(errors.palavra_ativacao)}
              {...register('palavra_ativacao')}
            />
          </CampoFormulario>
        </div>

        <CampoFormulario rotulo="Personalidade" idCampo="celo-personalidade" erro={errors.personalidade}>
          <select id="celo-personalidade" className="campo-entrada" {...register('personalidade')}>
            {PERSONALIDADES.map(({ valor, rotulo }) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </CampoFormulario>

        <fieldset>
          <legend className="rotulo-campo">Cor</legend>
          <div className="flex flex-wrap gap-2">
            {CORES.map(({ valor, rotulo, hex }) => (
              <label key={valor} className="chip has-checked:border-destaque has-checked:bg-destaque-suave has-checked:text-texto has-focus-visible:outline-2 has-focus-visible:outline-destaque">
                <input type="radio" value={valor} className="sr-only" {...register('cor')} />
                <span className="size-3 rounded-full" style={{ backgroundColor: hex }} aria-hidden="true" />
                {rotulo}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <CampoFormulario rotulo="Voz" idCampo="celo-voz" erro={errors.voz}>
            <div className="flex gap-2">
              <select id="celo-voz" className="campo-entrada" {...register('voz')}>
                {VOZES.map(({ valor, rotulo }) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="botao-secundario"
                onClick={() => aoOuvirAmostra(`Olá, ${tratamento || 'chefe'}. É assim que eu falo.`, voz)}
              >
                <Volume2 className="size-4" aria-hidden="true" />
                Ouvir
              </button>
            </div>
          </CampoFormulario>
          <p className="texto-apoio mt-1.5">{descreverVoz(vozEncontrada)}</p>
        </div>

        <div>
          <CampoFormulario rotulo="Modelo de IA" idCampo="celo-modelo" erro={errors.modelo}>
            <select id="celo-modelo" className="campo-entrada" {...register('modelo')}>
              <optgroup label="Google">
                {MODELOS_GEMINI.map(({ valor, rotulo }) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </optgroup>
              <optgroup label={claudeDisponivel ? 'Anthropic' : 'Anthropic (falta a chave)'}>
                {MODELOS_CLAUDE.map(({ valor, rotulo }) => (
                  <option key={valor} value={valor} disabled={!claudeDisponivel}>
                    {rotulo}
                  </option>
                ))}
              </optgroup>
            </select>
          </CampoFormulario>
          <p className="texto-apoio mt-1.5">
            {AVISO_DE_PRIVACIDADE}
            {modelo === 'claude-opus-5-6' && ' O Opus 5.6 exige que a Anthropic guarde os dados por 30 dias.'}
            {!claudeDisponivel &&
              ' Para usar o Claude, preencha ANTHROPIC_API_KEY no arquivo .env.local e reinicie o servidor.'}
          </p>
        </div>
      </form>
    </Modal>
  );
}
