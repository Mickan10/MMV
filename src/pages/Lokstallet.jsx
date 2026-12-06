import { useState, useEffect, useRef, useCallback } from "react";
import "./Lokstallet.css";
import { usePageMeta } from "../hooks/usePageMeta";
import { db } from "../firebaseConfig";
import { collection, getDocs } from "firebase/firestore";
import { Link } from "react-router-dom";
import img3 from "../assets/loklokal.jpg";
import imgTestlokis from "../assets/testlokis.jpg";

function ReviewsSection({ reviews }) {
  if (reviews.length === 0) return null;

  return (
    <section className="reviews-section section-fade">
      <div className="reviews-container">
        <div className="inner-deco reviews-heading">
          <h3>Vad våra gäster säger</h3>
        </div>

        <div className="reviews-grid">
          {reviews.map((review) => (
            <article key={review.id} className="review-card">
              <div className="review-stars" aria-label={`${review.rating} av 5 stjärnor`}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <span key={i} className={`review-star ${i < review.rating ? "filled" : ""}`}>★</span>
                ))}
              </div>
              <p className="review-text">&ldquo;{review.text}&rdquo;</p>
              <p className="review-author">{review.name}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const CAROUSEL_DAYS = ["Söndag", "Måndag", "Tisdag", "Onsdag", "Torsdag", "Fredag", "Lördag"];

function formatCarouselDate(dateObj) {
  if (!dateObj || Number.isNaN(dateObj.getTime())) return "";
  const day = CAROUSEL_DAYS[dateObj.getDay()];
  const date = String(dateObj.getDate()).padStart(2, "0");
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  return `${day} ${date}/${month}`;
}

// Tar bort ett eventuellt "| Lokstallet" (eller bara "Lokstallet") i slutet
// av titeln, så karusellen inte visar "BANDET | LOKSTALLET" – bara "BANDET".
function stripLokstalletSuffix(title) {
  if (!title) return title;
  return title.replace(/\s*\|?\s*lokstallet\s*$/i, "").trim();
}

function ImageCarousel({ pinnedEvents, loading }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // Bildernas egna bredd/höjd-förhållande, uppmätt när varje bild laddats.
  // Används på mobil så att karusell-boxen får exakt samma form som bilden –
  // ingen beskärning, ingen tom bakgrund runt den.
  const [ratios, setRatios] = useState({});
  const lastRatioRef = useRef(null);

  const slides = pinnedEvents.map((e) => ({
    key: e.id,
    src: e.image,
    title: stripLokstalletSuffix(e.title),
    date: formatCarouselDate(e.date?.toDate ? e.date.toDate() : new Date(e.date)),
  }));

  const count = slides.length;
  const prev = useCallback(() => setIndex((i) => (i - 1 + count) % count), [count]);
  const next = useCallback(() => setIndex((i) => (i + 1) % count), [count]);

  useEffect(() => {
    setIndex(0);
  }, [count]);

  useEffect(() => {
    if (paused || count < 2) return;
    const t = setInterval(next, 5000);
    return () => clearInterval(t);
  }, [paused, next, count]);

  const current = slides[index];

  if (!current) {
    // Innan Firestore-eventen hunnit laddas reserverar vi ändå karusellens
    // plats (tom, mörk box) istället för att rendera ingenting - annars
    // dyker hela sektionen plötsligt upp och knuffar innehållet under när
    // datan väl kommer, vilket syns som ett "blink".
    if (loading) {
      return (
        <section className="carousel-section" aria-hidden="true">
          <div className="carousel-stage" />
        </section>
      );
    }
    return null;
  }

  // Återanvänd senast kända förhållande medan en ny bild laddar, istället
  // för att falla tillbaka på ett generiskt standardförhållande - annars
  // hinner boxen krympa/växa i onödan precis innan rätt storlek är känd.
  const stageRatio = ratios[current.key] ?? lastRatioRef.current;
  if (ratios[current.key]) lastRatioRef.current = ratios[current.key];

  const handleImageLoad = (slideKey, e) => {
    const { naturalWidth, naturalHeight } = e.target;
    if (!naturalWidth || !naturalHeight) return;
    // Klämmer ratio mellan ett högt porträttformat och ett brett panorama,
    // så en extrem affisch inte gör boxen orimligt hög eller tunn.
    const raw = naturalWidth / naturalHeight;
    const ratio = Math.min(2, Math.max(0.68, raw));
    setRatios((prev) => (prev[slideKey] ? prev : { ...prev, [slideKey]: ratio }));
  };

  return (
    <section
      className="carousel-section"
      aria-label="Bildgalleri"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="carousel-stage" style={stageRatio ? { "--carousel-ar": stageRatio } : undefined}>
        {slides.map((slide, i) => (
          <div key={slide.key} className={`carousel-slide${i === index ? " carousel-slide--active" : ""}`}>
            <img
              src={slide.src}
              alt={slide.title}
              onLoad={(e) => handleImageLoad(slide.key, e)}
              fetchPriority={i === index ? "high" : "low"}
              loading={i === index ? "eager" : "lazy"}
            />
          </div>
        ))}

        <div className="carousel-overlay" />

        <div className="carousel-caption">
          {current.date ? (
            <span className="carousel-date">{current.date}</span>
          ) : (
            <span className="carousel-eyebrow">Lokstallet</span>
          )}
          <h2 className="carousel-title">{current.title}</h2>
        </div>

        {count > 1 && (
          <>
            <button className="carousel-btn carousel-btn--prev" onClick={prev} aria-label="Föregående bild">‹</button>
            <button className="carousel-btn carousel-btn--next" onClick={next} aria-label="Nästa bild">›</button>

            <div className="carousel-dots" role="tablist" aria-label="Välj bild">
              {slides.map((slide, i) => (
                <button
                  key={slide.key}
                  type="button"
                  className={`carousel-dot${i === index ? " carousel-dot--active" : ""}`}
                  onClick={() => setIndex(i)}
                  aria-label={`Visa bild ${i + 1}`}
                  aria-current={i === index}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

// Enkelt bildspel för "Lokalen"-sektionen – bara bilder som korsar in i
// varandra, inga titlar/datum som i hero-karusellen ovan.
const LOKAL_IMAGES = [
  { src: img3, alt: "Lokstallets lokaler" },
  { src: imgTestlokis, alt: "Lokstallet – interiör" },
];

function LokalSlideshow() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = LOKAL_IMAGES.length;

  useEffect(() => {
    if (paused || count < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => clearInterval(t);
  }, [paused, count]);

  return (
    <div
      className="lokal-image-wrap"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {LOKAL_IMAGES.map((img, i) => (
        <img
          key={img.src}
          src={img.src}
          alt={img.alt}
          className={`lokal-slide${i === index ? " lokal-slide--active" : ""}`}
          loading={i === 0 ? "eager" : "lazy"}
          fetchPriority={i === 0 ? "low" : "low"}
        />
      ))}

      {count > 1 && (
        <div className="lokal-slide-dots" role="tablist" aria-label="Välj bild">
          {LOKAL_IMAGES.map((img, i) => (
            <button
              key={img.src}
              type="button"
              className={`lokal-slide-dot${i === index ? " lokal-slide-dot--active" : ""}`}
              onClick={() => setIndex(i)}
              aria-label={`Visa bild ${i + 1}`}
              aria-current={i === index}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const Lokstallet = () => {
  usePageMeta("Din scen i Skövde", "Lokstallet – en unik kulturlokal i Skövde för konserter, teater, föreläsningar och privata evenemang.");
  const [events, setEvents] = useState([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [reviews, setReviews] = useState([]);
  const lineRef = useRef(null);

  const fetchReviews = async () => {
    try {
      const snapshot = await getDocs(collection(db, "reviews"));
      setReviews(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error("Fetch reviews error:", err);
    }
  };

  const fetchEvents = async () => {
    try {
      const snapshot = await getDocs(collection(db, "events"));
      let eventList = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

      const toMinutes = (t) => {
        if (!t) return 9999;
        const s = String(t).trim().replace(".", ":");
        const [hh, mm] = s.split(":");
        const h = Number(hh);
        const m = Number(mm ?? 0);
        if (Number.isNaN(h) || Number.isNaN(m)) return 9999;
        return h * 60 + m;
      };

      eventList.sort((a, b) => {
        const da = a.date?.toDate ? a.date.toDate() : new Date(a.date);
        const dbb = b.date?.toDate ? b.date.toDate() : new Date(b.date);

        da.setHours(0, 0, 0, 0);
        dbb.setHours(0, 0, 0, 0);

        const diff = da - dbb;
        if (diff !== 0) return diff;

        return toMinutes(a.time) - toMinutes(b.time);
      });

      setEvents(eventList);
    } catch (err) {
      console.error("Fetch events error:", err);
    } finally {
      setEventsLoaded(true);
    }
  };

  useEffect(() => {
    // Eventen styr karusellen och "På scen hos oss" - det som syns direkt
    // när man kommer in på sidan. Recensionerna längre ner hämtas först
    // efter att eventen är klara, så de inte konkurrerar om nätverket med
    // det som faktiskt är synligt vid första anblicken.
    (async () => {
      await fetchEvents();
      fetchReviews();
    })();
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries, observerInstance) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("animate");
            observerInstance.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.2 }
    );

    const elements = document.querySelectorAll(".section-fade, .inner-line");
    elements.forEach((el) => observer.observe(el));

    return () => {
      elements.forEach((el) => observer.unobserve(el));
    };
  }, [reviews]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const visibleEvents = events.filter((event) => {
    if (event.hidden) return false;

    const dateObj = event.date?.toDate ? event.date.toDate() : new Date(event.date);
    return dateObj >= today;
  });

  const featuredEvents = visibleEvents.slice(0, 6);
  const pinnedEvents = visibleEvents.filter((event) => event.pinned && event.image);

  return (
    <main className="lokstallet-main">
      <ImageCarousel pinnedEvents={pinnedEvents} loading={!eventsLoaded} />

      <section id="home-events">
        <div className="home-events-container">
          <div className="home-events-header">
            <div ref={lineRef} className="inner-line">
              <h2>På scen hos oss</h2>
            </div>

            <Link to="/evenemang-lokstallet" className="home-event-btn">
              Se fler evenemang
            </Link>
          </div>

          <div className="home-events">
            {eventsLoaded && featuredEvents.length === 0 && (
              <p className="no-events-text">
                Just nu finns inga publicerade evenemang. Håll utkik – programmet uppdateras löpande.
              </p>
            )}

            {featuredEvents.map((event) => {
              const dateObj = event.date?.toDate ? event.date.toDate() : new Date(event.date);

              return (
                <article key={event.id} className="home-event">
                  {event.image && (
                    <img src={event.image} alt={event.title} className="home-event-img" />
                  )}

                  <div className="home-event-content">
                    <span className="home-event-date">
                      {String(dateObj.getDate()).padStart(2, "0")}/
                      {String(dateObj.getMonth() + 1).padStart(2, "0")}
                    </span>

                    <div className="home-event-info">
                      <h3 className="home-event-title">{event.title}</h3>

                      {event.description && (
                        <p className="home-event-desc">
                          {event.description.length > 120
                            ? event.description.substring(0, 120) + "..."
                            : event.description}
                        </p>
                      )}

                      <Link
                        to="/evenemang-lokstallet"
                        state={{ scrollTo: `event-${event.id}` }}
                        className="homes-btn"
                      >
                        Läs mer & biljetter
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <ReviewsSection reviews={reviews} />

      <section className="lokal-section section-fade">
        <div className="lokal-left">
          <div className="inner-deco">
            <h3>Lokalen</h3>
          </div>
          <p>
            Lokalen är utrustad med en större scen på 5 × 5 meter som kan byggas ut till 7 × 6 meter.
            I lokalen finns bar, garderob, kök, projektorer och sittplatser samt en mindre
            konferensdel på bottenplan.
          </p>
          <p>
            Bord och sittplatser möbleras utifrån behov och arrangemangets utformning. Det går att
            hyra hela lokalen, bottenplanet eller köket separat beroende på upplägg.
          </p>
        </div>

        <div className="lokal-center">
          <LokalSlideshow />
        </div>
      </section>
    </main>
  );
};

export default Lokstallet;
