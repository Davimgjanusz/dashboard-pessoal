'use client';

import { useEffect, useRef, useState } from 'react';
import { criarFala, tocarSinal } from '../fala';
import { criarMicrofone, navegadorEscuta } from '../microfone';

// Liga o microfone e a fala do navegador ao ciclo de vida da página. Ao sair dela,
// o microfone é solto e a fala para.
export function useVoz({ palavraAtivacao, vozDesejada, aoReceberComando }) {
  const [modo, definirModo] = useState('desligado');
  const [falando, definirFalando] = useState(false);
  const [aviso, definirAviso] = useState(null);
  const [escutaDisponivel, definirEscutaDisponivel] = useState(true);

  const microfone = useRef(null);
  const fala = useRef(null);
  // O microfone vive mais que uma renderização: lê daqui sempre os valores atuais.
  const atuais = useRef({});
  useEffect(() => {
    atuais.current = { palavraAtivacao, vozDesejada, aoReceberComando };
  });

  useEffect(() => {
    fala.current = criarFala({ aoMudar: definirFalando });
    if (navegadorEscuta()) {
      microfone.current = criarMicrofone({
        obterPalavraAtivacao: () => atuais.current.palavraAtivacao,
        aoMudarModo: definirModo,
        aoOuvirNome: tocarSinal,
        aoReceberComando: (comando) => atuais.current.aoReceberComando(comando),
        aoAvisar: definirAviso,
      });
    } else {
      definirEscutaDisponivel(false);
    }

    return () => {
      microfone.current?.encerrar();
      microfone.current = null;
      // Uma resposta que chegar depois de sair da página não pode ser falada.
      fala.current.interromper();
      fala.current = null;
    };
  }, []);

  return {
    modo,
    falando,
    aviso,
    escutaDisponivel,
    ligarMicrofone() {
      definirAviso(null);
      microfone.current?.ligar();
    },
    desligarMicrofone: () => microfone.current?.desligar(),
    pedirComando() {
      definirAviso(null);
      microfone.current?.pedirComando();
    },
    pausarMicrofone: () => microfone.current?.pausar(),
    retomarMicrofone: (opcoes) => microfone.current?.retomar(opcoes),
    falar: (texto, voz = atuais.current.vozDesejada) => fala.current?.falar(texto, voz),
    interromperFala: () => fala.current?.interromper(),
  };
}
