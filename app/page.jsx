'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import LayoutApp from '@/app/componentes/LayoutApp';
import { MODULOS } from '@/app/componentes/modulos';

export default function PaginaInicial() {
  return (
    <LayoutApp titulo="Início" subtitulo="Escolha um módulo para começar.">
      <ul className="grid gap-3 sm:grid-cols-2">
        {MODULOS.map(({ href, rotulo, descricao, Icone }) => (
          <li key={href}>
            <Link href={href} className="cartao cartao-interativo group flex h-full items-start gap-3 p-4">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-borda text-destaque">
                <Icone className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-texto">{rotulo}</span>
                <span className="mt-1 block text-sm leading-relaxed text-texto-fraco">{descricao}</span>
              </span>
              <ArrowRight
                className="mt-1 size-4 shrink-0 text-texto-fraco transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </LayoutApp>
  );
}
