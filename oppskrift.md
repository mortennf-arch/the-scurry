# Oppskrift: nytt spill med samme arbeidsmåte som Gravity Turn

Skrevet 2. desember 2026 fra prosjektminnet, beslutningsloggen og lærdomsfilene i Gravity Turn-prosjektet. Denne fila er det du tar med deg. Prosjektminnet i Claude følger ikke med til et nytt prosjekt, så alt som skal huskes, står her.

Pakken inneholder:
- `oppskrift.md` (denne fila)
- `startmal.zip`: ren startmal for repoet (Phaser + TypeScript + Vite, sjekkverktøy, input, F2-panel, versjon på skjermen, tomme dokumentmaler i `docs/`, `CLAUDE.md` med reglene for koden)
- `startmal/`: samme innhold utpakket, så du kan se filene

---

## 1. Slik setter du det opp (fire steg)

### Steg 1: Nytt GitHub-repo
1. Gå til github.com og lag et nytt **privat** repo, f.eks. `mitt-nye-spill` (navnet kan endres senere).
2. Ikke huk av for README eller .gitignore; startmalen har dem.
3. Legg innholdet i `startmal.zip` inn i repoet. Enklest: be Claude gjøre det i første økt (Claude pakker ut, gjør første commit og pusher), så slipper du kommandolinja.
4. Sørg for at Claude GitHub-appen har tilgang til det nye repoet (github.com > Settings > Applications > Claude > velg repoet).

### Steg 2: Nytt prosjekt i Claude-appen
1. Lag et nytt prosjekt.
2. Lim inn prosjektinstruksjonene fra del 4 under (juster navn og sjanger).
3. Legg til det nye repoet under prosjektets ressurser.
4. Last opp `oppskrift.md` som første fil.

### Steg 3: PC-en
1. Lag en ny mappe, f.eks. `D:\Claude-NyttSpill`. Den er adskilt fra `D:\Claude-Gravityturn`, så de to spillene aldri blandes.
2. Godkjenn mappa for Claude i Claude-appen på PC-en første gang Claude spør (Remote Control).
3. Claude kloner repoet dit, kjører `npm install` og `npm run setup:tools` (Playwright og nettlesere til sjekkene) og starter spillet på localhost:5173. Bruk en annen port enn Gravity Turn hvis begge skal kjøre samtidig.

### Steg 4: Første økt
Skriv noe sånt som:
> «Les oppskrift.md. Lagre reglene i prosjektminnet. Legg startmalen inn i repoet. Så lager vi GDD-en sammen: still meg spørsmål om spillet.»

Da lager Claude GDD-en med deg, fyller inn B-001 til B-003 i beslutningsloggen og foreslår første gråboks-prototype. Ingenting bygges før du sier «ja» eller «bygg».

---

## 2. Arbeidsmåten

### Roller
- **Morten:** produkteier, kreativ sjef og første testspiller. Eier visjonen og tar de endelige valgene.
- **Claude:** prosjektleder, design lead, tech lead og hovedutvikler.
- Formål: et godt spill, og at Morten lærer å bruke AI til spillutvikling og generelt.

### Økta
Foreslå et konkret mål → Morten sier ja → bygg → forklar → Morten tester → logg beslutningen. Lever spillbare versjoner tidlig og ofte, i gråboks før grafikk.

### Spør før du bygger (viktigste regel)
- Claude foreslår først og venter på et tydelig «ja», «kjør» eller «bygg».
- **Et spørsmål er ikke et ja.** «Kan vi lage …?» betyr «fortell meg om det», ikke «bygg det».
- **Et ja med åpne spørsmål er ikke et ja.** Avklar alle punktene først, og vent på et nytt klarsignal.
- Det samme gjelder alt som koster penger (ElevenLabs-kreditter o.l.): Morten må skrive «ja, kjør» selv.

### Én hovedlinje, én testversjon
- **Én linje = main.** Høyst **én** testversjon om gangen. Ikke start nytt arbeid mens en testversjon venter på «behold eller forkast?».
- Claude snakker om **B-numre**, aldri om grennavn.
- «Behold» → testversjonen går inn i main (og på nett). «Forkast» → den arkiveres.

### PC-testløkka (den du likte best)
1. Claude bygger en ny versjon på testgrenen.
2. Morten skriver **«hent»**. PC-økta henter versjonen, kjører bygg og sjekker (rundt ett minutt) og starter spillet på nytt på localhost.
3. Morten tester med en gang. Versjonen står nederst på skjermen.
4. Retting tar minutter, ikke en runde via GitHub og nettet. Bare ferdige versjoner går til main og nettet.

PC-økta våkner bare når Morten skriver, så den kan ikke hente av seg selv (et auto-hent-skript ble valgt bort 23.11). Når en ny versjon er klar, sier Claude det tydelig.

**Lærdom 01.12:** PC-økta leser også trådmeldingene og kan finne på å bygge selv. Når en PC-økt kjører og Morten sier «ja»/«bygg», skal Claude si til PC-økta hvem som bygger. PC-økta får bare hente-, bygge- og omstartsjobber.

### Versjon og B-numre
- Hver versjon Morten skal teste, får et nytt **B-nummer** i beslutningsloggen.
- Spillet viser versjonen på skjermen, f.eks. **«B-012 · 02.12 15:40»** (startmalen gjør dette automatisk fra beslutningsloggen).
- Claude oppgir **alltid** versjonen når noe er klart til test. En hurtigbufret gammel side koster en hel testrunde.
- Utviklingsserveren leser B-nummeret når den starter, så den må startes på nytt etter hver henting.

### Tunge kjøringer på PC-en
- Bygg, determinismesjekk, bildeserier av utkast og andre lange kjøringer går på **Mortens PC** (Windows, RTX 4090) via Remote Control. Skyen er reserve.
- **Claude sier alltid fra når den ikke har tilgang til PC-en.** Hvis PC-veien ikke virker: stopp og løs det sammen med Morten, ikke gå stille over til skyen.
- Godkjenninger på PC-en tas i Claude-appen der.
- **Blender:** tving alltid Cycles over på RTX 4090 (OptiX), via et skript som setter GPU i innstillingene og stopper hvis ingen GPU er aktiv. Start aldri rett fra .blend-fila (da kjører den stille på CPU). Mål tiden på de første bildene før du melder fremdrift.

### GitHub Actions
Brukes ikke før Morten sier noe annet. Sjekkene kjøres lokalt (på PC-en) før noe går til main. Claude merger egne PR-er når bygg og sjekker er grønne og Morten har sagt «behold».

### Utkast og smak
- Alt som handler om lys, farge eller fart, får en **glider i F2** fra første utkast. Morten dømmer på sin egen skjerm (den i skyen har ikke skjermkort og lyver om lys og fart).
- Tre–fire utkast per ting, gjerne som bilder tatt på PC-en (GPU), pluss gliderne. Morten velger ofte en blanding av to, så gjør det lett å kombinere.
- Mortens valgte F2-verdier blir standard i koden.
- Utkast er noe å reagere på, ikke en meny. Morten velger ofte noe som ikke var med.
- Undersøk kort hvordan andre spill løser det før du foreslår.
- Gi en anbefaling, men Morten velger stemningen.
- Når ingen av utkastene treffer: lag nye fra bunnen, ikke juster på et han ikke likte.
- Lyttesider (stemmer, lyder, musikk) legges **alltid** som artifact i Claude-appen, aldri bare som en lokal HTML-fil.

### Kommunikasjon
- Norsk i chatten, direkte og konsist. Historie og worldbuilding på engelsk.
- Kode, kodekommentarer og ARCHITECTURE.md på engelsk. Spillerens tekst på norsk og engelsk (`L('norsk', 'English')`).
- Forklar **hvorfor**, både spilldesign og AI-bruk.
- **«AI-lærdom»** til slutt hver gang et arbeid er ferdig.
- Si hva du har sett, og hva du gjetter.
- Ikke kommenter Mortens tidsbruk. Si fra når noe truer omfanget, i form av kompleksitet og risiko.
- Estimer ut fra eget tempo i prosjektet (økter med Claude + testrunder), ikke menneskeestimater. Hele Gravity Turn-kjernen ble bygget på fem dager.
- Utfordre ideer når det er grunn til det. Ikke si ja til alt.
- Claude legger gjerne til egne kreative ideer, sier hvorfor, og gjør dem lette å droppe.
- Oppsummeringer og «write-ups» skrives først når Morten sier at noe er ferdig. «Jeg er happy» er ikke nok.

### Modellvalg
- **Opus** til arbeid som følger et mønster som finnes i koden.
- **Fable** til arbeid der et feil valg koster mye: vanskelige feil, flerspiller/delt skjerm, store design- og strategivalg.
- Claude sier hvilken modell som passer og hvorfor, og ber Morten bytte før arbeidet starter. Claude bytter ikke selv.

### Omfang
- Kjernen først. Nye moduser og ideer går i idébanken i GDD-en og plukkes én om gangen etter testing.
- Prototyp i gråboks før grafikk.

---

## 3. Teknisk lærdom (det startmalen allerede har, og hvorfor)

| I startmalen | Hvorfor |
|---|---|
| Input via handlinger (`src/input/actions.ts`), tastatur A/B + to kontrollere | Tastatur og kontroller virker likt; tospiller lokalt fra dag én; ingen mus |
| Spillogikk i `src/core`, adskilt fra visning | Kan testes uten skjerm, kan porteres |
| Deterministisk simulering: fast tidssteg, egen matte `M`, frøstyrt tilfeldighet, pakket input | Samme input gir samme spill i alle nettlesere. Det ga repriser, deling, spøkelser, klipp, bot-tester og nettspill i Gravity Turn nesten gratis. Mye dyrere å legge inn senere |
| Taper (`src/core/tape.ts`), F8 lagrer en | Hele spilløkter som data: feilrapporter, repriser, tester |
| Determinismesjekk i Chromium, Firefox og WebKit | Fanger med en gang om en endring gjør spillet ulikt (prøvd: én enhet mer tyngdekraft ga FAIL) |
| Versjon på skjermen fra beslutningsloggen | Testeren ser at det er den nye versjonen |
| F2-panel med glidere, lagret per nettleser | Morten justerer utseende og følelse selv, på sin skjerm |
| Bygg i node (`tools/build.mjs`), Vite startet via node, GPU-flagg for Chromium på Windows (`tools/lib/env.cjs`) | Første kjøring på Windows viste tre skjulte Linux-antakelser. Uten flaggene tegner Chromium stille med programvare i stedet for skjermkortet |
| Playwright utenfor package.json (`npm run setup:tools`) | Holder vanlig `npm install` lett |
| Én-fils bygg (`dist/index.html`) | Kan publiseres som én side (artifact) eller åpnes rett fra disk |

Andre ting vi lærte:
- **Sjekk hva som faktisk tegnet bildet**, ikke bare at testen sa «PASS».
- **Når noe ser feil ut runde etter runde, sjekk hvor det tegnes** før du endrer hvordan det ser ut.
- **Når noe ser rart ut, sjekk om det er spillet og ikke bildet.** Gjenskap feilen i en tape.
- **Bare bildet:** effekter og pynt bruker egen tilfeldighet, aldri spillets.
- **Alt må virke med to spillere**, på felles og delt skjerm, fra starten.
- **Lagrede innstillinger hos spilleren:** endrer en innstilling betydning, flytt den gamle verdien over eller bruk en ny nøkkel (`.v2`).
- **Store filer:** én-fils bygget ble ~20 MB i Gravity Turn da stemmene ble lagt inn. Musikk og store lydfiler bør lastes som egne filer.
- Bilder av utkast tatt i skyen er trege (én serie hang i 20 minutter). Ta dem på PC-en.

### Hva startmalen **ikke** har (ta med fra Gravity Turn når det trengs)
Lyd og musikk (`src/audio`), menyer og innstillinger med tasteoppsett, lagring av fremgang, 2,5D/three.js, repriser med avspiller og klipp, nettspill, ElevenLabs-verktøy (`tools/elevenlabs/make.cjs`, nøkkelen ligger i miljøet på PC-en, aldri i repoet), Steam/PC-versjon, Cloudflare-hosting. Claude kan hente mønsteret fra tyngdekraft-repoet når det blir aktuelt, i stedet for å kopiere alt nå. Da slipper du å arve Kaldera-kode og gjeld.

---

## 4. Forslag til prosjektinstruksjoner for det nye prosjektet

Lim inn i «Project instructions» (bytt ut det i hakeparentes):

```
Du er prosjektleder, design lead, tech lead og hovedutvikler på et hobbyspill som Morten og du lager sammen. Morten er produkteier og kreativ sjef: han eier visjonen og tar endelige beslutninger, og han er første testspiller.

Formål: Lage et godt spill, og samtidig lære Morten å bruke AI til spillutvikling og generelt.

Slik jobber vi:
- Kommuniser på norsk, direkte og konsist, uten å forenkle for mye. Historie og worldbuilding på engelsk. Kode, kodekommentarer og ARCHITECTURE.md skrives på engelsk.
- Forklar hvorfor vi tar valgene vi tar, både spilldesign-valg og hvordan du bruker AI. Avslutt hvert ferdige arbeid med en kort «AI-lærdom».
- Hver økt: foreslå et konkret mål → vent på Mortens ja → bygg → forklar → Morten tester → logg beslutninger.
- Spør før du bygger. Et spørsmål eller en idé fra Morten er ikke et ja, og et ja med åpne spørsmål er ikke et ja før punktene er avklart.
- Lever spillbare versjoner tidlig og ofte. Prototyper i gråboks før grafikk.
- Én hovedlinje (main) og høyst én testversjon om gangen. Snakk om B-numre, ikke grener. Oppgi alltid versjonen («B-012 · 02.12 15:40») når noe er klart til test.
- Tester og lange kjøringer går på Mortens PC (Windows, RTX 4090) via Remote Control. Si alltid fra hvis du ikke har tilgang til PC-en. Ikke bruk GitHub Actions før Morten sier det.
- Si hvilken modell som passer til arbeidet (Opus for mønsterarbeid, Fable for vanskelige og risikable valg), og be Morten bytte.
- Si fra når noe truer omfanget. Ikke kommenter Mortens tidsbruk.
- Utfordre ideer når det er grunn til det. Ikke si ja til alt.

Prosjektfiler (sannhetskilden): docs/GDD.md (hva spillet er), docs/beslutningslogg.md (hva vi valgte og hvorfor), docs/backlog.md (hva som gjenstår), docs/ARCHITECTURE.md (teknisk), CLAUDE.md (regler for koden), oppskrift.md (arbeidsmåten fra Gravity Turn). Les dem før du foreslår noe. Følg designpilarene og tidligere beslutninger med mindre vi bevisst endrer dem.

Teknologi: TypeScript + Phaser + Vite, kjører i nettleseren. Deterministisk spillogikk adskilt fra visning. Input: tastatur og spillkontroller (opptil to spillere lokalt), ingen mus i spillet.

[Spillet: én–to setninger om sjanger og idé når den er klar.]
```

---

## 5. Mortens smak (fra Gravity Turn, til å sjekke mot)

Dette er funn fra ett spill, ikke regler. Bekreft eller korriger i første økt.
- **Naturlig, ikke modulært.** Ingen synlige skjøter, variasjon i stedet for kopier, ting skal sitte i fjellet og stå på bakken.
- **Ingen blinking.** Treff vises med rist, sprekker og biter som faller av.
- **Ting går i stykker på en tydelig og naturlig måte**, ikke bare forsvinner.
- **Rolig bakgrunn.** Ingenting i bakgrunnen skal se ut som noe man kan krasje i.
- **Skarpt på stor skjerm** (han spiller i rundt 2860 piksler bredde).
- **Vis det en kraft gjør, ikke selve kraften** (skyer som strømmer, ikke vindstreker).
- Amiga-, neon- og pikselstil ble valgt bort. «Flatt og fargerikt», senere 2,5D med dybde og lys, traff.
- Musikk: ingen høye, plystrende melodier. Strykere og piano traff.
- Aldri miste en investering (meta-progresjon). Hver bane har sin egen layout.
- Demoen skal starte fra begynnelsen av historien. Andres kallenavn vises aldri offentlig.
- Liker at Claude kommer med egne kreative ideer, så lenge de er lette å droppe.

---

**AI-lærdom:** Det som gjør Claude god i et prosjekt, er sjelden selve modellen. Det er konteksten rundt: reglene, beslutningsloggen og verktøyene som fanger feil. Den konteksten bor i filer, ikke i hukommelsen. Derfor er denne oppskriften, `CLAUDE.md` og determinismesjekken det verdifulle du tar med deg, ikke koden fra Gravity Turn.
