---
name: info
description: >-
  Zobrazí přehled všech dostupných skillů (projektových i globálních) s krátkým popisem, k čemu slouží.
  Spusť vždy, když uživatel napíše `%info` nebo požádá o seznam dostupných skillů.
---

# %info — Přehled dostupných skillů

Když uživatel napíše `%info`, vypiš stručný a přehledný seznam:

1. **Projektové skilly (`.agents/skills/`)** — projdi aktuální složky v `.agents/skills/` (nebo z dostupného seznamu skillů v kontextu) a u každého napiš `název` + 1 krátkou větu česky, kdy se hodí.
2. **Aktivní pravidla (`.agents/rules/` + `AGENTS.md`)** — stručně v 1–2 odrážkách, co běží automaticky vždy.
3. **Užitečné vestavěné slash příkazy** — krátce připomeň jen nejpraktičtější (`/plan`, `/browser`, `/learn`, `/compact`).

Drž výstup krátký a snadno čitelný na jeden pohled.
