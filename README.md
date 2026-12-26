<p align="center"><img src="assets/geoian-logo.svg" alt="GeoIAN" height="56"></p>

# SQM 3D · Atlas geoambiental de litio, yodo y nitratos

[![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-E8772A?logo=github)](https://ayam-arias.github.io/geo-sqm/)
[![Datos](https://github.com/ayam-arias/geo-sqm/actions/workflows/update.yml/badge.svg)](https://github.com/ayam-arias/geo-sqm/actions/workflows/update.yml)
![Licencia](https://img.shields.io/badge/licencia-MIT-1B2A4A)

Plataforma abierta en 3D de las faenas de SQM en el Norte Grande de Chile, creada para el **curso de fotogrametría con drones** (terreno: **Coya Sur – María Elena**, Región de Antofagasta).

**Demo:** https://ayam-arias.github.io/geo-sqm/ · **Proceso 3D:** https://ayam-arias.github.io/geo-sqm/proceso.html

## Qué incluye

| Módulo | Contenido |
|---|---|
| Mapa 3D | Terreno 3D, imágenes Esri y Sentinel-2 por año (2018–2024), maquetas 3D esquemáticas de 9 faenas (pozas, pilas, plantas, puerto), rutas logísticas animadas y aducción de agua de mar TEA. |
| Medio ambiente | Humedales y áreas protegidas (Soncor/Chaxa, Llamara, Tamarugal, Quillagua), zona saturada MP10 de María Elena, uso de suelo ESA WorldCover, MP10/MP2,5 (CAMS) y evapotranspiración FAO-56 en vivo. |
| Amenazas | Sismicidad USGS del último año (puntos y columnas 3D), grandes terremotos, volcanes y aluviones históricos; cálculo por faena (sismos a ≤ 50 km, volcán y humedal más cercanos). |
| Panel de faenas | `faenas.html`: tarjetas con imagen satelital, superficie informada (km²), estado y gráficos; clic → 3D real. |
| Sitio real 3D | Relieve real (AWS Terrain Tiles) con imagen satelital real (Esri World Imagery) de cada faena, hasta 2,2 m/px, con exageración vertical, pozas detectadas por color y levantadas en 3D (km² estimados), hora del día (día, tarde, atardecer, noche) y captura PNG. Las posiciones se ajustan automáticamente a OpenStreetMap. |
| Proceso 3D | Laboratorio Three.js: salmuera → pozas de evaporación → concentrado de litio; caliche → pila de lixiviación → yodo prilado. |
| Dron | Carga de fotos JPG con GPS (huella estimada con altura y rumbo DJI) y ortomosaicos/DSM GeoTIFF directo en el navegador; exportación GeoJSON; galería compartida vía `data/drone/manifest.json`. |
| Fotos locales | Imágenes georreferenciadas de Wikimedia Commons con autor y licencia. |
| Huellas reales | Polígonos de OpenStreetMap (Overpass) extruidos en 3D, en vivo o desde caché semanal. |

## Estructura

```
index.html · proceso.html
assets/  styles.css · app.js · modelos.js · drone.js · proceso.js · geoian-logo.svg · favicon.svg
data/    faenas.json · ambiente.json · produccion.json · fuentes.json · sismos.json · osm_faenas.geojson · drone/manifest.json
scripts/pipeline.py
.github/workflows/update.yml
```

## Datos y cascada

`JSON del repositorio (GitHub Actions) → API en vivo → demo sintética etiquetada`. El workflow actualiza sismos cada 6 h y OSM cada lunes, y hace commit solo si hay cambios.

## Cómo publicar imágenes de dron del curso

1. Exporta el ortomosaico a PNG/JPG en EPSG:4326 (≤ 8 MB) o reduce las fotos a 1600 px.
2. Súbelas a `data/drone/`.
3. Agrega una entrada en `data/drone/manifest.json`:
   ```json
   {"tipo":"orto","nombre":"Coya Sur vuelo 1","autor":"Curso","url":"data/drone/coya_orto.png","bounds":[-69.64,-22.41,-69.62,-22.40]}
   {"tipo":"foto","nombre":"DJI_0001","autor":"Curso","url":"data/drone/DJI_0001.jpg","lat":-22.405,"lon":-69.628,"alt":80,"rumbo":120}
   ```

## Fuentes principales (APA 7)

- SQM. (2026). *Operaciones en Chile*. https://sqm.com/en/acerca-de-sqm/informacion-corporativa/nuestras-faenas/
- Torres, D., Pérez, K., Galleguillos Madrid, F. M., Leiva, W. H., Gálvez, E., Salinas-Rodríguez, E., Gallegos, S., Jamett, I., Castillo, J., Saldana, M., & Toro, N. (2024). Salar de Atacama lithium and potassium productive process. *Metals, 14*(10), 1095. https://doi.org/10.3390/met14101095
- Ministerio Secretaría General de la Presidencia. (1998). *DS N° 164: Plan de Descontaminación para las localidades de María Elena y Pedro de Valdivia*.
- U.S. Geological Survey. (2026). *Earthquake Catalog API*. https://earthquake.usgs.gov/fdsnws/event/1/
- Zanaga, D., et al. (2022). *ESA WorldCover 10 m 2021 v200*. https://doi.org/10.5281/zenodo.7254221

Lista completa en `data/fuentes.json` y en el botón **Fuentes** del atlas.

## Stack

MapLibre GL JS 4 · Three.js 0.160 · Chart.js 4 · exifr · geotiff.js · proj4js · Python + GitHub Actions · GitHub Pages.

## Avisos

- Coordenadas aproximadas y maquetas **esquemáticas** construidas con parámetros publicados; no representan la geometría real ni información interna de ninguna empresa.
- Interfaz con la paleta GeoIAN. Proyecto educativo personal **sin vínculo oficial** con SQM, NovaAndino Litio ni Codelco. No usa logos de terceros.
- Sentinel-2 cloudless © EOX (CC BY-NC-SA 4.0, uso no comercial); ESA WorldCover (CC BY 4.0); © OpenStreetMap (ODbL); imágenes Esri según sus términos.

## Créditos y autor

**Ian Arias Carrasco · GeoIAN · Análisis Geoespacial**
[GitHub](https://github.com/ayam-arias) · [LinkedIn](https://www.linkedin.com/in/ian-arias/) · [Portafolio](https://ayam-arias.github.io)

Ecosistema GeoIAN: [Chile 3D](https://ayam-arias.github.io/chile-3d/) · [Geo Cencosud](https://ayam-arias.github.io/geo-cencosud/) · [GNSS CTI00335](https://ayam-arias.github.io/gnss-cti00335/)

## Uso de IA

Parte del código y de los textos se desarrolló con asistencia de Claude (Anthropic). El autor es responsable del contenido.

## Cómo citar

Arias-Carrasco, I. (2026). *SQM 3D: atlas geoambiental de litio, yodo y nitratos* [Software]. GitHub. https://github.com/ayam-arias/geo-sqm

GitHub también entrega la cita en APA y BibTeX con el botón "Cite this repository".
