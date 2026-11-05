import './estilos-globais.css';

export const metadata = {
  title: 'Dashboard Pessoal',
  description: 'Segundo cérebro e ERP pessoal para uso local.',
};

export default function LayoutPrincipal({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
