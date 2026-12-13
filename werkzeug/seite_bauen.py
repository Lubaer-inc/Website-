"""Erzeugt index.html für lukasbaermann.de."""
import sys, html, json, re, unicodedata
W = sys.argv[1]

# Dreiergruppen in der Galerie (Nummern = Bilddateien werk-XX.jpg)
GRUPPEN = [
    [(22, "Nordlichter"), (18, "at Bächle"), (16, "Junge Väter")],
    [(21, "ZMF 2"), (19, "ZMF 1"), (23, "Sonntagsausfahrt")],
    [(13, "Casa di pietra"), (1, "Grechetto"), (12, "Erwartungen")],
    [(6, "Schröders"), (25, "Untitled"), (7, "Stammtisch")],
    [(31, "Après-Ski"), (11, "Gedanken an Sophia Loren"), (30, "D'Artagnan")],
    [(9, "Akt mit rotem Handtuch"), (8, "Der zweifache Eros"), (5, "Nach dem Tanzen")],
    [(3, "Zigarettenpause"), (17, "Selfcare"), (20, "Sommerabend")],
    [(35, "Das Schöne"), (36, "Das Wahre"), (37, "Das Gute")],
    [(32, "Barfuß"), (33, "Tommi"), (34, "1984")],
]
TECHNIK = "Ölpastell auf Malpapier, A3"
# Verkaufte Werke: in der Großansicht steht "verkauft" statt "anfragen"
VERKAUFT = {"D'Artagnan", "Après-Ski", "Barfuß", "Tommi", "1984", "Junge Väter", "Das Wahre", "Das Gute", "at Bächle", "Untitled", "Akt mit rotem Handtuch"}

def slug(s):
    for a, b in (("ä","ae"),("ö","oe"),("ü","ue"),("ß","ss"),("Ä","Ae"),("Ö","Oe"),("Ü","Ue")):
        s = s.replace(a, b)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

WERKE = [{"t": t, "src": f"bilder/werke/werk-{i:02d}.jpg", "th": f"bilder/werke/werk-{i:02d}-klein.jpg",
          "id": "werk-" + slug(t), "v": t in VERKAUFT} for g in GRUPPEN for i, t in g]
# Arbeitsfotos: drei Reihen wie im Portfolio (prozess-1 … prozess-9)
PROZESS = [{"t": f"Arbeitsprozess {i}", "src": f"bilder/atelier/prozess-{i}.jpg", "th": f"bilder/atelier/prozess-{i}.jpg"}
           for i in range(1, 10)]

def slots(liste, klasse, beschriftung):
    out = []
    for d in liste[:3]:
        if beschriftung:
            st = ('<span class="status verkauft">verkauft</span>' if d.get("v") else
                  f'<a class="status" href="mailto:art@lukasbaermann.de?subject=Anfrage%3A%20{html.escape(d["t"])}">anfragen</a>')
            cap = (f'\n          <figcaption><span class="werktitel">{html.escape(d["t"])}</span>'
                   f'<span class="technik">{TECHNIK}</span>{st}</figcaption>')
        else:
            cap = ""
        out.append(f'''        <figure class="slot {klasse}">
          <button class="bildknopf" aria-label="{html.escape(d["t"])} groß ansehen"><img src="{d["th"]}" alt="{html.escape(d["t"])}"></button>{cap}
        </figure>''')
    return "\n".join(out)

# Ausstellungen: (Jahr, Titel oder None = Titel folgt, Ort, Adresse, Zeitraum)  – neueste zuerst
AUSSTELLUNGEN = [
    ("2027", None, "Denizen House Eiswerk", "Köpenicker Straße 40, 10179 Berlin", "05/2027 bis 06/2027"),
    ("2026/27", "Drinnen & Draußen", "BIERLE Bar", "Schwabentorplatz 1, 79098 Freiburg im Breisgau", "10/2026 bis 01/2027"),
    ("2026", "Platonic Symposium: Formen der Liebe", "Westpfalz-Klinikum", "Hellmut-Hartert-Straße 1, 67655 Kaiserslautern", "01/2026 bis 04/2026"),
    ("2025", "Platonic Symposium", "Weingut und Brennerei Andreas Dilger", "Urachstraße 3, 79102 Freiburg im Breisgau", "06/2025 bis 08/2025"),
]
def _ausst_zeile(j, t, ort, adr, zeit):
    titel = f'<strong>{html.escape(t)}</strong>' if t else '<strong class="folgt">Ausstellungstitel folgt</strong>'
    stadt = adr.split(", ")[-1].split(" ", 1)[1].replace(" im Breisgau", "")
    return (f'      <li><span class="zeit">{zeit}</span>{titel}'
            f'<span class="ort">{html.escape(ort)}, {html.escape(stadt)}</span></li>')
ausst = "\n".join(_ausst_zeile(*a) for a in AUSSTELLUNGEN)

page = f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="favicon.ico" sizes="48x48">
<link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="favicon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<title>Lukas Bärmann – Künstler in Freiburg · Zeichnungen in Ölpastell</title>
<meta name="description" content="Lukas Bärmann – freischaffender Künstler in Freiburg im Breisgau. Figurative Zeichnungen in Ölpastellkreide.">
<link rel="canonical" href="https://lukasbaermann.de/">
<link rel="alternate" hreflang="de" href="https://lukasbaermann.de/">
<link rel="alternate" hreflang="en" href="https://lukasbaermann.de/en/">
<link rel="alternate" hreflang="x-default" href="https://lukasbaermann.de/">
<meta property="og:type" content="website">
<meta property="og:locale" content="de_DE">
<meta property="og:url" content="https://lukasbaermann.de/">
<meta property="og:title" content="Lukas Bärmann – Künstler in Freiburg">
<meta property="og:description" content="Figurative Zeichnungen in Ölpastell. Freischaffender Künstler in Freiburg im Breisgau.">
<meta property="og:image" content="https://lukasbaermann.de/bilder/vorschau.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">
{{"@context":"https://schema.org","@type":"Person","name":"Lukas Bärmann","url":"https://lukasbaermann.de/",
 "jobTitle":"Bildender Künstler","description":"Freischaffender Künstler in Freiburg im Breisgau, figurative Zeichnungen in Ölpastell.",
 "image":"https://lukasbaermann.de/bilder/vorschau.jpg","email":"mailto:art@lukasbaermann.de",
 "address":{{"@type":"PostalAddress","addressLocality":"Freiburg im Breisgau","addressCountry":"DE"}},
 "sameAs":["https://www.instagram.com/lukasbaermann/"]}}
</script>
<style>
  /* Keine externen Schriften oder Dienste (DSGVO-freundlich) */
  :root{{
    --bg:#ffffff; --ink:#141414; --muted:#7a7a7a; --line:#dcdcdc;
    --sans:"Helvetica Neue",Helvetica,Arial,sans-serif;
    --mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace;
    --rand:clamp(20px,6.5vw,100px);
  }}
  *{{box-sizing:border-box;margin:0;padding:0}}
  html{{scroll-behavior:smooth}}
  body{{background:var(--bg);color:var(--ink);font-family:var(--sans);font-weight:400;font-size:18px;line-height:1.55;-webkit-font-smoothing:antialiased}}
  a{{color:inherit;text-decoration:none}}
  img{{display:block;max-width:100%}}
  button{{font:inherit;color:inherit;background:none;border:0;cursor:pointer}}
  .rand{{padding-left:var(--rand);padding-right:var(--rand)}}
  :focus-visible{{outline:1px solid var(--ink);outline-offset:3px}}

  /* Kopf: schmal, bleibt oben, blendet sich beim Runterscrollen aus */
  header{{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.96);display:flex;justify-content:space-between;align-items:baseline;gap:20px;padding-top:30px;padding-bottom:26px;transition:transform .35s ease}}
  header.versteckt{{transform:translateY(-100%)}}
  .logo-h{{font:inherit;margin:0}}
  .logo{{font-size:clamp(1.6rem,2.6vw,2.25rem);font-weight:400;letter-spacing:-.035em}}
  nav{{display:flex;gap:28px;font-size:1rem}}
  nav a{{color:var(--muted);transition:color .2s}}
  nav a:hover,nav a.aktiv{{color:var(--ink)}}
  nav .sprache{{padding-left:22px;border-left:1px solid var(--line)}}
  .burger{{display:none;width:44px;height:44px;margin-right:-10px;position:relative}}
  .burger span{{position:absolute;left:10px;right:10px;height:1.5px;background:var(--ink);transition:transform .3s,opacity .3s}}
  .burger span:nth-child(1){{top:15px}} .burger span:nth-child(2){{top:21px}} .burger span:nth-child(3){{top:27px}}
  .menue-offen .burger span:nth-child(1){{transform:translateY(6px) rotate(45deg)}}
  .menue-offen .burger span:nth-child(2){{opacity:0}}
  .menue-offen .burger span:nth-child(3){{transform:translateY(-6px) rotate(-45deg)}}

  /* Abschnitte */
  section{{padding-top:140px;padding-bottom:20px;scroll-margin-top:20px}}
  .titel{{font-size:clamp(2.8rem,6.2vw,6.2rem);font-weight:400;letter-spacing:-.065em;line-height:.95;margin-left:-.04em}}
  .unterzeile{{font-size:clamp(1.1rem,1.6vw,1.35rem);font-weight:300;color:var(--muted);margin-top:28px}}
  .strich{{width:90px;height:1px;background:var(--line);margin:48px 0 34px}}

  /* Karussell: drei Bilder über die volle Breite, wechselnd (Werke und Arbeitsfotos) */
  #werke{{padding-top:0}}
  .buehne{{position:relative}}
  .reihe{{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));transition:opacity .7s ease}}
  .reihe.weg{{opacity:0}}
  .slot .bildknopf{{display:block;width:100%;padding:0;cursor:zoom-in}}
  .slot img{{width:100%;height:auto;object-fit:cover}}
  .slot.werk img{{aspect-ratio:1216/1600}}
  .slot.foto img{{aspect-ratio:1/1}}
  .slot figcaption{{font-size:.95rem;font-weight:300;text-align:center;padding:14px 16px 0}}
  .slot .werktitel,.slot .technik{{display:block}}
  .slot .technik{{color:var(--muted)}}
  .slot .status{{display:inline-block;margin-top:6px;font-size:.78rem;color:var(--muted);letter-spacing:.01em;border-bottom:1px solid var(--line);transition:color .2s,border-color .2s}}
  .slot a.status:hover{{color:var(--ink);border-color:var(--ink)}}
  .slot .status.verkauft{{border-bottom-color:transparent}}
  /* Verfügbarkeit: kleiner Punkt hinter "anfragen" (grün) bzw. "verkauft" (rot) */
  .slot .status,.gross-ansicht .anfrage{{position:relative}}
  .slot .status::after,.gross-ansicht .anfrage::after{{content:"";position:absolute;right:-12px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:#3f9b5f}}
  .slot .status.verkauft::after,.gross-ansicht .anfrage.verkauft::after{{background:#c8453c}}
  .pfeil{{position:absolute;top:0;bottom:0;width:12%;min-width:60px;display:flex;align-items:center;justify-content:center;z-index:3;opacity:0;transition:opacity .3s}}
  .pfeil svg{{width:44px;height:44px;stroke:#141414;stroke-width:1.2;fill:none;opacity:.45;transition:opacity .2s}}
  .pfeil.links{{left:0}} .pfeil.rechts{{right:0}}
  .buehne:hover .pfeil{{opacity:1}}
  .pfeil:hover svg{{opacity:.85}}
  @media (hover:none){{ .pfeil{{opacity:1}} .pfeil svg{{opacity:.35}} }}
  .punkte{{display:flex;justify-content:center;gap:10px;margin-top:30px}}
  .punkte button{{width:7px;height:7px;border-radius:50%;background:var(--line);padding:0}}
  .punkte button.aktiv{{background:var(--ink)}}
  /* Handy: schmale Fortschrittslinie statt Punkten */
  .fortschritt{{display:none;position:relative;width:120px;height:1px;background:var(--line);margin:34px auto 0}}
  .fortschritt span{{position:absolute;top:-.5px;left:0;height:2px;background:var(--ink);transition:left .45s ease,width .45s ease}}
  @media (max-width:760px){{ .punkte{{display:none}} .fortschritt{{display:block}} }}
  /* Handy: Werke liegen nebeneinander und gleiten beim Wischen durch; die Linie ist ein Schieberegler */
  .reihe.band{{display:flex;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none;transition:none}}
  .reihe.band::-webkit-scrollbar{{display:none}}
  .reihe.band .slot{{flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always}}
  .fortschritt{{touch-action:none;cursor:pointer}}
  .fortschritt::before{{content:"";position:absolute;left:-12px;right:-12px;top:-16px;bottom:-16px}}
  .fortschritt.zieht span{{height:3px;top:-1px;transition:none}}

  /* Arbeitsweise */
  .text{{font-size:clamp(1.1rem,1.5vw,1.35rem);font-weight:300;line-height:1.6;margin-bottom:60px}}
  #arbeitsweise .reihe{{gap:24px}}

  /* Ausstellungen, Presse, Kontakt: Inhalt links, Fotos rechts (alle gleich groß) */
  .zeile-foto{{display:grid;grid-template-columns:1.5fr 1fr;gap:clamp(30px,6vw,110px);align-items:start}}
  .zeile-foto.gespiegelt{{grid-template-columns:1fr 1.5fr}}
  .zeile-foto .foto{{width:100%;aspect-ratio:2/3;object-fit:cover}}
  .zeile-foto .titel{{margin-top:-.12em}}
  .liste{{list-style:none}}
  .liste li{{display:grid;grid-template-columns:110px 1fr;gap:20px;padding:16px 0}}
  .liste .jahr{{font-family:var(--mono);font-size:.85rem;color:var(--muted);padding-top:4px}}
  .liste strong{{font-weight:300}}
  .liste span{{display:block;font-weight:300;color:var(--muted)}}
  .ausst li{{display:block;padding:14px 0}}
  .ausst .zeit{{font-family:var(--mono);font-size:.78rem;color:var(--muted);margin-bottom:4px}}
  .ausst strong{{display:block;font-size:1.15rem}}
  .ausst .ort{{color:var(--muted)}}
  .liste .folgt{{color:var(--muted);font-style:italic}}
  .liste a{{border-bottom:1px solid var(--line)}}
  .liste a:hover{{border-color:var(--ink)}}

  /* Kontakt */
  #kontakt{{padding-bottom:100px}}
  #presse .strich,#ausstellungen .strich,#kontakt .strich{{margin:34px 0 22px}}
  #kontakt p{{font-weight:300;font-size:1.2rem;max-width:560px}}
  .kanaele{{list-style:none;margin-top:40px;display:grid;gap:18px}}
  .kanaele a{{display:inline-flex;align-items:center;gap:16px;font-size:clamp(1.4rem,2.4vw,2rem);font-weight:300;letter-spacing:-.02em;transition:color .2s}}
  .kanaele a:hover{{color:var(--muted)}}
  .kanaele svg{{width:30px;height:30px;flex:none;stroke:currentColor;stroke-width:1.3;fill:none}}

  footer{{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;padding-top:40px;padding-bottom:40px;font-family:var(--mono);font-size:.8rem;color:var(--muted)}}
  footer a{{margin-left:22px}}
  footer a:hover{{color:var(--ink)}}

  /* Großansicht */
  .gross-ansicht{{position:fixed;inset:0;background:rgba(255,255,255,.97);display:none;align-items:center;justify-content:center;flex-direction:column;z-index:50;padding:24px}}
  .gross-ansicht.offen{{display:flex}}
  .gross-ansicht img{{max-width:min(92vw,1000px);max-height:82vh;object-fit:contain}}
  .gross-ansicht .zeile{{margin-top:16px;font-size:.95rem;min-height:1.5em}}
  .gross-ansicht .zeile b{{font-weight:300}}
  .gross-ansicht .zeile span{{font-weight:300;color:var(--muted)}}
  .gross-ansicht .anfrage{{display:inline-block;margin-top:10px;font-size:.95rem;color:var(--muted);border-bottom:1px solid var(--line);transition:color .2s,border-color .2s}}
  .gross-ansicht .anfrage:hover{{color:var(--ink);border-color:var(--ink)}}
  .gross-ansicht .anfrage[hidden]{{display:none}}
  .gross-ansicht .anfrage.verkauft{{border:0;color:var(--muted);cursor:default}}
  .gross-ansicht .zu{{position:absolute;top:22px;right:28px;font-size:1rem;color:var(--muted)}}
  .gross-ansicht .zu:hover{{color:var(--ink)}}
  .gross-ansicht .pf{{position:absolute;top:50%;transform:translateY(-50%);font-size:2rem;font-weight:300;color:var(--muted);padding:20px}}
  .gross-ansicht .pf:hover{{color:var(--ink)}}
  .gross-ansicht .l{{left:8px}} .gross-ansicht .r{{right:8px}}

  @media (max-width:760px){{
    body{{font-size:16px}}
    header{{align-items:center;padding-top:16px;padding-bottom:14px;flex-wrap:wrap}}
    .burger{{display:block}}
    nav{{display:none;flex-basis:100%;flex-direction:column;gap:0;padding:18px 0 10px}}
    .menue-offen nav{{display:flex}}
    nav a{{font-size:1.6rem;font-weight:300;letter-spacing:-.02em;padding:6px 0;color:var(--ink)}}
    nav a.aktiv{{color:var(--muted)}}
    nav .sprache{{border:0;padding-left:0;margin-top:10px;font-size:1.1rem;color:var(--muted)}}
    section{{padding-top:80px}}
    .liste li{{grid-template-columns:1fr;gap:2px}}
    .zeile-foto,.zeile-foto.gespiegelt{{grid-template-columns:1fr}}
    footer{{flex-direction:column}} footer a{{margin:0 22px 0 0}}
    .zeile-foto.gespiegelt .foto{{order:2}}
  }}
  @media (prefers-reduced-motion:reduce){{ .reihe{{transition:none}} html{{scroll-behavior:auto}} }}
</style>
</head>
<body>

<header class="rand">
  <h1 class="logo-h"><a href="#" class="logo" aria-label="Lukas Bärmann">lukas bärmann</a></h1>
  <button class="burger" aria-label="menü öffnen" aria-expanded="false" aria-controls="menue"><span></span><span></span><span></span></button>
  <nav id="menue">
    <a href="#werke">werke</a>
    <a href="#arbeitsweise">arbeitsweise</a>
    <a href="#ausstellungen">ausstellungen</a>
    <a href="#presse">presse</a>
    <a href="#kontakt">kontakt</a>
    <a href="en/" class="sprache" lang="en" hreflang="en">en</a>
  </nav>
</header>

<main>
  <section id="werke" aria-label="werke">
    <div class="karussell" data-quelle="werke" data-art="werk">
      <div class="buehne">
        <button class="pfeil links" aria-label="vorherige werke"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button>
        <button class="pfeil rechts" aria-label="nächste werke"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button>
        <div class="reihe">
{slots(WERKE, "werk", True)}
        </div>
      </div>
      <div class="punkte"></div>
      <div class="fortschritt" aria-hidden="true"><span></span></div>
    </div>
  </section>

  <section id="arbeitsweise" class="rand">
    <h2 class="titel">arbeitsweise</h2>
    <p class="unterzeile">motive und vorgehen.</p>
    <div class="strich"></div>
    <p class="text">Ausgangspunkt meiner Arbeiten sind häufig beiläufige Situationen und Körperhaltungen, die ich im Alltag beobachte oder fotografisch festhalte. In der Zeichnung löse ich die Figuren zunehmend aus ihrem ursprünglichen Umfeld. Dabei geht es mir weniger um eine genaue Wiedergabe als um die Haltung, die Beziehung der Personen zueinander und die Stimmung des beobachteten Moments. Aus dieser Reduktion entwickelt sich anschließend die malerische Arbeit. Meine Werke entstehen in unterschiedlichen Techniken. Neben Acryl- und Ölmalereien bilden Zeichnungen mit Ölpastellkreide auf Leinwand oder Malkarton einen besonderen Schwerpunkt.</p>
    <div class="karussell" data-quelle="prozess" data-art="foto">
      <div class="buehne">
        <button class="pfeil links" aria-label="vorherige fotos"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button>
        <button class="pfeil rechts" aria-label="nächste fotos"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button>
        <div class="reihe">
{slots(PROZESS, "foto", False)}
        </div>
      </div>
      <div class="punkte"></div>
      <div class="fortschritt" aria-hidden="true"><span></span></div>
    </div>
  </section>

  <section id="ausstellungen" class="rand">
    <div class="zeile-foto">
      <div>
        <h2 class="titel">ausstellungen</h2>
        <p class="unterzeile">seit 2023 freischaffender künstler in freiburg.</p>
        <div class="strich"></div>
        <ul class="liste ausst">
{ausst}
        </ul>
      </div>
      <img class="foto" src="bilder/titel/ausstellung-2.jpg" alt="Lukas Bärmann mit Blumenvase in der Ausstellung" loading="lazy">
    </div>
  </section>

  <section id="presse" class="rand">
    <div class="zeile-foto gespiegelt">
      <img class="foto" src="bilder/titel/portrait.jpg" alt="Lukas Bärmann im Türrahmen" loading="lazy">
      <div>
        <h2 class="titel">presse</h2>
        <div class="strich"></div>
        <ul class="liste">
          <li><div class="jahr">01/2026</div><div><strong>Westpfalz-Klinikum</strong> – <a href="https://www.westpfalz-klinikum.de/presse/unsere-pressemitteilungen/formen-der-liebe" target="_blank" rel="noopener">„Formen der Liebe. Zeichnungen von Lukas Bärmann und Erold Sommer fangen reale Momente ein“</a><span>Pressemitteilung</span></div></li>
          <li><div class="jahr">01/2026</div><div><strong>Die Rheinpfalz</strong> – „Ausstellung im Westpfalz-Klinikum“<span>Ausgabe Kaiserslautern, 8. Januar 2026</span></div></li>
          <li><div class="jahr">01/2026</div><div><strong>Treffpunkt Pfalz</strong> – <a href="https://www.treffpunkt-pfalz.de/westpfalz/kunstausstellung-formen-der-liebe-von-januar-bis-maerz-2026-in-kaiserslautern/" target="_blank" rel="noopener">„Kunstausstellung ‚Formen der Liebe‘ von Januar bis März 2026 in Kaiserslautern“</a><span>5. Januar 2026</span></div></li>
          <li><div class="jahr">06/2025</div><div><strong>Badische Zeitung</strong> – „Kunstausstellung“<span>Ausgabe Freiburg, 25. Juni 2025</span></div></li>
        </ul>
      </div>
    </div>
  </section>

  <section id="kontakt" class="rand">
    <div class="zeile-foto">
      <div>
        <h2 class="titel">kontakt</h2>
        <div class="strich"></div>
        <p>Für Anfragen zu Werken, Ankäufen, Aufträgen oder Ausstellungen freue ich mich über eine Nachricht.</p>
        <ul class="kanaele">
          <li><a href="mailto:art@lukasbaermann.de"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="m3 6 9 7 9-7"/></svg>mail</a></li>
          <li><a href="https://www.instagram.com/lukasbaermann/" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r=".6" fill="currentColor" stroke="none"/></svg>instagram</a></li>
        </ul>
      </div>
      <img class="foto" src="bilder/titel/ausstellung-1.jpg" alt="Lukas Bärmann läuft durch die Ausstellung" loading="lazy">
    </div>
  </section>
</main>

<footer class="rand">
  <span>© copyright 2026 lukas bärmann</span>
  <span><a href="impressum.html">impressum</a><a href="datenschutz.html">datenschutz</a></span>
</footer>

<div class="gross-ansicht" id="gross" role="dialog" aria-modal="true" aria-label="bild groß">
  <button class="zu" id="zu">schließen</button>
  <button class="pf l" id="gl" aria-label="vorheriges bild">‹</button>
  <img id="grossbild" alt="">
  <p class="zeile"><b id="grosstitel"></b> <span id="grosstechnik"></span></p>
  <a class="anfrage" id="anfrage" href="mailto:art@lukasbaermann.de" data-anfragen="anfragen" data-verkauft="verkauft">anfragen</a>
  <button class="pf r" id="gr" aria-label="nächstes bild">›</button>
</div>

<script>
  const QUELLEN={{werke:{json.dumps(WERKE, ensure_ascii=False)}, prozess:{json.dumps(PROZESS, ensure_ascii=False)}}};
  const ruhig=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mailHref(w){{return 'mailto:art@lukasbaermann.de?subject='+encodeURIComponent('Anfrage: '+w.t)+'&body='+encodeURIComponent('Hallo Lukas,\\n\\nich interessiere mich für dein Werk „'+w.t+'“ ({TECHNIK}).\\n\\n');}}
  function laden(src){{return new Promise(r=>{{const i=new Image();i.onload=i.onerror=r;i.src=src;}});}}

  // Großansicht (für Werke mit Titel, für Fotos ohne)
  const gross=document.getElementById('gross'), gb=document.getElementById('grossbild'),
        gt=document.getElementById('grosstitel'), gtech=document.getElementById('grosstechnik');
  let gListe=[], gi=0, gWerk=false; const offen=()=>gross.classList.contains('offen');
  function oeffnen(liste,i,werk){{gListe=liste;gWerk=werk;gi=(i+liste.length)%liste.length;const w=liste[gi];
    gb.src=w.src;gb.alt=w.t;gt.textContent=werk?w.t:'';gtech.textContent=werk?'– {TECHNIK}':'';
    const an=document.getElementById('anfrage'); an.hidden=!werk;
    an.textContent=(werk&&w.v)?an.dataset.verkauft:an.dataset.anfragen; an.classList.toggle('verkauft',!!(werk&&w.v));
    if(werk&&w.v) an.removeAttribute('href');
    if(werk&&!w.v) an.href=mailHref(w);
    gross.classList.add('offen');if(werk&&w.id)history.replaceState(null,'','#'+w.id);}}
  function schliessen(){{gross.classList.remove('offen');history.replaceState(null,'',location.pathname);}}
  document.getElementById('zu').onclick=schliessen;
  document.getElementById('gl').onclick=()=>oeffnen(gListe,gi-1,gWerk);
  document.getElementById('gr').onclick=()=>oeffnen(gListe,gi+1,gWerk);
  gross.addEventListener('click',e=>{{if(e.target===gross)schliessen();}});
  document.addEventListener('keydown',e=>{{if(!offen())return;
    if(e.key==='Escape')schliessen();if(e.key==='ArrowLeft')oeffnen(gListe,gi-1,gWerk);if(e.key==='ArrowRight')oeffnen(gListe,gi+1,gWerk);}});

  // Karussell: Dreiergruppen über die volle Breite, wechseln automatisch
  const alleKarusselle=[];
  function karussell(el){{
    const basis=QUELLEN[el.dataset.quelle], art=el.dataset.art, werk=art==='werk';
    // Handy: in der Werke-Galerie zuerst "at Bächle", dann die übrigen in gewohnter Reihenfolge
    // Handy, Arbeitsfotos: Gruppenskizze, ausgemaltes Gruppenbild, Zeichnen im Garten | mittlere Reihe wie gehabt |
    // Zeichnen des sitzenden Mannes, Skizze, ausgemalter sitzender Mann
    const ordnung=n=>{{ if(n!==1) return basis;
      if(!werk) return [1,2,0,3,4,5,8,6,7].map(k=>basis[k]);
      const i=basis.findIndex(w=>w.t==='at Bächle');
      return i<0?basis:[basis[i],...basis.filter((_,k)=>k!==i)]; }};
    let liste=basis;
    const reihe=el.querySelector('.reihe'), punkte=el.querySelector('.punkte'), buehne=el.querySelector('.buehne'),
          regler=el.querySelector('.fortschritt'), linie=el.querySelector('.fortschritt span');
    let proSeite=0, seite=0, timer=null, pause=false;
    const band=()=>proSeite===1;          // Handy: Band zum Durchblättern
    const seiten=()=>Math.ceil(liste.length/proSeite);
    const idx=(s,k)=>(s*proSeite+k)%liste.length;
    const datei=w=>(werk&&innerWidth*devicePixelRatio/proSeite>560)?w.src:w.th;
    const REG=120; let stueck=14;
    function beschriften(f,w){{
      const img=f.querySelector('img'); img.alt=w.t;
      const c=f.querySelector('figcaption'); if(c){{c.querySelector('.werktitel').textContent=w.t;
        const lab=document.getElementById('anfrage').dataset, pl=c.querySelector('.status-platz');
        pl.innerHTML=w.v?'<span class="status verkauft"></span>':'<a class="status"></a>';
        const s=pl.firstChild; s.textContent=w.v?lab.verkauft:lab.anfragen; if(!w.v)s.href=mailHref(w);}}
      f.querySelector('.bildknopf').setAttribute('aria-label',w.t+' groß ansehen');
    }}
    const slotHtml=()=>`<figure class="slot ${{art}}"><button class="bildknopf"><img alt=""></button>${{werk?'<figcaption><span class="werktitel"></span><span class="technik">{TECHNIK}</span><span class="status-platz"></span></figcaption>':''}}</figure>`;
    function bauen(){{
      reihe.style.setProperty('--n',proSeite);
      reihe.classList.toggle('band',band());
      const n=liste.length, anzahl=band()?n+2:proSeite;   // Band: [Klon letztes] Werke… [Klon erstes]
      reihe.innerHTML=Array.from({{length:anzahl}},slotHtml).join('');
      const echt=k=>(k-1+n)%n;
      reihe.querySelectorAll('.bildknopf').forEach((b,k)=>b.onclick=()=>oeffnen(liste,band()?echt(k):idx(seite,k),werk));
      if(band()){{
        reihe.querySelectorAll('.slot').forEach((f,k)=>{{const w=liste[echt(k)],img=f.querySelector('img');
          if(k>2&&k<n+1)img.loading='lazy'; img.sizes='100vw'; img.srcset=w.th+' 532w, '+w.src+' 1216w'; img.src=w.th; beschriften(f,w);
          if(k===0||k===n+1)f.setAttribute('aria-hidden','true');}});
      }}
      stueck=Math.max(REG/seiten(),14); linie.style.width=stueck+'px';
      punkte.innerHTML=Array.from({{length:seiten()}},(_,i)=>`<button aria-label="gruppe ${{i+1}}"></button>`).join('');
      punkte.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{{zeige(i);neustart();}});
    }}
    function linieSetzen(anteil){{ linie.style.left=(Math.min(1,Math.max(0,anteil))*(REG-stueck))+'px'; }}
    async function zeige(s,sofort=false){{
      if(band()){{
        // s darf -1 bzw. n sein: dann wird zum Klon geblättert und danach unsichtbar ans andere Ende gesprungen
        const n=seiten(); s=Math.max(-1,Math.min(n,s)); seite=(s+n)%n;
        reihe.scrollTo({{left:(s+1)*reihe.clientWidth,behavior:(sofort||ruhig)?'instant':'smooth'}});
        if(sofort) linieSetzen(n>1?seite/(n-1):0);
        return;
      }}
      seite=(s+seiten())%seiten();
      const ws=Array.from({{length:proSeite}},(_,k)=>liste[idx(seite,k)]);
      const fertig=Promise.all(ws.map(w=>laden(datei(w))));
      if(!sofort&&!ruhig){{reihe.classList.add('weg');await new Promise(r=>setTimeout(r,700));}}
      await fertig;
      reihe.querySelectorAll('.slot').forEach((f,k)=>{{const w=ws[k]; f.querySelector('img').src=datei(w); beschriften(f,w);}});
      reihe.classList.remove('weg');
      punkte.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('aktiv',i===seite));
      linieSetzen(seiten()>1?seite/(seiten()-1):0);
      for(let k=0;k<proSeite;k++) laden(datei(liste[idx(seite+1,k)]));
    }}
    // Band: Linie folgt dem Wischen fließend
    let ruheTimer=null;
    function nachDemBlaettern(){{ if(!band()||zieht)return; const W=reihe.clientWidth, n=seiten(), pos=Math.round(reihe.scrollLeft/W);
      if(pos===0) reihe.scrollTo({{left:n*W,behavior:'instant'}});          // vom Anfang rückwärts -> letztes Werk
      else if(pos===n+1) reihe.scrollTo({{left:W,behavior:'instant'}});     // über das Ende hinaus -> wieder von vorne
    }}
    reihe.addEventListener('scroll',()=>{{ if(!band())return;
      const W=Math.max(1,reihe.clientWidth), n=seiten(), lage=reihe.scrollLeft/W-1;
      linieSetzen(n>1?lage/(n-1):0);
      seite=((Math.round(lage)%n)+n)%n;
      clearTimeout(ruheTimer); ruheTimer=setTimeout(nachDemBlaettern,140); }},{{passive:true}});
    reihe.addEventListener('scrollend',nachDemBlaettern);
    // Linie als Schieberegler
    let zieht=false;
    function ziehen(e){{ const r=regler.getBoundingClientRect();
      const anteil=Math.min(1,Math.max(0,(e.clientX-r.left-stueck/2)/(REG-stueck)));
      if(band()) reihe.scrollLeft=(1+anteil*(seiten()-1))*reihe.clientWidth;
      else {{ linieSetzen(anteil); }} return anteil; }}
    regler.addEventListener('pointerdown',e=>{{ zieht=true; pause=true; regler.classList.add('zieht'); regler.setPointerCapture(e.pointerId);
      reihe.style.scrollSnapType='none'; ziehen(e); }});
    regler.addEventListener('pointermove',e=>{{ if(zieht) ziehen(e); }});
    const loslassen=e=>{{ if(!zieht)return; zieht=false; regler.classList.remove('zieht'); reihe.style.scrollSnapType='';
      const anteil=ziehen(e); const ziel=Math.round(anteil*(seiten()-1)); pause=false; zeige(ziel); neustart(); }};
    regler.addEventListener('pointerup',loslassen); regler.addEventListener('pointercancel',loslassen);
    function neustart(){{clearInterval(timer); if(!ruhig) timer=setInterval(()=>{{
      const r=el.getBoundingClientRect(), sichtbar=r.bottom>0&&r.top<innerHeight;
      if(!pause&&sichtbar&&!document.hidden&&!offen())zeige(seite+1);}},6000);}}
    el.querySelector('.pfeil.links').onclick=()=>{{zeige(seite-1);neustart();}};
    el.querySelector('.pfeil.rechts').onclick=()=>{{zeige(seite+1);neustart();}};
    buehne.addEventListener('mouseenter',()=>pause=true); buehne.addEventListener('mouseleave',()=>pause=false);
    let x0=null;
    buehne.addEventListener('touchstart',e=>{{x0=e.touches[0].clientX; if(band())pause=true;}},{{passive:true}});
    buehne.addEventListener('touchend',e=>{{ if(band()){{pause=false;neustart();x0=null;return;}}
      if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;
      if(Math.abs(dx)>40){{zeige(seite+(dx<0?1:-1));neustart();}} x0=null;}});
    function anpassen(){{const n=innerWidth<760?1:3; if(n!==proSeite){{const w0=proSeite?liste[band()?seite:idx(seite,0)]:null;
      proSeite=n; liste=ordnung(n); const erstes=w0?Math.max(0,liste.indexOf(w0)):0;
      seite=Math.floor(erstes/proSeite); bauen(); requestAnimationFrame(()=>zeige(seite,true));}}}}
    addEventListener('resize',anpassen); anpassen(); neustart();
    alleKarusselle.push({{el,weiter:d=>{{zeige(seite+d);neustart();}}}});
  }}
  document.querySelectorAll('.karussell').forEach(karussell);
  // Pfeiltasten steuern das Karussell, das gerade im Bild ist
  document.addEventListener('keydown',e=>{{if(offen()||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
    const k=alleKarusselle.find(k=>{{const r=k.el.getBoundingClientRect();return r.top<innerHeight*.6&&r.bottom>innerHeight*.3;}});
    if(k)k.weiter(e.key==='ArrowRight'?1:-1);}});

  // Kopfzeile: beim Runterscrollen ausblenden, beim Hochscrollen zeigen
  const kopf=document.querySelector('header'); let yAlt=scrollY;
  const burger=document.querySelector('.burger');
  function menue(auf){{kopf.classList.toggle('menue-offen',auf);burger.setAttribute('aria-expanded',auf);burger.setAttribute('aria-label',auf?'menü schließen':'menü öffnen');}}
  burger.onclick=()=>menue(!kopf.classList.contains('menue-offen'));
  document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>menue(false)));
  addEventListener('scroll',()=>{{const y=scrollY; if(!kopf.classList.contains('menue-offen'))kopf.classList.toggle('versteckt',y>yAlt&&y>120); yAlt=y;}},{{passive:true}});
  // aktuellen Abschnitt im Menü markieren
  const links=[...document.querySelectorAll('nav a')];
  const beobachter=new IntersectionObserver(es=>es.forEach(e=>{{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('aktiv',a.getAttribute('href')==='#'+e.target.id));}}),
    {{rootMargin:'-45% 0px -50% 0px'}});
  document.querySelectorAll('main section').forEach(s=>beobachter.observe(s));

  // Direktlink auf ein Werk, z. B. lukasbaermann.de/#werk-grechetto
  const start=QUELLEN.werke.findIndex(w=>'#'+w.id===location.hash); if(start>=0) oeffnen(QUELLEN.werke,start,true);
</script>
</body>
</html>
'''
open(f"{W}/index.html", "w", encoding="utf-8").write(page)
print("ok")
