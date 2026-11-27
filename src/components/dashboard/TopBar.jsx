import Brand from "../Brand.jsx";
import Button from "../ui/Button.jsx";
import { roleLabel } from "../../utils/user.js";

export default function TopBar({ user, role, onLogout }) {
  return (
    <header className="topbar">
      <Brand />
      <div className="account">
        <div className="account-copy">
          <strong>{user.nome}</strong>
          <span>{roleLabel(role)}</span>
        </div>
        <Button onClick={onLogout} variant="quiet" type="button">
          Sair
        </Button>
      </div>
    </header>
  );
}
