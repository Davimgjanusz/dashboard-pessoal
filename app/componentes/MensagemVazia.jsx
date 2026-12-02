export default function MensagemVazia({ titulo, descricao }) {
  return (
    <div className="estado-vazio">
      <p className="text-sm font-medium text-texto">{titulo}</p>
      {descricao && <p className="mt-1 text-sm text-texto-fraco">{descricao}</p>}
    </div>
  );
}
