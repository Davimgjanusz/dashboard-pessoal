// Agrupa o rótulo, o campo e a mensagem de erro de um formulário.
export default function CampoFormulario({ rotulo, idCampo, erro, children }) {
  return (
    <div>
      <label htmlFor={idCampo} className="mb-1.5 block text-sm font-medium text-slate-300">
        {rotulo}
      </label>
      {children}
      {erro && (
        <p role="alert" className="mt-1.5 text-xs text-red-400">
          {erro.message}
        </p>
      )}
    </div>
  );
}
