import { Link } from "react-router-dom";
import { usePageMeta } from "../hooks/usePageMeta";
import "./OmOss.css";

const OmOss = () => {
  usePageMeta("Om oss", "Om Lokstallet – en evenemangs- och kulturscen i centrala Skövde.");

  return (
    <main className="omoss-main">
      <div className="omoss-hero">
        <p className="omoss-tagline">Musik. Evenemang. Möten.</p>
        <h1 className="omoss-title">Om oss</h1>
        <p className="omoss-lead">
          Lokstallet är en evenemangs och kulturscen i centrala Skövde. Här arrangeras konserter,
          föreställningar, företagsevent och privata tillställningar i en lokal som byggts om för
          konserter, evenemang och möten. Lokalen är öppen och flexibel med scen, bar, garderob,
          kök och modern teknik på plats.
        </p>
        <p className="omoss-lead">
          Utforska aktuella evenemang, hitta din nästa upplevelse eller upptäck möjligheterna med
          Lokstallet som eventlokal. Kontakta oss om du vill veta mer eller boka visning av lokalen.
        </p>

        <div className="omoss-actions">
          <Link to="/evenemang-lokstallet" className="omoss-btn">
            Se aktuella evenemang
          </Link>
        </div>
      </div>
    </main>
  );
};

export default OmOss;
