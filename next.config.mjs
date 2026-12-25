// Por padrão, o Next recusa requisições de Server Actions acima de 1 MB.
// O limite aqui é maior que o de upload por arquivo (50 MB), com folga para o multipart.
const configuracao = {
  serverExternalPackages: ['pdf-parse'],
  // A volta do login do Google traz um código no endereço: não aparece no terminal.
  logging: { incomingRequests: { ignore: [/^\/api\/google\/retorno/] } },
  experimental: {
    serverActions: {
      bodySizeLimit: '60mb',
    },
  },
};

export default configuracao;
