import { redirect } from 'next/navigation';

// Por enquanto o dashboard só tem o Módulo de Desenvolvimento.
export default function PaginaInicial() {
  redirect('/desenvolvimento');
}
