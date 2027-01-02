[English](../README.md) | [Español](README.es.md) | [Català](README.ca.md) | [Русский](README.ru.md) | [Ελληνικά](README.el.md) | [Hi trobes a faltar algun idioma?](#idioma)

# Genealib

**[Obre genealib.com](https://genealib.com/ca/)** | **[Documentació en anglès](https://genealib.com/docs/)**

**El teu arbre genealògic és privat i es queda al teu dispositiu.** El web funciona íntegrament al navegador. No cal que baixis ni instal·lis res. Genealib no envia els teus fitxers a cap servidor ni en desa còpies.

Amb Genealib pots [buscar un cognom o una paraula clau a tot l’arbre](#busca-un-cognom-o-una-paraula-a-tot-larbre), [seguir les línies paterna i materna](#segueix-el-cromosoma-y-i-ladn-mitocondrial), [recórrer la història de la teva família al mapa](#mapa-de-la-monarquia-espanyola) i desar l’arbre en PDF, SVG o PNG. No cal que et creïs cap compte, que sàpigues programar ni que tinguis el teu arbre fet. Per canviar d’idioma, fes clic a la bola del món de dalt a la dreta.

**Python i línia d’ordres** · `pip install genealib` · [Instal·lació i exemples de la CLI](#com-configurar-la-cli-i-la-biblioteca-de-python)

**Comença amb un exemple.** Prem **Veure com funciona** per fer una visita guiada per l’arbre dels Kennedy. Prova els controls de cada pas o prem **Següent** per veure un altre exemple. A l’últim pas, prem **Torna a l’inici**.

**Ja tens el teu arbre?** A la pantalla d’inici, fes clic a **Tria fitxers**, selecciona el teu [fitxer GEDCOM](https://ca.wikipedia.org/wiki/GEDCOM) (per exemple, `family.ged`) i prem **Obre**.

<details>
<summary><strong>Com baixo el meu arbre genealògic?</strong></summary>

<a name="download-gedcom"></a>Exporta una còpia del teu arbre en format **GEDCOM** (`.ged`). L’arbre original es queda on és. Fes clic al nom del web o del programa que fas servir per veure les instruccions completes.

| Web o programa | Com desar un fitxer GEDCOM |
| --- | --- |
| [Ancestry](https://help.ancestry.com/hc/en-us/articles/53933352542867-Uploading-and-Downloading-Trees) | Només el propietari de l’arbre el pot exportar. Obre l’arbre i fes clic als tres punts de l’esquerra. Tria **Tree Settings → Export tree → Export**. Quan el fitxer estigui a punt, prem **Download your GEDCOM file**. |
| [MyHeritage](https://www.myheritage.com/help/en/articles/12851866-how-do-i-download-export-a-gedcom-file-of-my-family-tree-from-my-family-site) | Al web de la família, ves a **Family tree → Manage Trees**. Prem **Export to GEDCOM** al costat del nom de l’arbre i després **Begin the export**. Rebràs l’enllaç de descàrrega per correu electrònic. Si vas crear l’arbre amb el [Family Tree Builder](https://www.myheritage.com/help/en/articles/12851975-how-do-i-export-a-gedcom-file-from-the-family-tree-builder), obre el programa i tria **File → Export GEDCOM**. |
| [FamilySearch](https://articles.familysearch.org/hc/en-us/articles/41603549884187-How-do-I-create-a-GEDCOM-file) | Family Tree no permet baixar directament un GEDCOM. Una opció és [crear un fitxer nou al RootsMagic](https://help.rootsmagic.com/RM12/creating-a-new-database.html), triar **Download from an online tree → FamilySearch** i iniciar la sessió. Un cop importat l’arbre, tria [**Export Data → GEDCOM File**](https://help.rootsmagic.com/RM12/exporting-data.html). |
| [Geneanet](https://en.geneanet.org/help/how-to-export-your-geneanet-family-tree) | Ves a **Family Tree → Import/Export a GEDCOM File → Export → Export Family Tree**. Tria la versió actual de l’arbre, selecciona el format **GEDCOM** i la codificació **UTF-8** i prem **Download**. |
| [Findmypast](https://www.findmypast.co.uk/help/articles/206598369) | Ves a **My Family Tree → View all trees**. Prem la icona **Export tree** a la dreta de l’arbre. Si apareix el botó **Download tree**, prem-lo. |
| [Gramps](https://gramps-project.org/wiki/index.php/Gramps_6.0_Wiki_Manual_-_Manage_Family_Trees#Exporting_data) | Obre l’arbre i prem **Ctrl+E** (**⌘+E** si fas servir un Mac) per exportar-lo. A l’assistent, tria **GEDCOM**, revisa els filtres de privadesa, selecciona el nom i la carpeta del fitxer i prem **Aplica**. |

Si has baixat un ZIP, descomprimeix-lo primer. A [genealib.com](https://genealib.com/ca/), prem **Tria fitxers** i selecciona el fitxer `.ged`. Genealib el llegeix al navegador.

**On són les meves fotos?** El GEDCOM pot contenir enllaços a fotos i documents. Si els vols conservar, baixa’ls per separat. Genealib no els baixa d’internet.

</details>

<details>
<summary>Com obrir Genealib sense connexió a internet (opcional)</summary>

Baixa el visor si el vols obrir més endavant sense connexió a internet. Els fitxers es queden al teu dispositiu tant si fas servir genealib.com com si fas servir la còpia que has baixat.

### Si mai no has fet servir una eina com aquesta ni t’has descarregat un repositori de codi

1. Fes clic a **[Baixa Genealib (ZIP)](https://github.com/davidbonet/genealib/archive/refs/heads/main.zip)**. Es baixarà un sol fitxer que es diu `genealib-main.zip`. Si et demana on el vols desar, tria **Baixades**.
2. **Obre la carpeta de baixades.** Si fas servir Windows, fes clic a la carpeta groga per obrir l’**Explorador de fitxers**. Si tens un Mac, fes clic a la cara somrient per obrir el **Finder**. A l’esquerra, fes clic a **Baixades**.
3. **Descomprimeix el fitxer ZIP.**
   - Si fas servir **Windows**, fes clic amb el botó dret a `genealib-main.zip` (la carpeta amb cremallera), tria **Extreu-ho tot** i fes clic a **Extreu**.
   - Si tens un **Mac**, fes doble clic a `genealib-main.zip`. Si ja hi veus una carpeta que es diu `genealib-main`, el Mac ja ho ha fet per tu.
4. **Obre la carpeta `genealib-main` que s’ha creat.** Si a dins hi ha una altra carpeta amb el mateix nom, obre-la també. Fes doble clic a **`index.html`**. Pot ser que només hi digui **`index`** i que tingui la icona del navegador. Se t’obrirà Genealib al navegador.

**La pròxima vegada** només caldrà que facis doble clic a `index.html` a l’ordinador. No cal instal·lar res i pots fer servir Genealib sense connexió a internet.

**Veus codi en comptes de l’arbre?** Busca `index.html` a la carpeta que has descomprimit al pas 3. Fes-hi clic amb el botó dret, tria **Obre amb** i selecciona un navegador com ara Chrome, Edge, Firefox o Safari.

**No se t’ha baixat el fitxer ZIP?**

1. Obre la [llista de fitxers de Genealib a GitHub](https://github.com/davidbonet/genealib) en una pestanya nova. Just a sobre de la llista, a la dreta, fes clic al botó verd **Code**.
2. Fes clic a **Download ZIP**, cap al final del menú. Quan s’acabi la baixada, torna al pas 2 de la guia de dalt.

![La primera fletxa assenyala el botó verd Code, a sobre dels fitxers. La segona assenyala Download ZIP dins del menú.](github-download.svg)

</details>

## Explora els exemples

| [![La reina Victòria i la seva família a l’arbre de les tres cases reials](screenshots/combined-royals.ca.webp) **Explora un arbre de 1216 persones**](#combina-tres-cases-reials) | [![Felip VI amb els pares i els avis](screenshots/felipe-ancestors.ca.webp) **Centra’t en una sola branca**](#mostra-només-els-pares-i-els-avis) | [![Cinc camins des de la reina Victòria fins a Felip VI i Carles III](screenshots/victoria-paths.ca.webp) **Descobreix què uneix dos parents**](#segueix-cinc-camins-des-de-la-reina-victòria) |
| :---: | :---: | :---: |
| [![Tres parents ressaltats en cercar Mercer](screenshots/bellmere-surname.ca.webp) **Busca un cognom o una paraula clau**](#busca-un-cognom-o-una-paraula-a-tot-larbre) | [![Les línies paterna i materna de Bobby Shriver](screenshots/shriver-branches.ca.webp) **Segueix el cromosoma Y i l’ADN mitocondrial**](#segueix-el-cromosoma-y-i-ladn-mitocondrial) | [![Naixements i defuncions de la família reial espanyola al segle XVIII](screenshots/spanish-monarchy-map.ca.webp) **Recorre la història familiar al mapa**](#mapa-de-la-monarquia-espanyola) |
| [![Biografia de Joan sense Terra amb la Carta Magna i el gran segell reial](screenshots/john-biography.ca.webp) **Explora biografies i documents**](#explora-documents-en-biografies-i-matrimonis) | [![Leo Bellmere i la família al diagrama de pedigrí](screenshots/bellmere-pedigree.ca.webp) **Mira el mateix arbre de quatre maneres**](#mira-el-mateix-arbre-de-quatre-maneres) | [![Previsualització de 27 persones agrupades per famílies](screenshots/kennedy-print.ca.webp) **Exporta una branca en PDF**](#imprimeix-en-a4-o-a3) |
| [![Ventall de Carles II de Castella ressaltant les 14 aparicions de Joana I de Castella](screenshots/charles-fan-hover.ca.webp) **Compara les branques en mode ventall**](#compara-les-branques-en-mode-ventall) | [![Felip VI i el seu pare amb els escuts d’armes](screenshots/shields.ca.webp) **Mostra escuts d’armes**](#escuts-darmes) | [![Dos cosins Kennedy amb tots dos parells de pares](screenshots/graphic-generations.ca.webp) **Crea un gràfic per compartir**](#crea-un-gràfic) |

## Comença el teu arbre genealògic

Ja sé que vols fer el teu arbre genealògic, però estàs molt liat, no saps per on començar o no has sentit mai a parlar del [GEDCOM](https://ca.wikipedia.org/wiki/GEDCOM) (`.ged`), el format de fitxer que llegeix Genealib. O potser fa temps que ho vas deixant per a demà.

De la mateixa manera que la IA et pot fer un document de Word, preparar unes diapositives o escriure codi, **també et pot crear el fitxer del teu arbre genealògic** (`family.ged`). Després només cal que arrosseguis el fitxer a Genealib per veure l’arbre, jugar amb les diferents maneres de presentar-lo i exportar-lo en PDF, SVG o PNG.

Passa a la teva IA aquest repositori i els [arbres d’exemple](../examples/). Explica-li amb les teves paraules el que sàpigues, encara que només sigui «La meva mare es diu Ana Ruiz. Els seus pares eren Rosa Gil i Luis Ruiz». També hi pots adjuntar documents familiars, com ara partides de naixement o notes escrites a mà. Si vols, et farà el `family.ged`.

**Un prompt que pots copiar**

> Mira https://github.com/davidbonet/genealib per veure com es pot estructurar el fitxer d’un arbre genealògic. Fes servir les meves notes i els documents que hi adjunti per crear un fitxer GEDCOM per a Genealib que em pugui baixar amb el nom de `family.ged`. Omet les dades que no es coneguin i pregunta’m si trobes informació contradictòria.

Baixa el fitxer `family.ged` del xat. Obre [genealib.com](https://genealib.com/ca/), fes clic a **Tria fitxers** i selecciona `family.ged` per comprovar els noms i els parentius. Quan mires, explores o exportes el teu arbre amb Genealib, tot es fa en local, al teu navegador.

Si vols que se n’encarregui el teu assistent d’IA, amb [la CLI i la biblioteca de Python de Genealib](#com-configurar-la-cli-i-la-biblioteca-de-python) és molt més còmode i ràpid anar provant canvis. L’assistent pot editar `family.ged`, comprovar els parentius i exportar un PDF nou després de cada canvi. Ni tan sols cal fer servir eines de navegador.

No entens la lletra? [Prova de llegir un arbre manuscrit de l’arxiu de Cadis](https://genealib.com/docs/family-tree/ca/start.html#lectura-paleogràfica-amb-ia).

<!-- family-research -->

## On puc trobar més parents?

Saps més o menys quan i on es van casar els teus avis? Prova de buscar la seva acta de matrimoni. Amb una mica de sort, hi trobaràs els noms de quatre dels teus besavis d’una sola vegada.

- **Busca als registres històrics.** Comença per [FamilySearch](https://www.familysearch.org/search/), que és gratuït. A [Ancestry](https://www.ancestry.com/search/) i [MyHeritage](https://www.myheritage.com/research) també hi ha censos, partides de naixement i molt més. Per consultar alguns registres cal una subscripció.
- **Mira qui més investiga la teva família.** Prova de buscar un cognom i un poble a [Geneanet](https://www.geneanet.org/), [WikiTree](https://www.wikitree.com/) o [Geni](https://www.geni.com/). Si tens avantpassats jueus, [JewishGen Family Finder](https://www.jewishgen.org/jgff/) et pot ajudar a trobar gent que investiga el mateix cognom o lloc.
- **Saps on van enterrar algú de la família?** Prova-ho a [Find a Grave](https://www.findagrave.com/). Potser a la foto d’una làpida hi trobaràs un altre nom o una data.

Si trobes algú en un altre arbre, comprova les dates, els llocs i els parentius als documents originals abans d’afegir-lo a `family.ged`. En un mateix poble hi pot haver dues persones que es diguin igual.

<details open>
<summary><strong>On buscar per país o regió</strong></summary>

Busca on vivia el teu parent en aquella època, encara que després es traslladés a un altre lloc. Si no el veus a la taula, [cerca per lloc a FamilySearch](https://www.familysearch.org/search/location/list). Els registres disponibles varien segons el municipi i l’any.

| País o regió | Per on començar | Què hi pots trobar |
| --- | --- | --- |
| Alemanya i Àustria | [Matricula Online](https://data.matricula-online.eu/en/) | Llibres parroquials per població i any |
| Andalusia | [@rchivAWeb](https://ws096.juntadeandalucia.es/archivaWeb/searchSimple) | Prova amb el municipi i *protocolos notariales* per localitzar testaments o capítols matrimonials |
| Anglaterra i Gal·les | [FreeBMD](https://www.freebmd.org.uk/), [Findmypast](https://www.findmypast.co.uk/newspapers) | Índexs de naixements, matrimonis i defuncions des del 1837 i anuncis a la premsa local |
| Aragó | [DARA](https://www.sipca.es/dara/censos/index.jsp) | Busca el cens electoral del municipi. Les dones hi apareixen a partir de 1932 |
| Argentina | [Archivo General de la Nación](https://www.argentina.gob.ar/interior/archivo-general-de-la-nacion/consulta-de-antecedentes-migratorios) | Passatgers que van arribar en vaixell al port de Buenos Aires entre el 1882 i el 1937 |
| Austràlia | [Trove](https://trove.nla.gov.au/) | Anuncis de naixements, casaments i defuncions a la premsa local |
| Bèlgica i Països Baixos | [Open Archives](https://www.openarchieven.nl/) | Prova amb els cognoms de tots dos cònjuges per trobar el matrimoni |
| Brasil | [Museu da Imigração](https://museudaimigracao.org.br/acervo/registro-de-matricula) | Busca per cognom les famílies que van passar per l’hostatgeria d’immigrants de São Paulo |
| Canadà | [Library and Archives Canada](https://recherche-collection-search.bac-lac.gc.ca/eng/census/index) | Censos del 1825 al 1931. Fixa’t en qui més vivia a la mateixa casa |
| Catalunya | [Arxius en línia](https://arxiusenlinia.cultura.gencat.cat/) | Busca el municipi i *padró d’habitants* per veure qui hi vivia |
| Colòmbia | [FamilySearch](https://www.familysearch.org/search/collection/1726975) | Baptismes, matrimonis i expedients matrimonials de les parròquies |
| Comunitat de Madrid | [Archivos de la Comunidad de Madrid](https://www.comunidad.madrid/archivos/index.php/es/servicios/buscador-de-documentos-y-archivos) | Busca el carrer on vivia la teva família en fotografies i plànols antics |
| Escòcia | [Scotland’s People](https://www.scotlandspeople.gov.uk/search-records) | Censos i [actes de matrimoni des del 1855](https://www.scotlandspeople.gov.uk/help-and-support/guides/statutory-register-marriages), on poden constar els pares de tots dos cònjuges |
| Espanya | [FamilySearch](https://www.familysearch.org/search/collection/1784529), [Geneanet](https://es.geneanet.org/pais/busquedas-Espa%C3%B1a-ESP), [MyHeritage](https://www.myheritage.com/research/collection-30056/spain-baptisms-1502-1940) | Llibres parroquials, arbres de famílies del mateix poble i índexs de baptismes |
| Estats Units | [National Archives](https://1950census.archives.gov/), [Ellis Island](https://www.statueofliberty.org/arrival-search) | Llars al cens del 1950 i arribades de passatgers a Nova York |
| Filipines | [FamilySearch](https://www.familysearch.org/en/search/collection/1410394) | Actes de matrimoni i de defunció dels registres civils locals |
| França | [Filae](https://www.filae.com/), [Archives de Paris](https://archives.paris.fr/archives-numerisees/etat-civil-de-paris/etat-civil-a-partir-de-1860/actes-detat-civil) | Registres civils de tot França i actes digitalitzades de París des del 1860 |
| Galícia | [Galiciana (Xunta de Galicia)](https://arquivo.galiciana.gal/arpadweb/gl/inicio/inicio.do), [A Coruña (FamilySearch)](https://www.familysearch.org/es/search/collection/2015359) | Busca *padrón de habitantes* i filtra per lloc i període per veure qui hi vivia |
| Illes Canàries | [Jable (ULPGC)](https://jable.ulpgc.es/), [Biblioteca Virtual de Prensa Histórica](https://prensahistorica.mcu.es/es/consulta/busqueda.do) | Busca un cognom i *esquela* a la premsa local per trobar els noms d’altres familiars |
| Índia | [FamilySearch](https://www.familysearch.org/en/search/collection/1584960) | Índex de naixements i baptismes de diverses poblacions |
| Irlanda | [IrishGenealogy](https://www.irishgenealogy.ie/search/) | Registres civils i parroquials per nom i comtat |
| Itàlia | [Portale Antenati](https://antenati.cultura.gov.it/) | Naixements, matrimonis i defuncions per municipi (*comune*) i any |
| Japó | [FamilySearch](https://www.familysearch.org/en/search/collection/1398719) | Busca registres locals per prefectura i després per ciutat o poble |
| Mèxic | [FamilySearch](https://www.familysearch.org/search/collection/1473011) | Índex de baptismes de diverses parròquies catòliques |
| Navarra | [Archivo Abierto de Navarra](https://agn.navarra.es/es/consulta) | Busca per cognom i població a les fitxes de combatents i les sentències de la Guerra Civil |
| Noruega | [Digitalarkivet](https://www.digitalarkivet.no/en/search/persons/advanced) | Persones als censos i als llibres parroquials |
| Nova Zelanda | [Papers Past](https://paperspast.natlib.govt.nz/newspapers/) | Busca un cognom i les paraules *family notices* en diaris antics |
| País Basc | [Archivo Histórico de Euskadi](https://www.artxibo.euskadi.eus/ad53aArchivoHistoricoWar/sacramentales/maintSimple?locale=es) | Busca un baptisme per cognom i municipi i comprova els noms dels pares |
| Polònia | [Geneteka](https://geneteka.genealodzy.pl/index.php?lang=eng) | Busca un cognom als índexs d’una parròquia concreta |
| Portugal | [Digitarq](https://digitarq.arquivos.pt/) | Baptismes i matrimonis per parròquia (*freguesia*) |
| Puerto Rico | [FamilySearch](https://www.familysearch.org/search/collection/1682798) | Naixements, matrimonis i defuncions per municipi |
| Regió de Múrcia | [Archivo General de la Región de Murcia](https://archivogeneral.carm.es/archivoGeneral/arg.contenido?idsec=1010) | Busca els homes de la teva família de més de 25 anys al cens electoral de 1893 |
| Rússia | [Arxius de Yandex](https://yandex.ru/archive) | Busca el cognom en ciríl·lic en llibres parroquials i censos de llars |
| Sud-àfrica | [FamilySearch](https://www.familysearch.org/en/search/collection/2517051) | Expedients d’herències de la província del Cap, que poden incloure els noms dels hereus |
| Ucraïna | [Portal d’arxius d’Ucraïna](https://searcharchives.net.ua/) | Busca la població als expedients digitalitzats i filtra per arxiu |
| Xile | [FamilySearch](https://www.familysearch.org/search/collection/1630787) | Registres civils de naixements, matrimonis i defuncions |
| Xina | [FamilySearch](https://www.familysearch.org/en/chinese/cms/jiapusearch) | Llibres de genealogia familiar (*jiapu*) per cognom i poble d’origen |

</details>

### Com fer servir la IA per buscar als arxius

Pots preguntar al teu assistent d’IA quins padrons, censos electorals o llibres parroquials es poden consultar en línia per a un poble i un any concrets. A mi m’ha anat molt bé passar-li després **l’enllaç a un sol llibre i fer-li una pregunta concreta**. Si no pot obrir les pàgines, li adjunto el PDF o unes quantes pàgines escanejades.

Imagina’t que no trobes la teva besàvia en un cens. Prova de buscar el seu germà. Encara que algú hagi llegit malament el nom de la besàvia en transcriure’l, potser trobaràs tota la família a la pàgina on surt ell.

<details>
<summary><strong>Un prompt que pots copiar per buscar en un arxiu</strong></summary>

```text
Qui eren els pares de [nom i cognoms]?
Vivia a [població] cap al [any] i tenia un germà que es deia [nom del germà].
Busca’ls tots dos a [enllaç a l’arxiu o document adjunt].
Prova diferents maneres d’escriure els noms i els cognoms.
Si no pots cercar dins del text, mira si hi ha un índex alfabètic al principi o al final del llibre.

Revisa la pàgina original, incloses les notes al marge.
Què hi diu exactament sobre el parentiu entre aquestes persones?
Copia les línies rellevants, marca el que no puguis llegir i dona’m l’enllaç, el volum i el número de pàgina o d’imatge.
Anota a part les possibles coincidències i digues-me què caldria comprovar després.
```

</details>

Compartir domicili és una pista. Una partida de naixement, un testament o fins i tot una esquela poden indicar el parentiu de manera explícita. Guardo les pistes en una llista a part i, quan puc verificar una dada, l’afegeixo a `family.ged` amb la font corresponent.

### Lectura paleogràfica amb IA

De quin rei deia que descendia aquesta família? Mira de llegir les quatre últimes línies del manuscrit.

A finals del 2026, els models d’IA més avançats que poden veure imatges ja són sorprenentment bons a l’hora de desxifrar algunes d’aquestes lletres. Demana al teu agent una **lectura paleogràfica**. Et pot posar el manuscrit a una banda i, a l’altra, el que aconsegueix llegir de cada línia.

Vam demanar a un agent d’IA que llegís l’oval de la portada de [*Fuentes de información genealógica*](https://www.juntadeandalucia.es/cultura/archivos_html/sites/default/contenidos/archivos/ahpcadiz/documentos/DM0617.pdf#page=1), de l’Arxiu Històric Provincial de Cadis. Això és el que va aconseguir desxifrar.

| Manuscrit | Lectura en castellà |
| --- | --- |
| ![Tretze línies manuscrites dins l’oval de l’arbre genealògic de Cadis](screenshots/cadiz-oval.webp) | Árbol<br>Genealógico, de la<br>Yllustre, y muy antigua casa<br>de Sartane[?], oriunda del lugar, y<br>Parroquia de Lees, en el valle de<br>Aspe, Principado de Bearne, Obispado<br>de Oleron, que comprehende, las prin-<br>cipales alianzas de esta familia,<br>la qual, trayendo su origen del<br>Rey Roberto, llamado el devoto,<br>que vivió en 996, tiene más<br>de setecientos años de<br>antigüedad. |

**«Rey Roberto, llamado el devoto».** Just a sota hi diu «que vivió en 996». És l’any que l’autor associa al rei. Per comprovar si la família en descendia caldria documentar cada generació. La primera lletra del cognom de la quarta línia és dubtosa.

<details>
<summary><strong>Prova-ho també amb una partida de baptisme del 1795</strong></summary>

Com es deia la mare d’en Juan Ramón? Mira de desxifrar la cinquena línia abans de llegir la transcripció.

Vam passar a un agent d’IA dues imatges del llibre de baptismes de **Portoviejo, a l’Equador**. Això és el que hi va llegir.

| Llibre de baptismes | Lectura en castellà |
| --- | --- |
| [PDF · 161](https://commons.wikimedia.org/wiki/File:Libro_Bautismos_Portoviejo_1789-1800.pdf?page=161)<br>![Vuit línies al peu de la pàgina i el nom de Juan Ramón Zambrano al marge](screenshots/72849897-161.webp)<br>*«Juan Ramón Zambrano / blanco / h. l.»*<br>[PDF · 162](https://commons.wikimedia.org/wiki/File:Libro_Bautismos_Portoviejo_1789-1800.pdf?page=162)<br>![Continuació de la partida sota l’encapçalament del mes d’abril i signatura de Ramón Coello](screenshots/72849897-162.webp)<br>*«Abril = Año de 1796»* | En esta Ciuᵈ de Sⁿ Gregorio Magno de Puertoviejo a veinte y siete de<br>abril de mil y setecientos y noventa y cinco años. El Pᵉ Pdo fr. Joseph Toledo,<br>Comʳ de este Convᵗᵒ de la Merced, con licencia mía bautizó solemnemᵗᵉ a un niño<br>de ocho días de nacido, a quien puso los nombres de Juan Ramón, hijo legᵐᵒ<br>de Dⁿ Juan Zambrano y María Jesús Palma, blancos, feligreses de esta<br>Parroquia Matriz. Fueron sus padrinos Dⁿ Manuel Gabriel Ponce<br>y Dª Juana Evangelista Bravo, a quienes advirtió el parentesco es-<br>piritual y obligaciones, siendo testigos Dⁿ Do-<br>mingo Pereyra y Dⁿ Marcos Antonio Zambrano, como lo cer-<br>tifico para que conste. Dʳ Ramón Coello. |

**María Jesús Palma**. A la línia anterior hi surt el nen, en Juan Ramón. Si continues llegint, veuràs que el pare també es deia Juan. I l’altre Zambrano de la pàgina següent? En Marcos Antonio hi figura com a testimoni.

Fixa’t en el «Do-» que queda al final de la primera pàgina. En girar el full, «mingo Pereyra» completa el nom del primer testimoni.

**1795 o 1796?** A l’encapçalament de la segona pàgina sembla que hi digui 1796. Torna a la segona línia de la partida. Hi diu «mil y setecientos y noventa y cinco». Van batejar en Juan Ramón el **27 d’abril de 1795**, quan tenia vuit dies.

</details>

<details>
<summary><strong>Demana al teu agent que llegeixi el teu document</strong></summary>

```text
Fes una lectura paleogràfica només a partir de les imatges que adjunto. Si una paraula queda tallada al final d’una pàgina, indica on continua a la següent.
Posa el manuscrit a l’esquerra i la transcripció a la dreta, línia per línia. Inclou l’encapçalament, les notes al marge i la signatura.
Conserva la grafia original. Marca amb ( ) les lletres que afegeixis en desenvolupar abreviatures, amb [?] les lectures dubtoses i amb [il·legible] els buits. No els omplis a partir del context.
Després explica-m’ho en català actual. Cita les paraules que justifiquen cada nom, parentiu i data. Què va passar aquell dia? Quines dades hi falten?
```

</details>

Genealib no envia el document a cap IA. Si l’adjuntes en un altre servei, aquest servei el rep. Amaga les dades privades i comprova la lectura abans d’afegir dades a l’arbre.

<!-- /family-research -->

## Només hi vols fer un cop d’ull? / Vols veure primer uns quants exemples i com funciona?

Tria un exemple a la pantalla d’inici. Tots sis funcionen sense connexió. Prem **Ajusta l’arbre** per veure’n el conjunt o selecciona un nom per ampliar la zona on apareix. En pantalles estretes, els controls es reparteixen en més files.

| Exemple | Persones | Famílies | Què pots provar |
| --- | ---: | ---: | --- |
| [Monarquia britànica](https://genealib.com/ca/?demo=britain) · [GEDCOM](../examples/royals/britain.ged) | 759 | 419 | Compara l’emperadriu Matilde amb Alfred el Gran per veure com en descendeix tant per part de pare com de mare. |
| [Monarquia espanyola](https://genealib.com/ca/?demo=spain) · [GEDCOM](../examples/royals/spain.ged) | 745 | 410 | Compara Alfons II d’Astúries amb Pelai per seguir la línia que passa per Fruela I i Ermessenda. |
| [Dinastia Romànov](https://genealib.com/ca/?demo=romanov) · [GEDCOM](../examples/royals/romanov.ged) | 292 | 118 | Compara Nicolau II amb Jordi V per veure com les seves mares enllacen les famílies reials russa i britànica. |
| [Família Kennedy](https://genealib.com/ca/?demo=kennedy) · [GEDCOM](../examples/kennedy/kennedy.ged) | 166 | 63 | Compara Caroline Kennedy i Robert F. Kennedy Jr. per veure que són cosins germans perquè els seus pares, John i Robert, eren germans. |
| [Mitologia grega](https://genealib.com/ca/?demo=mythology) · [GEDCOM](../examples/mythology/mythology.ged) | 109 | 50 | Compara Zeus i Hera, germans i esposos. |
| [Família Bellmere (fictícia)](https://genealib.com/ca/?demo=sample) · [GEDCOM](../examples/demo.ged) | 8 | 3 | [Cerca `Mercer` i després `militar`](#busca-un-cognom-o-una-paraula-a-tot-larbre). Per què surt la Ruth en totes dues cerques? |

Per compartir un arbre d’exemple, obre’l a genealib.com, tria l’idioma i copia l’adreça del navegador. L’enllaç obre l’exemple amb la vista predeterminada.

### Combina tres cases reials

Obre **Combina arbres d’exemple**, tria les monarquies britànica i espanyola i la dinastia Romànov i prem **Obre l’arbre combinat**. Les tres cases reials tenen parents en comú i juntes sumen 1216 persones, 613 famílies i 672 imatges. [Veure la captura](screenshots/combined-royals.ca.webp).

Els Kennedy i la mitologia grega formen grups separats. Els cinc arbres sumen 1491 persones, 726 grups familiars i 728 imatges.

Si combines almenys dos arbres de cases reials, la vista se centra en la reina Victòria. En les altres combinacions que inclouen la mitologia grega, la vista se centra en Zeus. Si obres l’arbre dels Kennedy sol o amb el d’una casa reial, se centra en John F. Kennedy. Combina **Dinastia Romànov** i **Família Kennedy** per veure John F. Kennedy i Tíkhon Kulikovski, tots dos nascuts el 1917, a la mateixa altura.

### Mostra només els pares i els avis

Obre la [monarquia espanyola](https://genealib.com/ca/?demo=spain) i selecciona **Felip VI d’Espanya**. Tria **Avantpassats**, posa **2** a **Generacions** i tria la vista **Detallada** per veure els retrats. De les 745 persones de l’arbre, només en veuràs set. [Veure la captura](screenshots/felipe-ancestors.ca.webp).

### Compara les branques en mode ventall

Primer tria una persona, perquè la distribució **Ventall** mostra els avantpassats d’una sola persona i no l’arbre sencer. Obre la [monarquia espanyola](https://genealib.com/ca/?demo=spain), selecciona **Carles II de Castella** i tria **Ventall** a **Distribució**. El cercle de 360 graus es divideix en quatre branques d’avis de 90 graus amb colors diferents perquè vegis d’un cop d’ull fins on arriba cada línia.

Els avantpassats repetits apareixen a cada posició sense línies creuades. Passa el cursor per sobre de **Joana I de Castella (Joana la Boja)** per veure’n el parentiu, l’ADN autosòmic compartit estimat, les dates, els llocs i la nota biogràfica mentre es ressalten totes 14 aparicions a les quatre branques. Selecciona qualsevol sector per obrir la fitxa completa o tria **Centra el ventall aquí** per continuar des d’aquell avantpassat.

![Ventall de 360 graus de Carles II de Castella en passar el cursor per sobre de Joana I de Castella i ressaltar-ne les 14 aparicions a les quatre branques](screenshots/charles-fan-hover.ca.webp)

El mode ventall no fixa cap límit de generacions. A la [dinastia Romànov](https://genealib.com/ca/?demo=romanov), selecciona **Nicolau II de Rússia** i tria **Ventall** per veure totes 17 generacions alhora, i apropa’t al raig blau de l’anell 17 per llegir **Andrei Kobila**. Només el col·lapse de pedigrí extrem arriba a un límit de seguretat de posicions, com en les 40 generacions registrades de Carles II, on el diagrama s’atura a l’últim anell complet (13 generacions, 5339 posicions) i et convida a continuar des d’un avantpassat exterior.

Fes servir el control **Generacions** quan vulguis una vista més propera dels primers anells, com en aquest ventall de 6 generacions de **Felip VI d’Espanya**. També funciona amb **Colors de parentiu** (monocrom), **Avantpassats a baix**, **Capgira horitzontalment**, **Fons blanc**, **Tipus de lletra**, **Imprimeix en PDF**, SVG, PNG i HTML.

![Avantpassats de Felip VI al llarg de 6 generacions en un ventall de 360 graus amb quatre colors](screenshots/felipe-fan.ca.webp)

### Escuts d’armes

Obre la [monarquia espanyola](https://genealib.com/ca/?demo=spain) i busca **Felip VI**. Tria **Avantpassats**, una generació i la vista **Bàsica**. Activa **Mostra les parelles** i **Mostra els escuts d’armes** i prova d’activar i desactivar **Mostra els retrats**. Prem l’escut de Felip VI per veure les armes que fa servir com a rei d’Espanya des del 2014. Busca **Joana I de Castella** per veure l’escut conjunt dels Reis Catòlics damunt la línia que uneix els seus pares.

| Només escuts | Escuts i retrats |
| --- | --- |
| ![Felip i el seu pare amb els seus escuts d’armes](screenshots/shields.ca.webp) | ![Els retrats al costat dels mateixos escuts](screenshots/shields-portraits.ca.webp) |

Amb **Vista actual**, l’opció predeterminada per a PDF, SVG i PNG, es desen els retrats i els escuts que veus a les fitxes. Al GEDCOM, afegeix `1 _GENEALIB_ROLE ARMS` al registre multimèdia `OBJE` de l’escut. Enllaça’l des de la persona (`INDI`) o la parella (`FAM`) a qui correspongui. Genealib només mostra l’escut allà on l’hagis enllaçat.

### Busca un cognom o una paraula a tot l’arbre

<!-- search-examples -->

Obre l’[arbre dels Bellmere](https://genealib.com/ca/?demo=sample) i escriu `Mercer` a **Cerca per paraula clau**. També pots prémer **Mercer**. Es ressalten tres persones en groc. Per què hi surt la Nora Bellmere? A la seva fitxa també hi consta el cognom de casada, Mercer.

![L’arbre dels Bellmere amb la Nora, en Francis i la Ruth ressaltats en cercar Mercer](screenshots/bellmere-surname.ca.webp)

Ara prova amb `militar`. Què hi té a veure la Ruth, que era bibliotecària? Prem **Ves als resultats ↓**. A la fitxa d’en Leo, «militar» surt a la professió. A la biografia de la Ruth s’explica que li enviava un llibre cada mes mentre ell feia el servei militar.

![La paraula «militar» ressaltada a la professió d’en Leo i a la biografia de la Ruth](screenshots/bellmere-keyword.ca.webp)

Cerca `llibre de comptes blau` per veure com feien servir la mateixa llibreta l’Arthur, l’Edith, en Leo i la Ruth. Prova amb qualsevol altra paraula, com ara un ofici o el nom d’un poble. Prem **Mostra a l’arbre ↑** al costat d’un resultat per localitzar aquella persona.

<!-- /search-examples -->

### Explora la mitologia grega

La mitologia grega s’obre amb tot l’arbre a la vista i Zeus seleccionat. Fes clic a Zeus per seguir els seus vincles familiars. Obre **Controls de l’arbre** i canvia la **Vista** de **Bàsica** a **Detallada** per veure els retrats i llegir les històries.

Cerca `Cal·líope` o `Καλλιόπη` per obrir la fitxa que comparteixen les nou muses. Obre la fitxa d’Afrodita. En una versió neix de l’escuma del mar i en una altra és filla de Zeus i Dione.

Per veure la família del Minotaure, escriu `Pasífae` a **Cerca una persona** i selecciona el seu nom. Prem **Descendents** per veure els dos fills que apareixen en aquest arbre, Ariadna i el Minotaure. Després activa **Mostra les parelles** i prem **Ajusta la branca** per veure els set personatges.

Els noms són en els cinc idiomes. Els relats són en anglès i grec i inclouen episodis de violència i incest. Una línia vermella discontínua indica una filiació dubtosa (`STAT CHALLENGED`). Les notes expliquen les versions alternatives. Genealib les exclou del càlcul del parentiu. [Fonts i crèdits de les imatges](../examples/mythology/CREDITS.md)

### Explora la família Kennedy

![John F. Kennedy i Robert F. Kennedy amb els pares i les seves esposes a la vista detallada](screenshots/kennedy-family.ca.webp)

A l’exemple **Família Kennedy**, tria **Compara dues persones** i selecciona **John F. Kennedy** i **Robert F. Kennedy**. Deixa activada l’opció **Mostra les parelles** per incloure-hi Jacqueline i Ethel. Per veure l’arbre com a la imatge, desactiva **Vista compacta**.

Cerca **JFK**, **RFK Jr.**, **Ted Kennedy** o **Edward Moore Kennedy**. L’arbre abasta vuit generacions de les branques Fitzgerald i Kennedy i nou de la línia Shriver. Hi consten els nou fills de Joseph P. Kennedy Sr. i Rose Fitzgerald Kennedy, els onze fills de Robert i Ethel i els dos matrimonis de Ted.

Compara **John F. Kennedy** amb **James Fitzgerald**. Segueix un camí per l’avi de JFK, John Francis Fitzgerald, i l’altre per l’àvia, Mary Josephine Hannon. Eren cosins segons. El vincle entre James i Michael és [provisional](../examples/kennedy/CREDITS.md#the-two-fitzgerald-branches).

Compara **Sargent Shriver** amb **Andrew Shriver** (nascut el 1762). El pare de Sargent descendia de Joseph i la mare, de William. Tots dos eren fills d’Andrew. Remunta’t dues generacions més fins a **Andreas Schreiber**, que va arribar a Filadèlfia el 1721.

Cerca **Deborah Mitford** per trobar la família del marit de Kathleen Kennedy. Compara **Caroline Kennedy** i **Anthony Radziwill** per veure el parentiu que els uneix a través de les germanes Jacqueline i Lee.

Compara **Robert F. Kennedy III** i **Conor Kennedy** per veure que tenen el mateix pare i mares diferents. Prova amb **Jean Kennedy Smith** i **Amanda Smith** per veure una adopció, o amb **Joe Kennedy III** i **Matthew Rauch Kennedy** per veure un cas de bessons. Les [fonts i els crèdits dels retrats dels Kennedy](../examples/kennedy/CREDITS.md) expliquen la selecció.

### Explora documents en biografies i matrimonis

Obre **Monarquia britànica** a la vista **Detallada**. Compara **Anna de Dinamarca** amb el seu fill **Enric Frederic, príncep de Gal·les** i deixa activada l’opció **Mostra les parelles**. Desplega **Detalls** a la fitxa d’Anna per veure els segells. Fes clic a la data del matrimoni entre Anna i Jaume per obrir la fitxa familiar o a la imatge de sobre la data per veure els capítols matrimonials sencers.

Per veure una biografia amb dues il·lustracions, escriu **Carta Magna** a **Cerca per paraula clau** a l’arbre britànic o espanyol i obre **Detalls** a la fitxa de Joan. El segell pertanyia als Articles dels Barons, un acord anterior.

| Segells dels capítols d’Anna | Capítols matrimonials, 1589 | Carta Magna, 1215 | Gran segell de Joan |
| :---: | :---: | :---: | :---: |
| [![Segells dels capítols d’Anna](../examples/royals/portraits/109918516.webp)](../examples/royals/documents/109918516.webp) | [![Capítols matrimonials, 1589](../examples/royals/portraits/109919710.webp)](../examples/royals/documents/109919710.webp) | [![Carta Magna, 1215](../examples/royals/portraits/31452785.webp)](../examples/royals/documents/31452785.webp) | [![Gran segell de Joan](../examples/royals/portraits/31451944.webp)](../examples/royals/documents/31451944.webp) |

Fes clic en una miniatura per obrir la imatge ampliada. Al visor, tria **100%** per veure els detalls, arrossega la imatge per desplaçar-te o prem **Ajusta la imatge** per veure el document sencer. Funciona sense connexió. [Fonts i crèdits](../examples/royals/CREDITS.md#archival-documents)

### Segueix el cromosoma Y i l’ADN mitocondrial

A **Família Kennedy**, cerca **Bobby Shriver** i selecciona **chrY & chrMT**. Tria **Estàndard** i **Bàsica** i desactiva **Vista compacta** perquè l’arbre tingui forma de V. La branca esquerra recorre set generacions de pares fins a Andreas Schreiber. La dreta recorre cinc generacions de mares fins a Mary Linnehan.

![Bobby Shriver al vèrtex d’una V amb la línia paterna a l’esquerra i la materna a la dreta](screenshots/shriver-branches.ca.webp)

Per veure els retrats, combina **Monarquia britànica** i **Dinastia Romànov**. Cerca **Tsarévitx Aleksei Nikolàievitx** i fes servir els mateixos ajustos amb la vista **Detallada** i **Fons blanc**. Segueix la branca dreta fins a la reina Victòria i la seva mare.

![Línia paterna de l’Aleksei a través de Nicolau II i línia materna a través d’Alexandra Fiódorovna i la reina Victòria](screenshots/alexei-lineages.ca.svg)

**chrY** i **chrMT** segueixen les línies genètiques registrades. En triar una vista de cromosomes es desactiva **Mostra les parelles**. Per defecte, la línia Y requereix `1 SEX M` a cada generació. Amb `F`, `X`, `U` o sense valor només s’ofereix **chrMT**. Tots dos filtres de privadesa amaguen els controls de cromosomes.

Per permetre o bloquejar el seguiment del cromosoma Y d’una persona, afegeix `1 _GENEALIB_CHRY Y` (permetre) o `1 _GENEALIB_CHRY N` (bloquejar) directament al seu registre `INDI`, al mateix nivell que `SEX`. El bloqueig també atura la línia Y d’un descendent abans d’arribar a aquesta persona. Si els registres combinats es contradiuen, preval `N`. Els noms, els termes de parentiu, els símbols del pedigrí i la línia materna no canvien.

Genealib no mostra aquest ajust a les targetes, les biografies ni les exportacions en PDF o SVG. Es pot llegir al GEDCOM i al fitxer HTML complet generat a partir d’aquest. Els botons disponibles i les línies visibles també poden revelar l’ajust. El filtre de només noms omet l’etiqueta.

### Mapa de la monarquia espanyola

Aquest mapa s’ha generat amb l’[**API de Python**](https://genealib.com/docs/api.html#genealib.export_map). Pots obtenir la mateixa imatge des de la [**CLI**](https://genealib.com/docs/cli.html#map) o el navegador. El mapa mostra 63 naixements i defuncions en 32 llocs entre el 1701 i el 1800.

![Mapa d’esdeveniments de la família reial espanyola a Europa, amb la concentració més gran al voltant de Madrid](screenshots/spanish-monarchy-map.ca.svg)

**Visor interactiu**

Obre **Monarquia espanyola** en el mode d’arbre complet, selecciona **Mapa**, tria **Segle XVIII** i prem **Mostra totes les marques**. Selecciona una marca per veure els esdeveniments registrats en aquell lloc. A **Opcions del mapa i exportació**, escriu `Monarquia espanyola` a **Títol del mapa**, desmarca **Geografia detallada** i tria **SVG**, **PDF** o **PNG (350 ppp)** al menú **Desa com a**. Tria el català perquè les etiquetes es vegin com a la imatge.

### Segueix cinc camins des de la reina Victòria

1. A l’arbre britànic, compara **Carles III del Regne Unit** amb **Victòria del Regne Unit**. A l’espanyol, compara **Felip VI d’Espanya** amb **Victòria del Regne Unit**. Tria Victòria a **Abast** per veure dos camins al fitxer britànic i tres a l’espanyol.
2. Combina només els arbres britànic i espanyol. L’importador identifica 430 persones i 258 famílies comunes als dos fitxers. L’arbre combinat té 1074 persones i 571 famílies, amb una sola fitxa per a Victòria.
3. Selecciona **Cinc camins des de la reina Victòria**. El visor compara **Felip VI d’Espanya** i **Carles III del Regne Unit** en un diagrama de 22 persones. Per crear aquesta vista, tria **Compara dues persones**, introdueix els noms dels dos monarques, selecciona **Victòria del Regne Unit** a **Abast** i desactiva **Mostra les parelles**. Tria la vista **Detallada** i desactiva **Vista compacta** per veure els retrats en branques separades. [Veure la captura](screenshots/victoria-paths.ca.webp).
4. Mantén seleccionats tots dos monarques. A **Abast**, prova amb **Albert de Saxònia-Coburg i Gotha** per seguir els mateixos cinc camins des de l’altre avantpassat comú. Canvia a **Jordi I de Grècia** per seguir els germans Constantí i Andreu, o a **Alexandre de Hessen** per seguir els germans Enric i Lluís de Battenberg.

Per veure un exemple medieval, compara **Eduard I d’Anglaterra** amb **Elionor de Castella** a través d’**Enric II d’Anglaterra**. Dues branques de la família d’Enric es tornen a unir en el matrimoni de 1254.

Obre només l’exemple espanyol i compara **Felip II de Castella** amb **Maria I d’Anglaterra**. Es van casar el 1554 i no van tenir fills en comú. Caterina d’Aragó, mare de Maria, era germana de les dues àvies de Felip, Joana I de Castella i Maria d’Aragó. Segueix la línia de **Manuel I de Portugal** a través de la seva mare Beatriu per descobrir un altre vincle amb Isabel I de Castella. L’estimació de l’ADN compartit depèn dels avantpassats que inclou el fitxer.

### Altres punts de partida

Els arbres de les cases reials mostren una selecció de llinatges. L’exemple britànic ressegueix la línia normanda fins a Rol·ló, la de Wessex fins a Egbert i l’escocesa fins a Alpín, pare de Kenneth I. La branca danesa va de Sven I de Dinamarca a Gorm el Vell i Tira de Dinamarca passant per Harald I de Dinamarca. Matilde de Flandes connecta l’arbre amb Carlemany i el seu avantpassat Arnulf de Metz, nascut cap al 582. Compara Enric VIII amb Guillem el Conqueridor per seguir les branques de Beaufort i de York.

A l’arbre britànic, compara **Anna Bolena** i **Caterina Howard** per veure quins avis tenien en comú. A l’arbre britànic o al dels Romànov, compara **Victòria del Regne Unit** i **Albert de Saxònia-Coburg i Gotha**. La mare de Victòria i el pare d’Albert eren germans.

L’exemple espanyol ressegueix sis branques per Astúries i Lleó, Pamplona, Aragó, Barcelona, la casa reial francesa i els avantpassats francs d’Elionor d’Anglaterra. Compara Felip VI amb Arnulf de Metz per seguir la línia que passa per Carlemany. Alfons II d’Astúries, besnet de Pelai, va morir sense fills. Felip VI descendeix d’una altra branca a través de Fruela de Cantàbria, germà d’Alfons I.

L’exemple espanyol inclou els cinc fills dels Reis Catòlics, Isabel I de Castella i Ferran II d’Aragó. També hi surten els sis fills de Joana I de Castella i Felip I de Castella, els quatre matrimonis de Felip II de Castella i els vuit nets de Joan Carles I i la reina Sofia. Prova de cercar «Joana la Boja», «Felip I de Castella, el Bell», «Carles V» o «Froilán».

Per seguir la línia dels Romànov fins a Espanya, combina **Monarquia espanyola** i **Dinastia Romànov**. A **Compara dues persones**, selecciona **Felip VI d’Espanya** i **Nicolau I de Rússia**. Tria **Nicolau I de Rússia** a **Abast** i desactiva **Mostra les parelles** per veure només les set persones de la línia que passa per la reina Sofia. Compara Felip VI amb **Carles III del Regne Unit** per veure com les branques gregues conflueixen en Jordi I i Olga.

L’exemple dels Romànov s’obre amb Nicolau II. Segueix la línia paterna des d’Andrei Kobila fins a Miquel I i després es ramifica a través de les famílies d’Ivan V i Pere el Gran. Tria la vista **Detallada** per veure les dates dels regnats i les notes sobre la successió de 1917.

Compara Teodor I de Rússia amb el seu cosí, el patriarca Filaret de Moscou, per veure el parentiu entre els Rúrik i els Romànov. L’arbre també inclou els deu fills de Pau I i Maria Fiódorovna, els set fills de Nicolau I i Alexandra Fiódorovna que van arribar a l’edat adulta i la branca dels Iussúpov fins al 1983.

L’exemple dels Romànov inclou els vuit fills d’Alexandre II i Maria de Hessen-Darmstadt, els set de la gran duquessa Xènia i Alexandre Mikhaílovitx i els cinc fills supervivents del príncep Alfred i la gran duquessa Maria Aleksàndrovna. Compara **Vladímir Kiríl·lovitx Romànov** amb **Alexandre II de Rússia**. Tria Alexandre II a **Abast** i desactiva **Mostra les parelles**. Els seus pares, Ciril Vladímirovitx i Victòria Melita, eren cosins germans. Tots dos camins duen al mateix besavi.

Les branques a l’exili inclouen Vera Konstantínovna als Estats Units, la família d’Olga Aleksàndrovna al Canadà, la de Roman Petróvitx i la línia de Vladímir Kiríl·lovitx fins a Maria Vladímirovna i Jordi Mikhàilovitx. Les [fonts i els crèdits dels retrats](../examples/royals/CREDITS.md#the-extended-romanov-families) expliquen la selecció.

Els Bellmere són una família fictícia de vuit persones i tres generacions. Tots els llocs, fets i documents són inventats. Les coordenades del mapa són il·lustratives. Obre **Detalls** a la fitxa de Leo Bellmere per llegir la inscripció del seu naixement. Selecciona el matrimoni d’Arthur Bellmere i Edith Harrow per llegir l’acta de 1906. Les biografies i les notes familiars estan disponibles en els cinc idiomes.

Selecciona un retrat per veure’n l’autor, la font i l’avís de domini públic o CC0. Els enllaços només obren llocs externs quan hi fas clic. Les llistes de crèdits de les [famílies reials](../examples/royals/CREDITS.md), dels [Kennedy](../examples/kennedy/CREDITS.md) i de la [mitologia grega](../examples/mythology/CREDITS.md) inclouen totes les imatges, també les de la pantalla d’inici. Les metadades dels fitxers SVG i PNG i el camp de l’assumpte del PDF conserven aquesta informació.

## Idioma

Abans d’afegir un idioma a Genealib, m’agradaria que un parlant nadiu o algú que el domini revisés la traducció, sobretot els termes de parentiu. No cal saber programar per donar-hi un cop de mà. Si t’hi animes, [escriu-me a GitHub](https://github.com/davidbonet/genealib/issues/new) o [obre una pull request](https://github.com/davidbonet/genealib/compare).

Fes servir el botó del globus terraqüi de la pantalla d’inici o del costat d’**Endavant** per triar [**English**](https://genealib.com/en/), [**Español**](https://genealib.com/es/), [**Català**](https://genealib.com/ca/), [**Русский**](https://genealib.com/ru/) o [**Ελληνικά**](https://genealib.com/el/). Es mantenen l’arbre actual, la selecció, la comparació, l’historial de navegació i el text de cerca. Si el navegador permet desar dades, Genealib només recorda el codi de l’idioma.

Per compartir Genealib en un idioma concret, tria’l al menú de la bola del món de genealib.com i copia l’adreça del navegador. Obrir l’enllaç no canvia la preferència d’idioma de qui el rep.

La interfície, les dates, la cerca per parentiu, els diagrames i les impressions s’adapten a l’idioma triat. Els exemples de les cases reials també inclouen noms, llocs, notes, indicacions dels regnats i peus de retrat en els cinc idiomes. Els títols de les fonts i els crèdits originals conserven el text publicat. Cerca `Nicolau II` a l’arbre dels Romànov i canvia d’idioma. Genealib reconeix totes les [formes del nom que consten a la seva fitxa](../examples/royals/romanov.ged#L2798-L2808) i mostra la de l’idioma triat.

El GEDCOM dels Kennedy només està en anglès. Quan canvies d’idioma, els noms, els llocs, les notes i els títols dels retrats es mantenen en anglès, també als arbres combinats.

Als teus fitxers, Genealib llegeix les traduccions de [GEDCOM 7](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html). Defineix l’idioma per defecte amb `1 LANG` sota `HEAD`. Afegeix cada traducció sota el `NAME`, `PLAC` o `NOTE` corresponent amb `TRAN` i l’etiqueta de l’idioma. Aquí tens un exemple complet.

<details>
<summary><strong>Mostra el codi GEDCOM</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
1 LANG ca
0 @I1@ INDI
1 NAME Nicolau II de Rússia
1 NOTE Va abdicar el 1917.
2 TRAN He abdicated in 1917.
3 LANG en
1 EXID Q40787
2 TYPE https://www.wikidata.org/
0 TRLR
```

</details>

Té prioritat la coincidència exacta de l’idioma, seguida d’una coincidència amb l’idioma base o una variant regional. Si no n’hi ha cap, es fa servir el valor original. Genealib no genera traduccions. Un segon `NAME` registra un altre nom i pot tenir traduccions pròpies. Els exemples de les cases reials fan servir l’extensió `_TRAN`, declarada a les capçaleres, per als tipus d’esdeveniments personalitzats i els títols dels fitxers multimèdia. L’exemple dels Bellmere fa servir la mateixa extensió per als oficis. La mitologia grega també fa servir `_TRAN` per als fets, els tipus de fets i les descripcions de relacions a `ASSO.ROLE.PHRASE`.

Per provar la cerca per parentiu, selecciona Leo Bellmere a l’exemple fictici i tria **Mostra la branca**. Cerca `cosina germana` per trobar Ruth Mercer.

El pare d’en Leo i la mare de la Ruth són germans, així que en Leo i la Ruth són cosins germans. Si cadascú tingués un fill, els dos nens serien cosins segons. En Leo seria l’`oncle valencià` del fill de la Ruth i el nen seria el `nebot valencià` d’en Leo.

La germana del teu avi o de la teva àvia és la teva `bestia` (no confondre amb `bèstia`). El germà és el teu `besoncle`.

## Obre el teu arbre

- Arrossega a la vegada un o més fitxers `.ged` o `.gedcom` en UTF-8, UTF-16 o ANSEL, o selecciona’ls amb **Tria fitxers**. L’importador reconeix els registres habituals de GEDCOM 7.0, 5.5.1 i 5.5. Primer descomprimeix les exportacions i converteix els fitxers amb altres codificacions a UTF-8.
- UTF-16 necessita una marca d’ordre de bytes. Si el fitxer indica ANSEL, comprova l’ortografia abans de triar la codificació. Alguns programes antics feien servir Windows-1252. Els modes de privadesa amaguen les previsualitzacions.
- Per incloure fotos i documents, fes servir **Obre una carpeta** amb els fitxers GEDCOM i els fitxers multimèdia vinculats. Les rutes relatives es resolen a partir de la carpeta de cada GEDCOM, incloses les subcarpetes. Si selecciones fitxers solts, obre’ls junts i fes servir noms únics. Els fitxers amb noms ambigus no estaran disponibles. S’admeten JPEG, PNG, WebP, GIF i PDF. El visor no accedeix mai a enllaços externs ni a rutes absolutes.
- Fes servir **Tanca l’arbre** per esborrar la sessió actual i triar un altre fitxer. El visor manté la navegació en memòria. No modifica els fitxers ni desa l’arbre al navegador.

### Fes servir una foto de grup en diverses fitxes

Obre la [monarquia espanyola](https://genealib.com/ca/?demo=spain) a la vista **Detallada**. Fes clic al segon retrat de la fitxa de Felip VI o al retrat de la fitxa de Letícia. Tots dos obren la [mateixa fotografia](../examples/royals/portraits/193515841.webp). A la [monarquia britànica](https://genealib.com/ca/?demo=britain), prova-ho amb Carles i Camil·la o amb Guillem i Caterina.

Defineix la foto una sola vegada en un registre `OBJE`. Enllaça cada persona amb aquest registre i afegeix `CROP` sota l’enllaç de cadascú. Aquest exemple fa servir la foto de la monarquia espanyola amb identificadors més curts.

<details>
<summary><strong>Mostra el codi GEDCOM</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Felip VI d’Espanya
1 OBJE @M1@
2 CROP
3 TOP 2
3 LEFT 49
3 WIDTH 49
3 HEIGHT 63
0 @I2@ INDI
1 NAME Letícia Ortiz Rocasolano
1 OBJE @M1@
2 CROP
3 TOP 7
3 LEFT 1
3 WIDTH 49
3 HEIGHT 63
0 @M1@ OBJE
1 FILE portraits/193515841.webp
2 FORM image/webp
0 TRLR
```

</details>

Mesura en píxels des de la cantonada superior esquerra de la imatge original. `LEFT` compta cap a la dreta i `TOP` cap avall, tots dos des de zero. `WIDTH` i `HEIGHT` indiquen l’amplada i l’alçada del retall. Aquí cada retrat fa 49 × 63 píxels. Sembla complicat, però l’agent d’IA t’ho fa en un segon. Potser només li hauràs de dir qui és qui, d’esquerra a dreta.

Per fer servir una foto teva, canvia el camí de `FILE` i les coordenades. Tria **Obre una carpeta** per carregar el GEDCOM i la foto alhora. Afegeix més enllaços `1 OBJE` per mostrar fins a tres fotos per fitxa. Qui obri la foto veurà la imatge sencera, incloses les persones que queden fora del retall.

### Afegeix un document escanejat a una biografia o a un matrimoni

Per il·lustrar un paràgraf, enllaça la imatge sota la citació de la font de la nota (`NOTE → SOUR → OBJE`). Per afegir una segona imatge, inclou un altre `3 OBJE` sota la mateixa citació. Per mostrar un document entre dues persones, enllaça’l directament a `MARR` al registre familiar.

<details>
<summary><strong>Mostra el codi GEDCOM</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Anna de Dinamarca
1 NOTE Uns cordons de colors subjecten els segells al pergamí.
2 SOUR @S1@
3 OBJE @M1@
1 FAMS @F1@
0 @I2@ INDI
1 NAME Jaume VI d’Escòcia
1 FAMS @F1@
0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I1@
1 MARR
2 DATE 1589
2 OBJE @M2@
0 @S1@ SOUR
1 TITL Rigsarkivet, Prinsesse Anna, Pergamentsbreve, 1589
0 @M1@ OBJE
1 FILE documents/109918516.webp
2 FORM image/webp
2 TITL Segells dels capítols d’Anna
0 @M2@ OBJE
1 FILE documents/109919710.webp
2 FORM image/webp
2 TITL Capítols matrimonials, 1589
0 TRLR
```

</details>

Aquest exemple abreujat fa servir els fitxers de l’[arbre britànic](../examples/royals/britain.ged). Per fer servir els teus documents, canvia els camins i els títols i tria **Obre una carpeta**. Tria **Retrats i biografies** per incloure les il·lustracions al PDF o a l’SVG.

### Identifica les mateixes persones en diversos fitxers

Selecciona totes dues branques de la família alhora amb **Tria fitxers** o arrossega els fitxers junts. Genealib vincula automàticament les persones que comparteixen un `UID` inequívoc (o l’antic `_UID`) o que tenen el mateix `EXID` i el mateix URI de l’entitat emissora a `TYPE`. Els identificadors com ara `@I1@` només tenen sentit dins del seu fitxer.

Si una importació local completa detecta altres coincidències possibles, s’obre **Revisa possibles coincidències** abans de mostrar l’arbre. D’entrada, cap suggeriment està marcat. El grau de confiança reflecteix les semblances entre noms, dates i llocs de naixement i familiars. Les dades que falten no hi influeixen. Les dates de naixement contradictòries apareixen assenyalades. Fes servir **Detalls** per comparar altres noms, dades de defunció, pares, parelles i fills.

1. Marca **Fusiona** per a cada parella o fes servir **Selecciona-les totes** i **Desmarca-les totes** per canviar la selecció de totes les coincidències del filtre actual, incloses les que apareixen en prémer **Mostra’n més**. Esborra el filtre per actuar sobre tota la llista. Revisa la selecció abans de fusionar. Genealib dona prioritat a les coincidències més sòlides i deixa sense marcar les alternatives empatades i els nous suggeriments de familiars.
2. Si hi falta algú, obre **Vincula manualment**, tria un fitxer i una persona a cada banda i prem **Afegeix una coincidència**. Per arribar a aquest pas encara que no hi hagi suggeriments, marca **Revisa les coincidències encara que no hi hagi suggeriments** abans de triar els fitxers.
3. Prem **Fusiona la selecció** per aplicar les coincidències marcades. **Omet els suggeriments** conserva només les coincidències automàtiques per identificador. **Cancel·la** et torna a la pantalla d’inici.

Per exemple, si un fitxer recull un infant amb el pare i un altre el mateix infant amb la mare, quan vincules les dues fitxes de l’infant connectes totes dues branques. No s’hi afegeix cap matrimoni. Pots vincular registres de tres fitxers o més, amb un màxim d’una persona de cada fitxer per coincidència. Les branques sense parentiu queden de costat.

Les tries es conserven fins que tanques l’arbre. Els fitxers queden intactes. Els modes de privadesa i els exemples inclosos només fan servir les coincidències automàtiques per identificador.

Fes servir un `UID` comú als registres `FAM` corresponents per reunir els fills i les dades familiars. Sense identificador de família, cal identificar tots dos membres de la parella als fitxers i hi ha de constar una única data de matrimoni, la mateixa a tots dos. El visor conserva les dades diferents i les citacions de les fonts. Combinar fitxers només canvia la vista.

Si els registres coincidents contenen dades diferents, un sexe conegut té prioritat sobre un valor desconegut. Si hi ha valors explícits contradictoris, s’utilitzen termes de parentiu neutres. Si un tercer fitxer relaciona dues grafies mitjançant traduccions del nom principal, Genealib les fa servir independentment de l’ordre dels fitxers. Al visor complet també pots cercar pels noms alternatius.

En una importació completa de diversos fitxers, **En comú entre fitxers** indica quantes persones i famílies ha identificat l’importador en dos fitxers o més. Cada persona o família es compta una sola vegada, encara que figuri en tres fitxers.

Al visor complet, **Cerca una persona** i tots dos camps de comparació cerquen als registres `NAME` principals i alternatius i a les traduccions. El visor mostra els valors de `NICK` entre parèntesis a les fitxes i els inclou a les cerques de noms. Si el `NAME` principal ja conté una forma entre parèntesis, se’n respecten la grafia, la posició i la puntuació.

Per descriure avantpassats dels quals desconeixes la generació exacta, afegeix un `FACT` individual amb `TYPE Ancestors`. Genealib mostra la descripció al costat de la fitxa que mira cap als avantpassats o a dins si ja hi arriba una línia dels pares. L’anotació deixa intactes els vincles familiars i els càlculs de parentiu.

## Explora i exporta l’arbre

Selecciona una fitxa o cerca un nom. Arrossega per desplaçar-te i fes servir els controls de zoom per canviar d’escala. **Mostra la branca** inclou els nuclis familiars relacionats. **Línia directa** permet afegir fins a cinc graus de parentiu. Marca **Sense família política** per amagar les branques vinculades només per matrimoni i mantenir el grau triat. Si també vols amagar les parelles, desmarca **Mostra les parelles**. **Generacions recents** conserva les persones de les quals no consta la defunció i els avantpassats necessaris per connectar-les.

**Mostra les parelles** està activat per defecte. Si l’únic vincle familiar registrat d’una persona és amb la seva parella, **Cerca una persona** mostra la mateixa família que si cerquessis la parella. La persona que has cercat es manté seleccionada i serveix de referència per als parentius. Desactiva **Mostra les parelles** per veure només la seva línia.

**Compara dues persones** mostra els parentius i els avantpassats comuns. Els controls de línia paterna i materna segueixen les filiacions registrades sense ambigüitat. Els colors de parentiu i la proporció esperada d’ADN compartit es basen en estimacions a partir de les relacions registrades. Els càlculs d’ascendència biològica exclouen les adopcions. Si també hi ha un parentiu biològic, aquest camí sí que contribueix a l’estimació.

Cada persona apareix una sola vegada a l’arbre i als diagrames exportats, amb línies contínues cap a la família biològica i l’adoptiva. Els botons dels cromosomes sempre ressegueixen les línies biològiques.

Si els pares biològics figuren en registres separats i no consta que fossin parella, les seves línies s’uneixen per sota. Una línia centrada arriba fins al fill o fins a la barra que comparteixen els germans. Funciona en les quatre distribucions, amb un fitxer o amb més d’un. Els registres familiars originals es mantenen separats.

Si per a un mateix progenitor i un mateix fill consten explícitament tant el naixement com l’adopció, apareix l’avís **Filiació contradictòria**. El vincle continua visible a l’arbre i s’exclou de les estimacions genètiques. Que un altre fitxer no especifiqui el tipus de filiació no contradiu l’adopció.

Sense persona de referència, fes clic en una fitxa o en un símbol del pedigrí per ressaltar els pares, les parelles i els fills visibles de la persona i les línies que els uneixen. La resta de l’arbre queda atenuada. Fes clic en un espai buit o prem **Esc** per treure el ressaltat. Funciona en les quatre distribucions.

### Mira el mateix arbre de quatre maneres

A la [família Bellmere](https://genealib.com/ca/?demo=sample), selecciona **Leo Bellmere** i prem **Mostra la branca**. Tria la vista **Bàsica** i fixa’t en on apareixen en Leo i la seva cosina Ruth quan canvies de distribució.

| Estàndard | Diagrama de pedigrí | Arbre Wildwood |
| :---: | :---: | :---: |
| ![Estàndard](screenshots/bellmere-standard.ca.webp) | ![Diagrama de pedigrí](screenshots/bellmere-pedigree.ca.webp) | ![Arbre Wildwood](screenshots/bellmere-wildwood.ca.webp) |

A **Generacions**, en Leo i la Ruth comparteixen fila. A la fila de sobre hi trobaràs els pares i, una més amunt, els avis que tenen en comú.

![La família Bellmere amb una fila etiquetada per generació](screenshots/bellmere-generations.ca.webp)

A **Distribució**, tria **Estàndard**, **Generacions**, **Diagrama de pedigrí** o **Arbre Wildwood** per a arbres sencers i branques, o tria **Ventall** després de seleccionar una persona per comparar les seves branques d’avantpassats en un [ventall de 360 graus](#compara-les-branques-en-mode-ventall). En totes les distribucions, **Avantpassats a baix** situa les generacions anteriors sota els descendents (o inverteix el ventall verticalment).

Fes servir **Capgira horitzontalment** per intercanviar els costats esquerre i dret de tot l’arbre sense invertir el text ni les fotos. Pots combinar aquesta opció amb **Avantpassats a baix**. Els diagrames SVG i PDF conserven l’orientació triada.

Activa **Branques diagonals** en qualsevol distribució per inclinar les línies entre generacions. **Diagrama de pedigrí** manté les barres horitzontals entre germans. Les línies es poden doblegar per esquivar un nom, una fitxa o una altra branca. Un arc semicircular assenyala cada encreuament i es fa més petit si hi ha poc espai. Quan una diagonal travessa una barra de germans, l’arc va a la diagonal.

A **Estàndard**, **Vista compacta** està activada i **Branques arrodonides** està desactivada per defecte. Per obtenir angles rectes, desactiva **Branques arrodonides** i **Branques diagonals**. Amb les diagonals activades, **Branques arrodonides** continua corbant les línies entre parelles. **Vista compacta** reparteix els textos llargs en diverses línies i manté els germans a la mateixa fila si hi ha espai. En arbres amples, apila branques senceres en columnes, amb les més curtes primer per acostar els germans.

**Diagrama de pedigrí** reserva espai a cada branca per als descendents. Les línies de fill únic són verticals i les barres horitzontals indiquen on se separen els germans. Els quadrats representen els homes, els cercles les dones i els rombes les persones d’un altre sexe o de sexe desconegut. En un fitxer de només noms, tots els símbols són rombes. Els noms van fora dels símbols. Els codis curts com ara `A1` i els interrogants hi caben a dins. Selecciona un símbol o prem la tecla de retorn al damunt per veure les dades familiars, les notes i les fotos disponibles. Els diagrames PDF i SVG conserven els símbols i les etiquetes.

El diagrama de pedigrí sol situar cada generació en una fila diferent. Activa **Alinea els extrems de les branques** per posar els darrers descendents de totes les branques d’un arbre a la mateixa fila. Això pot deixar de costat persones de generacions diferents.

La primera generació en què se separen les branques es manté a la mateixa altura si les línies continuen. Genealib reparteix l’espai addicional de manera uniforme entre les generacions restants de cada línia més curta i deixa espai per als noms i les connexions. Si les dècades de naixement permeten situar el fill entre el progenitor i l’extrem de la branca, serveixen per ajustar la separació. Només canvia el dibuix. Pots desactivar l’alineació per recuperar les files originals.

Amb la distribució **Arbre Wildwood** és més fàcil veure quins parents van viure a la mateixa època, encara que siguin de generacions diferents o de branques allunyades de la família. Wildwood agrupa les persones per dècada de naixement i mostra els vincles familiars amb branques corbes.

Dins de cada dècada, els qui van néixer més tard queden més lluny de l’arrel. Les dècades amb molta gent poden ocupar diverses files. Els germans nascuts en dècades diferents apareixen en files separades. Les parelles es mantenen juntes segons l’any de naixement de qui les connecta amb la branca. Si falten dates, Wildwood estima la posició a partir dels vincles familiars. Mantén l’opció **Vista compacta** activada per tenir fitxes més estretes.

Quan hi ha dates de naixement de famílies sense parentiu entre si, les distribucions Estàndard i Wildwood les col·loquen l’una al costat de l’altra i alineen les dècades de naixement a tot el diagrama. Si una dècada ocupa diverses files en una família, les altres segueixen els mateixos salts de fila. Els nuclis familiars amb el mateix any de naixement queden a la mateixa altura, encara que calgui eixamplar el diagrama. Les famílies sense cap data de naixement conserven l’ordre generacional propi. El diagrama de pedigrí sempre es basa en els vincles familiars per situar les generacions.

Les quatre distribucions admeten diversos matrimonis i branques que es tornen a unir. Cada parella té una línia pròpia. Quan els seus membres no poden quedar de costat, les línies addicionals passen per sota de la fila. Les branques que abasten diverses files passen entre els nuclis familiars intermedis.

Activa **Punts d’unió** per marcar on s’uneixen les branques. Els punts estan desactivats per defecte, excepte quan obres només la mitologia grega. Els diagrames PDF i SVG respecten aquesta opció.

Activa **Fons blanc** al costat de **Tipus de lletra** per veure l’arbre sobre un fons blanc llis, sense la quadrícula de punts. Es mantenen els colors de parentiu. L’opció s’aplica a les quatre distribucions i als diagrames SVG i PDF.

Ajusta **Amplada de l’arbre** entre el 60 % i el 500 % quan estigui disponible. A **Estàndard** i **Diagrama de pedigrí**, les branques independents se separen perquè cada fill quedi just sota la línia que uneix els seus pares. Si hi ha avantpassats comuns, algunes línies poden fer colzes. Al 100 %, Genealib tria la separació automàticament. A **Estàndard** amb **Vista compacta** activada, Genealib prova primer una distribució estreta. Si moltes branques haguessin de passar en paral·lel entre les files, dona més amplada a aquella part de l’arbre. Mou-lo cap a la dreta per separar les branques o cap a l’esquerra per acostar-les fins a deixar l’espai necessari per a les etiquetes i les connexions. Els diagrames SVG i PDF fan servir l’amplada, la distribució i l’orientació triades.

Genealib sol centrar cada branca de germans a mig camí entre els dos fills dels extrems. El diagrama de pedigrí dona prioritat a les bifurcacions més properes a les puntes de les branques. En generacions anteriors, la línia pot arribar a la barra de germans fora del centre per mantenir les generacions superiors en una columna recta. Si una fila es divideix o diverses famílies comparteixen una persona, pot caldre doblegar alguna branca per esquivar altres fitxes.

Al diagrama de pedigrí, el control mou columnes senceres sense canviar la mida dels símbols ni dels noms. Per obtenir un diagrama compacte, prova el 80 % amb **Branques diagonals** i **Alinea els extrems de les branques**. A la vista compacta i a Wildwood, moure el control cap a l’esquerra pot repartir les fitxes en més files. Wildwood conserva els grups per dècada de naixement.

### Dues mares, dos pares i concepció per donació

Fes servir un `HUSB` i un `WIFE` a `FAM` per a qualsevol parella. Genealib fa servir el `SEX` de cada persona per als termes de parentiu. Si hi ha dues mares o dos pares, tots dos progenitors apareixen a l’arbre encara que no hi hagi adopció. Les aportacions genètiques queden sense especificar fins que les registris.

En aquest fragment GEDCOM, la Bea i la Lea estan casades. Totes dues són mares d’en Sam. La línia mitocondrial d’en Sam porta a la Bea i la del cromosoma Y a en Jay. En Jay apareix per separat com a donant.

<details>
<summary><strong>Mostra el codi GEDCOM</strong></summary>

```gedcom
0 @A@ INDI
1 NAME Bea /Moss/
1 SEX F
1 FAMS @F@
0 @B@ INDI
1 NAME Lea /Vale/
1 SEX F
1 FAMS @F@
0 @D@ INDI
1 NAME Jay /Lake/
1 SEX M
0 @C@ INDI
1 NAME Sam /Vale/
1 SEX M
1 FAMC @F@
1 _GENEALIB_PARENT @A@
2 ROLE EGG
1 _GENEALIB_PARENT @B@
2 ROLE PARENT
1 _GENEALIB_PARENT @D@
2 ROLE SPERM_DONOR
0 @F@ FAM
1 HUSB @A@
1 WIFE @B@
1 MARR Y
1 CHIL @C@
```

</details>

Afegeix un `1 _GENEALIB_PARENT` per persona al registre del fill o filla. Si fas servir aquesta extensió, indica totes les aportacions genètiques conegudes per a aquest fill o filla. La resta de progenitors conserven el vincle familiar sense que se’ls atribueixi ADN compartit. Repeteix el procés per a cada germà segons correspongui.

Fes servir `EGG` o `SPERM` per a un progenitor genètic, `PARENT` per a un progenitor sense aportació genètica, `EGG_DONOR` o `SPERM_DONOR` per als donants i `SURROGATE` per a la persona gestant. Per a dos pares, per exemple, pots indicar `SPERM`, `PARENT`, `EGG_DONOR` i `SURROGATE` en quatre vincles diferents. Cada identificador ha de correspondre a una persona del fitxer. Omet les aportacions desconegudes. Altres programes poden ignorar les extensions de Genealib.

### Cercar un nom sense mostrar-lo

Afegeix `2 _GENEALIB_SEARCH_ONLY Y` sota un `NAME` per cercar la persona per aquest nom o les seves traduccions. El selector mostra el primer nom sense marcar. Les targetes, les biografies i les exportacions ometen el nom marcat.

<details>
<summary><strong>Mostra el codi GEDCOM</strong></summary>

```gedcom
1 NAME Lea /Vale/
1 NAME Lea /Lake/
2 _GENEALIB_SEARCH_ONLY Y
```

</details>

El nom continua sent llegible al GEDCOM i al codi font de l’HTML complet. Revisa per separat les notes, els peus de foto i altres textos lliures. L’etiqueta només s’aplica a aquest registre de nom.

### Com indicar una relació de parella o una filiació incerta

Per deixar un buit en un extrem de la línia de parella, edita el registre `FAM` d’aquella família al GEDCOM. Afegeix `2 _GENEALIB_GAP ?` just a sota de l’`1 HUSB` o l’`1 WIFE` de l’extrem que vulguis deixar obert. Fes servir `2 _GENEALIB_GAP Y` per deixar el buit sense cap marca. Omet l’etiqueta per obtenir una línia contínua. Aquests dos registres mostren una mateixa persona amb dues parelles diferents.

<details>
<summary><strong>Mostra el codi GEDCOM</strong></summary>

```gedcom
0 @F1@ FAM
1 HUSB @I1@
2 _GENEALIB_GAP ?
1 WIFE @I2@
1 CHIL @I3@
0 @F2@ FAM
1 HUSB @I4@
1 WIFE @I2@
2 _GENEALIB_GAP Y
1 CHIL @I5@
```

</details>

A la primera família, l’interrogant apareix al buit al costat de `@I1@`. A la segona, el buit al costat de `@I2@` queda en blanc. Els fills continuen connectats a la part visible de la línia. Una persona amb `1 NAME ?` conserva el seu símbol. Un interrogant sobre una línia no afegeix cap persona.

`_GENEALIB_GAP` és una extensió de visualització de Genealib. Altres aplicacions poden ignorar-la. Genealib distribueix tota la família i després escurça només l’extrem marcat, tant al visor com als diagrames exportats. L’etiqueta no afegeix cap matrimoni ni modifica la filiació registrada, els camins de parentiu o les estimacions d’ADN. Fes servir una `1 NOTE` de família per explicar el dubte a qui llegeixi el fitxer.

### Vistes i exportacions

Alterna entre dates, dates amb llocs i fitxes detallades. La cerca per paraula clau inclou notes, peus dels fitxers multimèdia, esdeveniments i citacions. **Mapa** representa les coordenades explícites `PLAC / MAP / LATI` i `LONG` i permet filtrar per esdeveniment, generació, segle i dècada. Els llocs sense coordenades continuen a la llista.

A **Tipus de lletra**, al costat d’**Amplada de l’arbre**, tria Arial, Georgia, Times New Roman o Verdana per a tot el diagrama. Al visor i a les exportacions SVG, l’opció **Per defecte** fa servir Georgia per als noms i Inter per a les altres etiquetes. Genealib ajusta l’amplada de les fitxes i els salts de línia. Si el dispositiu no té el tipus de lletra triat, el visor i l’SVG en fan servir un d’alternatiu.

El text de l’SVG continua sent editable. Pots cercar i seleccionar text al PDF amb qualsevol tipus de lletra. Si en tries un de personalitzat, Genealib combina la imatge d’alta resolució de cada etiqueta amb una capa de text que permet fer cerques. El tipus de lletra també s’aplica a **Arbre per famílies (una pàgina)**. Les opcions **Una pàgina per família** i **Llibre de biografies** mantenen la tipografia pròpia.

En exportar a PDF, SVG o PNG, **Vista actual** inclou per defecte els retrats i els escuts visibles a les fitxes. Tria **Només arbre** per ometre les imatges, **Arbre amb retrats** per desar només els retrats o **Retrats i biografies** per incloure els retrats, els escuts i les biografies.

Obre **Desa com a** i tria **PDF**, **SVG**, **PNG (350 ppp)** o **HTML**. A la vista **Detallada**, amb **Vista actual** o **Només arbre**, pots marcar **Afegeix biografies** abans de triar **PDF**, **SVG** o **PNG** per incloure les fitxes biogràfiques i les notes sota l’arbre. La casella està desmarcada d’entrada i no afecta **Imprimeix en PDF**. La llegenda de parentiu s’alinea amb la fitxa de més a l’esquerra tant a la pantalla com en els tres formats. Per defecte, apareix damunt de l’arbre i, si actives **Avantpassats a baix**, a sota. Revisa la selecció, el nom del fitxer i el contingut abans de compartir-lo.

### Crea un gràfic

Tria **Crea un gràfic** per exportar una branca o comparació en PNG (350 ppp), SVG o PDF. A **Generacions**, activa **Mostra les parelles** per seguir els dos cognoms. També pots afegir un tercer descendent, comptar els camins per família o simplificar les branques llargues. Amb **Presenta proves documentals** pots mostrar imatges dels documents amb les teves explicacions i les fonts. Prem una fitxa per canviar el nom o la miniatura. Amb **Amaga els noms i les imatges** pots protegir la teva identitat i la dels teus avantpassats fins als besavis.

<table>
<tr>
<td width="50%"><img src="screenshots/graphic-generations.ca.webp" alt="Dos cosins amb els pares i les mares" width="100%"><br><img src="screenshots/graphic-records.ca.webp" alt="La Carta Magna i el gran segell de Joan amb les fonts" width="100%"></td>
<td width="50%"><img src="screenshots/graphic-paths.ca.webp" alt="Dos camins de Sargent Shriver fins a Andrew Shriver" width="100%"></td>
</tr>
</table>

A la visita guiada dels Kennedy, ves al pas **Crea un gràfic** per provar el primer exemple. **Desa l’esborrany** guarda la configuració en un fitxer JSON privat. Obre el mateix arbre amb les imatges i en el mateix idioma i tria **Obre l’esborrany**. També pots crear el gràfic des de la [CLI](cli.md#graphic) o amb [Python](api.md#export-graphic) si tens Chrome o Chromium.

```sh
genealib graphic examples/kennedy/kennedy.ged --compare "Robert F. Kennedy Jr." "Maria Shriver" --partners --language ca -o cousins.png
```

```python
import genealib

genealib.export_graphic(
    "examples/kennedy/kennedy.ged", "cousins.png",
    compare=("Robert F. Kennedy Jr.", "Maria Shriver"), partners=True, language="ca",
)
```

### Explora el mapa sense connexió

Obre **Mapa** per veure els esdeveniments familiars en un mapamundi. Tria **Mostra totes les marques** per enquadrar tots els esdeveniments amb coordenades o selecciona un lloc de la llista per acostar-t’hi. Arrossega el mapa per desplaçar-te. Fes servir la roda del ratolí, el gest de pinça amb dos dits, el doble clic o els botons de zoom per veure rius, llacs, regions, ciutats i pobles més petits. Quan hi ha poc espai, les marques familiars i les seves etiquetes tenen prioritat.

Les fronteres reflecteixen la geografia actual, fins i tot quan filtres per una data històrica. La cobertura regional varia segons el país. A Espanya, el mapa mostra els límits provincials i els noms de les poblacions, sense límits comarcals ni municipals. El mapa mostra els noms en l’idioma triat quan n’hi ha. Les etiquetes del mapa de fons no s’utilitzen mai per assignar coordenades als esdeveniments familiars.

La pàgina autònoma conté el mapa comprimit i el descomprimeix el primer cop que obres **Mapa**. Els navegadors que no poden descomprimir gzip mostren un contorn costaner bàsic amb les mateixes marques familiars. Cap servidor de mapes ni servei de cerca de llocs rep les teves dades.

### Situa al mapa els llocs sense coordenades

A **Mapa**, tria **Afegeix coordenades** si queden llocs per localitzar. Genealib funciona sense connexió i mai no envia el teu arbre a cap servei d’IA.

1. Si cal, filtra el mapa. Mantén seleccionada l’opció **Només llocs (JSON)** i revisa la llista. Desmarca les adreces privades i qualsevol text sensible desat als noms de lloc. Genealib recorda aquestes exclusions fins que tanques l’arbre. **Exporta els llocs sense coordenades** desa una sola vegada cada nom de lloc marcat, tal com figura al fitxer i amb les coordenades en blanc. Omet els camps independents de noms, dates, adreces, notes i vincles familiars.
2. Emplena el JSON a mà o prem **Copia les instruccions per a la IA** i envia les instruccions i el JSON revisat a un assistent com ChatGPT. Conserva els noms dels llocs exactament com estan escrits. Fes servir graus decimals amb signe, negatius per al sud o l’oest. Si la ubicació és incerta, deixa tots dos valors a `null`.
3. Tria **Importa coordenades** i contrasta la latitud i la longitud proposades amb les fonts. Desmarca les coincidències dubtoses, sobretot si diverses poblacions comparteixen nom. **Aplica les coordenades** completa els valors que falten a totes les coincidències exactes de l’arbre, inclosos els esdeveniments que queden fora dels filtres actuals. Genealib omet les entrades contradictòries i conserva les coordenades existents.

Les marques importades es mantenen fins que tanques l’arbre o les esborres. Desa el JSON emplenat per tornar-lo a importar. El GEDCOM original queda intacte.

Per obtenir un altre GEDCOM amb les coordenades incorporades, **Arbre complet (GEDCOM)** ofereix unes instruccions diferents per fer servir amb el teu fitxer. Abans de compartir-lo, revisa tot el fitxer per si conté informació privada. Comprova la còpia que rebis i obre-la com un arbre nou.

<!-- branch-reading -->
### Com llegir una branca gran

A la [família Kennedy](https://genealib.com/ca/?demo=kennedy), tria **John F. Kennedy**, prem **Avantpassats** i selecciona **Generacions** a Distribució. Cada generació ocupa una fila. Pots desmarcar **Indica les generacions** per amagar les etiquetes del marge.

Clica John Francis Fitzgerald per ressaltar un dels camins més curts fins a en JFK. Clica el fons per treure el ressaltat. **Plega la branca** amaga els parents que només hi connecten per aquella targeta. Clica el recompte amb el signe **+** per tornar-los a veure. Si un avantpassat també hi connecta per una altra branca, continua visible. Per veure tots els camins, compara les dues persones.

A **Lectura i espaiat** pots eixamplar les targetes, separar-les en horitzontal i en vertical, engrandir la lletra i limitar les fotos. Activa **Adapta el detall al zoom** i allunya la vista fins que només vegis els noms. Apropa-la per recuperar les dates, els retrats i el detall triat. Arrossega el **Minimapa** per desplaçar-te. Desmarca **Ressalta el camí fins a la persona de referència** per ressaltar només els parents immediats.

A **Imprimeix en PDF → Arbre per branques (diverses pàgines)**, comença per la línia directa i la família propera. Els enllaços i l’índex et porten a les altres branques. En A3 hi caben grups més grans que en A4. En un HTML complet pots desplegar les branques plegades. Si vols excloure’n els registres, exporta només la selecció.

<!-- /branch-reading -->

### Imprimeix en A4 o A3

A la [família Kennedy](https://genealib.com/ca/?demo=kennedy), selecciona **John F. Kennedy** i tria **Avantpassats**. Posa **4** a **Generacions**. A **Imprimeix en PDF**, tria **Arbre per famílies (una pàgina)**, selecciona **A4** i inclou els anys de naixement i defunció. La previsualització mostra les 27 persones en un sol full. [Veure la captura](screenshots/kennedy-print.ca.webp).

Quan obres **Imprimeix en PDF**, l’opció seleccionada és **Diagrama actual**. En les quatre distribucions, el diagrama actual cap en un sol full.

- **Diagrama actual** ajusta tot el dibuix i la llegenda a un full. Genealib tria automàticament l’orientació vertical o horitzontal. Si la lletra queda petita, prova **Arbre per famílies**, el format A3 o una branca més petita.
- **Arbre per famílies** agrupa pares, parelles i fills en blocs numerats. Cada bloc queda dins d’una sola columna. La fletxa al costat d’un nom indica el número d’una altra família on figura aquella persona. La previsualització mostra la pàgina i la mida dels noms. Pots afegir els anys de naixement i defunció si es coneixen.

Les opcions **Una pàgina per família** i **Llibre de biografies** generen documents de consulta independents. El llibre inclou un índex alfabètic.

### Cerca un parentiu

Tria una persona i prem **Mostra la branca**. Cada fitxa indica el parentiu amb la persona de referència de la branca. A **Compara dues persones**, la referència és la primera persona. L’abast per defecte és **Tots els camins fins als avantpassats comuns**. Tria **Avantpassats comuns més propers** per obtenir una vista més breu. **Cerca per paraula clau** també cerca als termes de parentiu, fins i tot per a persones que no surten a la vista actual. A l’exemple fictici, tria Leo Bellmere com a referència, prem **Mostra la branca** i prova de cercar `cosina germana per part de pare`.

**Per un avantpassat comú** enumera les persones en qui conflueixen per primer cop dues línies de descendència. Cada camí s’atura en aquell punt, de manera que les generacions anteriors només apareixen si hi arriba un altre parell de camins de manera independent. En triar un nom, el diagrama i els termes de parentiu es limiten a aquella branca. Les xifres al costat de les dues persones compten els camins diferents fins a l’avantpassat triat, encara que diversos camins corresponguin al mateix terme de parentiu. Mostrar les parelles hi afegeix context sense alterar els recomptes.

Quan no consta cap avantpassat comú, **Tots els camins fins als avantpassats comuns** mostra tots els camins de longitud mínima a través dels vincles familiars registrats, incloses les parelles. **Avantpassats comuns més propers** tria un sol camí mínim. Desactiva **Mostra les parelles** per amagar les parelles addicionals i mantenir totes les persones dels camins seleccionats. Compara Enric VIII i Charles Brandon a l’arbre britànic. Brandon es va casar amb Maria Tudor, germana d’Enric. Els dos camins passen pels pares dels germans, un per Enric VII i l’altre per Elisabet de York.

Per veure un exemple més llarg, compara Pelai d’Astúries i Felip VI d’Espanya a l’arbre espanyol. Ermessenda, filla de Pelai, es va casar amb Alfons I d’Astúries. Així es va unir la seva família amb els descendents de Pere de Cantàbria.

La comparació mostra totes les relacions damunt de l’arbre. Si hi consta una relació de parella, apareix primer, encara que es tracti d’un matrimoni anterior o d’un prometatge. Tot seguit es mostren els parentius, començant pel més proper. Prem **Només el més proper** per escurçar la llista i **Tots els parentius** per tornar-la a desplegar. Per exemple, compara Ferran VII d’Espanya amb Maria Lluïsa de Borbó a l’arbre espanyol. Era la seva tia paterna i també cosina germana de la seva mare. La cerca per paraula clau troba tots dos parentius.

Cada fitxa mostra la primera relació en una línia. Un **+1** indica que n’hi ha una altra. Selecciona el número per veure la llista completa d’aquella persona o activa **Tots els parentius a les targetes** per veure tots els parentius de l’arbre. Si un terme es repeteix, la fitxa també mostra els camins que permeten distingir-los. Els diagrames impresos i les exportacions SVG i PDF respecten l’opció triada.

- **Avantpassats i cosins.** Matern i patern indiquen la banda de la família de la persona de referència quan la filiació registrada permet determinar-la. Els termes de cosinatge tenen en compte el grau i la diferència de generacions. Dues parelles diferents d’avantpassats comuns a distàncies equivalents poden donar lloc a un parentiu de cosins per partida doble. **Tots els camins fins als avantpassats comuns** mostra tots dos camins.
- **Parents llunyans.** Si puges per l’arbre, trobaràs `àvia`, `besàvia` i `rebesàvia`. Si baixes, trobaràs `neta`, `besneta` i `rebesneta`. A partir d’aquí, Genealib numera les generacions i mostra `ascendent de 5a generació`, `descendent de 5a generació` i així successivament.
- **Parelles i família política.** Els registres de matrimoni, compromís, divorci i anul·lació precisen el terme que descriu la parella. Per identificar una persona com a vídua o el seu cònjuge com a difunt, cal que constin el matrimoni i les dates de defunció que indiquen qui va sobreviure a qui. Els termes de parentiu per afinitat segueixen els vincles de parella, incloses les exparelles registrades.
- **Famílies reconstituïdes i acolliments.** Una relació amb un padrastre o una madrastra pot constar explícitament o deduir-se si es coneixen tots dos progenitors i un es va casar amb una altra persona després del naixement del fill i en vida d’aquest. El visor segueix com a màxim un vincle de família reconstituïda o d’acolliment per cada banda del parentiu.
- **Adopcions.** Fes servir `FAMC` amb `PEDI ADOPTED` o vincula l’esdeveniment individual `ADOP` a una família mitjançant `FAMC`. Un `ADOP HUSB` o `ADOP WIFE` niat identifica un únic adoptant. La filiació de la parella ha de constar per separat. El visor conserva les adopcions successives, mostra les dates i els llocs registrats als detalls i ressegueix els vincles adoptius al llarg de les generacions.
- **Altres relacions.** Les associacions registrades permeten identificar bessons i altres germans de part múltiple, padrins, padrines, tutors i persones sota tutela. Coincidir en la data de naixement no és suficient. Els vincles socials i d’acolliment no afegeixen ADN compartit ni avantpassats biològics.

Si no s’especifica el sexe, s’utilitzen termes neutres. Si no hi ha cap terme per a una connexió registrada, el visor mostra el camí i omet l’etiqueta de parentiu.

## Privadesa

Tant genealib.com com el visor que has baixat processen els fitxers localment al navegador. Per defecte es mostra tot l’arbre, incloses les persones vives i els registres restringits. Per limitar la vista, marca **Mostra només els noms de les persones difuntes** abans d’obrir el fitxer.

El filtre conserva els noms principals i les traduccions de les persones identificades pel nom si la defunció consta explícitament o amb data a tots els registres coincidents. Omet les declaracions de defunció contradictòries, les persones i famílies restringides, els vincles de filiació en disputa, els noms alternatius, els sobrenoms registrats per separat, les dates, les notes, els fitxers multimèdia i les citacions. Els vincles familiars que compleixen els requisits continuen visibles sense indicacions d’adopció, esdeveniments ni avisos de conflicte. Els noms i les connexions encara poden permetre identificar familiars. Revisa cada exportació abans de compartir-la.

Per conservar l’estructura familiar, tria **Conserva l’arbre i substitueix els noms de les persones vives per etiquetes numerades** abans d’obrir els fitxers. Si la defunció no consta a tots els registres coincidents, la persona apareix com a **Privat 1**, **Privat 2**, etc. S’ometen les persones i famílies restringides. El visor i les exportacions només inclouen noms i vincles familiars. Tots dos modes de privadesa ometen la revisió manual de coincidències i els fitxers multimèdia. Els vincles poden permetre identificar les persones.

Per generar aquesta vista sense connexió, fes servir `python3 scripts/build_viewer.py --input family.ged --anonymize`. El fitxer `local/anonymized.html` omet els noms originals de les persones anonimitzades.

Sempre que puguis, desa els fitxers personals fora de la còpia del repositori. Git ignora les compilacions locals, els fitxers GEDCOM importats i els formats multimèdia habituals. Els exemples públics, les carpetes de retrats i documents i la pàgina distribuïble són excepcions que Git sí que registra. No hi desis mai dades personals. Una regla d’exclusió de Git no protegeix un fitxer que ja forma part de l’historial.

## CLI i API de Python

### Com configurar la CLI i la biblioteca de Python

**El navegador, la CLI i l’API de Python ofereixen les mateixes funcions de disseny de l’arbre, cerca, comparació, seguiment de llinatges, mapes i exportació.**

Pots consultar el [manual de la CLI i de Python](https://genealib.com/docs/), provar l’[exemple pas a pas dels Kennedy](https://genealib.com/docs/quickstart.html) o passar al teu assistent la [guia per a agents d’IA](https://genealib.com/docs/agents.html). Tots tres recursos són en anglès.

**Python i CLI.** En un entorn virtual amb Python 3.9 o posterior, instal·la la biblioteca i l’ordre `genealib` des de [PyPI](https://pypi.org/project/genealib/).

```sh
pip install genealib
```

**Només la CLI.** Per executar `genealib` des de qualsevol carpeta, pots instal·lar la CLI per separat amb [uv](https://docs.astral.sh/uv/getting-started/installation/).

```sh
uv tool install genealib
```

**Prova-ho amb el teu arbre.** Substitueix `family.ged` pel camí del teu fitxer GEDCOM. La primera ordre mostra les ordres disponibles. La segona desa un arbre interactiu que pots obrir sense connexió.

```sh
genealib --help
genealib tree family.ged -o tree.html --language ca
```

Obre `tree.html` al navegador. El fitxer pot contenir l’arbre sencer, així que [revisa què inclou](https://genealib.com/docs/user_guide/sharing.html) abans de compartir-lo.

Consulta la [guia d’instal·lació](https://genealib.com/docs/installation.html) per instal·lar Genealib des del codi font o la [referència de la CLI](https://genealib.com/docs/cli.html) per veure més ordres. Executa els exemples següents des de l’arrel del repositori perquè funcionin els camins als arbres d’exemple.

### [Mapa de la monarquia espanyola](#mapa-de-la-monarquia-espanyola)

L’exportació de mapes funciona sense connexió, sense navegador i sense Node.js. La geografia detallada està activada per defecte. En aquests exemples es desactiva per reproduir la imatge.

#### Línia d’ordres (CLI)

```sh
genealib map examples/royals/spain.ged -o spain.svg --title "Monarquia espanyola" --language ca --century 18 --no-detailed
genealib map examples/royals/spain.ged -o spain.pdf --title "Monarquia espanyola" --language ca --century 18 --no-detailed
```

#### API de Python

```python
import genealib

tree = "examples/royals/spain.ged"
genealib.export_map(tree, "spain.svg", title="Monarquia espanyola", language="ca", century=18, detailed=False)
genealib.export_map(tree, "spain.pdf", title="Monarquia espanyola", language="ca", century=18, detailed=False)
```

Per representar una altra família, canvia el camí al GEDCOM i el títol. Omet el segle per incloure totes les dates. Per mostrar només els naixements, fes servir `--event BIRT` o `event="BIRT"`. Tots dos mètodes llegeixen el fitxer complet, incloses les persones vives, i només mostren llocs amb nom i coordenades vàlides. Revisa les ubicacions abans de compartir el mapa.

#### Reutilitzar una zona del mapa

Ajusta el zoom o desplaça el mapa i prem **Copia els límits del mapa**. Els quatre nombres descriuen les cantonades sud-oest i nord-est, cadascuna en ordre de latitud i longitud. Enganxa’ls a **Opcions del mapa i exportació** i prem **Aplica els límits** o fes-los servir com a l’exemple. Aquesta zona conté 38 esdeveniments en 16 llocs. Omet els límits per veure totes les marques.

```sh
genealib map examples/royals/spain.ged -o iberia.svg --language ca --century 18 --bounds 35 -10 44 5
genealib map examples/royals/spain.ged -o iberia.html --language ca --century 18 --bounds 35 -10 44 5
```

```python
genealib.export_map(tree, "iberia.svg", language="ca", century=18, bounds=((35, -10), (44, 5)))
genealib.export_map(tree, "iberia.html", language="ca", century=18, bounds="35 -10 44 5")
```

| Filtre | CLI | Python |
| --- | --- | --- |
| Dècada | `--decade 1780` | `decade=1780` |
| Naixements | `--event BIRT` | `event="BIRT"` |
| Lloc | `--place Madrid` | `place="Madrid"` |
| Una persona | `--person "Felip VI d’Espanya"` | `person="Felip VI d’Espanya"` |
| Progenitors | `--reference "Felip VI d’Espanya" --generation -1` | `reference="Felip VI d’Espanya", generation=-1` |
| Cerca | `--search Madrid` | `search="Madrid"` |
| Idioma i capes addicionals | `--language ca --detailed` | `language="ca", detailed=True` |

Fes servir `unknown` per a un segle desconegut i `other` per als familiars fora de la línia directa. Les generacions negatives pugen per l’arbre, les positives baixen i 0 selecciona la persona de referència. Repeteix `--person` o passa una llista. Les opcions de branca i comparació de més avall també funcionen al mapa, com **Arbre actual** al visor.

```sh
genealib map family.ged --data events.json --export-missing locations.json
genealib map family.ged --coordinates locations.json -o family.pdf
```

```python
report = genealib.map_data("family.ged")
places = report["missing"]
genealib.export_map("family.ged", "family.pdf", coordinates="locations.json")
```

L’informe JSON inclou noms, dates, marques, recomptes per dècada i possibles coincidències. Pot incloure persones vives. Per compartir només els llocs sense coordenades, fes servir el fitxer d’ubicacions. Revisa els noms dels llocs i exclou les dades sensibles amb `--exclude-place` o `exclude=[...]`. Emplena `latitude` i `longitude` i passa el JSON revisat amb `--coordinates` o `coordinates=`. El GEDCOM queda intacte.

### Cercar, comparar i exportar arbres

Tria un o més GEDCOM en l’ordre desitjat. La validació fa servir Node.js 18 o posterior. El paquet de Python permet consultar registres i crear pàgines interactives sense connexió. Per exportar arbres en PDF i SVG es fa servir Chrome o Chromium instal·lat a l’ordinador, sense obrir cap finestra, per mesurar el text igual que al visor. Si cal, indica el camí de l’executable a `GENEALIB_CHROME`.

```sh
genealib validate examples/royals/spain.ged
genealib view examples/royals/spain.ged --language ca
genealib tree examples/kennedy/kennedy.ged --find JFK --data results.json
genealib tree examples/royals/britain.ged --language ca --search "Carta Magna"
genealib tree examples/royals/spain.ged --language ca --focus "Felip VI d’Espanya" --scope ancestors --generations 3 --selection-only -o branch.html
genealib tree examples/kennedy/kennedy.ged --focus "John F. Kennedy" --language ca --layout pedigree --diagonal --align-tips --width 65 -o pedigree.pdf
genealib tree examples/kennedy/kennedy.ged --focus "Bobby Shriver" --scope chrY-chrMT --view basic --no-compact --diagonal -o lines.svg
genealib tree examples/royals/britain.ged examples/royals/spain.ged --language ca --compare "Felip VI d’Espanya" "Carles III del Regne Unit" --through "Victòria del Regne Unit" --no-partners -o paths.pdf
```

```python
import genealib

kennedy = "examples/kennedy/kennedy.ged"
royals = ["examples/royals/britain.ged", "examples/royals/spain.ged"]
counts = genealib.validate(royals)
genealib.view(kennedy, "kennedy.html", open_browser=False)
results = genealib.tree_data(kennedy, find="JFK")
genealib.export_tree(royals[1], "branch.html", focus="Felip VI d’Espanya", language="ca",
                     scope="ancestors", generations=3, selection_only=True)
matches = genealib.tree_data(royals[0], language="ca", search="Carta Magna")
genealib.export_tree(kennedy, "pedigree.pdf", focus="John F. Kennedy", language="ca", layout="pedigree",
                     diagonal=True, align_tips=True, width=65)
genealib.export_tree(kennedy, "lines.svg", focus="Bobby Shriver", scope="chrY-chrMT",
                     view="basic", compact=False, diagonal=True)
genealib.export_tree(royals, "paths.pdf", compare=("Felip VI d’Espanya", "Carles III del Regne Unit"),
                     through="Victòria del Regne Unit", language="ca", partners=False)
```

Les cerques per paraula clau abasten tot l’arbre en el mode de privacitat triat. El camp `in_view` indica si la persona apareix al diagrama. Per cercar només al diagrama, marca **Només a la vista actual**, fes servir `--search-scope visible` o indica `search_scope="visible"`.

Selecciona una persona i tria **Avantpassats** o **Descendents**. Totes dues vistes comencen amb tres generacions i sense parelles. Mou el control **Generacions** per ajustar-ne el nombre o veure-les totes. Per seguir una sola branca, tria algú a l’extrem i prem **Amplia des d’aquí**. En moure el control es reinicien les ampliacions individuals. Fes servir `--expand "Nom"` o `expand=["Nom"]` per fer el mateix des del codi. Aquests filtres també funcionen als mapes.

**Desa com a → HTML** crea un arbre interactiu sense connexió que només inclou les persones del diagrama. Fins i tot quan es mostra tot l’arbre es manté aquest límit. Abans de compartir-lo, revisa si a les notes, les fonts o les fotos hi apareixen altres persones. A la CLI o a Python, fes servir `--selection-only` o `selection_only=True`. Les exportacions HTML habituals d’arbres i mapes conserven tot l’arbre en el mode de privacitat triat. Fes servir `--filtered` per incloure només els noms de persones mortes o `--anonymize` per substituir les persones vives per identificadors numerats. Revisa els informes JSON abans de compartir-los.

Prem [**Copia el codi**](https://genealib.com/docs/user_guide/trees.html#reproduce-a-viewer-setup) a l’arbre, al mapa o al tauler d’impressió per revisar la configuració i triar **Copia l’ordre de la CLI** o **Copia el codi Python**. Executa els exemples des de l’arrel del repositori. Amb fitxers propis, comprova els camins relatius i conserva l’ordre dels fitxers. Si has importat coordenades, desa també el fitxer `coordinates.json`.

Consulta `genealib tree --help` i `genealib map --help` per veure [totes les opcions](https://genealib.com/docs/options.html). En Python els guionets es converteixen en guions baixos, per exemple `white_background=True` o `partners=False`. Revisa els noms i les proves de les coincidències a `suggestions`. Accepta una parella de registres amb `--match 1:I1 2:I8` o `matches=[("1:I1", "2:I8")]`. Els números indiquen l’ordre dels fitxers. Fes servir `--match-all` o `matches="all"` per acceptar els suggeriments compatibles de cop. L’opció per defecte, `--match-none` o `matches="none"`, només conserva les coincidències automàtiques per identificador.

## Com aportar contingut als exemples

Per a les aportacions externes al projecte, fes servir només material de domini públic o CC0. Per exemple, els arbres de Chronoplex són a internet, però aquí no els fem servir per les condicions d’ús i les restriccions dels drets d’autor. La [llista de fonts](../examples/SOURCES.md) distingeix el material reutilitzable de les referències històriques. Desa els originals fora del repositori i optimitza els retrats com a miniatures WebP petites abans d’afegir-los a Git.

## Generació i proves

La pàgina inclosa al repositori està a punt per fer servir. Per tornar-la a generar a partir dels fitxers de `scripts/`, executa l’ordre següent amb Python 3.9 o posterior.

```sh
python3 scripts/build_viewer.py
```

Per defecte, el procés comprova els valors SHA-256 dels sis fitxers GEDCOM i del conjunt ordenat d’imatges i miniatures referenciades a cada carpeta d’exemples. També comprova que cada imatge històrica tingui un crèdit corresponent de Wikimedia Commons que indiqui domini públic o CC0. Cada imatge diferent s’incrusta una sola vegada. El procés per defecte no cerca mai cap arbre personal. El validador i les proves requereixen Node.js 18 o posterior. Instal·la el paquet de Python per provar la CLI i l’API. Defineix `GENEALIB_TEST_RENDER=1` per incloure les exportacions d’arbres amb Chrome o Chromium.

```sh
python3 scripts/validate.py examples/demo.ged
python3 scripts/validate.py examples/royals/britain.ged
python3 scripts/validate.py examples/royals/spain.ged
python3 scripts/validate.py examples/royals/romanov.ged
python3 scripts/validate.py examples/kennedy/kennedy.ged
python3 scripts/validate.py examples/mythology/mythology.ged
python3 scripts/validate.py examples/royals/britain.ged examples/royals/spain.ged examples/royals/romanov.ged
python3 scripts/validate.py examples/royals/britain.ged examples/royals/spain.ged examples/royals/romanov.ged examples/kennedy/kennedy.ged
python3 scripts/validate.py examples/royals/britain.ged examples/royals/spain.ged examples/royals/romanov.ged examples/kennedy/kennedy.ged examples/mythology/mythology.ged
node --test tests/*.test.js
python3 -m unittest discover -s tests
```

El validador comprova l’estructura del fitxer, els identificadors, els punters i els vincles familiars recíprocs. El visor també admet registres de família sense vincles recíprocs a les fitxes individuals. L’importador llegeix un subconjunt de GEDCOM per mostrar les dades. Conserva el fitxer original com a referència definitiva.

Per crear una pàgina que s’obri directament amb un arbre o més, indica tots els fitxers d’entrada junts després de `--input`. Aquests exemples generen `local/index.html` i `local/filtered.html`, respectivament.

```sh
python3 scripts/build_viewer.py --input family.ged
python3 scripts/build_viewer.py --input family.ged relatives.ged --filtered
```

Totes dues pàgines contenen dades i es desen per separat de la pàgina distribuïble `index.html`. Només inclouen els registres importats. Obre la carpeta al navegador per incloure-hi els fitxers multimèdia vinculats.

### Actualitza el mapa sense connexió

El procés habitual fa servir els tres fitxers comprimits de `scripts/vendor/`. Per actualitzar-los, aplega en una carpeta a part els fitxers shapefile de Natural Earth a escala 1:10m i els extractes de GeoNames indicats a [map.LICENSE](../scripts/vendor/map.LICENSE). Desa els ZIP de cada país a la subcarpeta `alternatenames/`. Executa les ordres següents amb aquesta carpeta com a entrada.

```sh
python3 scripts/pack_map.py /path/to/map-sources
python3 scripts/build_viewer.py
```

L’eina d’empaquetatge només fa servir la biblioteca estàndard de Python. Quan actualitzis les dades d’origen, actualitza també les versions i els valors hash de les fonts a l’avís i comprova el nombre d’etiquetes a les [proves del mapa](../tests/map_atlas.test.js).

## Llicència i recursos inclosos

Genealib fa servir la [Llicència pública general Affero de GNU v3](../LICENSE). Obre **Llicència de Genealib (AGPLv3)** a la pantalla de benvinguda per llegir-ne el text complet sense connexió. Cada pàgina autònoma també incorpora els [avisos de tercers](../scripts/vendor). Quan distribueixis el visor, proporciona el codi font corresponent d’acord amb l’AGPL. El programari, els tipus de lletra i les dades cartogràfiques tenen llicències pròpies, independents de la política de domini públic i CC0 per als materials dels exemples.

- jsPDF 4.2.1 i svg2pdf.js 2.8.1 generen els PDF. Les versions incloses ometen les referències als mapes de codi font i el connector de metadades d’idioma de jsPDF que no es fa servir.
- El visor i el manual fan servir [Inter](../scripts/vendor/inter/Inter.LICENSE) amb la llicència SIL Open Font License 1.1.
- DejaVu Sans i Serif del paquet dejavu-fonts-ttf 2.37.3 proporcionen els tipus de lletra dels PDF.
- Les capes [físiques](https://www.naturalearthdata.com/downloads/10m-physical-vectors/) i [culturals](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) de Natural Earth a escala 1:10m proporcionen terres emergides, llacs, rius, fronteres, regions i una selecció d’etiquetes. La versió bàsica utilitza [terres emergides a escala 1:110m](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/). Totes dues escales són de [domini públic](https://www.naturalearthdata.com/about/terms-of-use/).
- Els noms de poblacions s’adapten de [GeoNames](https://www.geonames.org/) amb llicència [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Genealib selecciona camps de [cities500 i noms alternatius](https://download.geonames.org/export/dump/), arrodoneix les coordenades del mapa a mil·lèsimes de grau, agrupa les etiquetes per nivell de zoom i comprimeix les dades. Les coordenades familiars conserven la precisió original.
