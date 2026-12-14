# RAMS Park 3D

Interaktive 3D-Web-App des Galatasaray-Stadions (Three.js, Vite).

## Starten
```
npm install
npm run dev      # Entwicklung
npm run build    # fertige Seite in dist/
```

## Aufbau
- `index.html` – Oberfläche
- `src/app.js` – Stadion, Sitze, Umgebung, Bedienung, Spieltag
- `src/moments.js` – nachgestellte Tore (Daten: Ballflug, Laufwege)
- `src/rig.js` – Spielerfiguren mit Lauf- und Jubelanimation
- `src/store.js` – Speicher im Browser (eigene Klänge, eigene Fotos)
- `public/data/umgebung.json` – Gebäude, Straßen, Bäume, Gelände (Overture Maps ODbL, GEM-15 CC BY 4.0)
- `public/data/blocks.json` – 84 Blöcke (Nummern laut gsplan.org)

Nicht belegte Werte sind geschätzt; die App listet sie unter „Was ist geschätzt?“.
Der Ordner `private/` ist für Material ohne Weitergaberecht und wird von Git ignoriert.

## Hinweis
Inoffizielles Fanprojekt, nicht mit Galatasaray SK oder dem Stadionbetreiber verbunden. Keine offiziellen Logos, Wappen, Fangesänge oder Spielaufnahmen enthalten.

Kartendaten © Overture Maps Foundation (ODbL). Höhenmodell Google GEM-15 und Baumhöhen Meta/WRI (CC BY 4.0).

## Online ansehen
Nach jedem Push auf `main` baut GitHub Actions die Seite und veröffentlicht sie über GitHub Pages:
https://efe-oeztuerk.github.io/RamsPark/
