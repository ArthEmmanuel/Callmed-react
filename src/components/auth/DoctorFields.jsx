import { SPECIALTIES } from "../../constants/medical.js";

export default function DoctorFields() {
  return (
    <div className="doctor-fields">
      <label>
        Especialidade
        <select defaultValue="" name="specialty" required>
          <option disabled value="">
            Selecione sua especialidade
          </option>
          {SPECIALTIES.map((specialty) => (
            <option key={specialty} value={specialty}>
              {specialty}
            </option>
          ))}
        </select>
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
    </div>
  );
}
