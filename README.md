# finlex-mcp

Claude-liitin (MCP-palvelin), joka hakee Suomen säädösten sanatarkan tekstin, hallituksen esitykset, yleissitovat työehtosopimukset, viranomaisten määräykset ja viranomaisratkaisuja suoraan Finlexin avoimesta datasta, lakien valmistelun ministeriöissä (hankkeet, lausuntokierrokset, lausunnot) valtioneuvoston Hankeikkunasta sekä lakien eduskuntakäsittelyn (valiokuntien mietinnöt ja lausunnot, eduskunnan vastaukset) Eduskunnan avoimesta datasta. Lisäksi viranomaisten ohjeet (Traficomin Kyberturvallisuuskeskus, tietosuojavaltuutettu, KKV, PRH) niiden verkkosivuilta. Toimii Cloudflare Workerina, ei tallenna mitään eikä tarvitse API-avaimia.

## Työkalut

| Työkalu | Mitä tekee |
|---|---|
| `hae_saadoksia` | Haku säädöksen nimen osalla tai asiasanalla, palauttaa numerot ja nimet |
| `saados_tiedot` | Perustiedot, voimassaolo, muutossäädökset voimaantulopäivineen, esityöt, sisällysluettelo |
| `hae_pykala` | Pykälän tai koko luvun teksti momentteineen ja Finlexin huomautuksineen |
| `etsi_saadoksesta` | Sanahaku yhden säädöksen tekstistä, palauttaa pykälät ja otteet |
| `hae_hallituksen_esityksia` | Hallituksen esitysten haku otsikon osalla ja vuosilla |
| `hallituksen_esitys` | Esityksen pääasiallinen sisältö ja perustelujen sisällysluettelo; lisäksi yksi perustelujen lohko, pykälän säännöskohtaiset perustelut, lakiehdotuksen tai liitteen teksti |
| `etsi_hallituksen_esityksesta` | Sanahaku yhden esityksen tekstistä, palauttaa lohkot ja otteet |
| `hae_tyoehtosopimuksia` | Yleissitovat työehtosopimukset nimellä tai sopijaliitolla: sopijaosapuolet ja voimassa oleva sopimuskausi |
| `tyoehtosopimus` | Yleissitovuuspäätös ja soveltamisala, sopimusversiot ja sisällysluettelo; lisäksi pykälä, sanahaku tai sivualue sopimuksen PDF:stä |
| `hae_viranomaismaarayksia` | Viranomaisten määräykset otsikon sanalla, asiasanalla ja vuosilla |
| `viranomaismaarays` | Määräyksen tiedot (viranomainen, tunnus, voimaantulo) ja teksti PDF:stä sivuittain tai sanahaulla |
| `hae_lainvalmisteluhankkeita` | Ministeriöiden lainvalmistelu- ja muiden hankkeiden haku hakusanalla, ministeriöllä, tilalla, vaiheella ja asettamispäivällä; käynnissä olevat lausuntokierrokset määräajan mukaan |
| `lainvalmisteluhanke` | Hankkeen tila ja valmisteluvaihe, tiivistelmä, HE-tiedot (HE-luettelo, vastuuministeri, säädösnumerot), vaiheet ja lausuntokierrokset, linkit lausuntopalveluun ja numeroitu asiakirjaluettelo (lausunnot laatijoittain); myös HE-numerolla |
| `lainvalmistelun_asiakirja` | Hankkeen asiakirjan teksti (PDF tai Word) osina tai hakusanan osumat |
| `eduskuntakasittely` | Asian (esim. HE) käsittely eduskunnassa: tila ja lopputulos, mietintö, lausunnot, eduskunnan vastaus, lakiehdotusten päätökset ja säädösnumerot |
| `eduskunnan_asiakirja` | Mietinnön, lausunnon tai eduskunnan vastauksen sisällys ja päätösosa; lisäksi pykälän perustelut ja ehdotettu tai hyväksytty sanamuoto, yksi lohko tai sanahaku |
| `hae_eduskunnan_asiakirjoja` | Mietintöjen, lausuntojen, eduskunnan vastausten ja kirjallisten kysymysten haku tekstin sanalla, valiokunnalla, kysyjällä ja vuosilla |
| `eduskunnan_aanestykset` | Täysistunnon äänestykset: tulos, hallitus- ja oppositioryhmien ja eduskuntaryhmien jakaumat, ryhmästään poikenneet, edustajan ääni; haku tunnuksella, asialla, hakusanalla, edustajalla ja aikavälillä |
| `viranomaistiedotteet` | Fimean, Tukesin, Lupa- ja valvontaviraston, Verohallinnon, tietosuojavaltuutetun, Kyberturvallisuuskeskuksen ja KKV:n sekä hyvinvointialueiden, HUSin ja Helsingin soten uusimmat tiedotteet yhdestä paikasta, rajaus viranomaisella (myös `hyvinvointialueet` tai alueen tunnus), hakusanalla ja päivällä |
| `viranomaistiedote` | Verohallinnon, LVV:n, tietosuojavaltuutetun, Kyberturvallisuuskeskuksen, KKV:n tai hyvinvointialueen tiedotteen teksti. Syventävästä vero-ohjeesta (myös päätös, kannanotto, KVL:n ennakkoratkaisu) diaarinumero, voimassaolo ja sisällysluettelo; `luku` (esim. "3.7.3" tai "Poistot") palauttaa luvun alalukuineen sanatarkasti, `hakusana` osumat luvuittain |
| `hae_vero_ohjeita` | Syventävien vero-ohjeiden, Verohallinnon päätösten, kannanottojen ja KVL:n ennakkoratkaisujen haku koko arkistosta (otsikko ja teksti), järjestys, vuosi, korvatut versiot, fi/sv |
| `hae_viranomaisohjeita` | Traficomin (Kyberturvallisuuskeskus), tietosuojavaltuutetun, KKV:n ja PRH:n ohjeiden, linjausten ja KKV:n päätösten haku otsikolla ja osoitteella (KKV:ssa WordPressin hakurajapinnalla), KKV:n päätös myös diaarinumerolla |
| `viranomaisohje` | Ohjeen tai päätöksen tiedot, sisällys ja liitteet; `luku` palauttaa luvun alalukuineen sanatarkasti, `hakusana` osumat luvuittain; PDF:stä myös `sivu` |
| `kirjallinen_kysymys` | Kirjallinen kysymys ja ministerin vastaus tekstinä (vastaus puretaan tarvittaessa PDF:stä), kysyjä, päivät ja tila |
| `hae_ratkaisuja` | Tietosuojavaltuutetun, eduskunnan oikeusasiamiehen tai oikeuskanslerin ratkaisut otsikolla, asiasanalla tai vuosilla |
| `hae_ratkaisu` | Yhden ratkaisun tiedot ja koko teksti (PDF-ratkaisuista teksti puretaan) |

Kaikissa tekstityökaluissa:

- `teksti`: `ajantasainen` (oletus) tai `alkuperainen` (säädöskokoelman versio)
- `versio`: aiempi ajantasainen versio muutossäädöksen numerolla, esim. `448/2024`
- `kieli`: `fin` (oletus) tai `swe`

**Rakenteinen tulos.** Jokaisella työkalulla on tulosskeema (`outputSchema`), ja vastauksessa on tekstin rinnalla rakenteinen tulos (`structuredContent`): lähde-olio `{ nimi, linkki, haettu }`, listat ja kentät nimettyinä. Tulosmuotoja on kolme: haku (tulosluettelo), asiakirja (yksi säädös, esitys, asiakirja, ohje tai ratkaisu; teksti kentässä `teksti`) ja äänestykset. Rakenteinen tulos on tiivis: merkkijonot rajataan (säädöksen ja asiakirjan teksti 50 000 merkkiin, muut lyhyemmiksi), listat 40-400 alkioon ja koko tulos noin 60 000 merkkiin. Virhe on `{ virhe: { koodi, viesti } }`, ja koodi on `syote`, `ei_loydy`, `raja`, `lahde` tai `yleinen`.

## Miten ajantasaisuus kerrotaan

- Jokaisen vastauksen alussa kerrotaan, onko teksti ajantasainen vai alkuperäinen, mihin muutossäädökseen asti se on ajantasaistettu ja Finlex-linkki.
- Jos säädöksellä ei ole ajantasaistettua versiota, palautetaan alkuperäinen ja siitä sanotaan erikseen.
- Finlexin ajantasainen teksti voi sisältää muutoksia, jotka eivät ole vielä voimassa. Ne merkitään otsikkoon (HUOM) ja kohtiin (`EI VIELÄ VOIMASSA, voimaan pp.kk.vvvv`). Aiempi sanamuoto näkyy Finlexin huomautuksen jälkeen.
- Jokaisessa muutetussa kohdassa näkyy, mikä säädös sanamuodon on antanut (`[sanamuoto: 28.6.2024/448]`).

## Rajapinta

- Lähde: `https://opendata.finlex.fi/finlex/avoindata/v1` (oikeusministeriö / Finlex), OpenAPI-kuvaus `https://opendata.finlex.fi/Finlex_avoin_data_v0_4_0.yaml`
- Ajantasainen: `/akn/fi/act/statute-consolidated/{vuosi}/{numero}/fin@latest`
- Alkuperäinen: `/akn/fi/act/statute/{vuosi}/{numero}/fin@`
- Haku: `/akn/fi/act/statute-consolidated/list?titleContains=…&langAndVersion=fin@latest`
- Hallituksen esitykset: `/akn/fi/doc/government-proposal/{vuosi}/{numero}/fin@` (välimuisti 30 vrk)
- Eduskunnan asiakirjat: `https://api.eduskunta.fi/api/v1` (Eduskunnan avoin data, OpenAPI-kuvaus `https://api.eduskunta.fi/openapi.json`). Asia ja asiakirjan tunnistus haulla `POST /search` (`stringValue`-ehto tunnukselle), teksti `GET /asiakirjat/edktunnus/{edktunnus}/html`. Rajapinta sallii 180 GET- ja 90 POST-pyyntöä minuutissa IP-osoitetta kohden; vastaukset välimuistitetaan (asia 6 h, asiakirjan hakemisto 7 vrk).
- Äänestykset: `GET /taysistunnot/aanestykset/{vuosi-istunto-numero}` (yksi äänestys edustajineen), `GET /taysistunnot/asian-aanestykset/{tunnus}` (asian äänestykset) ja `POST /search` kategorialla `aanestys` (lajittelu `aanestysalkuaika`, aikaväli `aanestysalkuaika`, edustaja sisäkkäisellä ehdolla `aanestystapahtumat`). Eduskunnan verkkosivuilla ei löytynyt äänestyksen omaa osoitetta, joten lähteeksi annetaan rajapinnan osoite ja asian sivu. Ryhmästään poikenneet lasketaan äänestystiedoista (ryhmän enemmistö jaa, ei tai tyhjä; poissaoloja ei lasketa).
- Viranomaistiedotteet: RSS-syötteet (tarkistettu 1.11.2026): Fimea `fimea.fi/etusivu/-/asset_publisher/lVOfm05ujKUa/rss`, Tukes `tukes.fi/etusivu/-/asset_publisher/j4IpZeX3sdnN/rss`, Verohallinto `www.vero.fi/api/rss/news/fi` ja `/api/rss/preciseinformation/fi`, LVV STT Infon uutishuoneesta `www.sttinfo.fi/rss/releases/latest?publisherId=69821631` (LVV:n omalla sivulla ei ole syötettä). Syötteet välimuistissa 1 h. Fimean ja Tukesin sivut vastaavat automaattisille hauille 403, joten niistä näytetään vain syötteen tiedot; tiedotteen teksti haetaan vain vero.fi:stä ja sttinfo.fi:stä (robots.txt sallii), yhteyshenkilöiden tiedot jätetään pois.
- Vero-ohjeiden haku: vero.fi:n hakurajapinta `GET https://www.vero.fi/api/search/results` (query, language, page, pageSize ≤ 50, typeId 7 = syventävät vero-ohjeet, 8 = päätökset, 9 = kannanotot, 10 = KVL:n ennakkoratkaisut, sort, year, showAllVersions), ei avainta. Dokumentaatio: `www.vero.fi/globalassets/tietoa-verohallinnosta/sahkoinen-asiointi/verofi-search-api-documentation.pdf`. Vero.fi:n sisältökuvauksen mukaan ohjeita saa hakea koneellisesti myös rajapinnan kautta ja esittää ulkoisissa palveluissa (tarkistettu 11.11.2026); robots.txt ei rajoita. Rajapinta on tehty vero.fi:n omaan hakuun, joten se voi muuttua ilman ilmoitusta. Haku välimuistissa 1 h.
- Vero-ohjeen luvut jäsennetään ohjesivun otsikoista (h2–h6, numerointi otsikon alussa) ja tiedot (antopäivä, diaarinumero, voimassaolo, korvattu ohje) sivun versiotiedoista. Jäsennys välimuistissa 1 vrk. Ohjeen laatijoiden nimet jätetään pois.
- Hyvinvointialueiden tiedotteet (tarkistettu 12.11.2026, Pohjois-Savo 13.11.2026): STT Infon uutishuoneiden syötteet `www.sttinfo.fi/rss/releases/latest?publisherId=<id>` (Itä-, Keski- ja Länsi-Uusimaa, Vantaa-Kerava, Varsinais-Suomi, Kanta-Häme, Pirkanmaa, Päijät-Häme, Kymenlaakso, Keski-Suomi, Pohjanmaa, Pohjois-Pohjanmaa, HUS ja Helsingin sote) sekä alueiden omat RSS-syötteet: Satakunta `satakunnanhyvinvointialue.fi/ajankohtaista/feed/`, Etelä-Karjala `www.ekhva.fi/kategoria/mediatiedotteet/feed/`, Etelä-Savo `etelasavonha.fi/category/uutiset/feed/`, Pohjois-Savo `pshyvinvointialue.fi/fi/ajankohtaiset/-/asset_publisher/inTIi74Lb5G8/rss` (lisätty 13.11.2026), Pohjois-Karjala `www.siunsote.fi/kategoria/tiedote/feed/`, Etelä-Pohjanmaa `www.hyvaep.fi/feed/?post_type=notices` ja Kainuu `hyvinvointialue.kainuu.fi/ajankohtaista/rss.xml`. STT Infon aineisto on sen mukaan vapaasti julkaistavissa, ellei toisin mainita, ja robots.txt pyytää 1 s viivettä, joten STT Infon haut tehdään 1 s välein. Omien sivustojen robots.txt sallii syötteet ja tiedotesivut. Lappi puuttuu, koska sillä ei ole tiedotesyötettä. Keski-Pohjanmaa (Soite) on jätetty pois, koska soite.fi:n robots.txt kieltää nimetyt tekoälyrobotit, vaikka liittimen oma nimi on sallittu (päätetty 12.11.2026: pidetään pois). Tiedotteen tekstistä jätetään pois yhteyshenkilöiden tiedot: jokaisesta Lisätietoja-osiosta poistetaan yhteystietorivit ja niitä edeltävät nimi- ja tittelirivit, asiarivit jäävät.
- Viranomaisten ohjeet (selvitetty 12.11.2026; avointa ohjerajapintaa ei ole): Traficomin Kyberturvallisuuskeskuksen osiot viestintäverkkojen ja -palveluiden sääntely, tunnistus- ja luottamuspalveluiden sääntely sekä ohjeet ja oppaat sivukartasta `www.kyberturvallisuuskeskus.fi/sitemap.xml`; tietosuojavaltuutetun ohjesivut `tietosuoja.fi`-etusivun valikosta; KKV:n sivut WordPressin hakurajapinnasta `www.kkv.fi/wp-json/wp/v2/search` (hakee sivujen otsikoista) ja päätökset sivukartasta `www.kkv.fi/sitemap.xml`; PRH:n sivut valmiista lähtölistasta `src/prhPages.js` (prh.fi:n valikko ladataan sisäisestä taustapalvelusta, jota ei käytetä). Haetaan vain näiltä verkkotunnuksilta, robots.txt:tä noudattaen (tietosuoja.fi: `Crawl-delay: 5`, joten enintään yksi sivu kutsua kohden; hakusivuja ei haeta). Fimean ja Tukesin sivuja ei haeta. Luettelot välimuistissa 1 vrk, jäsennetyt sivut ja PDF:t 7 vrk. Syötteet: tietosuoja.fi `etusivu/-/asset_publisher/GcYqYm2ssJIz/rss`, Kyberturvallisuuskeskus `feed/rss/fi`, KKV `feed/?post_type=current-cpt&post_parent=1392`.
- Kirjalliset kysymykset: asiakirjatyyppi `Kirjallinen kysymys` (KK) ja vastaus `Vastaus kirjalliseen kysymykseen` (KKV). Kysyjä `toimijaLaatija.henkilo.nimi`. Vastauksista ei yleensä ole HTML-muotoa, joten teksti puretaan PDF:stä (`/asiakirjat/edktunnus/{edktunnus}/pdf`, unpdf) ja välimuistitetaan 30 vrk.
- Työehtosopimukset: `/akn/fi/doc/collective-agreement-general-applicability-decision/{vuosi}/{numero}/fin@` (yleissitovuuspäätös, metatiedoissa sopimusversiot) ja sopimus PDF:nä `…/fin@/collectiveAgreement/{tiedosto}.pdf`. Kaikkien päätösten luettelo (n. 210) muodostetaan listauksesta ja päätösten metatiedoista ja pidetään välimuistissa vuorokauden; ensimmäinen haku kestää useita sekunteja.
- Viranomaisten määräykset: `/akn/fi/doc/authority-regulation/{viranomainen}/{vuosi}/{numero}/fin@`, teksti `…/main.pdf`. Tunnisteessa on viranomainen, koska vuodesta 2025 numerointi on viranomaiskohtainen.
- PDF-tekstit puretaan sivuittain (unpdf) ja tallennetaan välimuistiin 30 vuorokaudeksi.
- Lainvalmistelu: `https://api.hankeikkuna.fi/api/v2` (valtioneuvoston Hankeikkunan julkinen rajapinta, CC BY 4.0, kuvaus `https://api.hankeikkuna.fi/api/api-docs`). Haku `POST /kohteet/haku`, ministeriöt `GET /asettajat`, asiakirjat `https://api.hankeikkuna.fi/asiakirjat/…`. Hakuvastaukset ovat suuria (hanke asiakirjaluetteloineen 30–400 kt), joten välimuistiin tallennetaan vain tiivistetyt tiedot (1 h) ja asiakirjojen purettu teksti (30 vrk). Hankesivun linkki `https://valtioneuvosto.fi/hanke?tunnus=…`.
- Ratkaisut: `/akn/fi/judgment/{data-protection-ombudsman-decision|parliamentary-ombudsman-decision|chancellor-of-justice-decision}/{vuosi}/{numero}/fin@`
- Välimuisti: uusin versio 6 h, kiinteät versiot 30 vrk (Cloudflaren Cache API). Säädös jäsennetään kerran, ja välimuistiin tallennetaan valmis hakemisto osina (perustiedot, hakuteksti, muotoillut pykälät), jotta kutsu pysyy Workersin ilmaistason CPU-rajan (10 ms) alla.

## Käyttörajoitus ja merkinnät

- Työkalukutsuja rajoitetaan Cloudflaren Rate Limiting -sidonnoilla: 30 kutsua minuutissa per MCP-istunto ja 300 per IP-osoite (Clauden pyynnöt tulevat Anthropicin palvelimilta, joten IP-raja on väljä). Rajan ylittyessä työkalu palauttaa virheilmoituksen eikä hae Finlexistä.
- Istuntotunnus annetaan `initialize`-vastauksen `Mcp-Session-Id`-otsakkeessa. Sitä ei tallenneta mihinkään, se toimii vain rajoittimen avaimena.
- Kaikilla työkaluilla on MCP-merkinnät `readOnlyHint: true` ja `destructiveHint: false`.
- Yhden vastauksen enimmäispituus on 50 000 merkkiä (Claude rajaa työkalun vastauksen 25 000 tokeniin).

## Kehitys

```
npm install
npm test          # savutesti oikeaa Finlexiä vasten (Node 20+)
node test/offline.mjs   # verkottomat tarkistukset, myös rakenteinen tulos
npm run dev       # paikallinen Worker osoitteessa http://localhost:8787/mcp
```

## Julkaisu

Cloudflaressa: Workers & Pages → Create → Import a repository → tämä repo. Build-komentoa ei tarvita, deploy-komento `npx wrangler deploy`.

Liittimen osoite Claudeen: `https://finlex-mcp.<oma-alitunnus>.workers.dev/mcp`

Valinnainen salainen polku: aseta Workerille salaisuus `MCP_PATH_SECRET`, jolloin osoite on `/mcp/<salaisuus>`. Data on julkista, joten tämä vain estää muita käyttämästä Workeria.

## Rajoitukset

- Finlexin rajapinnassa ei ole koko tekstin hakua kaikista säädöksistä. Haku toimii nimen osalla ja asiasanoilla, ja yhden säädöksen sisällä sanahaulla.
- Tuomioistuinten ratkaisut (KKO, KHO) eivät ole Finlexin avoimessa rajapinnassa.
- Hallituksen esitykset ovat avoimessa datassa vuodesta 1992. Ruotsinkielisistä esityksistä datassa on vain otsikko, joten esitystyökalut ovat suomenkielisiä.
- Pykälän säännöskohtaiset perustelut tunnistetaan kappaleesta, joka alkaa pykälänumerolla ("3 §.") tai artiklalla ("3 artikla."), ja ne päättyvät seuraavan pykälän tai luvun alkuun. Kaikissa esityksissä ei ole erillisiä säännöskohtaisia perusteluja.
- Oikeusasiamiehen ratkaisut ja oikeuskanslerin päätökset ovat Finlexissä pääosin PDF:nä. Teksti puretaan PDF:stä automaattisesti (unpdf), joten rivitys ja taulukot voivat poiketa alkuperäisestä.
- Ratkaisuhaku palauttaa tulokset vuoden ja numeron mukaan vanhimmasta uusimpaan; uusimpiin pääsee vuosirajauksella.
- Ratkaisujen asiasana annetaan Finlexin muodossa, esim. `kameravalvonta`, `terveystiedot` (välilyönnit muutetaan alaviivoiksi).
- Ajantasainen teksti on Finlexin toimituksellinen kooste, ei virallinen säädösteksti.
- Eduskunnan asiakirjoista on tekstiä vuodesta 1999 alkaen; vanhemmista on rajapinnassa vain PDF. Vuodesta 2015 asiakirjat ovat Vaski-muodossa, jossa valiokunnan muutokset hallituksen esityksen tekstiin merkitään (`«…»`). Vanhemmista asiakirjoista rakenne tunnistetaan otsikoista.
- Pykälän perustelut tunnistetaan valiokunnan yksityiskohtaisten perustelujen pykäläotsikoista ("51 a §. Otsikko."). Valiokunta käsittelee osaa pykälistä vain yleisperusteluissa.
- Asian käsittelyn vaiheista näytetään oletuksena päävaiheet (vireilletulo, lähetekeskustelu, valiokuntien ratkaisut ja vastalauseet, mietintö ja lausunnot, täysistuntokäsittelyt, eduskunnan vastaus). Valiokuntien kokouskohtaiset vaiheet saa parametrilla `kaikki_vaiheet`; suurimmissa asioissa niitä on satoja.
- Työehtosopimusten teksti puretaan PDF:stä, joten palkkataulukot ja rivitys voivat poiketa alkuperäisestä. Pykälät tunnistetaan otsikkoriveistä (`5 § Palkat` tai `§ 5`); sama numero esiintyy usein sopimuksen eri osissa (työehtosopimus, palkkasopimus, liitteet), ja kaikki esiintymät palautetaan.
- Finlexissä on vain yleissitoviksi vahvistetut työehtosopimukset. Uusi sopimuskausi tulee Finlexiin vasta yleissitovuuspäätöksen jälkeen, joten voimassa olevaa sopimusta ei aina vielä ole; työkalu kertoo, jos viimeisin Finlexissä oleva sopimus on päättynyt.
- Viranomaisten määräysten haku palauttaa tulokset vanhimmasta uusimpaan, ja Finlexin metatiedoissa ei aina ole kumoamistietoa. Viranomaisrajausta ei ole, koska rajapinnan authority-ehto ei palauttanut tuloksia; viranomaisen nimi on yleensä otsikossa tai asiasanoissa.
- Finlex on ilmoittanut vaihtavansa listausten sivutuksen page-parametrista lastSeen-parametriin (finlex.fi/fi/avoin-data, "viikolla 47"). Hakujen sivu N haetaan siksi kulkemalla sivut 1..N järjestyksessä, ja jokaisessa pyynnössä annetaan sekä page että edellisen sivun viimeisen tietueen lastSeen (koko akn-osoite päätteineen, esim. `/akn/fi/act/statute-consolidated/1992/912/fin@20000693`; pääte pitää Finlexin pois jättämään edellisen sivun viimeisen tietueen). Näin sivutus toimii sekä vanhassa että uudessa mallissa. Sivut ovat välimuistissa, ja selaussyvyys on enintään 30 sivua. lastSeen-muoto tarkistettu rajapinnalla 22.11.2026: ilman päätettä viimeinen tietue toistuu, eikä lastSeen toimi sortBy=dateIssued-parametrin kanssa (se on poistettu hauista).
- Hankeikkunan asiakirjat numeroidaan luontiajan mukaan. Numero voi muuttua, jos hankkeeseen lisätään vanhempia asiakirjoja jälkikäteen, joten numero haetaan aina samasta luettelosta.
- Hankeikkunan valmisteluvaihe ja vaiheiden tila ovat ministeriön kirjaamia, eivätkä ne ole aina ajan tasalla. Lausuntokierroksen tila (käynnissä, päättynyt, tulossa) lasketaan päivämääristä.
- Asiakirjoista puretaan PDF ja Word (.docx). Vanhat Word- (.doc) ja RTF-tiedostot sekä skannatut PDF:t ilman tekstikerrosta näytetään vain linkkinä. Osasta asiakirjoja on julkaistu vain viitetiedot.
- Käynnissä olevat lausuntokierrokset haetaan viimeisten 180 päivän aikana alkaneista kierroksista.
- Eduskunnan asiakirjahaku vertaa sanoja sellaisinaan, joten taivutusmuoto vaikuttaa osumiin. Haku on hidas (useita sekunteja).

## Lisenssi

Koodi: MIT, ks. [LICENSE](LICENSE).

Data: Finlexin avoin data, oikeusministeriö; valtioneuvoston Hankeikkuna; ja Eduskunnan avoin data, eduskunta; kaikki lisenssillä [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fi) (lähde on mainittava). Tämä ei ole oikeusministeriön, Finlexin, valtioneuvoston tai eduskunnan palvelu.
