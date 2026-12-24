// Agrupa o rótulo, o campo e a mensagem de erro de um formulário.
export default function CampoFormulario({ rotulo, idCampo, erro, children }) {
  return (
    <div>
      <label htmlFor={idCampo} className="rotulo-campo">
        {rotulo}
      </label>
      {children}
      {erro && (
        <p role="alert" className="mt-1.5 text-xs text-perigo">
          {erro.message}
        </p>
      )}
    </div>
  );
}
