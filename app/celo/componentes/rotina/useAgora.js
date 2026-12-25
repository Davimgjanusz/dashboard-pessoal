'use client';

import { useEffect, useState } from 'react';

const INTERVALO_MS = 20 * 1000;

// A hora atual, renovada para os contadores ("em 1h 23min") andarem sozinhos.
export function useAgora() {
  const [agora, definirAgora] = useState(() => new Date());
  useEffect(() => {
    const relogio = setInterval(() => definirAgora(new Date()), INTERVALO_MS);
    return () => clearInterval(relogio);
  }, []);
  return agora;
}
