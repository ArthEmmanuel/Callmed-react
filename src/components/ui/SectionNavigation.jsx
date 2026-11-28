export default function SectionNavigation({ items, active, onChange }) {
  return (
    <nav aria-label="Navegação principal" className="portal-nav">
      {items.map((item) => (
        <button
          aria-current={active === item.id ? "page" : undefined}
          className={active === item.id ? "active" : ""}
          data-section-id={item.id}
          key={item.id}
          onClick={() => onChange(item.id)}
          type="button"
        >
          <span aria-hidden="true">{item.icon}</span>
          {item.label}
        </button>
      ))}
    </nav>
  );
}
