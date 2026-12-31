import { BookOpen, Code2, Sparkles, Wallet } from 'lucide-react';

// Identidade do dashboard. Para renomear, altere só estas duas linhas.
export const NOME_APLICATIVO = 'Segundo Cérebro';
export const DESCRICAO_APLICATIVO = 'Dashboard pessoal';

// Módulos que aparecem na barra lateral, na ordem em que são listados.
export const MODULOS = [
  {
    href: '/celo',
    rotulo: 'Celo',
    descricao: 'Agente pessoal por voz: agenda, e-mails, notícias e o seu segundo cérebro.',
    Icone: Sparkles,
  },
  {
    href: '/desenvolvimento',
    rotulo: 'Desenvolvimento',
    descricao: 'Arquivos de referência, tecnologias e specs geradas com IA.',
    Icone: Code2,
  },
  {
    href: '/conhecimento',
    rotulo: 'Base de conhecimento',
    descricao: 'Matérias, arquivos importados e documentos próprios.',
    Icone: BookOpen,
  },
  {
    href: '/financas',
    rotulo: 'Finanças',
    descricao: 'Saldo, extrato, investimentos, assinaturas e metas com os números do banco.',
    Icone: Wallet,
  },
];
