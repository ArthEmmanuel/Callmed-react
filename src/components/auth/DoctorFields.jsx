import { useEffect, useState } from "react";
import { getPublicSpecialties } from "../../services/directory.js";

export default function DoctorFields() {
  const [specialties, setSpecialties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPublicSpecialties()
      .then((records) => {
        if (active) {
          setSpecialties(records.filter((item) => item?.nome));
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="doctor-fields">
      <label>
        Especialidade
        <select defaultValue="" name="specialty" required disabled={loading || Boolean(error)}>
          <option disabled value="">
            {loading ? "Carregando catálogo..." : "Selecione no catálogo"}
          </option>
          {specialties.map((specialty) => (
            <option key={specialty.id || specialty.nome} value={specialty.nome}>
              {specialty.nome}
            </option>
          ))}
        </select>
        {error && <small role="alert">Não foi possível carregar o catálogo: {error}</small>}
        {!loading && !error && specialties.length === 0 && (
          <small role="status">O cadastro profissional está indisponível enquanto não houver especialidades ativas.</small>
        )}
      </label>
      <label>
        CRM
        <input
          autoComplete="off"
          name="crm"
          placeholder="Ex.: 123456-SP"
          required
        />
      </label>
      <small role="note">
        O perfil profissional fica pendente até a validação da clínica. Ele só aparece na busca depois da conferência do CRM e da especialidade.
      </small>
    </div>
  );
}
