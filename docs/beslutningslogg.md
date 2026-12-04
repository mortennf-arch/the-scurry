# Beslutningslogg

Hver beslutning: hva, hvorfor, og hva vi valgte bort. Nyeste nederst. Neste ledige nummer står alltid i den siste overskriften + 1.

Det siste B-nummeret her blir versjonen som vises i spillet («B-003 · 02.12 15:40»), så hver ny versjon Morten skal teste, får sitt eget B-nummer.

## B-001 · Plattform og teknologi: nettleser, TypeScript + three.js (02.12.2026)
**Valg:** Spillet bygges for nettleseren med three.js (ekte 3D), TypeScript og Vite, fra startmalen laget i Gravity Turn-prosjektet. Sidescroller med kamera fra siden som ser 3D ut. Spillogikken er fortsatt 2D. Figurer og feller lages i Blender (glTF) når gråboksen er gøy. Koden ligger i et privat GitHub-repo.
**Hvorfor:** Morten vil at spillet skal se 3D ut med kule effekter, selv om det spilles som en sidescroller. three.js gir lys, skygger og dybde rett i nettleseren, og Blender-modeller kan lastes rett inn. Nettleseren gir raske iterasjoner og testing uten installasjon.
**Valgt bort:** Phaser (startmalens valg, men 2D; 3D-utseende ville blitt fusk). Godot og Unity (tyngre testløkke, og vi mister oppsettet fra Gravity Turn).
**Konsekvens:** Startmalens Phaser-scene er byttet ut med en three.js-visning (`src/view`). Kjernen, input, F2-panelet og sjekkene er beholdt.

## B-002 · Arkitekturprinsipper (02.12.2026)
**Valg:** (1) Input via handlinger, ikke taster. (2) Spillogikk adskilt fra visning. (3) Spilldata i egne filer. (4) Spillogikken er deterministisk: fast tidssteg, egen matte (`M`) og frøstyrt tilfeldighet, så samme input alltid gir samme spill. (5) Simuleringen er 2D; dybde er bare visning.
**Hvorfor:** Tastatur, kontroller og eventuelt mus virker likt, logikken kan testes uten skjerm, og determinisme gir repriser, feilrapporter, og senere co-op/PvP over nett nesten gratis. En 2D-simulering er mye enklere å holde deterministisk og å designe baner for.
**Valgt bort:** Logikk inne i visningen (raskere i starten, men låser oss). Fysikkmotor i 3D (ikke deterministisk på tvers av nettlesere).

## B-003 · Konsept og designpilarer (02.12.2026)
**Valg:** The Scurry (arbeidstittel): en flokk ekorn vandrer mot et mål, spilleren dreper flest mulig, kreativt og brutal-morsomt. Roguelite, runder på 5–10 minutter, primært én spiller. Fire pilarer: flokken husker, kreative drap gir belønning, klart og umiddelbart, kort runde og lang bue (se GDD).
**Hvorfor:** Research fant flere fellespill mot vandrende flokker, men ingen der flokken lærer. «Flokken husker» gjør spillet originalt og gir varig utfordring. Ekorn er Mortens favoritt og gir slapstick-tone.
**Valgt bort:** En ren Lemmings-variant. Nemesis-aktig oppbygning av enkeltfiender (mulig patentproblem, og mer komplekst enn vi trenger).
**Konsekvens:** Input (mus eller ikke) og spillerens form (gudehånd eller figur) er fortsatt åpne og avklares før første prototype.

## B-004 · Første gråboks-prototype: flokk, tre feller, stein og læring (02.12.2026)
**Valg:** Én bane (grop og avsats), 3 bølger à 10 ekorn som går, faller og klatrer; fall over 5,5 ruter dreper. Seks feller per runde: spikergrop, slagfelle (lades opp igjen på 2 s) og vippe (kaster). Stein på høyreklikk med 3 s pause. 20 s forberedelse (mellomrom slipper dem løs tidligere). Poeng: 100 per drap, 150 per kombo, 1000 hvis ingen slipper unna. **Input: mus** (Morten valgte), hjul eller 1–4 velger verktøy.
**Læring (pilar 1):** Et ekorn nær en felledød lærer felletypen, ett nivå dypere enn offeret kunne. Nivå n = hopper over en rad på n like feller. Flokken får kunnskapen først når et ekorn som vet slipper unna; da fødes alle nye med den. Fall og stein lærer ingenting. Ekorn som vet har «!» over hodet (ett per nivå, farge etter felle); HUD viser hva flokken vet.
**Hvorfor:** Minste bane som tester kjerneløkka og om læringen er lesbar og morsom. Uten læring drepte én spikergrop alle 30; med læring gir samme felle stadig mindre (1 spiker: 4 drept, 6 på rad: 20), mens varierte oppsett kan ta alle 30.
**Valgt bort:** Læring per felle (ikke per type), og at følgere aper etter lederen (sterkt, men mindre lesbart). Begge kan prøves senere.
**Konsekvens:** TAPE_RULES 3, nye forventede hasher. Kjent svakhet: et ekorn som lander i en slagfelle rett etter et hopp teller som «visste bedre», så slagfella læres raskt.

## B-005 · Tre lag i dybden, gråboks (04.12.2026)
**Valg:** Brettet er ett rutenett som er tre lag dypt (lag 0 foran, lag 2 bak). Ekornene beveger seg jevnt sidelengs og opp/ned som før, men laget er et heltall, og å bytte lag er et eget trekk som tar 40 steg (2/3 s). Vanlige ekorn bytter lag bare ved merkede kryss (lyse ramper); ved hvert kryss trekker de lodd mellom å bli og å gå til et nabolag. Feller, steiner og læring hører til et lag; et ekorn ser dødsfall i nabolaget, men kortere unna (ett lag teller som 120 enheter). Brettet er 60 × 20 ruter i tre lag, med gulvene trappet oppover bakover. Mus: siktet treffer bakken pekeren er over, Q/E låser siktet til ett lag, og lagene foran det du sikter på blir gjennomsiktige. Kamera løftet og vippet ned. Feller per runde økt fra 6 til 9, siden brettet er tre ganger så stort.
**Hvorfor:** Morten vil ha veier inn i skjermen og synlig bevegelse mellom lag, ikke full 3D (arkitekturforslag 04.12, Morten sa ja til alle punkter). Dette er en ren lesbarhetstest: er tre lag lesbare og greie å sikte i? Det må vi vite før graving, veikart og utstyr bygges oppå.
**Valgt bort:** Fri 3D-fysikk (vanskelig å lese og sikte, og mye mer å holde deterministisk). Tre adskilte rutenett med bare dører (tåler ikke feller på tvers og utstyr som flyr eller bygger mellom lag senere). Veivalg med vilje (kommer i B-007; nå er det loddtrekning).
**Konsekvens:** Endrer B-002 punkt 5: simuleringen er ikke lenger ren 2D, men et rutenett med tre lag; dybden mellom lagene er fortsatt bare visning. TAPE_RULES 4, nye forventede hasher. Musekommandoen har fått lagnummer. Nye F2-glidere: avstand mellom lag og synlighet for lag foran siktet; nye standardverdier for kamera og ekornstørrelse.

## B-006 · Tre lag med grøfter, uten gjennomsiktighet, kamera som dreies (04.12.2026)
**Valg:** Lagene står som egne rygger med en åpen grøft mellom (lagene fyller 60 % av avstanden, resten er grøft), og kryssene er broer over grøfta. Gjennomsiktigheten fra B-005 er fjernet. Gulvene trappes nå to ruter per lag (før én), og gropa i midtre lag er grunnere, så den synes over fremre lag. Spilleren kan dreie kameraet: dra med midtknappen eller hold Z/X, C setter det tilbake. Dreiingen er bare visning.
**Hvorfor:** Morten testet B-005: lagene var lesbare, men gjennomsiktigheten forstyrret, og gropa i midtre lag var skjult bak fremre lag og kunne ikke treffes. Han ville at lagene fysisk skal se adskilt ut, og at kameraet kan dreies for å se og treffe bedre.
**Valgt bort:** Gjennomsiktighet på lag foran siktet (forstyrret). Fritt kamera rundt hele brettet (dreiingen er begrenset, standard 50°, så brettet alltid leses fra siden).
**Konsekvens:** TAPE_RULES 5 (brettet er endret), nye forventede hasher. Nye F2-glidere: lagenes tykkelse og største dreiing; avstand mellom lag økt til 1,5 m.

## B-007 · Spillet på engelsk (04.12.2026)
**Valg:** Spillet kjører på engelsk uansett nettleserspråk; `#no` i adressen gir norsk. All tekst går fortsatt gjennom `L('norsk', 'English')`. Claude omtaler ting i spillet med de engelske navnene (Spike pit, Rock osv.), men vi snakker fortsatt norsk sammen.
**Hvorfor:** Morten vil ha spillet på engelsk, og at vi bruker de samme navnene som står på skjermen.
**Valgt bort:** Å fjerne norsken helt (den koster lite å beholde og kan bli nyttig senere).

## B-008 · Lagene svinger i en S (04.12.2026)
**Valg:** I 3D-bildet følger lagene en S-kurve langs brettet og samles nærmere hverandre ved kryssene (kortere broer), så de ser ut som stier som svinger, møtes og deler seg. Bokser, ekorn, feller og mål vris etter kurven. Musa leser nå hvilken boks den traff, i stedet for å regne fra posisjonen. Simuleringen er uendret: tre rette lag.
**Hvorfor:** Morten ville at lagene skal kunne se ut som de forandrer seg, for eksempel i en S, mens reglene beholder lagene. Det er ren visning, så det koster ingenting i spillogikken og kan skrus på F2.
**Valgt bort:** Sterke svinger som standard (deler av brettet peker da mot kameraet, og avstander blir vanskelige å lese, pilar 3). Svinger i simuleringen (ville gjort lagene og veivalget mye mer kompliserte uten å endre spillet).
**Konsekvens:** Nye F2-glidere: hvor langt lagene bøyer, lengden på en hel S, og hvor mye lagene samles ved kryss. Reprisene påvirkes ikke.

## B-009 · F2-valgene lagres til fil, kameraet dreies friere (04.12.2026)
**Valg:** På dev-serveren lagres hver endring i F2 også til `tuning-picks.json` i prosjektmappa (også verdier fra tidligere, så snart spillet lastes). Claude leser fila på Mortens PC og gjør verdiene til standard, så Morten slipper å skrive dem av. Mortens F2-valg er nå standard: største kameradreiing 85°, lagene bøyer 4,4 m, en hel S er 60 ruter, og lagene samles 15 % ved kryss (før 50 %).
**Hvorfor:** Morten testet B-008: lagene var lesbare, siktingen fungerte, og tre lag var gøy. 85° dreiing føltes friere, og lag som står for tett ved kryss ser rart ut. Han ville at Claude leser verdiene selv.
**Arbeidsmåte:** Morten justerer F2 bare når noe ser feil ut; i gråboks trenger verdiene bare være gode nok til å teste.
**Valgt bort:** En «kopier verdier»-knapp (Morten måtte fortsatt lime dem inn). Lagring i den bygde versjonen (den har ingen server å lagre til).

<!-- Mal for nye beslutninger:

## B-NNN · Kort tittel (dd.mm.åååå)
**Valg:**
**Hvorfor:**
**Valgt bort:**
**Konsekvens:** (valgfritt)

-->
