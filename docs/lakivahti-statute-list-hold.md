# HOLD — Finlex säädösluettelon rajattu lähdetodiste

Tässä ei muuteta olemassa olevaa `walkList`, `fetchListPage` tai MCP-työkalua.
`observeStatuteListPage` on sisäinen yhden sivun tuore lukureitti,
ei ajastus, crawler, tai tuotantokytkentä. Vanha fetchText säilyy
oletuksena välimuistillisena; uusi fresh-parametri ohittaa välimuistin,
ei seuraa redirectiä eikä tee automaattista uusintaa.

[Finlexin pikaopas](https://www.finlex.fi/fi/avoin-data/integraation-pikaopas)
ja [17.11.2026 muutos](https://www.finlex.fi/fi/avoin-data) kuvaavat
lastSeen+limit ja modified/dateIssued-järjestysten lisäkursorit.
Aiempi page-parametri on poistettu. 31.12.2026, neljä pientä julkista
tunnisteetonta GET-pyyntöä, 2026 alkuperäinen suomenkielinen
säädöskokoelma (statute, fin@, limit 3; ei tekstejä ladattu):

- sortBy=number: 1,2,3 ja lastSeen=/akn/fi/act/statute/2026/3/fin@:
  4,5,6. SHA256 raakavastaus
  e1fac62ef40f5a3ec7afc66abdbfe11e6f41295b1cc20e0fdf1425d48b554181 /
  73b73ec611d939df6aa15db464c2c242a7e5361b798ecf69012b28a90a00ffa0.
- sortBy=modified: 1616,1615,1614 samalla tarkalla aikaleimalla
  2026-12-31T06:50:33+02:00; lastSeen=.../1614/fin@ ja
  lastSeenModified=2026-12-31T06:50:33+02:00 palautti 1613,1612,1611,
  samalla aikaleimalla. SHA256
  306124c6c398f4c0c83df41329c4d06347bccfdf2f9fc572586ee3f7ae9c5d06 /
  2c927d1c5a11d7b827f45d916f5455eddbdb20e87795319c53a278a89224c7b8.
- JSON-kentät akn_uri, modified (OffsetDateTime), status. Näytteissä
  **ei dateIssued-kenttää**; ei päätellä sitä modified-arvosta eikä
  luvata dateIssued-sivutusta. Yksinkertaistettu tarkka rajaus
  statute, yhden vuoden fin@, sivukoko ≤10, vain number/modified.
  Tasa-ajan numeron aleneva järjestys perustuu tähän havaittuun
  rajattuun lähdesopimukseen, ei yleiseen dokumentaatiotakuuseen.
  Tuntematon järjestys pysähtyy; ei oleteta toista lajittelua.

Palauttaa tarkat URI:t, providerin modified-arvon ja UTC-havaintoarvon,
raw status, source scope, pyydetyn kursorin, seuraavan kursorin,
paikallisen vastaanottoajan ja dekoodatun vastaustekstin SHA256:n.
Vajaa sivu kertoo vain havaitun sivujonon lopusta. **Coverage aina
unverified:** ei snapshotia, watermarkia, kaikkien säädösten
kattavuutta tai voimaantulo-/oikaisutodistetta. Katkos, 404, puuttuvat
tai mahdottomat kentät, kohteen vaihtuminen, toisto ja ristiriitainen
järjestys ovat lähdevirhe. Strict vaatii kokonaisen HTTP 200:n ilman
Content-Range-otsaketta ja raakamuodossaan kanonisen AKN-URI:n;
URL-normalisoinnilla muuttuva alias ei kelpaa todistamiseen. Modified ei ole antopäivä eikä voimaantulo.
Kuluttajan on tarkistettava koko otoksen lähdeidentiteetti ja toistot
sivujen yli; oikaisut/ajantasaversiot ja oikean säädösdokumentin
tunnistetiedot muodostavat erillisen lähdesopimuksen.

Verkotonta lähde-entrypointin koetta `node --test test/statute-list-evidence.mjs`
varten vain fetch/cache on korvattu; julkisia listauksia ei tallennettu.
Ei uusia riippuvuuksia, koodisääntöjen muutoksia, automaattista vaikutuslausumaa,
asiakastietoja, tuotantoa tai etäkirjoitusta.
