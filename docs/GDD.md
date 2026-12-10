# Game Design Document

**Navn:** The Scurry *(arbeidstittel; navnet brukes av flere småspill, sjekk før det blir offentlig)*
**Versjon:** 0.4 – 10.12.2026
**Status:** Idé. Det som faktisk er valgt, står i beslutningsloggen; dette dokumentet beskriver hva spillet *er*.

## Pitch

En flokk ekorn vandrer mot et mål, og du gjør alt du kan for at ingen av dem kommer fram. Du bygger feller før de kommer, griper inn mens de løper, og belønnes for kreative, brutal-morsomme drap. Men flokken husker: ekorn som overlever, lærer de andre å unngå fellene dine, så du må hele tiden finne på noe nytt.

Et «omvendt Lemmings», men ikke en Lemmings-kopi. Sidescroller som ser ut som ekte 3D, med kule effekter.

## Inspirasjon

- **Orcs Must Die!** (og Deathtrap, 2025): forberedelsestid med feller, så grep underveis; feller + roguelite. Vi tar rytmen «bygg, så kaos».
- **101 Ways to Die** (2016): feller mot vandrende skapninger, kombinasjoner. Vi tar gleden ved kjedereaksjoner.
- **Lamers** (DOS): omvendt Lemmings. Bekrefter at ideen er morsom; vi gjør den dypere.
- **Lemmings**: flokk som går av seg selv mot et mål. Bare grunnmekanikken, ikke stil, navn eller baner.
- Research (02.12): https://claude.ai/artifact/JLjSpXjEgNYV4Mseqbe1fu. Ingen funnet med en flokk som lærer i et fellespill; det er vår kjernetwist.

## Visjon

> **A clever villain against a scurry that learns.**

Spilleren skal føle seg **lur**: hen outsmarter en flokk som hele tiden blir smartere. **Belønningen er skadefro moro**: slapstick, søl og kjedereaksjoner når trikset virker. (Morten 06.12.2026, etter GMTK-videoen «How To Think Like A Game Designer».)

Visjonen er referansen for alle forslag og valg, sammen med pilarene. Vi bruker MDA: **mekanikk** (regler og tall i koden) → **dynamikk** (hva spilleren faktisk gjør) → **estetikk** (hva spilleren føler). En mekanikk som gjør spilleren lur eller gir skadefro moro, styrker visjonen. En som gjør spilleren effektiv men kjedet, straffet eller lei, svekker den, og den kuttes eller endres, selv om den er «gøy» alene.

Kjent risiko: hvis det beste er å drepe hele bølgen med én dødssone, lærer flokken aldri noe, og spilleren slutter å være lur. Det må sjekkes mot visjonen før poeng og bølger låses. Retning (Morten 06.12): poeng for kloke drap, se «Progresjon».

## Designpilarer

Alle beslutninger måles mot disse og visjonen over (Morten sa ja 02.12.2026).

1. **Flokken husker.** Overlevende ekorn lærer flokken å unngå feller. Læringen er synlig og lesbar, og spilleren må finne nye triks. Nei til feller som alltid virker likt.
2. **Kreative drap gir belønning.** Kombinasjoner, kjedereaksjoner og slapstick-søl gir mer enn ren effektivitet.
3. **Klart og umiddelbart.** Tydelig grafikk, stramme kontroller, god flyt. Ikke piksler eller chiptune: «retro» betyr flyt og klarhet, ikke stil.
4. **Kort runde, lang bue.** Runder på 5–10 minutter; roguelite med permanente belønninger og opplåsinger over mange runder.

## Kjerneløkke

- **Hvert 10. sekund:** se hvor flokken går, plasser eller utløs en felle, slipp noe ovenfra, lur eller lokk ekornene. Se resultatet (søl, kjedereaksjon, et ekorn som slapp unna og nå «vet»).
- **Hver runde (5–10 min):** forberedelse (plasser feller på banen) → flokken kommer i bølger → grep underveis → oppgjør: hvor mange døde, hvor kreativt og hvor klokt (se «Progresjon»). Ingen slipper unna er ikke lenger full score i seg selv: det kan lønne seg å slippe noen unna så flokken lærer.
- **Over mange runder:** permanente opplåsinger (nye feller, grep, oppgraderinger). Flokkens hukommelse gjør at gamle triks gradvis slutter å virke, så spilleren må variere.

## Spilleren

Usynlig gudehånd som plasserer ting, eventuelt en slags rottefanger-figur. Ikke bestemt.

## Plattform

PC-spill på Steam (Windows først), bygget med webteknologi (Morten 04.12.2026). Spillet utvikles og testes i nettleseren (three.js, B-001), og pakkes som et vanlig program med Electron eller Tauri til Steam. Spilleren laster ned og starter det som et hvilket som helst PC-spill.
- Nettleseren er verktøyet vårt: rask testløkke, spillbare lenker uten installasjon, og determinismesjekk i flere nettlesere.
- Ytelsen måles mot vanlige spiller-PC-er, ikke utviklings-PC-en.
- Vurderes på nytt bare hvis 3D-piloten (ett ekorn hele veien inn i spillet) viser at three.js blir for tungvint. Alternativet er da Godot.

## Kontroller

Mus (B-004). Tastatur og spillkontroller er støttet i koden og kan få en markør senere. Primært én spiller, men arkitekturen skal tåle co-op og kanskje PvP senere.

| Handling | Tastatur | Kontroller | Mus |
|---|---|---|---|
| Velg verktøy | 1–5 | – | hjul |
| Plasser felle / slipp stein / grav (Dig) | – | – | venstreklikk |
| Sikt på et annet lag (lås) | Q / E | – | – |
| Drei kameraet / tilbake | Z, X / C | – | dra med midtknappen |
| Vis/skjul rutelinjer | V | – | – |
| Slipp stein | – | – | høyreklikk |
| Slipp flokken løs | mellomrom | – | – |
| Ny runde | R | – | – |

## Verden og historie

*(Story og worldbuilding diskuteres på engelsk.)*

Squirrels. A scurry of them, heading somewhere they really want to go. Details later.

## Moduser

Kjernen først: én spiller, én bane om gangen. Co-op og PvP går i idébanken til kjernen er gøy.

## Progresjon

Roguelite (ikke roguelike): varig progresjon over mange runder.

*Retning fra idémyldring 06.12.2026 (Morten sa ja), ikke B-beslutning før det bygges og testes:*

**Poeng for kloke drap.** Et ekorn som vet noe, er verdt mer: et ekorn med utstyr (for eksempel fallskjerm), eller som kjenner fella det dør i, gir rundt 3x talentpoeng. Samme felle som dreper naive ekorn om og om igjen, gir stadig mindre. Da lønner det seg å slippe noen unna med vilje så flokken lærer, og så outsmarte den. Svaret på «kjent risiko» under Visjon.
Visjon: poeng for kloke drap → spilleren lar flokken lære og slår den likevel → lur skurk. Styrker.

**Talenttre med primær og sekundær gren.** Et fast tre, ikke tilfeldige kort: spilleren skal kunne planlegge og føle seg lur når planen virker. Tilfeldigheten kommer fra flokken.
- Ved start av en run velger spilleren en **primær** gren (hele treet, rundt 5 trinn) og en **sekundær** (bare de 2 første trinnene).
- Hvert trinn er et **veiskille**: to noder, spilleren tar én, og den andre stenger for resten av runen.
- Nodene er **regler, ikke prosent** («Snap trap etterlater olje», «nye hull fylles med vann»): nye rader i merkelapp-tabellen (B-012).
- Primær og sekundær gren virker sammen gjennom merkelappene (olje + ild, vann + strøm). Det er der kombinasjonene ligger.
- Talentpoeng fra kloke drap brukes mellom brettene.
- Spilleren velger primær og sekundær gren **ved start av en run** (Morten 06.12).
- **Primær må kunne drepe på egen hånd**; sekundær kan være hva som helst. Licensing og Camouflage er bare sekundære. Kinetic kan være primær, men trenger hull. Wildlife kan være primær, og det testes.
- Kart over alle åtte grener med fem trinn, veiskiller og flokkens motsvar: https://claude.ai/artifact/K3e6v7N6L7ZdTzXoi2JAP6 (arbeidsdokument, 06.12). Kuttet: Forget (sletter læringen i stedet for å bruke den).
Visjon: primær/sekundær med veiskiller → spilleren planlegger en kombo flere brett fram → lur når den virker. Styrker.

## Utseende og lyd

- Sidescroller med kamera fra siden, men ekte 3D (three.js): dybde, lys, skygger og kule effekter.
- Vold: tegneserie med litt søl (detaljer senere).
- **Stil: Clay & felt** (Morten 10.12.2026, B-021). Alt ser håndlaget ut, som figurer i en stop-motion-film: leire som er presset sammen, filt med lodden kant, perleøyne og synlige sting. Fellene er skurkens rekvisitter i samme verden: grovt tre, stål og tau. Stilguide: https://claude.ai/artifact/S6q11vMSKA2TiCb4C7iL5B.
- **Ekornene går oppreist**, så utstyr på hode, rygg og i hendene synes, og ansiktet vises fra siden. De går ned på alle fire når de klatrer eller sniker. Halen står i en S bak ryggen, med tuppen bort fra hodet.
- **Les på avstand, spill i nærbilde.** Langt unna bærer silhuett og farge alt, så utstyr skal være overdrevent stort. Nær skal ansiktet spille: store øyne som sperres opp når ekornet skjønner noe. Kameraet skal kunne zoome inn, og de samme modellene skal kunne brukes i cutscenes (idé, se idébanken).
- Figurer og feller lages som Blender-skript (glTF). Gråboks først: bare det som har overlevd i gråboks, får modell.
- Ikke piksler, ikke chiptune.

## Retning fra idémyldring (04.12.2026)

*Retning, ikke beslutning. Morten likte dette i idémyldringen; hver del blir en B-beslutning først når den bygges og testes.*

**Roller.** Spilleren er skurken. Flokken er heltene som bare vil hjem.

**Våpenkappløp (to talenttrær per run).**
- Spilleren bygger et talenttre innenfor én run, med grener som Mekanisk, Kinetisk, Elektro/kjemi, Magi og kanskje Natur.
- Flokken har sitt eget tre, skjult for spilleren. Den svarer på fellene med utstyr: gummistøvler mot strøm, hjelm mot klubbe, fallskjerm eller jetpack mot store groper.
- **Hvert motsvar åpner en ny svakhet** (hjelm → magnet, gummistøvler → tunge i vann, jetpack → takvifte). Ellers slutter fellene bare å virke.
- Flokken får motsvar fra det **rømlingene så**. Ingen rømlinger, ingen ny kunnskap. Spilleren kan villede dem ved å vise rømlinger en felle som ikke skal brukes igjen.
- Valuta: spilleren får talentpoeng for drap, mer for kreative og kloke drap (pilar 2, se «Progresjon»). Flokken får nøtter fra ekorn som kommer hjem.
- Motsvar er hjemmelagde først og blir bedre (papphjelm → tekopp → stålhjelm), så spilleren ser at flokken lærer og har tid til å svare.
- Hver flokk kan ha en personlighet (ingeniører, tøffinger, listige) som styrer hvilke motsvar den velger.
- Motsvar kommer **i tillegg til** B-004-læringen (hoppe over kjente feller).

**Spillerens grener (utkast).** Hver gren er en avdeling i skurkens kontor, *the Municipal Office of Small Nuisances*, og hver har en egen **rolle**, så treet gir ekte valg og ikke bare pynt. Navnene er arbeidstitler.

| Gren | Rolle | Eksempler | Flokkens motsvar → ny svakhet |
|---|---|---|---|
| Mekanisk (*Department of Engineering*) | Dreper pålitelig, på ett punkt | sag på skinne, slagfelle, fallende kubbe, kvernhjul | flaskekork-rustning → glir på olje |
| Kinetisk (*Applied Momentum*) | Flytter ekorn inn i andre feller (kombo) | vifte, trampoline, kanon, isflak, bowlingkule | ankre av strå → står stille, lette mål |
| Kjemi og strøm (*Utilities*) | Soner som varer en stund | lim, olje, strømgjerde, sprinkler (vann + strøm) | gummistøvler, gassmasker → tunge |
| Magi (*Questionable Arts*) | Bøyer reglene; alltid en kjent bivirkning på kortet | frosk, krymping, snudd tyngdekraft, dør tilbake til start | amuletter → metall, trekkes til magnet |
| Dyrestell (*Wildlife Management*) | Ting med egen vilje | ugle, vepsebol, gjedde, katt som jakter når den gidder | birøkterdrakt, lokkemat → treg, stor |
| Byråkrati (*Licensing and Permits*) | Stanser og samler flokken en stund | «Stengt»-skilt, bom med kø og passerseddel, falsk omkjøring, skjema i tre eksemplarer | forfalskede papirer, ekorn med stempel først → treg, tung koffert |
| Veiarbeid (*Roadworks and Unnecessary Holes*) | Endrer brettet for godt | grave hull (dødelige fall), mur, rampe, rive tre og bro, grøft og flom, veikjegler, hullet som graves opp igjen | stiger, broer, egne tunneler → raser, brenner, velter |
| Kamuflasje (*Department of Things That Were Always There*) | Kombotre: legges på feller fra andre grener og skjuler dem for flokken | løvteppe, maling, lokkenøtt, forkle én felle som en annen, attrapper | speidere med pinne eller lupe → går først og alene |

- Byråkrati stanser **for en stund** med regler; Veiarbeid endrer terrenget **for godt**.
- Kamuflasje skjuler fella for ekornene, aldri for spilleren (pilar 3). Den ryker når fella har drept én gang eller en speider finner den.
- Forkledning utnytter læringen: forkle en pytt som spikergrop, så hopper flokken over den og lander i sagen.
- Grep utenfor treet, alltid tilgjengelig: slippe stein, lokkenøtter, fugleskremsel.
- Foreslått start: **Mekanisk + Veiarbeid** (drep + form brettet), siden graving er trinn 1.

**Flokkens side (utkast).** Hver ekorntype har en rolle som kan leses på silhuetten (pilar 3), og hver gir spilleren et valg om hvem som skal tas først.

| Type | Rolle | Svakhet / mulighet for spilleren |
|---|---|---|
| Vanlige ekorn | Flokken; følger de andre | – |
| Speider | Går først og alene, finner kamuflasje | Drep speideren, så er flokken blind |
| Varsler | Skriker ved feller, de nærmeste stopper eller snur | Må tas stille, først |
| Strongman | Løfter og kaster: holder kubber oppe, løfter murer, kaster små ekorn over kløfter | Forfengelig, stopper for å vise musklene; tung, så broer og is gir etter |
| Oppfinner | Bygger motsvar ute på brettet (broer, stiger, katapulter) | Drep den før brua står ferdig |
| Bærer | Har med nøtter | Død bærer = færre motsvar neste brett |
| Forteller | Rømling fra forrige brett som sprer ryktet | Drep den, så dør ryktet. En rolle i flokken, ikke et personlig minne om spilleren (Nemesis-patentet) |

- **Ingen ekornunger** (Morten 04.12): slapstick-død av unger blir fort ekkelt og bryter med tonen.
- Flokken blir **sivilisert i løpet av en run**: ville ekorn på brett 1, komité, uniformer og «Forsiktig: sag»-skilt på brett 4.

**Flokk-personligheter (utkast).** En personlighet styrer hvilke motsvar og typer flokken velger, pluss noen egne triks. Mest vekting, så billigere enn nye feller. Et speil er **godt mot** grenen sin, aldri immunt.

| Personlighet | Speiler | Kjennetegn | Svakhet |
|---|---|---|---|
| The Engineers | Mekanisk | jetpacks, broer, katapulter | skjørt utstyr: vann, ild, magneter |
| The Acrobats | Kinetisk | trapes, pyramider, bruker spillerens trampoliner og kanoner | viser seg og gjør triks på dumme steder |
| The Apothecaries | Kjemi og strøm | salver av kåde, gummi av sevje, motgift, røykbomber | skjøre flasker eksploderer i strøm og ild |
| The Druids of the Oak | Magi | motforbannelser, opphever forvandlinger | egen magi har bivirkninger; lange ritualer |
| The Naturalists | Dyrestell | mater katten, roer biene, rir på ugla | – |
| The Paperwork Collective | Byråkrati | klager som stenger en felle «under klagebehandling» | stopper for skjemaer hele tiden |
| The Diggers | Veiarbeid | lever under bakken, graver forbi alt | flom og ras |
| The Sly | Kamuflasje | forkledninger, falske papirer, attrapp-ekorn som utløser feller | – |
| The Militia | – | hjelmer, rustning, marsjerer i takt | forutsigbare; en rekke er perfekt for kinetikk |
| The Scholars | – | lærer ett nivå dypere (B-004) | står og diskuterer i klynger |
| The Hoarders | – | sterk økonomi, mange motsvar | alt som ligner en nøtt, frister |
| The Superstitious | – | rykter blir tro; unngår alt som ligner en felle | kan styres med falske varsler; uforutsigbare når de er redde |

- Fire personligheter til lansering, resten låses opp (pilar 4). En run kan blande to (for eksempel Engineers + Hoarders).
- Pratchett-varsel: ingen hekser i magigrenen eller hos druidene (for nær Pratchetts hekser).

**Permanent progresjon (pilar 4).** Nye talenter og grener låses opp permanent og havner i potten spilleren trekker fra i hver run. De skal være verdt noe og vanskelige å få, for eksempel knyttet til bragder («drep fem med én kjedereaksjon»). Opplåsinger gjør treet **bredere, ikke sterkere**: nye grener og noder, ikke større tall (06.12).

**Brettene.**
- Ett nytt brett per steg i en run.
- Hvert brett er et nettverk av veier som deler seg: oppoverbakker, trær, kløfter, tunneler.
- Utstyret til flokken gir nye **bevegelser** som åpner nye ruter: fallskjerm ned til en lavere gren, klatre i trær og bygge bro, grave under feller, gli som flygeekorn, svømme på et blad. Hver bevegelse har et synlig svar i spillerens tre (sage treet, brenne brua, oversvømme tunnelen).
- Flokken velger vei og husker hvor mange døde. Speidere går først. Spilleren kan få dem til å snu eller lukke en vei.
- Verden er ødeleggbar (simuleringen er et rutenett, så graving er å fjerne ruter). Endringer, som broer og tunneler, blir værende mellom bølgene på samme brett.
- Mulige ruter vises på brettet, så spilleren ser trusselen, men ikke hva flokken velger.
- Målet er at flokken etter hvert blir «irriterende» å spille mot fordi den kan så mye, men alltid på en måte spilleren skjønner.
- **Teleport og zipline** (Morten 04.12): et trekk fra hvilken som helst rute til en annen, også i et annet lag, uten at det må finnes dør eller kryss der fra før. Kan komme fra flokkens utstyr (The Engineers skyter opp en zipline, The Druids åpner en portal; spilleren kan kutte vaieren eller stenge portalen før den brukes), fra spillerens felle (en portal i Questionable Arts som sender dem tilbake til start eller ned i en felle) eller være en del av brettet. Begge ender og forbindelsen mellom dem skal alltid synes (pilar 3). Bygges sammen med evner og utstyr.
- Senere: autogenererte brett av håndlagde biter som skjøtes etter et frø (deterministisk, kan deles som kode).

**Tone og humor.** Inspirert av Terry Pratchett: absurde ting tatt helt på alvor. Lån tonen, ikke figurer, navn eller oppsett (*The Amazing Maurice and His Educated Rodents* ligger nær oss: smarte rotter som lærer om feller). Humoren skal mest sees, ikke leses, mens man spiller.
- **Navn:** ekorn som slipper unna, får navn av flokken og kommer tilbake som legender («Old Burdock, Who Survived the Spinning Thing»).
- **Rykter, ikke kunnskap:** rømlinger forteller overdrevne historier, ikke fakta. Flokken overreagerer av og til (gummistøvler mot alt som er gult), og det kan spilleren utnytte.

**3D.** Ekte 3D med modeller, animasjon og synlige oppgraderinger. Brettet har tre lag i dybden (B-005): veier går også inn i skjermen, ekornene bytter lag synlig, og feller kan senere virke på tvers. Ikke full 3D.

**Foreslått rekkefølge** (hvert trinn spillbart, kutt det som ikke er gøy i gråboks): 1) graving og ødeleggbar bakke, 2) to veier og flokken som velger, 3) ett lite talenttre med motsvar, 4) skjøtede brett.

**Omfangsvarsel.** Alt over er til sammen et stort spill. Hver felle krever nå tre ting (felle, motsvar, svakhet) pluss modeller.

## Idébank (ikke planlagt)

Ideer samles her og plukkes én om gangen etter testing.

- Rottefanger-figur som spilleren styrer, i stedet for (eller i tillegg til) gudehånden.
- Lokkemat (nøtter) som trekker flokken mot en felle.
- Co-op: to spillere deler banen. PvP: én spiller styrer flokken, den andre fellene.
- «Flokken hører om deg» (06.12, ta stilling senere): har spilleren brukt samme primærgren de siste runene, kommer speil-personligheten oftere (Mechanical → The Engineers). En vekt, ikke en regel, så det ikke føles som straff.
- Kjedereaksjoner som egen poengkategori, med navn («Nøtteknekkeren»).
- «Flokkens dagbok»: en skjerm etter runden som viser hva flokken har lært.
- Cutscenes med de samme 3D-modellene (Morten 10.12). Ekornet har skjelett og ansikt som tåler det (B-021).

## Åpne spørsmål

- Gudehånd eller rottefanger-figur?
- Hvordan læringen skal se ut (en lysende «advarsel» over fella? ekorn som stopper og peker?) og hvor fort den skal gå.
- Hva målet er (hvor skal ekornene?), og hva som skjer med ekorn som slipper unna mellom rundene.
- Hvor mye søl, og hvordan det vises uten å bli ekkelt.
- Endelig navn.
