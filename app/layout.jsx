import './estilos-globais.css';

export const metadata = {
  title: 'Dashboard Pessoal',
  description: 'Segundo cérebro e ERP pessoal para uso local.',
};

// Aplica o tema salvo antes da primeira pintura, para a página não piscar.
const scriptTemaInicial = `(function(){try{var t=localStorage.getItem('dashboard-tema');if(t!=='escuro')t='claro';document.documentElement.setAttribute('data-theme',t);}catch(e){document.documentElement.setAttribute('data-theme','claro');}})();`;

export default function LayoutPrincipal({ children }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTemaInicial }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
