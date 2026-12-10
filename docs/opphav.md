# Opphavslogg

Hvem og hva som har laget innholdet i spillet. Steam krever at innhold laget med AI oppgis, så alt nytt innhold får en linje her når det kommer inn i spillet.

| Innhold | Filer | Laget av | Verktøy | Dato | Merknad |
|---|---|---|---|---|---|
| Ekorn (modell og skjelett) | `tools/blender/squirrel.py` → `src/assets/models/squirrel.glb` | Claude (AI) etter Mortens valg av stil, positur og hale | Blender 5.3 styrt av Python-skript | 10.12.2026 | Formen er skrevet som kode, ikke generert fra bilder eller andres modeller. |
| Ekornets bevegelser | `src/view/squirrelModel.ts` | Claude (AI) | Kode (three.js) | 10.12.2026 | Animasjon i kode, ingen innspilte bevegelser. |
| Paper parachute og Silk parachute | `tools/blender/parachute.py` → `parachute.glb` | Claude (AI) | Blender 5.3 styrt av Python-skript | 10.12.2026 | Silk er samme form i rødt. |
| Snap trap | `tools/blender/snaptrap.py` → `snaptrap.glb` | Claude (AI) | Blender 5.3 styrt av Python-skript | 10.12.2026 | |
| Pels (lag utenpå modellen) | `src/view/models.ts` (`addFur`, `strandTexture`) | Claude (AI) | Kode, tegnet ved oppstart | 10.12.2026 | Ingen bildefil. |
| Filt-tekstur | `src/view/models.ts` (`fibreTexture`) | Claude (AI) | Kode, tegnet ved oppstart | 10.12.2026 | Ingen bildefil. |

Stilen Clay & felt ble valgt av Morten 10.12.2026 fra tre skisser (https://claude.ai/artifact/S6q11vMSKA2TiCb4C7iL5B).
