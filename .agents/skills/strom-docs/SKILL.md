---
name: strom-docs
description: >-
  Pravidla psaní, kontroly a revize dokumentace projektu STROM v `web_viewer/dokumentace/`.
  Použij při úpravách dokumentace, přidávání souborů do projektu nebo při kontrole přes `check_documentation.py`.
---

# Dokumentace projektu STROM

- Aktuální definice obsahu a vzhledu jsou v `web_viewer/dokumentace/moje`, technické postupy v `system`, `starsi` je archiv.
- `architektura_obsahu.md` je jen krátký rozcestník kapitol (Text, Okna, Vzhled, Ovládací prvky, Elementy).
- `moje/okna.md` = obsah a chování oken; `moje/vzhled_oken.md` = replikovatelný vzhled; `moje/elementy.md` = linky, částice a reakce; `moje/prvky.md` = ovládání; `moje/texty.md` = samostatné texty.
- Každou věc definuj jednou a odkazuj na ni. Změny definovaného chování a schváleného vzhledu promítni do příslušných definic.
- Piš stručně, bez duplicit a bez interních názvů v uživatelských definicích (schválené tagy jsou výjimka).
- Historii změn vede Git. Do `zmeny.md` zapisuj jen významné otevřené úkoly nebo důležité výsledky ověření s přesným rozsahem; existující YAML frontmatter v dokumentech ponech bez rozšiřování a udržuj ho syntakticky platný.
- Před přidáním nebo přesunem souboru ve `web_viewer/` přečti `web_viewer/dokumentace/struktura_projektu.md` a po změně uspořádání aktualizuj cesty i přehled.
- Volitelná diagnostika: `python web_viewer/tools/check_documentation.py --files cesta1 cesta2`.
- Úplnou revizi webu spouštěj jen na výslovné vyžádání; report patří do `web_viewer/old/revize_dokumentace.md`.
