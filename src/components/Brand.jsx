import logo from "../../assets/logo.png";

export default function Brand({ light = false }) {
  const logoImage = <img alt="" className="brand-logo" src={logo} />;

  return (
    <a
      aria-label="CallMed início"
      className={`brand${light ? " brand-light" : ""}`}
      href="/"
    >
      {light ? <span className="brand-symbol">{logoImage}</span> : logoImage}
      <span>CallMed</span>
    </a>
  );
}
