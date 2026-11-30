import { callmedIcon, callmedLogo } from "../brandAssets.js";

export default function Brand({ light = false, symbol = false }) {
  const useSymbol = symbol || light;
  const source = useSymbol ? callmedIcon : callmedLogo;
  const logoImage = <img alt="" className="brand-logo" src={source} />;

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
