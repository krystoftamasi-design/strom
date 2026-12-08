---
history:
  - thread_id: 01a1943d-30ff-7d43-bbee-d60f487d7880
    date: 2026-11-01
    change: Zvětšeny částice O₂ a CO₂ a doplněno jejich zvýraznění při otevření příslušného okna.
  - thread_id: 01a191e0-8d1f-70f1-ba15-e9a7b61dbe4a
    date: 2026-10-31
    change: Odstraněn Průtok a doplněny vzorce i šablona číselného okna podle Fotosyntézy.
  - thread_id: 01a191e0-8d1f-70f1-ba15-e9a7b61dbe4a
    date: 2026-10-31
    change: Zpřehledněna Transpirace podle poznatků z uživatelského testu.
  - thread_id: 01a192c9-24b4-7642-a56f-53abd8bf4304
    date: 2026-10-31
    change: Roztříděna dokumentace a opraveny cesty podle účelu souborů.
  - thread_id: 01a191e0-8d1f-70f1-ba15-e9a7b61dbe4a
    date: 2026-10-31
    change: Sjednocena struktura Transpirace, její okna a elementy podle vzoru Fotosyntézy.

---

# Elementy

- Zvýrazněné linky jsou přibližně tří- až 3,4násobně silné při zachování barvy; zvýrazněné částice H₂O, O₂ a CO₂ mají 5násobnou velikost. Zvýraznění i návrat trvají přibližně 180 ms; při omezení pohybu jsou okamžité.
- Definované zvýraznění spojení se spouští také při najetí na celou plochu souvisejícího okna nebo jeho otevřený detail. Trvá po dobu najetí nebo otevření alespoň jednoho souvisejícího detailu v aktivní kapitole; po skončení obou stavů se obnoví původní vzhled. Prázdná plocha nadále propouští ovládání stromu.

### Voda linka

**Tag:** 🔵 `water`
Definice spojení

- Okna: [Voda](okna.md#voda) ve Fotosyntéze; [Transpirace](okna.md#transpirace), [Příjem vody](okna.md#příjem-vody) v Transpiraci.
- **Zvýraznění**
- při otevření okna modrá linka zesílí a po její trase začne putovat pulzující vlna tloušťky.

**Chování elementu**

- Modrá linka vede z kořenů přes kmen k listům.
- Při aktivní transpiraci proudí nahoru; při mrazu pod 0 °C se odpar i proudění zastaví.
- Při červenání prvního listu se stahuje od kořenů k listům.
- Při vstupu do kapitoly zachovává aktuální stav podle [Stahování linek](#stahování-linek).
- Rychlost nočního stahování určuje [Stahování linek](#stahování-linek).


### Glukóza linka

**Tag:** 🟣 `sugar`
Definice spojení

- Okno: [Cukry](okna.md#cukry).
- **Zvýraznění**
- Otevřený detail zesílí tloušťku celé fialové linky v kapitole Fotosyntéza a spustí po její trase putující pulzaci, včetně výchozího otevření.
- Mimo kapitolu Fotosyntéza se zvýraznění vypne.

**Chování elementu**

- Fialová linka vede po kmeni a dělí se do dvou kořenů.
- Rychlost animace je společná s vodní linkou podle [Společné rychlosti linek](#společná-rychlost-linek).
- Je odsazená od modré linky.
- Končí dřív uvnitř kořenů.
- Na jaře proudí ze zásob v kořenech a kmeni k novým listům.
- V létě proudí z listů do kmene a kořenů.
- V zimě se linka i částice ihned skryjí. V ostatních obdobích se linka rozvíjí při aktivní fotosyntéze před začátkem červenání listů a v noci u olistěného zavodněného stromu zůstává vytažená. Jinak se postupně stáhne.
- Stahování se řídí vlastní délkou trasy.

#### Stahování linek

- Přepnutí kapitoly neresetuje stažení ani stav červenání listů; skryté linky se při návratu krátce neobnovují na plnou délku.
- Se sluncem na obzoru nebo pod ním se vodní linka plně stáhne za přibližně 1,2 sekundy animace.
- Ranní rozvinutí trvá přibližně 1,2 sekundy animace. Ostatní stahování trvá přibližně 3,6 sekundy animace.

#### Společná rychlost linek

- Voda a glukóza používají stejný plynulý čas přehrávání s pomalým základním tempem.
- [Ovládání času](prvky.md) ovlivňuje obě linky shodně včetně pulzace zvýraznění.
- Odpar, aktivita fotosyntézy a posuvník proudění rychlost obou linek nemění.

#### Šířka linek

- Voda i glukóza mají stejnou základní šířku nezávisle na přísunu vody. Zvýraznění linky se řídí společným pravidlem elementů.

### H₂O

**Tag:** 🔵 `water`
Definice spojení

- Okna: [Transpirace](okna.md#transpirace), [Příjem vody](okna.md#příjem-vody).
- Reakce na okno: při otevření souvisejícího vodního detailu se částice zvětší stejným poměrem jako O₂ a CO₂; po zavření všech souvisejících detailů v aktivní kapitole se vrátí běžná velikost.

**Chování elementu**

- Modré nápisy H₂O představují vodní páru, nikoli kyslík vznikající při fotosyntéze.
- V Transpiraci vznikají s odstupem od konce vodní linky v koruně, stoupají a rozptylují se ve stejném kuželu jako O₂; při vzniku rostou a při zániku se zmenšují stejně jako ostatní plynové částice.
- Emise probíhá při kladném modelovém odparu a plně rozvinuté vodní lince; při jejím stažení se nové částice nevytvářejí. Mimo Transpiraci jsou skryté.
- Částice používají tři malované PNG textury H₂O a přehrávání částicového systému; jejich běžná velikost odpovídá O₂ a CO₂. Počet částic je schematický, nikoli měřítko litrů vody.

### O₂

**Tag:** 🔹 `oxygen`
Definice spojení

- Okno: [O₂](okna.md#o₂).
- Reakce na okno: při otevření detailu se částice výrazně zvětší.

**Chování elementu**

- Světle modré částice při fotosyntéze odlétají od listů; v noci (mimo zimu a před červenáním listů, pokud probíhá dýchání) proudí dovnitř ke koruně. Jejich běžná velikost odpovídá H₂O.
- Částice O₂, CO₂ a fotony se ve dne řídí stejnými podmínkami jako [linka glukózy](#glukóza-linka). V zimě nebo po začátku červenání se skryjí a nové nevznikají; v noci fotony ustávají, zatímco dýchání obrací směr částic O₂ (dovnitř) a CO₂ (ven).

### CO₂

**Tag:** 🔶 `co2`
Definice spojení

- Okno: [CO₂](okna.md#co₂).
- Reakce na okno: při otevření detailu se částice výrazně zvětší.

**Chování elementu**

- Červenooranžové částice při fotosyntéze přicházejí ke koruně; v noci při dýchání odlétají od koruny ven. Jejich běžná velikost odpovídá H₂O.

### Fotony

**Tag:** nepřiřazený
Definice spojení

- Okno: [Světlo](okna.md#světlo).
- Reakce na okno: není definovaná.

**Chování elementu**

- Částice v barvě slunečního kotouče znázorňují světlo přicházející k listům, které mohou fotosyntetizovat. Když aktivita fotosyntézy klesne prakticky na nulu, například u holé koruny, nové fotony se nevysílají. Při aktivní fotosyntéze jejich četnost určuje dostupnost světla.
- Fotony používají tři varianty ručního tahu a natáčejí se podle směru letu.
- Při plném osvětlení se vysílají až čtyři fotony za sekundu modelového času.

### Kůra buku

- Kmen, větve a kořeny výchozího webového modelu pokrývá malovaná textura kůry. Na kmeni a větvích kresba sleduje délku a obvod dřeva. Dvě posunutá mapování se kolem obvodu překrývají tak, aby zakryla své švy. Posun kresby se plynule mění podle polohy na dřevě a omezuje pravidelné opakování vzoru. Za denního světla je kůra tmavě šedohnědá s tmavšími rýhami a světlejšími skvrnami. Kořeny mají výrazně tmavší odstín s čitelnou kresbou kůry. Kresba se na kořeny promítá z prostoru, aby se na silných kořenech nenatahovala do pruhů. U paty stromu se textury a odstíny kmene a kořenů plynule propojují.

### Růst listů

- Kmen, větve a kořeny lze upravovat samostatně. Web používá pro korunu vlastní listy a jejich počet a animaci řídí v prohlížeči.

- Nové listy při jarním rašení vyraší v jedné skupině a společně se rozvinou, i po rychlém posunu přes jaro. Pokud cukry pokryjí jen část koruny, vyberou se listy od konce pořadí opadu. Jako první se tedy do výběru počítají ty, které na podzim opadly poslední.
- Pád listů zůstává viditelný i při zrychleném přehrávání a nízké snímkové frekvenci. Mezi dvěma snímky animace pádu postoupí nejvýše o 50 ms.
- Při téměř vyčerpané zásobě vody se listy postupně zbarví jako na podzim a následně opadávají. Vypnutí přísunu vody nespustí uschnutí okamžitě, dokud má strom ještě zásobu. Při obnovení zavodnění se listy v růstovém období obnoví.

### Slunce

- Slunce je u obzoru oranžové a výš na obloze má stejnou žlutou jako téma [Světlo](vzhled_oken.md). Jeho poloha, barva a viditelnost se řídí výškou nad obzorem i při vypnutých směrových pomůckách.

- Za denního světla určuje zelené mezitóny hlavně odkrytost listů vůči obloze. Na osluněných okrajích koruny vyniká jasná zelená. Sousední listy uvnitř koruny tvoří souvislejší plochy stínu. Zelené mezitóny plynule přecházejí do skoro černého stínu až v nejhustší části koruny. Měkké okraje malovaných listů se při pohledu z dálky spojují do souvislejších ploch. Nejvíc osluněné listy jsou světlejší a listy v nejhlubším stínu si zachovávají výrazně tmavý odstín. Ve Správci lze barvu zastíněných listů změnit a volba se ukládá v prohlížeči.

### Mraky

- Při ručním snížení dostupnosti světla pod automatickou hodnotu se u slunce objevují mraky z dodaných textur. Plynule vyrůstají, zvyšují krytí a při dalším snížení se stahují ke slunci; při nulové dostupnosti ho zcela zakryjí.
- Míra zakrytí vychází z rozdílu mezi ručně nastaveným světlem a automatickou hodnotou podle polohy slunce. Při návratu na automatickou nebo vyšší hodnotu mraky zmizí. V noci se nezobrazují.
- Podle množství mraků se pozadí plynule mění směrem k šedé; po jejich rozptýlení se vrací k barvě odpovídající denní době.

### Cesta vody

**Tag:** 🔵 `water`
Definice spojení

- Kapitola: [Transpirace](okna.md#kapitola-transpirace).
- **Viditelnost**
- Svislý přehled cesty vody je v Transpiraci viditelný bez ohledu na stav detailů oken.

**Chování elementu**

- Textové schéma Kořeny → Xylém → Listy → pára ukazuje cestu vody.
- Stálý přehled ukazuje kořeny dole, kmen uprostřed a listy nahoře; popisky rozlišují příjem, proudění vzhůru a odpar s chlazením.
- Je statické; šipky neudávají rychlost ani měřený průtok.

### Padající semena

**Tag:** 🟤 `seeds`
Definice spojení

- Okno: [Semena](okna.md#semena).
- **Zvýraznění**
- Při najetí na okno nebo otevření jeho detailu se uvolněná semena zvětší. Zvýraznění řídí společné pravidlo nahoře.

**Chování elementu**

- Ve druhé polovině jara se na větvích v koruně objeví malé modely. Přes léto rostou a na podzim hnědnou a rozevírají se směrem k zemi. Světlo a stín koruny ovlivňují jejich vzhled.
- V podzimní fázi se spustí pád dvou semen z každého modelu. Prázdné obaly padají v období opadu listů. Semena a obaly zůstávají pod stromem přes zimu.
- Průběh určuje ovládání období. Pauza zastaví pád a při omezení pohybu se výsledek zobrazí rovnou. Modely se zobrazují v Semenaci a jejich počet i měřítko jsou schematické.
- Šíření živočichy vysvětluje související okno.

### Sojky

- Ve dne se v kapitolách s pohledem na strom sojky procházejí pod korunou, zobou a posedávají na větvích. Sojka bez vhodného místa k přistání zůstává na zemi. Při nízkém slunci zpomalí.
- Mimo zimu určuje počet sojek teplota vzduchu. Od −2 do 27 °C jsou tři, od −3 do 32 °C mimo toto pásmo dvě a nad 32 do 36 °C jedna. Při větším vedru zůstávají mimo záběr.
- V noci může v koruně tiše sedět jedna sojka, pokud je teplota v rozmezí −3 až 36 °C a najde vhodnou větev mimo zimu. Ostatní viditelné sojky při setmění mohou proletět před kamerou a odletí ze záběru. Při omezení pohybu se odlet vynechá.
- Na začátku zimy nebo při poklesu teploty pod −3 °C viditelné sojky rychle proletí směrem ke kameře a zmizí ze záběru. Vrací se mimo zimu od −3 °C. Při pauze nebo omezení pohybu zmizí rovnou.
- Sojka po vzletu zrychlí nízko nad zemí a teprve potom nabírá výšku při kroužení kolem stromu. V zatáčce se naklání. Před dosednutím na větev nebo na zem krátce plachtí, zpomalí, natáhne nohy a složí křídla.
- Sojky mají realistickou délku přibližně 0,32 až 0,35 m. Peří vychází z barevné palety v Blenderu a odstupňovaného světla ve stylu listů. Maska průhlednosti změkčuje obrys a zachovává výřezy mezi pery.
- Široká křídla mají rozpětí přibližně 1,6násobku délky těla s ocasem. Při mávnutí dolů se roztáhnou a cestou nahoru se mírně přitáhnou. Při složení se stáčejí podél boků.
- Nohy se při chůzi střídavě zvedají a došlapují. Za letu se přitáhnou k tělu. Před dosednutím se vysunou vpřed, ocas se rozevře a tělo při došlapu mírně klesne.
- Pauza zastaví animaci. Při omezení pohybu sojky ve dne stojí pod stromem.
- Sojky nemají tag ani propojené okno.

### Pravidlo propojení

- Okno a související element spojuje stejný tag; barva tagu odpovídá barevnému tématu.
- Tag určuje vazbu, část „Definice spojení“ určuje její chování.
- Samotná shoda barvy ani výskyt barevného tagu ve vzorci nespouští zvýraznění.
- Reakce na okno se popisuje pouze u elementu; okno na něj odkazuje.
- Do „Definice spojení“ patří jen související okno a reakce elementu na jeho stav.
- Kliknutí, tlačítka, přepínání detailu a uchování jeho stavu popisuj v `okna.md`, nikoli u elementu.
- Vlastní vzhled, trasa a proudění patří do „Chování elementu“.

### Pravidla struktury

- Před úpravou tohoto dokumentu přečti pravidla na jeho konci.
- Každý element zapisuj ve stejném pořadí podle následující šablony.
- Název elementu má úroveň `###`.
- Před názvem tagu použij barevnou značku tématu: 🔵 `water`, 🟣 `sugar`, 🔹 `oxygen`, 🔶 `co2`, 🟡 `light`, 🟤 `seeds`.
- Používej běžný Markdown bez HTML stylů; značky rozlišují témata, nereprodukují přesné odstíny webu.
- Pokud tag, okno nebo reakce nejsou určené, výslovně to uveď; vazbu nevymýšlej.
- Typ reakce v definici spojení pojmenuj podle zadání; zvýraznění není povinné. Uváděj jen podmínky a reakce, které jsou definované.
- Společná pravidla, například šířku linek, popisuj samostatně bez šablony elementu.

```markdown
### Název elementu

**Tag:** 🔵 `tag`
Definice spojení

- Okno: [Název](okna.md#kotva).
- **Název reakce**
- Podmínka a odpovídající reakce elementu.
- Další definovaná podmínka a reakce.

**Chování elementu**

- Vzhled a průběh elementu.
- Další chování elementu.
```

[Zpět na obsah](../architektura_obsahu.md)
