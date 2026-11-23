---
name: strom-kapitola
description: >-
  Pravidla pro návrh, úpravu a převod kapitol, informačních oken a UI komponent ve `web_viewer/`.
  Použij při tvorbě nebo převodu kapitoly podle vzoru, úpravách společného systému oken nebo novém návrhu UI.
---

# Kapitoly, okna a UI komponenty

- Okna vytvářej společnou komponentou a obsah předávej jako data. Sdílej nadpis, hodnotu, vzorec, detail a ovládání; pozice kapitoly odděl od společného vzhledu.
- Související JS a CSS drž pohromadě. Modely, textury a písma patří do `web_assets`, nástroje do `tools`, testy do `testy`, snímky do `nahledy` a pracovní výstupy do `old`.
- Při novém návrhu vzhledu použij skill `frontend-design`; při návrhu či změně společné struktury komponenty skill `web-component-design`. Kvůli jedné hodnotě CSS nebo opravě textu je nenačítej.
- Zachovej dostupnost klávesnicí, viditelný fokus, čitelnost, responzivitu a posuv dlouhého detailu.
- Při převodu kapitoly podle vzoru převezmi vzhled i členění obsahu, hlavní a tematická okna, vazby elementů a dokumentaci; zachovej platné výpočty. Respektuj výslovné omezení pouze na vzhled.
