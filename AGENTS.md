# Pracovní postup

- Proveď pouze zadanou změnu nejjednodušším srozumitelným řešením; nepřidávej funkce ani závislosti do zásoby.
- Zachovej uživatelovy i cizí rozpracované úpravy. Při chybě nejprve oprav příčinu.
- Přímé pokyny uživatele mají přednost (jednorázová výjimka platí jen pro daný úkol).
- Před úpravou ověř reálný kód i související definici v `web_viewer/dokumentace/moje/`.

# Struktura kořene

- `web_viewer/` — aktivní web; související JS a CSS drž pohromadě.
- `obrazky/` — obrázky a textury používané webem.
- `podklady/`, `experimenty/`, `BLENDER/`, `old/`, `tmp/` — mimo-webové složky (ignorované Gitem kromě `BLENDER/simplify_web_wood.py`).

# Prohlížeč a spuštění

- Web otevírej pouze v Google Chrome (pokud není dostupný, předej URL).
- Použij `spustit_strom_web.bat`; výchozí URL je `http://localhost:8080/web_viewer/index.html` (zveřejněný web: https://krystoftamasi-design.github.io/strom/web_viewer/index.html).
- Server musí obsluhovat kořen projektu (`python -m http.server 8080 --bind 127.0.0.1`); existující server znovu použij, cizí službu na portu nezastavuj, nepoužívej `file://`.
- Finální vizuální a funkční test nech uživateli, pokud o něj výslovně nepožádá.
- Neposílej odkazy na automatické záznamy `recording_*.mp4` z prohlížeče, pokud si je uživatel výslovně nevyžádá.

# Změny, testy a Git

- Změnu chování nebo ovládání ověř cíleným existujícím testem; pro text či drobné CSS nespouštěj celou sadu testů. Testy vyžadující DOM/WebGL nespouštěj jako běžný Node test.
- Drobné opravy dělej přímo na `main`; pro větší funkce nabídni běžnou větev (worktree nezakládej automaticky a nikdy uvnitř `STROM\`). Sloučení i push jen na pokyn uživatele.
- Po logické změně ulož kód i dokumentaci do lokálního commitu přes `git commit --only -m "Popis" -- cesta1 cesta2`. Před commitem zkontroluj diff, po commitu ověř hash a seznam souborů.
- Git pre-commit hook hlídá dokumentaci a syntaxi JS/HTML — neobcházej ho; v PowerShellu kontroluj `$LASTEXITCODE`.
- Ve výsledku stručně uveď skutečné změny, ověření, případná omezení a hash commitu.

# Projektové skilly a pravidla

- Styl kódu a minimalismus hlídá pravidlo `.agents/rules/ponytail.md` (skill `ponytail` + `ponytail-audit`, `ponytail-debt`, `ponytail-review`).
- Podrobné postupy jsou v `.agents/skills/` (načítají se podle potřeby): `info` (spouštěč `%info`), `ponytail`, `frontend-design`, `web-component-design`, `strom-kapitola`, `strom-docs`, `unisal-attention`.
