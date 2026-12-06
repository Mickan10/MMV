import { Link } from "react-router-dom";
import { usePageMeta } from "../hooks/usePageMeta";
import { useNoIndex } from "../hooks/useNoIndex";
import "./NotFound.css";

const NotFound = () => {
  usePageMeta("Sidan hittades inte", "Sidan du letar efter finns inte eller har flyttats.");
  useNoIndex();

  return (
    <main className="notfound-main">
      <div className="notfound-box">
        <p className="notfound-code">404</p>
        <h1 className="notfound-title">Sidan hittades inte</h1>
        <p className="notfound-text">
          Sidan du försökte nå finns inte, eller har flyttats. Kontrollera adressen eller gå
          tillbaka till startsidan.
        </p>
        <Link to="/" className="notfound-btn">
          Till startsidan
        </Link>
      </div>
    </main>
  );
};

export default NotFound;
