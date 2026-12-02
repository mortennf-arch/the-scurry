# Game Design Document

**Navn:** The Scurry *(arbeidstittel; navnet brukes av flere småspill, sjekk før det blir offentlig)*
**Versjon:** 0.1 – 02.12.2026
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

## Designpilarer

Alle beslutninger måles mot disse (Morten sa ja 02.12.2026).

1. **Flokken husker.** Overlevende ekorn lærer flokken å unngå feller. Læringen er synlig og lesbar, og spilleren må finne nye triks. Nei til feller som alltid virker likt.
2. **Kreative drap gir belønning.** Kombinasjoner, kjedereaksjoner og slapstick-søl gir mer enn ren effektivitet.
3. **Klart og umiddelbart.** Tydelig grafikk, stramme kontroller, god flyt. Ikke piksler eller chiptune: «retro» betyr flyt og klarhet, ikke stil.
4. **Kort runde, lang bue.** Runder på 5–10 minutter; roguelite med permanente belønninger og opplåsinger over mange runder.

## Kjerneløkke

- **Hvert 10. sekund:** se hvor flokken går, plasser eller utløs en felle, slipp noe ovenfra, lur eller lokk ekornene. Se resultatet (søl, kjedereaksjon, et ekorn som slapp unna og nå «vet»).
- **Hver runde (5–10 min):** forberedelse (plasser feller på banen) → flokken kommer i bølger → grep underveis → oppgjør: hvor mange døde, hvor kreativt, hvor mange slapp unna. Ingen slipper unna = full score.
- **Over mange runder:** permanente opplåsinger (nye feller, grep, oppgraderinger). Flokkens hukommelse gjør at gamle triks gradvis slutter å virke, så spilleren må variere.

## Spilleren

Usynlig gudehånd som plasserer ting, eventuelt en slags rottefanger-figur. Ikke bestemt.

## Kontroller

Mus (B-004). Tastatur og spillkontroller er støttet i koden og kan få en markør senere. Primært én spiller, men arkitekturen skal tåle co-op og kanskje PvP senere.

| Handling | Tastatur | Kontroller | Mus |
|---|---|---|---|
| Velg verktøy | 1–4 | – | hjul |
| Plasser felle / slipp stein | – | – | venstreklikk |
| Slipp stein | – | – | høyreklikk |
| Slipp flokken løs | mellomrom | – | – |
| Ny runde | R | – | – |

## Verden og historie

*(Story og worldbuilding diskuteres på engelsk.)*

Squirrels. A scurry of them, heading somewhere they really want to go. Details later.

## Moduser

Kjernen først: én spiller, én bane om gangen. Co-op og PvP går i idébanken til kjernen er gøy.

## Progresjon

Roguelite (ikke roguelike): varig progresjon over mange runder. Detaljer senere.

## Utseende og lyd

- Sidescroller med kamera fra siden, men ekte 3D (three.js): dybde, lys, skygger og kule effekter.
- Vold: tegneserie med litt søl (detaljer senere).
- Figurer og feller lages i Blender etter hvert (glTF). Gråboks først.
- Ikke piksler, ikke chiptune.

## Idébank (ikke planlagt)

Ideer samles her og plukkes én om gangen etter testing.

- Rottefanger-figur som spilleren styrer, i stedet for (eller i tillegg til) gudehånden.
- Lokkemat (nøtter) som trekker flokken mot en felle.
- Ekorn med roller: speider, leder, tykkas, et ekorn som advarer de andre.
- Co-op: to spillere deler banen. PvP: én spiller styrer flokken, den andre fellene.
- Kjedereaksjoner som egen poengkategori, med navn («Nøtteknekkeren»).
- «Flokkens dagbok»: en skjerm etter runden som viser hva flokken har lært.

## Åpne spørsmål

- Gudehånd eller rottefanger-figur?
- Hvordan læringen skal se ut (en lysende «advarsel» over fella? ekorn som stopper og peker?) og hvor fort den skal gå.
- Hva målet er (hvor skal ekornene?), og hva som skjer med ekorn som slipper unna mellom rundene.
- Hvor mye søl, og hvordan det vises uten å bli ekkelt.
- Endelig navn.
