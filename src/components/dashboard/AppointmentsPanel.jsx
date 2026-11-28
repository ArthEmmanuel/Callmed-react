import AgendaCalendar from "./AgendaCalendar.jsx";

export default function AppointmentsPanel({ role }) {
  return <AgendaCalendar clinics={[]} doctors={[]} role={role} />;
}
