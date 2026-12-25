# Media Hero Card

Card de redare pentru Home Assistant. Coperta piesei devine fundalul cardului, iar
butoanele afișate se aleg din ce suportă efectiv aparatul.

![Captură a cardului, cu date demonstrative](screenshot.png)

## Ce face

Când se redă ceva, coperta e desenată de două ori: mărită și neclară ca fundal, și
clar ca miniatură. Peste ea vine un voal întunecat, ca textul să rămână lizibil
indiferent de imagine. Fundalul derivă foarte lent, cât timp redarea e activă.

Bara de progres avansează lin, nu în salturi. Home Assistant trimite poziția din când
în când, împreună cu momentul la care a fost măsurată; cardul extrapolează între
actualizări și repictează pe `requestAnimationFrame`.

Butoanele se citesc din masca `supported_features` a entității. Un player fără
`SEEK` nu primește bară pe care se poate da click, unul fără `PREVIOUS_TRACK` nu
primește buton de piesă anterioară. Nu apar comenzi care nu fac nimic.

Când nu se redă nimic, cardul se strânge la un rând cu un buton de pornire, afișat
doar dacă aparatul suportă `TURN_ON`.

Animațiile se opresc când cardul iese din ecran, când redarea e pe pauză și la
`prefers-reduced-motion`.

## Instalare

### HACS

1. HACS, apoi Dashboard, apoi meniul din colț, apoi Custom repositories
2. Adaugă URL-ul acestui repo cu categoria Dashboard
3. Descarcă Media Hero Card
4. Reîncarcă pagina cu Ctrl+F5

### Manual

Copiază `media-hero-card.js` în `config/www/media-hero-card/`, apoi adaugă resursa din
Settings, Dashboards, meniul din colț, Resources:

```
/local/media-hero-card/media-hero-card.js    tip: JavaScript Module
```

Dacă folderul `config/www` nu exista înainte, repornește Home Assistant după ce îl
creezi. Calea `/local/` se înregistrează la pornirea HA.

## Configurare

```yaml
type: custom:media-hero-card
entity: media_player.bedroom_chromecast
name: Dormitor
idle_text: Nimic în redare
```

| Opțiune | Tip | Obligatoriu | Ce face |
|---|---|---|---|
| `entity` | string | da | Entitate din domeniul `media_player` |
| `name` | string | nu | Înlocuiește numele afișat sub titlu |
| `idle_text` | string | nu | Textul din starea de repaus |

## Compatibilitate

Merge cu orice integrare care expune un `media_player` standard: Chromecast, Google
TV, Sonos, Spotify, Plex, AndroidTV și altele.

Culorile textului vin din tema ta când nu se redă nimic. În timpul redării, textul
trece pe alb peste voalul de deasupra copertei, ca să rămână lizibil pe orice imagine.

## Licență

MIT
