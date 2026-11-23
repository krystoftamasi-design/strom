---
name: unisal-attention
description: >-
  Spuštění lokálního AI modelu oční pozornosti UNISAL nad snímkem webu v Google Chrome.
  Použij, když uživatel řekne „hoď mi to do AI modelu očního“, požádá o heatmapu pozornosti nebo vizuální predikci UNISAL.
---

# AI model oční pozornosti (UNISAL)

- Pořiď aktuální snímek požadovaného webu v Google Chrome.
- Spusť lokální UNISAL podle `web_viewer/tools/UNISAL.md` (`tools/unisal_predict.py`, pro video `tools/unisal_video.py`, pro interakci `tools/unisal_interaction.py`).
- Výstupy ukládej do `web_viewer/nahledy/unisal` (model a prostředí zůstávají v ignorovaném `old`).
- Výsledný heatmapový výstup vždy jasně označ jako **predikci vizuální pozornosti**, ne skutečné měření očí.
