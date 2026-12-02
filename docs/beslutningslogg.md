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

<!-- Mal for nye beslutninger:

## B-NNN · Kort tittel (dd.mm.åååå)
**Valg:**
**Hvorfor:**
**Valgt bort:**
**Konsekvens:** (valgfritt)

-->
