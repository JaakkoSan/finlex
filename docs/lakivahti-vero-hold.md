# HOLD — Vero-ohjeen lähdetodiste Lakivahdille

Ei uusi hakumoottori eikä julkinen MCP-työkalu. Olemassa olevat
`veroSearch` ja `veroGuide` saavat erillisen sisäisen `evidence:true`-tilan;
oletuksena tuloksen muoto ennallaan. Puuttuva tai virheellinen hakuvastaus
(tunnisteet, TotalCount, HasMore, Hits) on lähdevirhe, ei nollaosuma.
Kelvollinen nollavastaus on edelleen mahdollinen. Myös tavallisessa haussa
sivun sisältö, kokonaismäärä ja HasMore on sovitettava pyydettyyn sivuun
ja sivukokoon. Kokonaismäärä > 0 ja tyhjä ensimmäinen sivu estävät myös
olemassa olevan diaarihaun väärän complete-tuloksen. Sivun loppurajan
ulkopuolinen tyhjä sivu on eri asia. Tyyppien 8–10 oletushaku ennallaan.

[Verohallinnon Search API -ohje](https://www.vero.fi/globalassets/tietoa-verohallinnosta/sahkoinen-asiointi/verofi-search-api-documentation.pdf)
(17.12.2026): sivukoko enintään 50, typeId 7, showAllVersions ohjeille,
rootFilter rajaus ja sivun pageID. [Todettu julkinen pieni näyte](https://github.com/JaakkoSan/liitinvalvoja/pull/51#issuecomment-8234129477):
root 114 Vero ja 62616 Tulorekisteri, sivut 1–2. Henkilökuntaedut:
ContentId 388307 korvaa diaarin VH/7540/00.01.00/2024 (edeltäjän
ContentId 338483). Ei kopioitu ohjetekstiä; testit keksityillä riveillä.

`veroSearch({evidence:true,rootFilter:114,query:"",types:[7],lang:"fi",
sort:1,all:true,page:1,pageSize:50})` säilyttää ContentId:n, nimenomaisen
IsLatestVersion:n, raakapäivän, raakaosoitteen ja tyypin; sivun kysely,
määrät ja vastaanottoaika sekä dekoodatun vastaustekstin SHA256.
Rajauksen vastainen URL tai mahdottomat sivumäärät estetään; aiempaa
välimuistia ei käytetä eikä uudelleenohjausta hyväksytä todistehaussa.
Tuore todistehaku edellyttää kokonaisen HTTP 200 -vastauksen ilman
Content-Range-otsaketta; tavallisen haun HTTP-lukureitti säilyy ennallaan.

`veroGuide(url,{evidence:true,rootFilter:114,contentId:...})` käyttää
saman moduulin nykyistä artikkeli- ja versiotietojen jäsennystä; vaatii
sivun pageID:n täsmäämään tarkkaan hakuosumaan, diaarin, antopäivän ja
voimassaolon, ja säilyttää mahdolliset korvatut diaarit sekä raakatekstin
metassa. Edeltäjän erillinen tarkka hakuhavainto ja ohjesivu täytyy
sitoa diaariin ennen väitettä korvausketjusta; URL:n loppunumerosta
ei päätellä versiota. Korvausviite ei osoita koko historian kattavuutta.

**Kaikki todisteet `coverage: "unverified"`.** API:n tavallinen
sivunumerohaku ei lupaa yhtenäistä snapshotia eikä vakaata watermarkia.
Edes täsmäävät sivumäärät eivät todista koko historian kattavuutta tai
muutoksetonta ajanjaksoa; eri päivien/ID:iden järjestys, toistot,
lähteen ajantasaisuus, täydellinen/katkennut sivutus ja samanaikaiset
julkaisut vaativat erillisen toteutuksen. RSS-tiedote vain heräte;
ei hyväksyttyä vaikutuslausumaa tai ohjelman muutosta. Ei ajastusta,
avaimia, palvelukytkentää, tuotantoa tai deployta.

Myös peräkkäisten sivulukujen sama TotalCount mutta muuttuva ContentId
jää aina ei-todennetuksi. Todettu ohjetyyppi on `Instruction`.
Ristiriita (toistuva pageID-attribuutti, versiotieto, muu eksplisiittinen html-kieli)
estää strict-todisteen. Myös versiometadatan katkaistu 6000 merkin
alue ilman nähtyä rakenteellista loppurajaa estää strict-todisteen;
vanha tavallisen haun lukutapa ei muutu. Vanha sivupohja voi sisältää
versioilmoituksen, linkit ja sisäkkäiset div-lohkot ilman summary-elementtiä.
Strict rajaus laskee varsinaisen page-version-juuren tasapainotetun
rakenteellisen sulkeutumisen samassa 6000 merkin budjetissa; ei venytetä
lukua myöhempään artikkeliin. Kommentit ja lainatut attribuutit eivät
vaikuta syvyyteen, raw-text-elementit versiolohkossa estävät todisteen.
Tiukka lukureitti ei myöskään poimi metatietoja, pageID:tä tai artikkelia
kommenteista, raakatekstistä, inerteistä template/noscript-lohkoista
tai lainattujen attribuuttien näennäisistä tageista. Tämä ei ole
HTML:n täydellinen DOM- tai CSS-näkyvyyden validointi. Peräkkäinen
merkkijonotarkistus ei hyppää katkenneen kommentin tai lainatun attribuutin
sisäiseen sulkevaan tagiin; budjetin katkaisema rakenne estää todistamisen. Voimassaolo säilyy raakana (esim. Toistaiseksi), ei
automaattista voimassaolopäätelmää.

Aiemman Henkilökuntaedut-sivun julkinen metadata-GET oli HTTP 200 ilman
uudelleenohjausta; vanhan pohjan version rootin sulkeutuminen on alle
6000 merkin budjetin vaikka artikkeli alkaa yli 21000 merkkiä myöhemmin.
Ei tallennettu HTML:ää. Uudemman sivun aikaisempi 1556 merkin summary
raja oli vain rakenteellinen havainto, ei koko rootin sulkeutumistodiste.

Verkoton koe: `node --test test/vero-evidence.mjs`, nykyiset
`veroSearch` ja `veroGuide` oikeasta tiedotteet-moduulista. Fetch/cache
korvataan paikallisella synteettisellä lähteellä.
