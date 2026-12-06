import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// React Router byter bara ut sidans innehåll (push-state), det nollställer
// aldrig scrollpositionen av sig själv som en vanlig sidladdning gör. Utan
// den här skulle man annars hamna kvar på samma pixel-position på den nya
// sidan som man lämnade den förra på - särskilt märkbart på mobil där man
// ofta scrollat ner innan man öppnar menyn och väljer en ny sida.
export default function ScrollToTop() {
  const { pathname, state } = useLocation();

  useEffect(() => {
    // Några sidor (t.ex. Evenemang) vill själva scrolla till ett specifikt
    // event efter navigeringen - låt dem sköta det istället för att hoppa
    // till toppen här och sedan direkt hoppa vidare igen.
    if (state?.scrollTo) return;
    window.scrollTo(0, 0);
  }, [pathname, state]);

  return null;
}
