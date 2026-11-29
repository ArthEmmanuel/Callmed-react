import { useCallback, useEffect, useMemo, useState } from "react";
import { deleteAdminRecord, loadAdminData, saveAdminRecord } from "../../services/admin.js";
import { getAdminResourceConfig } from "./resourceConfig.js";
import AdminOverview from "./AdminOverview.jsx";
import AdminResourcePanel from "./AdminResourcePanel.jsx";
import AccessibilityPanel from "../accessibility/AccessibilityPanel.jsx";
import TopBar from "../dashboard/TopBar.jsx";
import SectionNavigation from "../ui/SectionNavigation.jsx";
import Feedback from "../ui/Feedback.jsx";
import Button from "../ui/Button.jsx";
import useSectionHistory from "../../hooks/useSectionHistory.js";
import AgendaCalendar from "../dashboard/AgendaCalendar.jsx";
import { getInitialSection } from "../../utils/browserHistory.js";

const ADMIN_SECTIONS = [
  { id: "overview", label: "Visão geral", icon: "◈" },
  { id: "users", label: "Usuários", icon: "◉" },
  { id: "patients", label: "Pacientes", icon: "♡" },
  { id: "doctors", label: "Médicos", icon: "✚" },
  { id: "clinics", label: "Clínicas", icon: "⌂" },
  { id: "specialties", label: "Especialidades", icon: "✳" },
  { id: "agenda", label: "Agenda", icon: "▦" },
  { id: "appointments", label: "Agendamentos", icon: "▦" },
  { id: "accessibility", label: "Acessibilidade", icon: "◎" },
];
const ADMIN_SECTION_IDS = ADMIN_SECTIONS.map((section) => section.id);
const ADMIN_RESOURCE_SECTION_IDS = new Set([
  "users",
  "patients",
  "doctors",
  "clinics",
  "specialties",
  "appointments",
]);

const EMPTY_DATA = {
  users: [],
  patients: [],
  doctors: [],
  clinics: [],
  specialties: [],
  appointments: [],
};

export default function AdminDashboard({ user, onLogout }) {
  const principal = `admin:${user.usuarioId || user.id}`;
  const [activeSection, setActiveSection] = useState(() =>
    getInitialSection("private", principal, ADMIN_SECTION_IDS, "overview"),
  );
  const navigateSection = useSectionHistory({
    area: "private",
    identity: principal,
    section: activeSection,
    setSection: setActiveSection,
    sections: ADMIN_SECTION_IDS,
    homeSection: "overview",
  });
  const closeAccessibility = useCallback(() => {
    navigateSection("overview");
    window.requestAnimationFrame(() => {
      document.querySelector('[data-section-id="overview"]')?.focus();
    });
  }, [navigateSection]);
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const refresh = useCallback(async () => {
    setLoadError("");
    setLoading(true);
    try {
      setData(await loadAdminData());
    } catch (requestError) {
      setLoadError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const normalizedData = useMemo(
    () => ({ ...data, adminName: user.nome }),
    [data, user.nome],
  );

  async function handleSave(resource, values, record) {
    await saveAdminRecord(resource, values, record);
    await refresh();
  }

  async function handleDelete(resource, record) {
    await deleteAdminRecord(resource, record);
    await refresh();
  }

  const config = ADMIN_RESOURCE_SECTION_IDS.has(activeSection)
    ? getAdminResourceConfig(activeSection, data)
    : null;

  return (
    <main className="app-shell admin-shell" id="conteudo" tabIndex={-1}>
      <TopBar onLogout={onLogout} role="admin" user={user} />
      <SectionNavigation
        active={activeSection}
        items={ADMIN_SECTIONS}
        onChange={navigateSection}
      />
      {loading ? (
        <div aria-live="polite" className="loading-inline admin-loading">
          Carregando dados administrativos da API...
        </div>
      ) : loadError ? (
        <section className="panel admin-load-error">
          <Feedback kind="error">{loadError}</Feedback>
          <p>
            Não foi possível carregar os dados administrativos. Verifique a
            conexão e a permissão da conta antes de tentar novamente.
          </p>
          <Button onClick={refresh} type="button">
            Tentar novamente
          </Button>
        </section>
      ) : activeSection === "overview" ? (
        <AdminOverview data={normalizedData} onNavigate={navigateSection} />
      ) : activeSection === "agenda" ? (
        <AgendaCalendar
          clinics={data.clinics}
          doctors={data.doctors}
          role="admin"
        />
      ) : activeSection === "accessibility" ? (
        <AccessibilityPanel onClose={closeAccessibility} />
      ) : (
        <AdminResourcePanel
          config={config}
          loading={loading}
          onDelete={handleDelete}
          onSave={handleSave}
          records={data[activeSection] || []}
          resource={activeSection}
        />
      )}

      <footer className="page-footer">
        CallMed <span>·</span> Painel administrativo com dados da API.
      </footer>
    </main>
  );
}
