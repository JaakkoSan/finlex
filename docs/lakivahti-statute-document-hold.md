# HOLD — Finlex alkuperäissäädöksen exact dokumenttitodiste

Rajattu yhden julkisen alkuperäisen suomenkielisen säädösdokumentin
`observeOriginalStatute({year,number})` olemassa olevassa
statute.js:ssä. Ei uutta julkista MCP-skeemaa, tuotantoa, kytkentää,
ajastusta, crawleria, asiakastietoja tai automaattista lakitulkintaa.
Legacy parseStatute/metadata ja kaikki nykyiset kuluttajat ennallaan.
Käyttää nykyistä originalUrl:ää ja nykyistä XML-jäsennystä; koska
legacy parseXml sietää rakennevirheitä, evidence-polku tarkastaa ensin
rajatun XML-rakenteen (tasapainoinen juuri, yksilölliset attribuutit,
katkenneet kommentit/tagit/CDATA hylätään). Evidence seuraa
AKN- ja Finlex-nimiavaruuksien sidosta myös jälkeläisissä; tuntematon
oletusnimiavaruuden uudelleensidonta tai väärä finlex:-sidos estää
lähdetodisteen. Ei täydellinen XSD-validointi.
Koko vastaus HTTP 200 ilman Content-Range tai redirectiä, yksi pyyntö,
ei cachea/uusintaa, 2 Mt raja. Lähteen Frbr Work/Expression/Manifestation,
ELI, kieli, alkuperäinen contains, tiedoston identiteetti ja
issued/published metatiedot tarkastetaan ristiin; puuttuva tai
ristiriitainen pakollinen metadata on este. Hash on dekoodatun
vastaustekstin SHA256, ei viranomaisen allekirjoitus.

[Finlex 873/2026](https://www.finlex.fi/fi/lainsaadanto/saadoskokoelma/2026/873),
[virallinen XML](https://opendata.finlex.fi/finlex/avoindata/v1/akn/fi/act/statute/2026/873/fin@).
31.12.2026 yhden sallitun tunnisteettoman HTTP 200 -näytteen metadata:
Work /akn/fi/act/statute/2026/873, Expression .../fin@,
Manifestation .../fin@.akn. dateIssued 2026-10-09, datePublished
2026-10-12, originalVersion, prescriptive ja authoritative true.
Alkuperäisen XML:n proprietaryssa ei ollut structured inForce tai
dateEntryIntoForce; normaali listausstatus kuuluu eri lähteeseen,
ei päätellä XML:stä. Oikeassa säädöstekstissä erikseen voimaantulo
13.10.2026 ja §69:n momenttien ensimmäinen soveltamisverovuosi 2026.
Nämä ovat erillisiä oikeudellisia tekstejä, ei automaattista
tulkintaa tai uutta ohjelmasääntöä. Evidence palauttaa vain asiaan
liittyvien p-elementtien havaintoehdokkaan tunnisteen ja tekstihashin,
ei pääteltyä päivämäärää/verovuotta tai raakatekstiä.
Todellinen sama yhden pyynnön XML ajettiin uudella exact exported
entrypointilla muistissa, ilman raakatekstin pysyvää tallennusta:
responseTextSha256 07ef8b989f0a74852ddea79a5c4fc164cc8975a007bd9bad2d1b1252475d2bc0.
Kaksi ehdokasta, molemmilla ankkuri entryIntoForce; entry_phrase hash
b8f05f60e75845f67552fdbade7cf86a9d1b02d12a60fede97e0aae8e62d137f,
first_application_phrase hash
0a997312c1339dd59c0cf51d9b27399c3d3885a7a29ac365958bf4eed681e0ba.
Kattavuus edelleen unverified; reviewNeeded true.

Coverage aina unverified; alkuperäinen ei todista ajantasaista eikä
oikaisutonta säädöstä tai täydellistä historiaa. Oikaisu, konsolidaatio
ja tarkistettu vaikutuslausuma tarvitaan edelleen erikseen, eikä
Finlexin modified-aikaa käytetä julkaisu-/voimaantulopäivänä.

Verkoton koe: node --test test/statute-document-evidence.mjs.
