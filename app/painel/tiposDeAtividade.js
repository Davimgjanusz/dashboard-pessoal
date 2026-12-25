import { BrainCircuit, Code2, FileCode2, FileDown, FileText, FolderDown } from 'lucide-react';

// Como cada tipo de item aparece no painel: na lista de atividade e no detalhe do gráfico.
export const TIPOS_DE_ATIVIDADE = {
  projeto: { rotulo: 'Projeto criado', plural: 'projetos', singular: 'projeto', href: '/desenvolvimento', Icone: Code2 },
  spec: { rotulo: 'Spec gerada', plural: 'specs', singular: 'spec', href: '/desenvolvimento', Icone: FileCode2 },
  arquivoReferencia: {
    rotulo: 'Arquivo de referência',
    plural: 'arquivos de referência',
    singular: 'arquivo de referência',
    href: '/desenvolvimento',
    Icone: FolderDown,
  },
  documento: { rotulo: 'Documento escrito', plural: 'documentos', singular: 'documento', href: '/conhecimento', Icone: FileText },
  arquivoConhecimento: {
    rotulo: 'Arquivo importado',
    plural: 'arquivos importados',
    singular: 'arquivo importado',
    href: '/conhecimento',
    Icone: FileDown,
  },
  nota: { rotulo: 'Nota do Celo', plural: 'notas do Celo', singular: 'nota do Celo', href: '/celo', Icone: BrainCircuit },
};
