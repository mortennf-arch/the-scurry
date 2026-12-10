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

## B-010 · Graving, fall som læres, og the Digger (05.12.2026)
**Valg:** Bakken har materialer, lagret i en datafil (`src/data/materials.ts`): Dirt (brun, kan graves) og Bedrock (grå, kan ikke graves). Seks rader Dirt er lagt under hvert lag, med Bedrock nederst og noen Bedrock-flekker på brettet. Nytt verktøy **Dig** (5): klikk på en Dirt-rute, så blir den luft; 20 ruter per runde, både i forberedelsen og mens flokken løper. Et hull på mer enn 5,5 ruter er dødelig, som andre fall. **Fall læres nå** som en felle: et ekorn som ser et fall-dødsfall (sett fra kanten der fallet startet), lærer det, og flokken får det når et slikt ekorn kommer hjem. Et ekorn som kan fall, klatrer sakte ned med hodet først i stedet for å hoppe. Når flokken kan fall på nivå 2, er hvert fjerde nye ekorn en **Digger** med spade: ved et dødelig fall graver den bort ruta under seg, én om gangen, til fallet er trygt, og trappa blir stående for alle. Mens en Digger graver, venter de andre ved kanten.
**Hvorfor:** Morten sa ja 05.12 00:23. Testen skal svare på om det er gøy å forme brettet. Graving uten motsvar ville vært en felle som alltid virker likt (bryter pilar 1), så hele våpenkappløpet er med i miniatyr: felle (hull), motsvar (klatre ned, så Digger), ny svakhet (klatrere og gravere står stille og er lette mål for Rock, og de kommer ikke gjennom Bedrock). Morten påpekte at et ekorn som ser et annet falle og dø, selvsagt bør lære av det; i B-004 lærte fall ingenting fordi gropene var en del av brettet.
**Valgt bort:** Fylle hull eller bygge mur, graving mellom lag, og ras (senere). At Diggers kommer straks flokken kan fall (da ville klatringen ned aldri vært synlig lenge nok).
**Konsekvens:** TAPE_RULES 6, nye forventede hasher. Brettet er 26 rader høyt (før 20); visningen holder rad 20 i samme høyde som før, så kameraet er uendret. Et ekorn som faller, lærer ikke av et fall det ser (det er for sent). Nivå 2 nås ved å drepe et ekorn som kan fall med et fall, for eksempel ved å grave bort veggen det klatrer ned. Ny F2-glider: hvor brun Dirt er.
**Testet (Morten 05.12):** «Ser bra ut.» Oppdaget kombo: en Seesaw i bunnen av et smalt hull kaster ekornene opp langs veggen og ned igjen, så de sitter fast; en Rock oppi gir kombo. Morten lo. Verdt å gi navn senere (pilar 2).

## B-011 · Veikart og veivalg: flokken velger og husker farlige steder (05.12.2026)
**Valg:** Spillet lager et veikart fra rutenettet (`src/core/routes.ts`): stedene der flokken velger (kryss) og strekningene mellom dem, funnet ved å gå brettet slik et ekorn ville (gå, klatre, falle, klatre ned for den som kan fall). Kartet bygges om når bakken endres, så graving endrer veiene med en gang. Ved et kryss velger ekornet nå billigste vei hjem i stedet for loddtrekning: tiden veien tar, pluss faren flokken husker, pluss litt egenvilje (frøstyrt), så flokken deler seg. **Flokken husker steder:** et ekorn som ser et dødsfall (felle eller fall), husker stedet; når det kommer hjem, husker flokken stedet resten av runden, og hver husket død gjør strekningen 15 s dyrere. Et ekorn bruker også det det selv har sett. **Spilleren ser kartet:** tynne lyse linjer langs alle veier, røde og bredere der flokken husker en død. V skjuler linjene. HUD-en viser hvor mange steder flokken unngår. Bølgene kommer nå hvert 30. sekund (før 15), så rømlinger rekker hjem og advarer neste bølge.
**Hvorfor:** Morten sa ja 05.12 00:56, med røde strekninger synlige (pilar 3). Testen skal svare på om spilleren skjønner hvorfor flokken går dit den går. Veikartet er grunnmuren for evner og utstyr (B-012), og det gjør fellene til et valg om hvor flokken skal lokkes, ikke bare hvor fellene står. Med 15 s mellom bølgene kom rømlingene hjem for sent til at noen bølge fikk nytte av dem.
**Valgt bort:** Skjult fare (spilleren må gjette): Morten valgte synlig. Speidere, rykter som kan være feil, og flokk-personligheter (bygger oppå dette senere). Å vise hvem som velger hva (GDD: trusselen synes, valget ikke).
**Konsekvens:** TAPE_RULES 7, nye forventede hasher, ny repris `route-memory.json`. Kartet lagres ikke i verdenstilstanden; det regnes ut fra rutene. Nye F2-glidere: rutelinjenes synlighet og bredde. Ny tast V.
**Testet (Morten 05.12):** «Ser ut til å fungere greit.» Beholdt.

## B-012 · Fallskjermen og vifta: feller og utstyr som data med merkelapper (05.12.2026)
**Valg:** Fellene er nå data (`src/data/traps.ts`): hva som utløser dem, hva de gjør, og merkelapper for skaden (Spike pit `sharp`, Snap trap `crush`, Seesaw `launch`, Fan `wind`). Flokkens utstyr er også data (`src/data/gear.ts`), og en liten regeltabell (`src/data/tags.ts`) sier hva som skjer når merkelapper møtes: `wind` river i `paper` og blåser alt som er `light` dobbelt så langt. Evne og utstyr er samme modell, og alt er synlig for spilleren. **Utstyr fra det rømlingene så:** hvert ekorn som ser et dødsfall og kommer hjem, melder fra; flokken teller unike dødsfall per merkelapp. Etter 3 fall meldt hjem bærer hvert tredje nye ekorn en **Paper parachute** (hvit sekk): det hopper utfor dødelige fall og daler sakte. Etter 6 får de **Silk parachute** (rød), som også styrer mot det nabolaget som virker tryggest mens den daler, uten kryss. HUD-en viser «The scurry makes: … (falls reported home 2/3)». **Ny felle: Fan** (6): løfter et ekorn som går inn i ruta, eller et som er i lufta opptil 8 ruter over den, og blåser det ett lag bakover (fra bakre lag: forover). Den virker også på ekorn som hopper over en kjent felle eller kastes av en Seesaw. Fan dreper aldri selv, så den læres ikke, men et dødsfall etter et vindkast gir kombo. **Ny svakhet:** den som daler er treg og lett å treffe med Rock, og en Fan under en Paper parachute river den i stykker, så ekornet faller.
**Hvorfor:** Morten sa ja 05.12 01:44. Dette legger reglene for hele våpenkappløpet (felle → motsvar → ny svakhet) slik at nye feller og nytt utstyr er nye datarader, ikke spesialkode (pilar 1). Morten bestemte i planleggingen: evne og utstyr er én modell, alt synlig nå (skjult senere); motsvar kommer fra det rømlingene så, hjemmelaget først; hver bevegelse har et svar fra spilleren; én felle virker på tvers av lag. Testen skal svare på om spilleren skjønner hvorfor flokken fikk fallskjermer, og om det er gøy å svare på dem.
**Valgt bort:** Bro og the Inventor (flyttet til B-013, som prøve på at reglene holder), zipline og teleport, skjulte evner, talenttre. En Fan som blåser fremover fra fremre lag (kan prøves). Fallskjerm for Diggers.
**Konsekvens:** TAPE_RULES 8, nye forventede hasher; de syntetiske reprisene bruker nå også Fan. Steg 1 (de tre fellene flyttet til data) ga uendrede hasher før noe nytt ble lagt til. Dødsårsak for fall, stein og tomrom har fått nye tall (100–102), så felletypene kan vokse. Kjent: en Fan i bunnen av et hull redder ikke ekorn (fallet regnes fra toppen), men en Silk parachute overlever den; ekorn som blåses inn i et hull i laget bak, kan overleve fordi laget bak ligger høyere.

## B-013 · Flokken husker hvor vindkastet tok dem (05.12.2026)
**Valg:** Når et ekorn dør i en kombo etter at en felle flyttet det (vindkast fra en Fan, kast fra en Seesaw), husker vitnene både stedet der det døde og stedet der fella sto. Ruta forbi fella blir da også rød på veikartet, og flokken velger en annen vei ved neste kryss. Gjelder alle feller som flytter ekorn, også senere.
**Hvorfor:** Morten testet B-012: vifter i bakre lag blåste ekorn ut over et dypt hull i midtre lag. Bare fallstedet ble rødt, ikke viftene, så flokken lærte ingenting om vifta og gikk rett inn i den igjen. Da virker vifta likt hver gang (bryter pilar 1). Morten sa ja 05.12 13:54.
**Valgt bort:** At Fan-ruta teller halvt så farlig som dødsstedet (kan prøves hvis flokken nå blir for forsiktig). At flokken lærer å hoppe over vifter (vifta dreper aldri selv).
**Konsekvens:** TAPE_RULES 9, nye forventede hasher. Bro og the Inventor flyttes til B-014.

## B-014 · Sandbox for testing (05.12.2026)
**Valg:** `#sandbox` i adressen (http://localhost:5174/#sandbox) starter en egen testmodus: bølgene kommer hvert 30. sekund uten slutt, og feller og graving har ingen grense (HUD viser ∞). Rock beholder ventetiden. «SANDBOX» står ved versjonen nede til venstre. Vanlig spill er uendret, og en repris husker om den ble spilt i sandkassa.
**Hvorfor:** Morten ville teste over lengre tid og med frie hender (05.12 14:01), for eksempel se flokken gå utenom viftene, få Silk parachute og hvordan de røde rutene vokser. En egen modus lar oss teste det uten å røre balansen i den ekte runden.
**Valgt bort:** Å endre antall bølger og feller i vanlig spill. Ubegrenset Rock (da blir Rock svaret på alt).
**Konsekvens:** Ingen ny TAPE_RULES: sandkassa er et felt som bare finnes når den er på, så alle gamle hasher er like. Ny syntetisk repris `synthetic-sandbox` i determinismesjekken. Bro og the Inventor flyttes til B-015.

## B-015 · Neste bølge når forrige er ferdig (05.12.2026)
**Valg:** En ny bølge kommer 5 sekunder etter at alle i forrige bølge er døde eller hjemme, i stedet for hvert 30. sekund. Banneret viser «Wave 2 waits until wave 1 is done · space: now», og deretter nedtelling. Mellomrom sender neste bølge med en gang. Gjelder både vanlig runde og sandkassa.
**Hvorfor:** Morten testet B-014: bølge 2 kom før rømlingene fra bølge 1 var hjemme, så det de hadde lært, nådde ikke neste bølge. Det tar rundt 40 sekunder å gå brettet, mens bølgene kom hvert 30. sekund (B-011). Pilar 1 krever at spilleren ser flokken lære og må svare. Morten valgte dette 05.12 14:08, framfor lengre fast tid eller at rykter sprer seg til ekorn som allerede er ute.
**Valgt bort:** Fast 50 s mellom bølger (trege rømlinger kommer fortsatt for sent). Rykter som når ekorn som allerede er ute (kan komme senere, som en flokk-personlighet).
**Konsekvens:** TAPE_RULES 10, nye forventede hasher. En runde tar lengre tid når spilleren venter (testet: rundt 3,5 min), men mellomrom gir tempoet til spilleren. Bro og the Inventor flyttes til B-016.

## B-016 · Flokken lærer veiene, og fast forward (05.12.2026)
**Valg:** Flokken kjenner ikke veiene fra start. Et ekorn som kommer hjem, melder hvilke ruter det gikk gjennom, og da kjenner flokken dem. Ved et kryss regnes en kjent strekning etter hvor lang tid den faktisk tar, mens en ukjent strekning gjettes ut fra lengden alene og litt tregere (140 steg per kolonne mot rundt 100). Husket fare (rødt) og egenvilje kommer oppå som før. Første bølge sprer seg derfor av seg selv, og senere bølger følger veiene rømlingene fant. Rutelinjene er lyse der flokken kjenner veien og mørke og tynne der den er ukjent. **Fast forward:** F slår 4x fart av og på («»» 4x (F)» i HUD-en). Det gjelder bare visningen, reglene er de samme.
**Hvorfor:** Morten testet B-015: alle valgte samme vei, fordi flokken regnet ut raskeste vei uten å ha gått den. Morten: «De kan jo ikke ta raskeste vei når de ikke egentlig vet hva som kommer.» Da blir også veivalget noe flokken lærer (pilar 1), og spilleren kan lokke: la noen slippe unna på én vei, så følger neste bølge etter. Morten sa ja 05.12 14:13. Fast forward ønsket han for å teste raskere.
**Valgt bort:** Bare mer egenvilje (Morten valgte det først, men læring var en bedre regel). Å vise hvilken vei hvert ekorn vil velge.
**Konsekvens:** TAPE_RULES 11, nye forventede hasher. Testet: bølge 1 spredte seg over alle lag, bølge 2 og 3 fulgte stort sett de kjente veiene. Bro og the Inventor flyttes til B-017.
**Behold (Morten 06.12 02:00):** B-012 til B-016 merget sammen. Visjonssjekk (visjonen kom 06.12): B-012, B-013 og B-016 styrker (spilleren outsmarter motsvar og kan lokke flokken); B-014 og fast forward er testverktøy; B-015 er en risiko fordi «ingen slapp unna» fortsatt gir 1000 poeng, så én dødssone kan lønne seg. Poeng og bølger er neste mål.

## B-017 · Talenttre: to avdelinger, poeng for kloke drap, trinn 1–2 i fire grener (06.12.2026)
**Valg:** Spilleren velger ved start en **primær** og en **sekundær** avdeling (gren), og trinn 1-noden i hver (veiskille: to noder, den andre er borte resten av runden). Grenene er data (`src/data/branches.ts`): Mechanical, Kinetic, Roadworks og Wildlife. Verktøyene kommer fra grenene: Mechanical har Spike pit og Snap trap, Kinetic har Seesaw og Fan, Roadworks har Dig, Wildlife har bare trinn 1-dyret. Rock er alltid med. Forberedelsestiden starter først når begge er valgt. **Talentpoeng for kloke drap:** et ekorn som vet noe (kjenner en felle eller fall, har eller har mistet utstyr, er Digger) gir 300; et uvitende gir 100, minus 25 for hvert uvitende samme dødsårsak har tatt før (minst 25). Kombo gir +150 (avtar på samme måte for uvitende). «Ingen slapp unna» gir ikke lenger 1000 ekstra. Poengene kjøper trinn 2 (300) mellom bølgene i panelet til høyre, og en «+300» flyter opp der hvert ekorn dør (gull = klokt drap). 
- **Mechanical:** 1 Saw on a rail (går fram og tilbake over 4 ruter) / Falling Log (knuser tre ruter, lades i 4 s). 2 Pop-up spikes (Spike pit tar den som hopper over, hvert 3. s) / Greasy Snap (olje rundt Snap trap: der glir de dobbelt så fort og kan verken hoppe eller stoppe ved kanten).
- **Kinetic:** 1 Trampoline (lander 3 ruter fram) / Bowling Ball (ruller gjennom alle tre lagene i sin kolonne og slår dem opp, fram og ett lag bakover). 2 Strong Fan (alle blåses to lag) / Aimed Seesaw (kaster mot nærmeste felle foran, innen 6 ruter).
- **Roadworks:** 1 Wall (bygg jord, bruker graving) / Ramp (lavt og fort framover). 2 Deep Dig (to ruter ned per klikk) / Dig Through (hull du graver, slipper dem ut i laget foran).
- **Wildlife:** 1 Owl (tar ett ekorn innen 5 ruter hvert 6. s, velger selv) / Wasp nest (Rock eller et tråkk slipper ut en sverm som jager i 8 s, høyst tre stikk). 2 Cat (vandrer langs bakken, tar dem den møter, sover 3–7 s etter et drap) / Whistle (klikk: dyrene går etter ekornet nærmest der i 5 s).

Visjon: poeng for kloke drap + primær/sekundær med veiskiller → spilleren lar flokken lære og planlegger en kombo mellom to avdelinger → lur, og skadefryd når den virker. Styrker.
**Hvorfor:** Morten sa ja 06.12 (myldring i tråden «Myldre om feller og talent-tre», kort valgt 13:40: trinn 1–2 i fire grener). Testen skal svare på om det er gøy å velge avdelinger og kjøpe veiskiller, om poeng for kloke drap gjør at det lønner seg å la flokken lære (risikoen fra B-015), og om Wildlife fungerer som primær. Kart over alle åtte grener: https://claude.ai/artifact/K3e6v7N6L7ZdTzXoi2JAP6.
**Valgt bort:** Trinn 3–5 og de fire andre grenene (Utilities, Questionable Arts, Licensing, Camouflage). Brett etter hverandre i en run (nodene kjøpes mellom bølgene inntil videre). Permanent opplåsing. Forget (kuttet 06.12). Avvik fra kartet: Aimed Seesaw sikter selv mot nærmeste felle (ingen ekstra klikk); Dig Through slipper dem i laget **foran**, fordi lagene ligger høyere bakover; Pike flyttes til Wildlife trinn 3 (krever vann), så trinn 2 er Cat / Whistle.
**Konsekvens:** TAPE_RULES 12, nye forventede hasher. Kommandoen har 4 bit til (gamle kommandoer pakkes likt), og de to innspilte reprisene har fått to valg av avdeling først. Funnet i testing: Aimed Seesaw inn i en Spike pit drepte 30 av 30, fordi flokken aldri lærte vippa. Nå lærer vitnene til et kombodrap også fella som sendte ekornet dit (hvis den kan læres), så ingen kombo virker likt for alltid (pilar 1). Dig krever nå Roadworks. Sandkassa (`#sandbox`) har alle feller og verktøy, og trinn 2-reglene slås av og på gratis. Nye læringsmerker: Saw, Falling Log, Trampoline, Ramp. Bro og the Inventor flyttes til B-018.

## B-018 · Kloke poeng bare for kunnskap hjemmefra, Owl og Wasp nest kan læres, fanget etter 30 s (07.12.2026)
**Valg:** Tre rettinger etter 5000 simulerte runder (`tools/fuzz/fuzz.ts`):
- **Kloke poeng (300)** gis bare for kunnskap ekornet hadde med hjemmefra (flokken visste noe da det ble født), utstyr, mistet utstyr eller Digger. Det som læres midt i bølgen gir ikke lenger 300.
- **Owl og Wasp nest kan læres.** Et ekorn som kjenner dem **sniker**: lavt og sakte (25 % fart), og ugla tar de uvitende først. Finnes bare kjente ekorn, venter ugla opptil dobbel ladetid, så tar den hvem som helst. Svermen jager også de uvitende først. Ingen blir immune.
- **Fanget:** et ekorn som ikke har kommet mer enn 2 ruter (eller byttet lag) på 30 s, teller som fanget og tas (ny dødsårsak «caught»).
Visjon: Owl/Wasp nest læres + kloke poeng bare for det flokken tok med seg → spilleren må bytte triks når ugla slutter å virke, og en dødssone lønner seg ikke → lur, ikke effektiv. Styrker.
**Hvorfor:** Morten ba 07.12 om tusenvis av simuleringer og valgte «alle tre» rettingene. Før: dødssoner (30/30) ga 3329 poeng mot snitt 2497, Owl/Wasp nest sto bak 721 av 863 dødssoner, og 3 % av rundene ble aldri ferdige (ekorn i bur av vegger eller trampoliner). Etter (samme 5000 runder): dødssoner 325, og de gir 1164 poeng mot snitt 1711; Owl dreper halvparten så mange i bølge 3 som i bølge 1 (Wasp nest en firedel); 2 av 5000 runder ble ikke ferdige.
**Valgt bort:** At dyrene ignorerer alle som vet (simulert: dødssoner 83, men Owl ble ubrukelig etter bølge 1). Immunitet.
**Konsekvens:** TAPE_RULES 13, nye forventede hasher, reprisene satt til regler 13. Nye læringsmerker: Owl (lys) og Wasp nest (gul). Et snikende ekorn er lavere og lengre på skjermen. Bro og the Inventor flyttes til B-019.

## B-019 · Flokken lærer av likene, Caught gir 0 poeng, ingen evige runder (07.12.2026)
**Valg:**
- **Likene lærer:** dør hele bølgen, finner flokken likene. Hver dødsårsak som tok minst 2 av dem, læres ett nivå dypere, og stedene der de ligger blir farlige på veikartet. Det er svakere enn en rømling: ingen veier, ingen utstyr, ett nivå per bølge. Banneret mellom bølgene sier hva flokken lærte («The scurry found its dead and learned: Owl»).
- **Caught gir 0 poeng** (et bur er ikke et lurt drap), og de som ser et ekorn bli fanget, husker stedet (som ved dyr).
- **Fanget = ikke nærmere hjem på 30 s.** Før målte vi om ekornet hadde kommet 2 ruter unna, og et ekorn som gikk fram og tilbake i en stor innhegning slapp unna regelen, så runden aldri ble ferdig. Nå teller bare et nytt «nærmeste punkt hjem».
Visjon: flokken lærer av likene → å drepe alle i en bølge holder ikke neste bølge uvitende, så spilleren må finne nye triks hver bølge → lur. Styrker.
**Hvorfor:** 3000 nye simuleringer av B-018: toppscore var bølger der alle døde av fall og Caught, og når ingen kom hjem, lærte flokken ingenting. Morten valgte 07.12 «Ja, av likene» og sa ja til bug-rettingen og Caught = 0 poeng. Etter (5000 runder): runder der alle 30 døde 325 → 78, ingen runder henger (før 2).
**Valgt bort:** At Fan og Bowling Ball kan læres (åpent spørsmål). Full læring fra likene (like sterkt som en rømling).
**Konsekvens:** TAPE_RULES 14, nye forventede hasher. Runder der alle 30 dør, gir nå mest poeng (snitt 6673 mot 2085), fordi bølge 2 og 3 er født med kunnskap og gir 300 per drap: å knekke en flokk som har lært, er det lure drapet. Bro og the Inventor flyttes til B-020.

## B-020 · Fan og Bowling Ball kan læres (10.12.2026)
**Valg:** Fan og Bowling Ball læres som de andre fellene (vitner til et kombodrap lærer fella som sendte ekornet, og likene viser det samme). Et ekorn som kjenner **Fan**, setter seg fast mot vinden og sniker seg gjennom søylen i stedet for å bli blåst. **Strong Fan** krever at det kjenner vifta to ganger. Et ekorn som kjenner **Bowling Ball**, dukker i kolonnen, og kula ruller over det. Det setter likevel kula i gang, så den treffer de andre. Begge virker bare når ekornet går. Et ekorn i lufta, for eksempel kastet av en Seesaw, blir fortsatt tatt. Ekorn hopper ikke over dem, for et hopp ville bare sendt dem rett opp i lufta over fella.
Visjon: Fan og Bowling Ball læres → samme kombo virker ikke for alltid, og spilleren må sende ekornet inn fra lufta eller bytte triks → lur. Styrker.
**Hvorfor:** Morten sa 10.12: «Ja, la Fan og Bowling ball kunne læres.» Simuleringene viste at kombodrap med Kinetic aldri ble lært, så de virket likt hver gang.
**Valgt bort:** At ekorn hopper over dem (ville sendt dem rett i vinden). Immunitet mot Strong Fan.
**Konsekvens:** TAPE_RULES 15, nye forventede hasher. Nye læringsmerker: Fan (lyseblå) og Bowling Ball (rosa). 5000 simulerte runder: fall-drap i bølge 3 mot bølge 1 gikk ned fra 0,71 til 0,44, runder der alle 30 døde 78 → 71, ingen runder henger. Bro og the Inventor flyttes til B-021.

<!-- Mal for nye beslutninger:

## B-NNN · Kort tittel (dd.mm.åååå)
**Valg:**
**Hvorfor:**
**Valgt bort:**
**Konsekvens:** (valgfritt)

-->
