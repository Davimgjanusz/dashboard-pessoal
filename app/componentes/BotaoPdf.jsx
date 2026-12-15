'use client';

import { useState } from 'react';
import { FileDown, LoaderCircle } from 'lucide-react';
import { toast } from 'react-toastify';
import { exportarPdf } from '@/biblioteca/impressao';

// Botão de exportar PDF, usado na leitura de documentos e de specs.
// A janela de impressão do navegador é quem salva o arquivo.
export default function BotaoPdf({ titulo, conteudo, subtitulo, rotulo = 'Exportar PDF', classe = 'botao-secundario' }) {
  const [preparando, definirPreparando] = useState(false);

  async function exportar() {
    definirPreparando(true);
    try {
      await exportarPdf(titulo, conteudo, { subtitulo });
    } catch {
      toast.error('Não foi possível abrir a janela de impressão.');
    } finally {
      definirPreparando(false);
    }
  }

  return (
    <button type="button" className={classe} onClick={exportar} disabled={preparando}>
      {preparando ? (
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <FileDown className="size-3.5" aria-hidden="true" />
      )}
      {rotulo}
    </button>
  );
}
