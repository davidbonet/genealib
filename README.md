[English](README.md) | [Español](docs/README.es.md) | [Català](docs/README.ca.md) | [Русский](docs/README.ru.md) | [Ελληνικά](docs/README.el.md) | [Don’t see your language?](#language)

# Genealib

**[Open genealib.com](https://genealib.com/en/)** | **[Documentation](https://genealib.com/docs/)**

**Your family tree stays private on your device.** Everything runs in your browser, with nothing to download or install. Genealib never uploads your files or keeps a copy.

With Genealib you can [search your tree by surname or keyword](#search-the-whole-tree-for-a-surname-or-keyword), [trace paternal and maternal lines](#trace-the-y-chromosome-and-mitochondrial-dna), [map family events](#map-the-spanish-monarchy) and save your tree as a PDF, SVG or PNG. You don’t need an account, any coding experience or a family tree of your own. Use the globe at the top right to change the language.

**Python and command line** · `pip install genealib` · [CLI setup and examples](#install-the-cli-and-python-library)

**Start with an example.** Click **See how it works** for a guided tour of the Kennedy family tree. Try the controls at each step or click **Next** to see another example. On the last step, click **Back to home**.

**Have your own tree?** On the home page, click **Choose files**, select your [GEDCOM file](https://articles.familysearch.org/hc/en-us/articles/41700508794139-What-is-a-GEDCOM-file) (for example, `family.ged`) and click **Open**.

<details>
<summary><strong>How do I download my family tree?</strong></summary>

<a name="download-gedcom"></a>Export a copy of your tree as a **GEDCOM** file (`.ged`). Your original tree stays where it is. Click the name of your website or program below for its full instructions.

| Website or program | How to save a GEDCOM file |
| --- | --- |
| [Ancestry](https://help.ancestry.com/hc/en-us/articles/53933352542867-Uploading-and-Downloading-Trees) | Only the tree owner can export it. Open the tree and click the three dots on the left. Choose **Tree Settings → Export tree → Export**. When the file is ready, click **Download your GEDCOM file**. |
| [MyHeritage](https://www.myheritage.com/help/en/articles/12851866-how-do-i-download-export-a-gedcom-file-of-my-family-tree-from-my-family-site) | On your family site, go to **Family tree → Manage Trees**. Click **Export to GEDCOM** next to your tree, then **Begin the export**. Check your email for the download link. If you created the tree in [Family Tree Builder](https://www.myheritage.com/help/en/articles/12851975-how-do-i-export-a-gedcom-file-from-the-family-tree-builder), use **File → Export GEDCOM** in that program. |
| [FamilySearch](https://articles.familysearch.org/hc/en-us/articles/41603549884187-How-do-I-create-a-GEDCOM-file) | Family Tree has no direct GEDCOM download. One option is to [create a new file in RootsMagic](https://help.rootsmagic.com/RM12/creating-a-new-database.html), choose **Download from an online tree → FamilySearch** and sign in. After the import, choose [**Export Data → GEDCOM File**](https://help.rootsmagic.com/RM12/exporting-data.html). |
| [Geneanet](https://en.geneanet.org/help/how-to-export-your-geneanet-family-tree) | Go to **Family Tree → Import/Export a GEDCOM File → Export → Export Family Tree**. Choose your current tree, select **GEDCOM** with **UTF-8** encoding and click **Download**. |
| [Findmypast](https://www.findmypast.co.uk/help/articles/206598369) | Open **My Family Tree → View all trees**. Click the **Export tree** icon to the right of your tree. If **Download tree** appears, click it. |
| [Gramps](https://gramps-project.org/wiki/index.php/Gramps_6.0_Wiki_Manual_-_Manage_Family_Trees#Exporting_data) | Open your tree and choose **Family Trees → Export**. In the assistant, select **GEDCOM**, review the privacy filters, choose a filename and folder, then click **Apply**. |

If you downloaded a ZIP file, unzip it first. On [genealib.com](https://genealib.com/en/), click **Choose files** and select the `.ged` file. Genealib reads it locally in your browser.

**Where are my photos?** A GEDCOM can link to photos and documents. Save them separately if you want to keep them. Genealib doesn’t download them from the web.

</details>

<details>
<summary>How to open Genealib without an internet connection (optional)</summary>

Download the viewer if you want to open it later without internet access. Your files stay on your device whether you use genealib.com or the downloaded copy.

### If you’ve never used a tool or downloaded a code repository like this

1. Click **[Download Genealib (ZIP)](https://github.com/davidbonet/genealib/archive/refs/heads/main.zip)**. This saves everything in one file called `genealib-main.zip`. If asked where to save it, choose **Downloads**.
2. **Open your Downloads folder.** On Windows, click the yellow folder icon to open **File Explorer**. On a Mac, click the smiling face to open **Finder**. Click **Downloads** on the left.
3. **Unpack the ZIP file.**
   - On **Windows**, right-click `genealib-main.zip` (the folder with a zipper), choose **Extract All** and click **Extract**.
   - On a **Mac**, double-click `genealib-main.zip`. If you already see a folder called `genealib-main`, your Mac has done this for you.
4. **Open the new `genealib-main` folder.** If there’s another folder with the same name inside, open that too. Double-click **`index.html`**. It may appear as **`index`** with a browser icon. Genealib will open in your browser.

**Next time**, just double-click `index.html` on your computer. There’s nothing to install and you can use Genealib offline.

**Seeing code instead of a tree?** Find `index.html` in the folder you unpacked in step 3. Right-click it, choose **Open with** and select a browser such as Chrome, Edge, Firefox or Safari.

**Didn’t get the ZIP file?**

1. Go to the [Genealib file list on GitHub](https://github.com/davidbonet/genealib). Click the green **Code** button just above the files, on the right.
2. Click **Download ZIP** near the bottom of the menu. Once the download finishes, go back to step 2 above.

![The first arrow points to the green Code button above the files. The second points to Download ZIP in its menu.](docs/github-download.svg)

</details>

## Explore the examples

| [![Queen Victoria and her family in three combined royal trees](docs/screenshots/combined-royals.webp) **Explore a tree of 1,216 people**](#combine-three-royal-trees) | [![Felipe VI with his parents and grandparents](docs/screenshots/felipe-ancestors.webp) **Focus on one branch**](#show-just-the-parents-and-grandparents) | [![Five paths from Queen Victoria to Felipe VI and Charles III](docs/screenshots/victoria-paths.webp) **See how two people are related**](#follow-five-paths-from-queen-victoria) |
| :---: | :---: | :---: |
| [![Three relatives highlighted by a search for Mercer](docs/screenshots/bellmere-surname.en.webp) **Search by surname or keyword**](#search-the-whole-tree-for-a-surname-or-keyword) | [![Bobby Shriver’s paternal and maternal lines](docs/screenshots/shriver-branches.webp) **Trace Y and mitochondrial lines**](#trace-the-y-chromosome-and-mitochondrial-dna) | [![Births and deaths in the Spanish royal family in the 18th century](docs/screenshots/spanish-monarchy-map.webp) **Map your family history**](#map-the-spanish-monarchy) |
| [![John’s biography with Magna Carta and his Great Seal](docs/screenshots/john-biography.en.webp) **Explore biographies and documents**](#explore-documents-in-biographies-and-marriages) | [![Leo Bellmere and his relatives as pedigree symbols](docs/screenshots/bellmere-pedigree.webp) **See one tree in four layouts**](#see-one-tree-in-four-layouts) | [![A print preview of 27 people grouped by family](docs/screenshots/kennedy-print.en.webp) **Export a branch to PDF**](#print-on-a4-or-a3) |
| [![Charles II of Spain’s fan chart highlighting all 14 appearances of Joanna I of Castile](docs/screenshots/charles-fan-hover.en.webp) **Compare ancestor branches in a fan chart**](#compare-ancestor-branches-in-a-fan-chart) | [![Felipe VI and his father with their coats of arms](docs/screenshots/shields.en.webp) **Show coats of arms**](#coats-of-arms) | [![Two Kennedy cousins with both sets of parents](docs/screenshots/graphic-generations.en.webp) **Create a shareable graphic**](#create-a-graphic) |

## Start your family tree

I know you want to build your family tree but you’re too busy, you’re not sure where to start, or you’ve never heard of [GEDCOM](https://articles.familysearch.org/hc/en-us/articles/41700508794139-What-is-a-GEDCOM-file) (`.ged`), the file format Genealib reads, or you've been procrastinating all this time.

Just as AI can create a Word document, make slides or write code for you, **it can also create your family tree file** (`family.ged`). Then just drag the file into Genealib to see your tree, play around with different layouts and export it as a PDF, SVG or PNG.

Point your AI to this repository and its [example trees](examples/). Tell it what you know in plain language, even if it’s just “My mom is Ana Ruiz. Her parents were Rosa Gil and Luis Ruiz.” You can also attach family documents, such as birth certificates or handwritten notes. It will build the `family.ged` for you, if you want.

**A prompt you can copy**

> Look at https://github.com/davidbonet/genealib to see how a family tree file can be structured. Use my notes and any documents I attach to create a GEDCOM file for Genealib that I can download as `family.ged`. Leave unknown details out and ask me about conflicting information.

Download `family.ged` from the chat. Open [genealib.com](https://genealib.com/en/), click **Choose files** and select `family.ged` to check the names and relationships. Viewing, exploring, and exporting your tree in Genealib all happen locally in your browser.

If you want your AI assistant to take care of it, the [Genealib CLI and Python library](#install-the-cli-and-python-library) are way more convenient and faster to iterate with. Your assistant can edit `family.ged`, check the relationships and export a fresh PDF after each change. You don’t even need to use browser tools.

Can’t read the handwriting? [Try a handwritten family tree from the Cádiz archive](https://genealib.com/docs/family-tree/en/start.html#read-old-handwriting-with-ai).

<!-- family-research -->

## Where can I find more relatives?

Do you know roughly when and where your grandparents got married? Try looking up their marriage record. You might find the names of four great-grandparents in one go.

- **Search historical records.** Start with [FamilySearch](https://www.familysearch.org/en/search/), which is free. [Ancestry](https://www.ancestry.com/search/) and [MyHeritage](https://www.myheritage.com/research) also have censuses, birth records and more. Some records require a subscription.
- **Find others researching your family.** Try a surname and a town on [Geneanet](https://en.geneanet.org/), [WikiTree](https://www.wikitree.com/) or [Geni](https://www.geni.com/). For Jewish family history, [JewishGen Family Finder](https://www.jewishgen.org/jgff/) can help you find people researching the same surname or town.
- **Know where someone was buried?** Try [Find a Grave](https://www.findagrave.com/). A photo of the headstone might give you another name or date.

If you find someone in another tree, check the dates, places and relatives against the original records before adding them to `family.ged`. Two people from the same town can have the same name.

<details open>
<summary><strong>Where to search by country or region</strong></summary>

Look where your relative lived at the time, even if the family later moved. If you don’t see it below, [browse FamilySearch by place](https://www.familysearch.org/en/search/location/list). Coverage varies by town and year.

| Country or region | Where to start | What to look for |
| --- | --- | --- |
| Andalusia | [@rchivAWeb](https://ws096.juntadeandalucia.es/archivaWeb/searchSimple) | Try the town name and *protocolos notariales* to find wills or marriage contracts |
| Aragon | [DARA](https://www.sipca.es/dara/censos/index.jsp) | Look up the town’s electoral rolls. Women appear from 1932 onwards |
| Argentina | [Archivo General de la Nación](https://www.argentina.gob.ar/interior/archivo-general-de-la-nacion/consulta-de-antecedentes-migratorios) | Passengers who arrived by sea at the port of Buenos Aires between 1882 and 1937 |
| Australia | [Trove](https://trove.nla.gov.au/) | Birth, marriage and death notices in local newspapers |
| Austria and Germany | [Matricula Online](https://data.matricula-online.eu/en/) | Browse parish registers by place and year |
| Basque Country | [Archivo Histórico de Euskadi](https://www.artxibo.euskadi.eus/ad53aArchivoHistoricoWar/sacramentales/maintSimple?locale=es) | Search for a baptism by surname and town, then check the parents’ names |
| Belgium and the Netherlands | [Open Archives](https://www.openarchieven.nl/) | Try both spouses’ surnames together to find their marriage |
| Brazil | [Museu da Imigração](https://museudaimigracao.org.br/acervo/registro-de-matricula) | Search by surname for families who stayed at São Paulo’s immigrant hostel |
| Canada | [Library and Archives Canada](https://recherche-collection-search.bac-lac.gc.ca/eng/census/index) | Census records from 1825 to 1931. Check who else lived in the household |
| Canary Islands | [Jable (ULPGC)](https://jable.ulpgc.es/), [Biblioteca Virtual de Prensa Histórica](https://prensahistorica.mcu.es/es/consulta/busqueda.do) | Search local newspapers for a surname and *esquela* to find relatives named in death notices |
| Catalonia | [Arxius en línia](https://arxiusenlinia.cultura.gencat.cat/) | Search for the town name and *padró d’habitants* to see who lived there |
| Chile | [FamilySearch](https://www.familysearch.org/search/collection/1630787) | Civil registers of births, marriages and deaths |
| China | [FamilySearch](https://www.familysearch.org/en/chinese/cms/jiapusearch) | Look for family history books (*jiapu*) by surname and ancestral village |
| Colombia | [FamilySearch](https://www.familysearch.org/en/search/collection/1726975) | Parish baptisms, marriages and documents filed before a wedding |
| Community of Madrid | [Archivos de la Comunidad de Madrid](https://www.comunidad.madrid/archivos/index.php/es/servicios/buscador-de-documentos-y-archivos) | Search for the street where your family lived in old photos and maps |
| England and Wales | [FreeBMD](https://www.freebmd.org.uk/), [Findmypast](https://www.findmypast.co.uk/newspapers) | Birth, marriage and death indexes from 1837, plus local newspaper notices |
| France | [Filae](https://www.filae.com/), [Archives de Paris](https://archives.paris.fr/archives-numerisees/etat-civil-de-paris/etat-civil-a-partir-de-1860/actes-detat-civil) | Civil records across France and scans of Paris registers from 1860 |
| Galicia | [Galiciana (Xunta de Galicia)](https://arquivo.galiciana.gal/arpadweb/gl/inicio/inicio.do), [A Coruña (FamilySearch)](https://www.familysearch.org/es/search/collection/2015359) | Search for *padrón de habitantes* and narrow the results by place and date to see who lived there |
| India | [FamilySearch](https://www.familysearch.org/en/search/collection/1584960) | An index of births and baptisms from selected localities |
| Ireland | [IrishGenealogy](https://www.irishgenealogy.ie/search/) | Civil and church records by name and county |
| Italy | [Portale Antenati](https://antenati.cultura.gov.it/) | Births, marriages and deaths by municipality (*comune*) and year |
| Japan | [FamilySearch](https://www.familysearch.org/en/search/collection/1398719) | Browse village records by prefecture, then by town or village |
| Mexico | [FamilySearch](https://www.familysearch.org/en/search/collection/1473011) | An index of baptisms from selected Catholic parishes |
| Navarre | [Archivo Abierto de Navarra](https://agn.navarra.es/es/consulta) | Try a surname and town in Spanish Civil War service records and court judgments |
| New Zealand | [Papers Past](https://paperspast.natlib.govt.nz/newspapers/) | Search old newspapers for a surname and the words *family notices* |
| Norway | [Digitalarkivet](https://www.digitalarkivet.no/en/search/persons/advanced) | Search for a person in censuses and parish registers |
| Philippines | [FamilySearch](https://www.familysearch.org/en/search/collection/1410394) | Local marriage and death certificates |
| Poland | [Geneteka](https://geneteka.genealodzy.pl/index.php?lang=eng) | Look up a surname in the indexes for a particular parish |
| Portugal | [Digitarq](https://digitarq.arquivos.pt/) | Baptisms and marriages by parish (*freguesia*) |
| Puerto Rico | [FamilySearch](https://www.familysearch.org/en/search/collection/1682798) | Births, marriages and deaths by municipality |
| Region of Murcia | [Archivo General de la Región de Murcia](https://archivogeneral.carm.es/archivoGeneral/arg.contenido?idsec=1010) | Look for male relatives over 25 in the 1893 electoral roll |
| Russia | [Yandex Archive Search](https://yandex.ru/archive) | Try a surname in Cyrillic in parish registers and household lists |
| Scotland | [Scotland’s People](https://www.scotlandspeople.gov.uk/search-records) | Censuses and [marriage records from 1855](https://www.scotlandspeople.gov.uk/help-and-support/guides/statutory-register-marriages) that can name both spouses’ parents |
| South Africa | [FamilySearch](https://www.familysearch.org/en/search/collection/2517051) | Cape Province probate files, which may name heirs |
| Spain | [FamilySearch](https://www.familysearch.org/en/search/collection/1784529), [Geneanet](https://en.geneanet.org/country/search-Spain-ESP), [MyHeritage](https://www.myheritage.com/research/collection-30056/spain-baptisms-1502-1940) | Parish registers, family trees from the same town and a baptism index |
| Ukraine | [Interarchival Search Portal](https://searcharchives.net.ua/) | Search digitized files by town or village and narrow the results by archive |
| United States | [National Archives](https://1950census.archives.gov/), [Ellis Island](https://www.statueofliberty.org/arrival-search) | Households in the 1950 census and passenger arrivals in New York |

</details>

### How to use AI to search archives

You can ask your AI assistant which censuses, electoral rolls or parish registers are online for a particular town and year. What’s worked really well for me is then giving it **a link to one book and one specific question**. If it can’t open the pages, I attach the PDF or a few scans.

Say you can’t find your great-grandmother in a census. Try looking for her brother. Even if someone misread her name when they typed it up, you might spot the whole family on his page.

<details>
<summary><strong>A prompt you can copy to search an archive</strong></summary>

```text
Who were the parents of [full name]?
She lived in [town] around [year] and had a brother called [brother’s name].
Search [archive link or attached file] for both of them.
Try different spellings of their names.
If you can’t search the text, check for an alphabetical index at the front or back of the book.

Check the original page, including any notes in the margins.
What does it actually say about how these people are related?
Copy the relevant lines, mark anything you can’t read and give me the link, volume and page or image number.
Keep possible matches separate and tell me what to check next.
```

</details>

Sharing an address is a clue. A birth record, a will or even a newspaper death notice might spell out the relationship. I keep a separate list of leads. Once I can verify a fact, I add it to `family.ged` along with its source.

### Read old handwriting with AI

Which king did this family claim as an ancestor? Try reading the last four lines of the manuscript.

As of late 2026, leading AI models with vision can do surprisingly well with centuries-old handwriting. Ask your agent for a **paleographic transcription** with the manuscript on the left and everything it can read on the right, line by line.

We asked an AI agent to read the oval on the cover of [*Fuentes de información genealógica*](https://www.juntadeandalucia.es/cultura/archivos_html/sites/default/contenidos/archivos/ahpcadiz/documentos/DM0617.pdf#page=1) from the Provincial Historical Archive of Cádiz. Here is what it could decipher.

| Manuscript | Spanish transcription |
| --- | --- |
| ![Thirteen handwritten lines inside an oval on the Cádiz family tree](docs/screenshots/cadiz-oval.webp) | Árbol<br>Genealógico, de la<br>Yllustre, y muy antigua casa<br>de Sartane[?], oriunda del lugar, y<br>Parroquia de Lees, en el valle de<br>Aspe, Principado de Bearne, Obispado<br>de Oleron, que comprehende, las prin-<br>cipales alianzas de esta familia,<br>la qual, trayendo su origen del<br>Rey Roberto, llamado el devoto,<br>que vivió en 996, tiene más<br>de setecientos años de<br>antigüedad. |

**“Rey Roberto, llamado el devoto”** means “King Robert, called the Devout”. The next line says he lived in 996. Verifying the family’s claim would take evidence for each generation. The first letter of the surname in line four is uncertain.

<details>
<summary><strong>Try a baptismal entry from 1795</strong></summary>

What was the name of Juan Ramón’s mother? Try reading the fifth line before you look at the transcription.

An AI agent read this entry directly from two images of the baptismal register of **Portoviejo, Ecuador**.

| Baptismal register | Spanish transcription |
| --- | --- |
| [PDF · 161](https://commons.wikimedia.org/wiki/File:Libro_Bautismos_Portoviejo_1789-1800.pdf?page=161)<br>![Eight lines at the foot of the page with Juan Ramón Zambrano’s name in the margin](docs/screenshots/72849897-161.webp)<br>*«Juan Ramón Zambrano / blanco / h. l.»*<br>[PDF · 162](https://commons.wikimedia.org/wiki/File:Libro_Bautismos_Portoviejo_1789-1800.pdf?page=162)<br>![Continuation beneath the April heading and Ramón Coello’s signature](docs/screenshots/72849897-162.webp)<br>*«Abril = Año de 1796»* | En esta Ciuᵈ de Sⁿ Gregorio Magno de Puertoviejo a veinte y siete de<br>abril de mil y setecientos y noventa y cinco años. El Pᵉ Pdo fr. Joseph Toledo,<br>Comʳ de este Convᵗᵒ de la Merced, con licencia mía bautizó solemnemᵗᵉ a un niño<br>de ocho días de nacido, a quien puso los nombres de Juan Ramón, hijo legᵐᵒ<br>de Dⁿ Juan Zambrano y María Jesús Palma, blancos, feligreses de esta<br>Parroquia Matriz. Fueron sus padrinos Dⁿ Manuel Gabriel Ponce<br>y Dª Juana Evangelista Bravo, a quienes advirtió el parentesco es-<br>piritual y obligaciones, siendo testigos Dⁿ Do-<br>mingo Pereyra y Dⁿ Marcos Antonio Zambrano, como lo cer-<br>tifico para que conste. Dʳ Ramón Coello. |

**María Jesús Palma**. The line above names the child, Juan Ramón. Keep reading and you’ll see that his father was also named Juan. And the other Zambrano on the next page? The entry lists Marcos Antonio as a witness.

Look at the “Do-” at the very end of the first page. Turn the page and “mingo Pereyra” completes the first witness’s name.

**1795 or 1796?** The heading on the second page looks like 1796. The second line of the entry spells out the year, *noventa y cinco* (ninety-five). Juan Ramón was eight days old when he was baptized on **27 April 1795**.

</details>

<details>
<summary><strong>Ask your agent to read your own document</strong></summary>

```text
Make a paleographic transcription using only the images I’ve attached. If a word breaks across two pages, show where it continues.
Put the manuscript on the left and the transcription on the right, line by line. Include the heading, marginal notes and signature.
Keep the original spelling. Put letters supplied when expanding abbreviations in ( ), mark doubtful readings with [?] and use [illegible] for gaps. Don’t fill gaps from context.
Quote the words supporting each name, relationship and date. What happened on that date? What information is missing?
```

</details>

<!-- /family-research -->

## Just looking / wanna see some examples and how it works first

Choose a sample tree on the opening screen. All six work offline. Select **Fit tree** for an overview or choose a name to zoom in. On narrow screens, the controls wrap onto extra rows.

| Demo | People | Families | Try it |
| --- | ---: | ---: | --- |
| [British monarchy](https://genealib.com/en/?demo=britain) · [GEDCOM](examples/royals/britain.ged) | 759 | 419 | Compare Empress Matilda with Alfred the Great to see how she descends from him through both parents. |
| [Spanish monarchy](https://genealib.com/en/?demo=spain) · [GEDCOM](examples/royals/spain.ged) | 745 | 410 | Compare Alfonso II of Asturias with Pelagius of Asturias to see the line through Fruela I and Ermesinda. |
| [Romanov dynasty](https://genealib.com/en/?demo=romanov) · [GEDCOM](examples/royals/romanov.ged) | 292 | 118 | Compare Nicholas II with George V to see how their mothers connect the Russian and British royal families. |
| [Kennedy family](https://genealib.com/en/?demo=kennedy) · [GEDCOM](examples/kennedy/kennedy.ged) | 166 | 63 | Compare Caroline Kennedy and Robert F. Kennedy Jr. to see how their fathers, John and Robert, make them first cousins. |
| [Greek Mythology](https://genealib.com/en/?demo=mythology) · [GEDCOM](examples/mythology/mythology.ged) | 109 | 50 | Compare Zeus and Hera to see how they are both siblings and spouses. |
| [Fictional Bellmere family](https://genealib.com/en/?demo=sample) · [GEDCOM](examples/demo.ged) | 8 | 3 | [Search for `Mercer`, then `military`](#search-the-whole-tree-for-a-surname-or-keyword). Why does Ruth appear in both searches? |

To share a sample tree, open it on genealib.com, choose the language and copy the browser address. The link opens that example with its default view.

### Combine three royal trees

Open **Combine sample trees**, choose the British, Spanish and Romanov trees and select **Open combined tree**. The three royal trees share relatives and together contain 1,216 people, 613 families and 672 images. [View screenshot](docs/screenshots/combined-royals.webp).

The Kennedys and Greek Mythology form separate groups. All five trees together contain 1,491 people, 726 family groups and 728 images.

Combinations with at least two royal trees open on Queen Victoria. Other combinations that include Greek Mythology open on Zeus. The Kennedys alone or with one royal tree open on John F. Kennedy. Combine **Romanov dynasty** and **Kennedy family** to see John F. Kennedy and Tikhon Kulikovsky, both born in 1917, at the same height.

### Show just the parents and grandparents

Open the [Spanish monarchy](https://genealib.com/en/?demo=spain) and select **Felipe VI of Spain**. Choose **Ancestors**, set **Generations** to **2** and switch to **Detailed** for portraits. You’ll see just seven of the 745 people in the tree. [View screenshot](docs/screenshots/felipe-ancestors.webp).

### Compare ancestor branches in a fan chart

Choose a person first, because **Fan** layout works on one person’s ancestors rather than the whole tree. Open the [Spanish monarchy](https://genealib.com/en/?demo=spain), select **Charles II of Spain** and choose **Fan** under **Layout**. The 360-degree circle divides into four 90-degree colored grandparent branches so you can see at a glance how far back each line goes.

Repeated ancestors appear in every position without cross-links. Hover over **Joanna I of Castile (Joanna the Mad)** to read her relationship, expected shared autosomal DNA, dates, places and biography note while highlighting all 14 places where she appears across all four branches. Select any wedge to open the full record or choose **Center fan here** to rebuild the fan from that ancestor.

![Charles II of Spain’s 360-degree fan chart hovering over Joanna I of Castile to highlight all 14 appearances across four grandparent branches](docs/screenshots/charles-fan-hover.en.webp)

Fan mode has no fixed generation cap. In the [Romanov dynasty](https://genealib.com/en/?demo=romanov), select **Nicholas II of Russia** and choose **Fan** to view all 17 generations at once, then zoom deeply into the thin blue ray on ring 17 to read **Andrei Kobyla**. Only extreme pedigree collapse reaches a safety slot budget, as in Charles II’s 40 recorded generations, where the chart stops on the last complete ring under budget (13 generations, 5,339 positions) and invites you to continue from an outer ancestor.

Use the **Generations** slider whenever you want a closer view of nearer rings, as in this 6-generation fan of **Felipe VI of Spain**. Fan charts also work with **Kinship colors** (monochrome), **Oldest at bottom**, **Flip horizontally**, **White background**, **Font**, **Print PDF**, SVG, PNG and HTML exports.

![Felipe VI of Spain’s ancestors across 6 generations in a four-color 360-degree fan chart](docs/screenshots/felipe-fan.en.webp)

### Coats of arms

Open the [Spanish monarchy](https://genealib.com/en/?demo=spain) and find **Felipe VI**. Choose **Ancestors**, one generation and the **Basic** view. Turn on **Show partners** and **Show coats of arms** and try switching **Show portraits** on and off. Select Felipe’s shield to see his arms as King of Spain since 2014. Look up **Joanna I of Castile** to see the Catholic Monarchs’ joint arms above the line joining her parents.

| Shields only | Shields and portraits |
| --- | --- |
| ![Felipe and his father with their coats of arms](docs/screenshots/shields.en.webp) | ![Portraits beside the same shields](docs/screenshots/shields-portraits.en.webp) |

**As shown** is the default for PDF, SVG and PNG and keeps the portraits and shields visible on the cards. In your GEDCOM, add `1 _GENEALIB_ROLE ARMS` to the shield’s multimedia record (`OBJE`). Link it to the person (`INDI`) or couple (`FAM`) whose arms they are. Genealib only shows shields where you link them.

### Search the whole tree for a surname or keyword

<!-- search-examples -->

Open the [Bellmere family tree](https://genealib.com/en/?demo=sample) and type `Mercer` in **Search by keyword**, or click **Mercer**. Three cards turn yellow. Why is Nora Bellmere one of them? Her card also lists her married name, Nora Mercer.

![Nora, Francis and Ruth highlighted in yellow after a search for Mercer](docs/screenshots/bellmere-surname.en.webp)

Now try `military`. Why does Ruth, a librarian, come up? Click **See results ↓**. Leo’s occupation is military radio technician. Ruth’s biography mentions the books she sent him during his military service.

![The word “military” highlighted in Leo’s occupation and in Ruth’s biography](docs/screenshots/bellmere-keyword.en.webp)

Search for `blue ledger` to see how Arthur, Edith, Leo and Ruth used the same notebook. Try another word, such as a trade or a town. Click **Show in tree ↑** next to a result to locate that person.

<!-- /search-examples -->

### Explore Greek Mythology

Greek Mythology opens with the whole tree in view and Zeus selected. Click Zeus to trace his family. Open **Tree controls** and switch **View** from **Basic** to **Detailed** for portraits and stories.

Search for `Calliope` or `Καλλιόπη` to open one card for all nine Muses. Open Aphrodite’s card to see how one account of her birth starts with sea foam and another gives her Zeus and Dione as parents.

To see the family at the heart of the Labyrinth story, type `Pasiphae` in **Find a person** and select **Pasiphaë**. Click **Descendants** to see her two children in this tree, Ariadne and the Minotaur. Then turn on **Show partners** and click **Fit branch** to see all seven figures.

Names are available in all five languages. The stories are in English and Greek and include violence and incest. Red dashed lines show alternative parentage recorded with `STAT CHALLENGED`. The notes explain the different accounts. Genealib excludes these alternatives from kinship calculations. [Sources and image credits](examples/mythology/CREDITS.md)

### Explore the Kennedy family

![John F. Kennedy and Robert F. Kennedy with their parents and spouses in the detailed view](docs/screenshots/kennedy-family.webp)

To get the view above, open **Kennedy family**, choose **Compare two people** and select **John F. Kennedy** and **Robert F. Kennedy**. Leave **Show partners** on to include Jacqueline and Ethel. Turn off **Compact layout**.

Search for **JFK**, **RFK Jr.**, **Ted Kennedy** or **Edward Moore Kennedy**. The tree covers eight generations across the Fitzgerald and Kennedy branches and nine along the Shriver line. It includes the nine children of Joseph P. Kennedy Sr. and Rose Fitzgerald Kennedy, all eleven children of Robert and Ethel, and both of Ted’s marriages.

Compare **John F. Kennedy** with **James Fitzgerald**. Follow one path through JFK’s grandfather John Francis Fitzgerald and the other through his grandmother Mary Josephine Hannon. They were second cousins. The link between James and Michael is [tentative](examples/kennedy/CREDITS.md#the-two-fitzgerald-branches).

Compare **Sargent Shriver** with **Andrew Shriver** (born 1762). Sargent’s father descended from Andrew’s son Joseph and his mother from Andrew’s son William. Follow the family back two more generations to **Andreas Schreiber**, who arrived in Philadelphia in 1721.

Search for **Deborah Mitford** to find the family of Kathleen Kennedy’s husband. Compare **Caroline Kennedy** and **Anthony Radziwill** to see their connection through sisters Jacqueline and Lee.

Compare **Robert F. Kennedy III** and **Conor Kennedy** to see their shared father and different mothers. Try **Jean Kennedy Smith** and **Amanda Smith** for an adoptive relationship, or **Joe Kennedy III** and **Matthew Rauch Kennedy** for twins. The [Kennedy sources and portrait credits](examples/kennedy/CREDITS.md) describe the selection.

### Explore documents in biographies and marriages

Open **British monarchy** in **Detailed** view. Compare **Anne of Denmark** with her son **Henry Frederick, Prince of Wales** and keep **Show partners** on. Expand **Details** on Anne’s card to see the seals. Click the marriage date between Anne and James to open their family record, or click the document above the date to see the whole contract.

For a biography with two illustrations, enter **Magna Carta** in **Search by keyword** in the British or Spanish tree and open **Details** on John’s card. The seal belonged to the Articles of the Barons, an earlier agreement.

| Seals on Anne’s contract | Marriage contract, 1589 | Magna Carta, 1215 | John’s Great Seal |
| :---: | :---: | :---: | :---: |
| [![Seals on Anne’s contract](examples/royals/portraits/109918516.webp)](examples/royals/documents/109918516.webp) | [![Marriage contract, 1589](examples/royals/portraits/109919710.webp)](examples/royals/documents/109919710.webp) | [![Magna Carta, 1215](examples/royals/portraits/31452785.webp)](examples/royals/documents/31452785.webp) | [![John’s Great Seal](examples/royals/portraits/31451944.webp)](examples/royals/documents/31451944.webp) |

Click a preview to open the larger scan. In the viewer, select **100%** to view the scan at actual size, drag to move around the page, or choose **Fit image** to see the whole document. The scans work offline. [Sources and credits](examples/royals/CREDITS.md#archival-documents)

### Trace the Y chromosome and mitochondrial DNA

In **Kennedy family**, find **Bobby Shriver** and select **chrY & chrMT**. Choose **Standard** and **Basic**, and turn off **Compact layout** for a V shape. The left arm follows seven generations of fathers back to Andreas Schreiber. The right follows five generations of mothers back to Mary Linnehan.

![Bobby Shriver at the base of a V with his paternal line on the left and maternal line on the right](docs/screenshots/shriver-lineages.webp)

For a view with portraits, combine **British monarchy** and **Romanov dynasty**. Search **Alexei Nikolaevich, Tsarevich of Russia** and use the same settings with **Detailed** and **White background**. Follow the right arm through Queen Victoria to her mother.

![Alexei’s paternal line through Nicholas II and maternal line through Alexandra Feodorovna and Queen Victoria](docs/screenshots/alexei-lineages.webp)

**chrY** and **chrMT** trace recorded genetic lines. Choosing either view or the combined view turns off **Show partners**. By default, Y tracing requires `1 SEX M` at every step. For `F`, `X`, `U` or a missing value, only **chrMT** is available. Both privacy filters hide the chromosome controls.

To change Y tracing for one person, add `1 _GENEALIB_CHRY Y` (allow) or `1 _GENEALIB_CHRY N` (block) directly under their `INDI` record, at the same level as `SEX`. A block also stops a descendant’s Y line before that person. If merged records disagree, `N` wins. Names, kinship terms, pedigree symbols and maternal tracing stay the same.

Genealib never labels the override on cards, in biographies or in PDF and SVG exports. It remains readable in the GEDCOM and in a full HTML file built from it. The available buttons and visible lines can also show the setting. The names-only filter omits the tag.

### Map the Spanish monarchy

This map was generated with the [**Python API**](https://genealib.com/docs/api.html#genealib.export_map). The [**CLI**](https://genealib.com/docs/cli.html#map) or browser can produce the same image. It shows 63 births and deaths at 32 locations from 1701 to 1800.

![Map of Spanish royal family events across Europe, with the largest cluster around Madrid](docs/screenshots/spanish-monarchy-map.svg)

**Interactive viewer**

Open **Spanish monarchy** in full tree mode, select **Map**, choose **Century 18** and click **Fit pins**. Select a pin to see the events recorded there. In **Map options and export**, set **Map title** to `Spanish monarchy`, clear **Detailed geography** and choose **SVG**, **PDF** or **PNG (350 dpi)** from **Save as**. Use English for the labels shown here.

### Follow five paths from Queen Victoria

1. In the British tree, compare **Charles III** with **Queen Victoria**. In the Spanish tree, compare **Felipe VI of Spain** with **Queen Victoria**. Choose Victoria under **Scope** to see two paths in the British file and three in the Spanish file.
2. Combine just the British and Spanish trees. The importer matches 430 people and 258 families across the files. The combined tree has 1,074 people and 571 families, with one record for Victoria.
3. Select **Five paths from Queen Victoria**. The viewer compares **Felipe VI of Spain** and **Charles III** in a diagram of 22 people. To build that view yourself, choose **Compare two people**, enter the two monarchs, select **Queen Victoria** under **Scope** and turn off **Show partners**. Switch to **Detailed** and turn off **Compact layout** to see the portraits on separate branches. [View screenshot](docs/screenshots/victoria-paths.webp).
4. Keep the two monarchs selected. In **Scope**, try **Prince Albert** to trace the same five paths from their other shared ancestor. Switch to **George I of Greece** to follow the brothers Constantine and Andrew, or **Prince Alexander of Hesse** to follow the brothers Henry and Louis of Battenberg.

For a medieval example, compare **Edward I** with **Eleanor of Castile** through **Henry II**. Two branches of Henry’s family rejoin in the marriage of 1254.

In the Spanish demo alone, compare **Philip II of Spain** with **Mary I**. They married in 1554 and had no children together. Mary’s mother, Catherine of Aragon, was a sister of both of Philip’s grandmothers, Joanna I of Castile and Maria of Aragon. Trace **Manuel I of Portugal** back through his mother Beatrice to see another connection to Isabella I of Castile. The expected shared DNA depends on which ancestors the file includes.

### Other starting points

The royal trees show selected lines. The British demo traces the Norman line to Rollo, the West Saxon line to Egbert and the Scottish line to Alpín, father of Kenneth I. The Danish branch follows Sweyn Forkbeard through Harald Bluetooth to Gorm the Old and Thyra. Matilda of Flanders connects the tree to Charlemagne and his ancestor Arnulf of Metz, born around 582. Compare Henry VIII with William the Conqueror to trace both the Beaufort and York branches.

In the British tree, compare **Anne Boleyn** and **Catherine Howard** to see their shared grandparents. In either the British or the Romanov tree, compare **Queen Victoria** and **Prince Albert**. Her mother and his father were siblings.

The Spanish demo follows six branches through Asturias and León, Pamplona, Aragon, Barcelona, the French royal house and the Frankish ancestors of Eleanor of England. Compare Felipe VI with Arnulf of Metz to trace the line through Charlemagne. Alfonso II of Asturias, a great-grandson of Pelagius, died without children. Felipe VI descends from a different branch through Fruela of Cantabria, brother of Alfonso I.

The Spanish demo includes all five children of the Catholic Monarchs, Isabella I of Castile and Ferdinand II of Aragon. It also covers the six children of Joanna I of Castile and Philip I of Castile, all four marriages of Philip II of Spain and all eight grandchildren of Juan Carlos I and Queen Sofía. Try searching for Joanna the Mad, Philip the Handsome, Charles V or Froilán.

To trace the Romanov line into Spain, combine **Spanish monarchy** and **Romanov dynasty**. In **Compare two people**, select **Felipe VI of Spain** and **Nicholas I of Russia**. Choose **Nicholas I of Russia** under **Scope** and turn off **Show partners** to see just the seven people on the line through Queen Sofía. Compare Felipe VI with **Charles III** to see where the Greek branches meet at George I and Olga.

The Romanov demo opens on Nicholas II. It follows the paternal line from Andrei Kobyla to Michael I, then branches through the families of Ivan V and Peter the Great. Choose **Detailed** to see reign dates and the notes on the 1917 succession.

Compare Feodor I of Russia with his cousin Patriarch Philaret of Moscow to see how the Rurik and Romanov families were related. The tree also includes all ten children of Paul I and Maria Feodorovna, the seven children of Nicholas I and Alexandra Feodorovna who reached adulthood, and the Yusupov branch through 1983.

The Romanov demo includes all eight children of Alexander II and Marie of Hesse, all seven children of Grand Duchess Xenia and Alexander Mikhailovich, and the five surviving children of Prince Alfred and Grand Duchess Maria Alexandrovna. Compare **Vladimir Kirillovich of Russia** with **Alexander II of Russia**. Choose Alexander II under **Scope** and turn off **Show partners**. His father Kirill and his mother Victoria Melita were first cousins. Both paths lead to the same great-grandfather.

The branches in exile include Vera Konstantinovna in the United States, Olga Alexandrovna’s family in Canada, the family of Roman Petrovich and the line through Vladimir Kirillovich to Maria Vladimirovna and George Mikhailovich. The [sources and portrait credits](examples/royals/CREDITS.md#the-extended-romanov-families) explain the selection.

The Bellmeres are a fictional family of eight across three generations. All the places, events and records are invented. The map pins are illustrative. Open **Details** on Leo Bellmere’s card to read his birth register entry. Select the marriage between Arthur Bellmere and Edith Harrow to read their 1906 entry. The biographies and family notes are available in all five languages.

Select a portrait to see its creator, source and public domain or CC0 notice. The links open external sites only when you follow them. The credit lists for the [royal families](examples/royals/CREDITS.md), [Kennedys](examples/kennedy/CREDITS.md) and [Greek Mythology](examples/mythology/CREDITS.md) cover every image, including those on the opening screen. SVG and PNG metadata and the PDF subject preserve this information for readers.

## Language

Before I add a new language to Genealib, I’d like a native or proficient speaker to review the translation, especially the kinship terms. You don’t need coding experience to help. [Get in touch through a GitHub issue](https://github.com/davidbonet/genealib/issues/new) or [open a pull request](https://github.com/davidbonet/genealib/compare).

Use the globe button on the opening screen or beside **Forward** to choose [**English**](https://genealib.com/en/), [**Español**](https://genealib.com/es/), [**Català**](https://genealib.com/ca/), [**Русский**](https://genealib.com/ru/) or [**Ελληνικά**](https://genealib.com/el/). The current tree, selection, comparison, navigation history and search text stay in place. Genealib remembers only the language code when browser storage is available.

To share Genealib in a specific language, choose it from the globe menu on genealib.com and copy the address from your browser. Opening the link leaves the recipient’s saved language unchanged.

The interface, dates, relationship search, diagrams and printouts follow the selected language. The royal demos also include names, places, notes, reign labels and portrait captions in all five languages. Source titles and original credits keep their published wording. Search for `Nicholas II` in the Romanov tree, then switch languages. Genealib finds the same person using any of the [name translations in his record](examples/royals/romanov.ged#L2798-L2808) and displays his name in the selected language.

The Kennedy GEDCOM is in English only. Its names, places, notes and portrait titles stay in English when you switch languages, including in combined trees.

For your own files, Genealib reads [GEDCOM 7](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html) translations. Set the default language with `1 LANG` under `HEAD`. Add each translated form under the corresponding `NAME`, `PLAC` or `NOTE` with `TRAN` and its language tag. Here is a complete example.

<details>
<summary><strong>See the GEDCOM code</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
1 LANG en
0 @I1@ INDI
1 NAME Nicholas II of Russia
1 NOTE He abdicated in 1917.
2 TRAN Abdicó en 1917.
3 LANG es
1 EXID Q40787
2 TYPE https://www.wikidata.org/
0 TRLR
```

</details>

An exact language match takes precedence, followed by a matching base language or regional variant. The original value is the fallback. Genealib never generates a translation. A second `NAME` records a separate name and can have translations of its own. The royal demos use the `_TRAN` extension declared in their headers for custom event types and media titles. The Bellmere example uses the same extension for occupations. Greek Mythology also uses `_TRAN` for facts, their types and relationship descriptions under `ASSO.ROLE.PHRASE`.

To try a relationship search, select Leo Bellmere in the fictional example and choose **Show branch**. Search for `first cousin` to find Ruth Mercer.

Leo’s father and Ruth’s mother are siblings, so Leo and Ruth are first cousins. If they each had a son, the boys would be second cousins. Ruth’s son would be Leo’s `first cousin once removed`. “Once removed” means they’re one generation apart.

## Open your own tree

- Drop one or more UTF-8, UTF-16 or ANSEL `.ged` or `.gedcom` files together, or select them with **Choose files**. The importer understands common GEDCOM 7.0, 5.5.1 and 5.5 records. Unzip compressed exports and convert other encodings to UTF-8 first.
- UTF-16 needs a byte order mark. For files labeled ANSEL, check the spelling in the viewer before choosing an encoding. Some older Windows programs used Windows-1252 instead. Privacy modes hide the previews.
- For photos and documents, use **Open folder** with the GEDCOM files and their linked media. Relative paths are resolved from each GEDCOM file’s own directory, including subfolders. For a flat selection, include the files together and use unique filenames. Ambiguous filenames stay unavailable. External links and absolute paths are never fetched.
- Genealib displays JPEG, PNG, WebP and GIF images. You can open a linked PDF in a separate tab or download it. Word and Excel files (DOC, DOCX, XLS, XLSX), HEIC, JPEG 2000 (JP2), JSON and ZIP originals are available for download only. An `OBJE` record can include both an original and a PDF or image for reading.
- Attach an `OBJE` to a citation to show the page that supports a specific event. When an event citation has no attachment, Genealib also checks its source record. On the source’s `OBJE` link, use `_GENEALIB_ROLE REFERENCE` for material that should appear only when linked explicitly. Use `_GENEALIB_ROLE DOCUMENT` on a scan to display it in the biography and keep the portrait slots available. An explicit `CROP` on a portrait link can still select a face from the scan.
- Use **Close tree** to clear the current session and choose another file. The viewer keeps navigation in memory. It does not edit your files or store your tree in the browser.

### Use one group photo on several cards

Open the [Spanish monarchy](https://genealib.com/en/?demo=spain) in **Detailed** view. Click the second portrait on Felipe VI’s card or the portrait on Letizia’s card. Both open the [same photograph](examples/royals/portraits/193515841.webp). In the [British monarchy](https://genealib.com/en/?demo=britain), try Charles and Camilla or William and Catherine.

Define the photo once as an `OBJE` record. Link each person to it and put `CROP` under that person’s link. This example uses the Spanish photo with shorter record IDs.

<details>
<summary><strong>See the GEDCOM code</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Felipe VI of Spain
1 OBJE @M1@
2 CROP
3 TOP 2
3 LEFT 49
3 WIDTH 49
3 HEIGHT 63
0 @I2@ INDI
1 NAME Queen Letizia of Spain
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

Measure in pixels from the top left of the original image. `LEFT` counts to the right and `TOP` counts down, both starting at zero. `WIDTH` and `HEIGHT` give the size of the rectangle. Here each portrait is 49 × 63 pixels. Looks complicated, but the agent does it in a second for you. You might only need to specify who is who, from left to right.

For your own photo, change `FILE` and the coordinates, then use **Open folder** to load the GEDCOM and the photo together. Add more `1 OBJE` links to show up to three photos on a card. Anyone who can open the photo can see the whole image, including people outside the crop.

### Add a scan to a biography or marriage

Open **Details** on a person’s card for the illustrated biography. **Full biography** opens the same passages in a wider view. Select an image to enlarge it. **Show more** reveals the rest of a group of more than four attachments on a card.

A page linked in several places appears with the note that cites it first. Otherwise it appears with its event. Extra photos and other documents follow the passages. Distinct crops and captions stay separate. These rules work with any folder layout.

Put an image link under a note’s source citation (`NOTE → SOUR → OBJE`) to illustrate that paragraph. Add another `3 OBJE` under the same citation for a second image. To show a document between two partners, link it directly to `MARR` in their family record.

<details>
<summary><strong>See the GEDCOM code</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Anne of Denmark
1 NOTE Coloured cords attach the seals to the parchment.
2 SOUR @S1@
3 OBJE @M1@
1 FAMS @F1@
0 @I2@ INDI
1 NAME James VI of Scotland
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
2 TITL Seals on Anne’s contract
0 @M2@ OBJE
1 FILE documents/109919710.webp
2 FORM image/webp
2 TITL Marriage contract, 1589
0 TRLR
```

</details>

This short example uses the files from the [British demo](examples/royals/britain.ged). For your own scans, change the paths and titles, then use **Open folder**. Choose **Portraits and biographies** to include the illustrations in PDF or SVG.

### Show documents on family branches

Open the GEDCOM and its images with **Open folder**. In **Detailed** view, **Show record links** is on by default when Genealib finds eligible images. Select a thumbnail to open the scan. A **+1** means there is one more image on that link. Turn off **Show record thumbnails** for small icons instead, or uncheck **Show record links** to hide them.

Link the image to the event it documents. A baptism naming a brother as a witness belongs on the baptized child's branch. A family register goes on the shared line below the couple. A death certificate listing surviving children stays beside the deceased person's death date. See [GEDCOM examples and export settings](docs/user_guide/trees.md#documents-on-family-branches).

### Match people across files

Select both sides of your family together with **Choose files**, or drop the files together. Genealib automatically links people with an unambiguous shared `UID` (or legacy `_UID`) or the same `EXID` and issuing authority’s `TYPE` URI. Numbers such as `@I1@` are local to each file.

If a full local import has other possible matches, **Review possible matches** opens before the tree. Suggestions start unchecked. The confidence labels reflect similarities in names, birth dates, birthplaces and relatives. Missing details are neutral. Conflicting birth dates are flagged. Use **Details** to compare alternate names, death information, parents, partners and children.

1. Check **Merge** for individual pairs, or use **Match all** and **Match none** to select or clear every result in the current filter, including those behind **Show more**. Clear the filter to act on the whole list. Review your choices before merging. Genealib prefers stronger matches and leaves tied alternatives and newly suggested relatives unchecked.
2. If someone is missing, open **Match manually**, choose a file and person on each side, then select **Add match**. To reach this step when there are no suggestions, check **Review matches even when none are suggested** before choosing your files.
3. Choose **Merge selected** to apply the checked pairs. **Skip suggestions** keeps only the automatic ID matches. **Cancel** returns to the opening screen.

For example, if one file lists a child with their father and another lists the same child with their mother, linking the two child records connects both branches. It does not add a marriage. You can link records across three or more files, with at most one person from each file in a match. Unrelated branches remain side by side.

Choices last until you close the tree. Your files stay unchanged. Privacy modes and bundled examples use only automatic ID matches.

Use a shared `UID` on corresponding `FAM` records to join their children and facts. Without a family identifier, both partners must be identified across files and have the same single recorded marriage date. The viewer preserves distinct facts and source citations. Combining files changes only the view.

When matching records provide different information, a recorded sex takes precedence over an unknown value. Conflicting explicit values give neutral relationship terms. If a third export connects two spellings through translations of the primary name, Genealib uses those translations regardless of file order. Separate alternate names remain searchable in the full viewer.

For a full import of multiple files, **Shared across files** counts people and families that the importer matched in at least two files. Each matched person or family contributes one to the count, even when three files contain the same record.

In the full viewer, **Find a person** and both comparison fields search primary and alternate `NAME` records and their translations. The viewer shows `NICK` values in parentheses on cards and includes them in name searches. If the primary `NAME` already includes a parenthetical form, its spelling, position and punctuation are preserved.

To describe earlier ancestors whose exact generation is unknown, add an individual `FACT` with `TYPE Ancestors`. Genealib shows this description on the ancestor side of the person or inside the card if a parent line already enters it. This annotation leaves family links and kinship calculations unchanged.

## Explore and export

Select a card or search for a name. Drag to pan and use the zoom controls to change scale. **Show branch** includes related households. **Direct line** adds up to five degrees of relatives. Check **Exclude in-laws** to hide branches connected only through partners while keeping your chosen degree. Uncheck **Show partners** to hide the partners too. **Recent only** keeps people without a recorded death and the ancestors needed to connect them.

**Show partners** is on by default. If someone’s only recorded family link is to one partner, **Find a person** shows the same family as a search for that partner. The person you searched for stays selected, and relationship labels refer to them. Turn off **Show partners** to see their own line alone.

**Compare two people** shows relationships and common ancestors. The paternal and maternal line controls follow unambiguous recorded parent roles. Kinship colors and expected shared DNA are estimates derived from the recorded relationships. Adoptive links are excluded from birth lineage calculations. If a person is also a biological relative, that separate path still contributes to the estimate.

Trees and diagram exports show each person once, with solid lines to both birth and adoptive families. The chromosome buttons always follow birth lines.

In the private tree, a **red dashed line** marks uncertain parentage. To record it, add `2 STAT CHALLENGED` under the child’s `1 FAMC` link. When only one sibling has uncertain parentage, only the branch to that child is dashed. These links appear in diagrams and stay out of relationship comparisons and DNA estimates. `STAT DISPROVEN` links remain hidden.

When separate records identify a child's birth parents without a recorded partnership, their lines meet below the parents. One centered line leads to the child or to a bar shared by siblings. This works in all four layouts, whether the records come from one file or several. The original family records stay separate.

An explicit birth and an explicit adoption for the same parent and child trigger a **Conflicting parentage** warning. The link stays visible in the tree and is excluded from genetic estimates. A missing pedigree in another file does not contradict an adoption.

Without a reference, click a card or a pedigree symbol to highlight the person’s visible parents, partners, children and connecting lines. The rest of the tree fades. Click empty space or press **Esc** to clear the highlight. This works in all four layouts, even with **Kinship colors** off.

### See one tree in four layouts

In the [Bellmere family](https://genealib.com/en/?demo=sample), select **Leo Bellmere** and click **Show branch**. Choose **Basic** and follow Leo and his cousin Ruth as you switch layouts.

| Standard | Pedigree | Wildwood tree |
| :---: | :---: | :---: |
| ![Standard](docs/screenshots/bellmere-standard.webp) | ![Pedigree](docs/screenshots/bellmere-pedigree.webp) | ![Wildwood tree](docs/screenshots/bellmere-wildwood.webp) |

In **Generations**, Leo and Ruth share a row. Look up one row for their parents and another for the grandparents they share.

![The Bellmere family with one labeled row per generation](docs/screenshots/bellmere-generations.webp)

Choose **Standard**, **Generations**, **Pedigree** or **Wildwood tree** under **Layout** for whole trees and branches, or choose **Fan** after selecting a person to compare their ancestor branches in a [360-degree four-color fan chart](#compare-ancestor-branches-in-a-fan-chart). In all layouts, **Oldest at bottom** puts earlier generations below their descendants, so branches grow upward (or flips the fan vertically).

Use **Flip horizontally** to swap the left and right sides of the whole tree while keeping text and photos upright. You can combine it with **Oldest at bottom**. SVG and PDF diagrams use the same orientation.

Turn on **Diagonal branches** in any layout to slope the lines between generations. **Pedigree** keeps horizontal bars between siblings. Lines can still bend to clear a name, a card or another branch. A semicircular bridge marks a crossing and shrinks to fit tight spaces. When a diagonal crosses a sibling bar, the diagonal carries the bridge.

**Standard** starts with **Compact layout** on and **Rounded branches** off. Turn off both **Rounded branches** and **Diagonal branches** for right angles. With diagonals on, **Rounded branches** still curves the lines between partners. **Compact layout** wraps long labels and keeps siblings on the same row when space allows. On wide trees, it stacks whole branches in columns, placing shorter branches first to keep siblings closer together.

**Pedigree** gives each branch room for its descendants. Follow single-child lines vertically and look for horizontal bars where siblings branch out. Squares indicate males, circles indicate females and diamonds indicate other or unknown sex. In a names-only file, all symbols are diamonds. Names sit outside the symbols. Short codes such as `A1` and question marks fit inside. Select a symbol or press Enter on it for family details, notes and available photos. PDF and SVG diagrams keep the symbols and labels.

Pedigree normally keeps generations on separate rows. Turn on **Align branch tips** to place the last descendants of each branch on a common row within their tree. This can put people from different generations side by side.

The first generation where branches separate stays level when those lines continue. Genealib spreads the extra space evenly over the remaining generations of each shorter line, leaving room for names and connections. When recorded birth decades show how far a child falls between a parent and the end of the line, those decades guide the spacing. This only affects the drawing. You can turn alignment off to see the original generation rows.

**Wildwood tree** makes it easier to see which relatives lived around the same time, even when they belong to different generations or distant branches of the family. It groups people by birth decade and uses curved branches to show how they’re related.

Within each decade, later birth years sit farther from the root. Crowded decades can span several rows. Siblings born in different decades appear on separate rows. Partners stay together, using the birth year of the person who connects the couple to the branch. Wildwood estimates placement from family links when dates are missing. Keep **Compact layout** on for narrower cards.

When unrelated families have birth dates, Standard and Wildwood place them side by side and align their birth decades across the canvas. If a crowded decade wraps in one family, the others follow the same row breaks. Households with the same birth year stay level, even if the canvas needs to widen. A family without any birth dates keeps its own generation order. Pedigree always uses family links to place generations.

All four layouts support multiple marriages and branches that reconnect. Each partner pair has its own line, with extra lines routed below the row when partners cannot sit side by side. When a branch spans several rows, it passes between the intervening households.

Turn on **Junction dots** to mark where branches join. Dots start off unless you open Greek Mythology on its own. PDF and SVG diagrams follow this setting.

Turn on **White background** beside **Font** for a plain white tree without the dotted grid. It keeps kinship colors and applies to all four layouts, SVG exports and PDF diagrams.

Drag **Tree width** from 60% to 500% where available. To put one person at the bottom, choose **Ancestors** and set **Generations** to **All**. In **Standard** and **Pedigree**, independent branches spread out so each child sits directly below the line joining their parents. Shared ancestors can require bends. At 100% Genealib chooses the spacing automatically. In **Standard** with **Compact layout** on, Genealib tries the narrow layout first. If that would force many branches to run side by side between rows, it gives the crowded part of the tree more width. Moving right spreads out the branches. Moving left brings them closer together until the labels and connections need the remaining space. SVG and PDF diagrams use the selected width, layout and orientation.

Genealib normally centers a sibling branch halfway between its two outermost children. Pedigree gives priority to the forks nearest the branch tips. A line can meet an older sibling bar off center to keep the generations above it in a straight column. When a row wraps or several families share a person, a branch may still need to bend to clear other cards.

In Pedigree the slider moves whole columns together, keeping the symbols and names at their original size. For a compact chart, try 80% with **Diagonal branches** and **Align branch tips**. In Compact and Wildwood, moving left can wrap cards onto more rows. Wildwood keeps its birth-decade groups.

### Two mothers, two fathers and donor conception

Use one `HUSB` and one `WIFE` in `FAM` for either couple. Genealib uses each person’s `SEX` for relationship terms. For two mothers or two fathers, both parents appear in the family tree even without an adoption. Genealib leaves their genetic contributions unspecified until you record them.

In this GEDCOM excerpt, Bea and Lea are married. Both are Sam’s mothers. Sam’s mitochondrial line leads to Bea and the Y line to Jay. Jay appears separately as a donor.

<details>
<summary><strong>See the GEDCOM code</strong></summary>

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

Add one `1 _GENEALIB_PARENT` per person on the child’s record. Once you use this extension for a child, list every known genetic contribution for that child. Unspecified family parents stay connected without an inferred DNA link. Repeat for siblings as needed.

Use `EGG` or `SPERM` for a genetic parent, `PARENT` for a family parent without a genetic contribution, `EGG_DONOR` or `SPERM_DONOR` for a donor and `SURROGATE` for a gestational carrier. For two fathers, for example, you could record `SPERM`, `PARENT`, `EGG_DONOR` and `SURROGATE` on four separate links. Each ID must refer to an individual in the file. Omit unknown contributors. Other programs may ignore Genealib extensions.

### Search for a name without displaying it

Place `2 _GENEALIB_SEARCH_ONLY Y` under a `NAME` to find the person by that name or its translations. The picker shows the first unmarked name. Cards, biographies and exports omit the marked name.

<details>
<summary><strong>See the GEDCOM code</strong></summary>

```gedcom
1 NAME Lea /Vale/
1 NAME Lea /Lake/
2 _GENEALIB_SEARCH_ONLY Y
```

</details>

The name remains readable in the GEDCOM and full HTML source. Check notes, captions and other free text separately. The tag only covers that name record.

### Show an uncertain partner or parent connection

To leave a gap at one end of a partner line, edit that family's `FAM` record in your GEDCOM. Put `2 _GENEALIB_GAP ?` immediately below the `1 HUSB` or `1 WIFE` whose end should be open. Use `2 _GENEALIB_GAP Y` for an empty gap. Omit the tag for a continuous line. These two family records show the same person with two different partners.

<details>
<summary><strong>See the GEDCOM code</strong></summary>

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

In the first family the question mark appears in the gap beside `@I1@`. In the second the gap beside `@I2@` is blank. The children still connect to the remaining line. A person named `1 NAME ?` keeps their own symbol. A question mark on a line adds no person.

`_GENEALIB_GAP` is a Genealib display extension. Other applications may ignore it. Genealib lays out the full family, then shortens only the marked end of the line in the viewer and diagram exports. The tag adds no marriage and leaves the recorded parentage, kinship paths and DNA estimates unchanged. Use a family `1 NOTE` to explain the uncertainty to readers of the file.

### Views and exports

Switch between dates, dates with places and detailed cards. Keyword search includes notes, media captions, events and citations. **Map** plots explicit `PLAC / MAP / LATI` and `LONG` coordinates, with filters for event, generation, century and decade. Places without coordinates remain in the list.

Use **Font** beside **Tree width** to choose Arial, Georgia, Times New Roman or Verdana for the whole diagram. In the viewer and SVG exports, **Default** uses Georgia for names and Inter for other labels. Genealib adjusts card widths and line breaks to fit. The viewer and SVG use a fallback if the chosen font is missing on the device.

SVG keeps text editable. You can search and select PDF text with any font. For custom fonts, Genealib pairs each high-resolution label image with a searchable text layer. The font choice also applies to **Tree by family (one page)**. **One page per family** and **Book of biographies** keep their own typography.

PDF, SVG and PNG default to **As shown**. They include the portraits and shields visible on the cards. Choose **Tree only** to omit images from the diagram, **Tree with portraits** for portraits without shields, or **Portraits and biographies** to include both kinds of images and the biographies.

Open **Save as** and choose **PDF**, **SVG**, **PNG (350 dpi)** or **HTML**. In **Detailed** view with **As shown** or **Tree only** selected, you can check **Append biographies** before choosing **PDF**, **SVG** or **PNG** to include profiles and notes below the tree. The appendix starts off and does not affect **Print PDF**. With linked media available, **Include images and documents** starts on. Clear it for a text-only appendix. The appendix can include images even with **Tree only** selected. Both illustrated exports include the images behind **Show more**. The kinship legend aligns with the leftmost card on screen and in all three formats. It sits above the tree by default and below it when **Oldest at bottom** is on. Check the selection, filename and contents before sharing.

### Create a graphic

Choose **Create graphic** to turn a branch or comparison into a PNG (350 dpi), SVG or PDF. Try **Generations** with **Show partners** to follow both surnames. You can add a third descendant, count paths by ancestral family or simplify long branches. Use **Present documentary evidence** to show scans alongside your explanations and sources. Click a card to change its label or thumbnail. **Hide names and images** can cover you and up to three generations of your ancestors. Review the [sharing guide](docs/user_guide/sharing.md#make-a-graphic-in-the-viewer) before publishing.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/graphic-generations.en.webp" alt="Two cousins with both sets of parents" width="100%"><br><img src="docs/screenshots/graphic-records.en.webp" alt="Magna Carta and John’s Great Seal with their sources" width="100%"></td>
<td width="50%"><img src="docs/screenshots/graphic-paths.en.webp" alt="Two paths from Sargent Shriver to Andrew Shriver" width="100%"></td>
</tr>
</table>

In the Kennedy tour, jump to **Create a graphic** to try the first example. **Save draft** keeps the settings in a private JSON file. Reopen the same tree and media in the same language, then choose **Open draft**. You can also use Chrome or Chromium and [the CLI](docs/cli.md#graphic) or [Python](docs/api.md#export-graphic) to make the same graphic.

```sh
genealib graphic examples/kennedy/kennedy.ged --compare "Robert F. Kennedy Jr." "Maria Shriver" --partners --language en -o cousins.png
```

```python
import genealib

genealib.export_graphic(
    "examples/kennedy/kennedy.ged", "cousins.png",
    compare=("Robert F. Kennedy Jr.", "Maria Shriver"), partners=True, language="en",
)
```

### Explore the offline map

Open **Map** to see family events on a world map. Choose **Fit pins** to frame the mapped events, or choose a place from the list to zoom to it. Drag to pan. Use the mouse wheel, pinch, double-click or use the zoom buttons to reveal rivers, lakes, regions, cities and smaller towns. Family pins and their labels take priority when space is limited.

Borders show modern geography even when you filter by a historical date. Regional coverage varies by country. In Spain the map shows province boundaries and town names, without comarca or municipal boundaries. The map uses localized names where available. These background labels never supply coordinates for family events.

The standalone page contains the compressed map and unpacks it the first time you open **Map**. Browsers without gzip decompression show a basic coastline and the same family pins. No map server or location search service receives your data.

### Map places without coordinates

In **Map**, choose **Add coordinates** when there are unlocated places. Genealib itself works offline and never sends your tree to an online or AI service.

1. Filter the map if needed. Leave **Locations only (JSON)** selected and review the list. Uncheck private addresses and any sensitive text stored in place names. Genealib remembers these exclusions until you close the tree. **Export missing locations** saves each checked original place name once, with blank coordinates. It omits separate names, dates, addresses, notes and family links.
2. Fill in the JSON by hand or use **Copy AI prompt** and send the prompt and reviewed JSON to an assistant such as ChatGPT. Keep the exact place names. Use signed decimal degrees, negative for south or west. Leave both values as `null` for uncertain locations.
3. Choose **Import coordinates** and review the proposed latitude and longitude against the sources. Uncheck uncertain matches, especially when different towns share a name. **Apply coordinates** fills missing values for every exact match in the tree, including events outside the current filters. Genealib skips conflicting entries and preserves existing coordinates.

The imported pins last until you close the tree or clear them. Keep the completed JSON to import again. The original GEDCOM stays unchanged.

For a separate GEDCOM with coordinates included, **Full tree (GEDCOM)** offers a different prompt to use with your own file. Check the entire file for private information before sharing it. Review the returned copy and open it as a new tree.

<!-- branch-reading -->
### Read a large branch

In the [Kennedy family](https://genealib.com/en/?demo=kennedy), choose **John F. Kennedy**, **Ancestors**, then **Generations** under Layout. Each row represents a generation. Turn off **Label generations** if you prefer just the cards.

Select John Francis Fitzgerald to see one shortest path back to JFK. Click the background to clear it. **Fold branch** hides relatives reached only through this card. Click its **+** count to unfold it. A shared ancestor visible through another path stays on screen. Use **Compare two people** for all paths.

Open **Reading and spacing** for wider cards, extra space between cards or rows, larger text and fewer portraits. With **Adapt detail to zoom**, zoom out to reduce cards to names, then back in for dates, portraits and the chosen detail. Drag the **Navigation map** to pan. Turn off **Trace to reference** to highlight immediate relatives.

For a multi-page tree choose **Print PDF → Tree by branch (multiple pages)**. Start with the direct line and close family, then follow the page links and the branch index. A3 fits larger groups than A4. Folding is reversible in a normal HTML tree. Use a selection-only export to omit hidden records.

<!-- /branch-reading -->

### Print on A4 or A3

In the [Kennedy family](https://genealib.com/en/?demo=kennedy), select **John F. Kennedy** and choose **Ancestors**. Set **Generations** to **4**. In **Print PDF**, choose **Tree by family (one page)**, select **A4** and include birth and death years. The preview shows all 27 people on one sheet. [View screenshot](docs/screenshots/kennedy-print.en.webp).

**Print PDF** opens with **Current diagram** selected. The current diagram fits on one sheet in all five layouts.

- **Current diagram** fits the entire drawing, including its legend, on one sheet. Genealib chooses portrait or landscape automatically. For small type, try **Tree by family**, A3 or a smaller branch.
- **Tree by family** groups parents, partners and children in numbered blocks. Each block stays in one column. An arrow beside a name gives the number of another family that includes that person. The preview shows the page and name size. You can add years of birth and death when available.

The separate **One page per family** and **Book of biographies** options produce reference documents. The book includes an alphabetical index.

### Find a relationship

Choose a person and select **Show branch**. Cards describe each person relative to the branch reference. In **Compare two people**, the first person is the reference. The default scope shows **All paths to shared ancestors**. Choose **Closest common ancestors** for a shorter view. **Search by keyword** also matches relationship labels, including people outside the current view. Try `paternal first cousin` with Leo Bellmere as the reference and "Show branch" mode in the fictional example.

**Through one shared ancestor** lists people where two lines of descent first meet. A path stops at that meeting, so earlier generations appear only if another pair of paths reaches them independently. Choosing a name narrows the diagram and its relationship labels to that branch. The numbers beside the two people count distinct paths to the selected ancestor, even when several paths have the same relationship label. Showing partners adds context without changing the counts.

To trace both sides of a shared couple further back, turn on **Show earlier generations** under **Scope**. Select one shared ancestor to follow only that person’s lines. [Try it with the Kennedy brothers](docs/user_guide/relationships.md#show-earlier-generations).

To show another generation, choose **Children only** under either or both names. Choose **All descendants** to follow a branch further. The relationship still describes the original pair. [Try it with Martin and Nora Bellmere](docs/user_guide/relationships.md#show-children-below-either-person).

When no common ancestor is recorded, **All paths to shared ancestors** shows every equally short route through recorded family links, including partners. **Closest common ancestors** selects one shortest route. Turn off **Show partners** to hide extra partners while keeping everyone on the selected routes. Compare Henry VIII and Charles Brandon in the British tree. Brandon married Henry’s sister Mary Tudor. You can follow the siblings through either parent, Henry VII or Elizabeth of York.

For a longer example, compare Pelagius of Asturias and Felipe VI of Spain in the Spanish demo. Ermesinda, daughter of Pelagius, married Alfonso I of Asturias, linking her family to the descendants of Peter of Cantabria.

The comparison lists every relationship above the tree. A recorded partnership comes first, including a past marriage or an engagement. Family relationships follow, starting with the closest. Select **Closest only** to shorten the list and **All relationships** to reopen it. For example, compare Ferdinand VII of Spain with Maria Luisa of Spain in the Spanish demo. She was his paternal aunt and also his maternal first cousin once removed. Keyword search finds either relationship.

Cards show the first relationship on one line. A **+1** means there’s one more relationship. Select the count to see the full list for that person, or turn on **All relationships on cards** to show every relationship throughout the tree. When the same term occurs twice, the card also shows the paths that distinguish them. Printed diagrams and SVG and PDF exports follow the card setting.

- **Ancestors and cousins.** Maternal and paternal describe the reference person's side of the family when the recorded parent roles establish it. Cousin labels include degree and removals. Two distinct shared ancestral couples at matching distances can produce a double cousin label. **All paths to shared ancestors** shows both routes.
- **Distant relatives.** English labels keep `great-` and `great-great-`, then count the repeats with `3rd great-`, `4th great-` and so on. For example, a `3rd great-grandmother` is five generations back. The same rule applies to descendants, aunts, uncles, nieces and nephews.
- **Partners and in-laws.** Marriage, engagement, divorce and annulment records refine the partner label. Widow, widower and late spouse labels require a marriage and death dates that establish who survived whom. In-law and by-marriage terms follow partner links, including a former partner where recorded.
- **Stepfamilies and placements.** A step relationship can be recorded explicitly or inferred when both parents are known and a parent married someone else after the child's birth and during the child's lifetime. The viewer follows at most one step or foster link per side of a relationship.
- **Adoptions.** Use `FAMC` with `PEDI ADOPTED` or link an individual’s `ADOP` event to a family with `FAMC`. A nested `ADOP HUSB` or `ADOP WIFE` identifies a single adopter. A partner needs their own evidence of parentage. The viewer keeps successive adoptions, shows their recorded dates and places in the details, and follows adoptive relationships across generations.
- **Other relationships.** Recorded associations can identify twins and other multiple births, godparents, guardians and wards. A shared birthday alone is insufficient. Social roles and placements do not add shared DNA or birth ancestors.

Labels use neutral wording when sex is unspecified. If there’s no term for a recorded connection, the viewer shows the path and omits the relationship label.

## Privacy

Choose **Hide addresses** in **Tree options** or **Map options and export** to keep dates and towns visible while hiding GEDCOM event addresses and their citations. The two checkboxes stay in sync. Clear either one to restore the details. This setting also applies to keyword searches and new exports. A saved HTML copy omits the hidden fields, so reopen the original tree to recover them.

Use `--hide-addresses` with `tree`, `view` or `map`, or pass `hide_addresses=True` in Python. Genealib also masks some street references in notes, citations and media descriptions. Review free text, place names, exact coordinates and attached files before sharing. They can still identify a home.

Both genealib.com and the downloaded viewer process your files locally in your browser. By default you see the full tree, including living people and restricted records. For a limited view, check **Limit the view to names of deceased people** before opening a file.

The filter keeps primary names and their translations for named people with an explicit or dated death in every matched record. It omits conflicting death assertions, restricted people and families, disputed child links, alternate names, separate nicknames, dates, notes, media and citations. Eligible family connections remain visible without adoption labels, events or conflict warnings. Names and connections can still identify relatives. Review every export before sharing it.

To keep the family structure, choose **Keep the tree and replace living people with numbered placeholders** before opening the files. Anyone without a confirmed death in every matching record appears as **Private 1**, **Private 2** and so on. Restricted people and families are omitted. The viewer and exports use only names and family connections. Both privacy modes skip manual matching and media. Relationships can still identify people.

Build the same view offline with `python3 scripts/build_viewer.py --input family.ged --anonymize`. The resulting `local/anonymized.html` omits the original names of masked people.

Keep personal files outside the checkout when possible. Git ignores local builds, GEDCOM imports and common media formats. The public demo files, their portrait and document directories and the distributable page are tracked exceptions. Never put personal data in those files. A Git ignore rule cannot protect a file already in history.

## CLI and Python API

### Install the CLI and Python library

**The browser, CLI and Python API have feature parity for tree layouts, searches, comparisons, lineage tracing, maps and exports.**

Read the [CLI and Python manual](https://genealib.com/docs/), try the [Kennedy quickstart](https://genealib.com/docs/quickstart.html) or point your assistant to the [guide for AI agents](https://genealib.com/docs/agents.html).

**Python and CLI.** In a Python 3.9+ virtual environment, install both the library and the `genealib` command from [PyPI](https://pypi.org/project/genealib/).

```sh
pip install genealib
```

**CLI only.** To run `genealib` from any folder, you can install it separately with [uv](https://docs.astral.sh/uv/getting-started/installation/).

```sh
uv tool install genealib
```

**Try it on your tree.** Replace `family.ged` with the path to your GEDCOM file. The first command lists the available commands. The second saves an interactive tree you can open offline.

```sh
genealib --help
genealib tree family.ged -o tree.html
```

Open `tree.html` in your browser. It can contain the whole tree, so [check what’s included](https://genealib.com/docs/user_guide/sharing.html) before sharing it.

See the [installation guide](https://genealib.com/docs/installation.html) for setup from source or the [CLI reference](https://genealib.com/docs/cli.html) for more commands. Run the examples below from the repository root so the paths to the sample trees work.

### [Map the Spanish monarchy](#map-the-spanish-monarchy)

Map exports work offline without a browser or Node.js. Detailed geography is on by default. These examples turn it off to match the image.

#### Command line (CLI)

```sh
genealib map examples/royals/spain.ged -o spain.svg --title "Spanish monarchy" --century 18 --no-detailed
genealib map examples/royals/spain.ged -o spain.pdf --title "Spanish monarchy" --century 18 --no-detailed
```

#### Python API

```python
import genealib

tree = "examples/royals/spain.ged"
genealib.export_map(tree, "spain.svg", title="Spanish monarchy", century=18, detailed=False)
genealib.export_map(tree, "spain.pdf", title="Spanish monarchy", century=18, detailed=False)
```

Use your own GEDCOM path and title to map another family. Omit the century to include all dates. For births only, use `--event BIRT` or `event="BIRT"`. Both methods read the full file, including living people, and plot only named places with valid coordinates. Check the locations before sharing.

#### Reuse a map area

Zoom or pan, then select **Copy map bounds**. The four numbers describe two corners, southwest and northeast, each in latitude and longitude order. Paste them into **Map options and export** and choose **Apply bounds**, or use them below. These bounds give 38 events at 16 locations. Omit them to fit all pins.

```sh
genealib map examples/royals/spain.ged -o iberia.svg --century 18 --bounds 35 -10 44 5
genealib map examples/royals/spain.ged -o iberia.html --century 18 --bounds 35 -10 44 5
```

```python
genealib.export_map(tree, "iberia.svg", century=18, bounds=((35, -10), (44, 5)))
genealib.export_map(tree, "iberia.html", century=18, bounds="35 -10 44 5")
```

| Filter | CLI | Python |
| --- | --- | --- |
| Decade | `--decade 1780` | `decade=1780` |
| Births | `--event BIRT` | `event="BIRT"` |
| Place | `--place Madrid` | `place="Madrid"` |
| One person | `--person "Felipe VI of Spain"` | `person="Felipe VI of Spain"` |
| Parents | `--reference "Felipe VI of Spain" --generation -1` | `reference="Felipe VI of Spain", generation=-1` |
| Search | `--search Madrid` | `search="Madrid"` |
| Language and extra layers | `--language es --detailed` | `language="es", detailed=True` |

Use `unknown` for an undated century and `other` for relatives outside the direct line. A negative generation goes up, a positive one goes down, and 0 selects the reference person. Repeat `--person` or pass a list. The branch and comparison options below also work on maps, like **Current tree** in the viewer.

```sh
genealib map family.ged --data events.json --export-missing locations.json
genealib map family.ged --coordinates locations.json -o family.pdf
```

```python
report = genealib.map_data("family.ged")
places = report["missing"]
genealib.export_map("family.ged", "family.pdf", coordinates="locations.json")
```

The JSON report includes names, dates, pins, decade counts and proposed matches. It can include living people. To share only missing places, use the locations file. Review place names for sensitive text and exclude any with `--exclude-place` or `exclude=[...]`. Fill in `latitude` and `longitude`, then pass the reviewed JSON with `--coordinates` or `coordinates=`. This leaves the GEDCOM unchanged.

### Search, compare and export trees

Choose one or more GEDCOMs in file order. Validation uses Node.js 18 or later. The installed Python package runs queries and builds interactive pages offline. Tree PDF and SVG exports use an installed Chrome or Chromium in headless mode for the same text measurements as the viewer. Set `GENEALIB_CHROME` to the executable if needed.

```sh
genealib validate examples/royals/spain.ged
genealib view examples/royals/spain.ged
genealib tree examples/kennedy/kennedy.ged --find JFK --data results.json
genealib tree examples/royals/britain.ged --search "Magna Carta"
genealib tree examples/royals/spain.ged --focus "Felipe VI of Spain" --scope ancestors --generations 3 --selection-only -o branch.html
genealib tree examples/kennedy/kennedy.ged --focus "John F. Kennedy" --layout pedigree --diagonal --align-tips --width 65 -o pedigree.pdf
genealib tree examples/royals/spain.ged --focus "Felipe VI of Spain" --layout fan --generations 6 -o fan.pdf
genealib tree examples/kennedy/kennedy.ged --focus "Bobby Shriver" --scope chrY-chrMT --view basic --no-compact --diagonal -o lines.svg
genealib tree examples/royals/britain.ged examples/royals/spain.ged --compare "Felipe VI of Spain" "Charles III" --through "Queen Victoria" --no-partners -o paths.pdf
```

```python
import genealib

kennedy = "examples/kennedy/kennedy.ged"
royals = ["examples/royals/britain.ged", "examples/royals/spain.ged"]
counts = genealib.validate(royals)
genealib.view(kennedy, "kennedy.html", open_browser=False)
results = genealib.tree_data(kennedy, find="JFK")
genealib.export_tree(royals[1], "branch.html", focus="Felipe VI of Spain",
                     scope="ancestors", generations=3, selection_only=True)
matches = genealib.tree_data(royals[0], search="Magna Carta")
genealib.export_tree(kennedy, "pedigree.pdf", focus="John F. Kennedy", layout="pedigree",
                     diagonal=True, align_tips=True, width=65)
genealib.export_tree(royals[1], "fan.pdf", focus="Felipe VI of Spain", layout="fan", generations=6)
genealib.export_tree(kennedy, "lines.svg", focus="Bobby Shriver", scope="chrY-chrMT",
                     view="basic", compact=False, diagonal=True)
genealib.export_tree(royals, "paths.pdf", compare=("Felipe VI of Spain", "Charles III"),
                     through="Queen Victoria", partners=False)
```

Keyword searches cover the whole tree in the selected privacy mode. Each result’s `in_view` flag tells you whether the person is on the diagram. To search only that diagram, choose **Current view only**, use `--search-scope visible` or set `search_scope="visible"`.

Select a person and choose **Ancestors** or **Descendants**. Both start at three generations with partners off. Move **Generations** to change the depth or show **All**. To follow one line further, select a person on the edge and click **Expand here**. Moving the slider resets individual expansions. Use `--expand "Name"` or `expand=["Name"]` to do the same in code. These filters also work on maps.

**Save as → HTML** creates an offline interactive tree containing only the people on the diagram. Even **Show full tree** stays within that selection. Check notes, sources and photos for references to others before sharing. With the CLI or Python, use `--selection-only` or `selection_only=True`. Regular tree and map HTML exports keep the entire tree in the chosen privacy mode. Use `--filtered` for deceased names only or `--anonymize` to replace living people with numbered placeholders. Check personal JSON reports before sharing.

Use [**Copy code**](https://genealib.com/docs/user_guide/trees.html#reproduce-a-viewer-setup) on the tree, map or print panel to preview your settings and choose **Copy as CLI** or **Copy as Python**. Run sample commands from the repository root. For local files, check the relative paths and keep the input order. If you imported map coordinates, save the accompanying `coordinates.json` too.

Use `genealib tree --help` and `genealib map --help` for [the full list of options](https://genealib.com/docs/options.html). Python uses underscores for hyphens in option names, for example `white_background=True` or `partners=False`. For a closer look at a proposed match, check the names and evidence in `suggestions`. Accept a reviewed pair with `--match 1:I1 2:I8` or `matches=[("1:I1", "2:I8")]`. The numbers identify the files in input order. Use `--match-all` or `matches="all"` to accept compatible suggestions in one pass. The default, `--match-none` or `matches="none"`, keeps only automatic ID matches.

## Contributing demo content

Use only public domain or CC0 material from outside the project, e.g., Chronoplex has available family trees online but its own terms of use and copyright restrictions. The [source list](examples/SOURCES.md) distinguishes reusable material from historical references. Keep originals outside the checkout and optimize portraits into small WebP thumbnails before adding them to Git.

## Build and test

The checked-in page is ready to use. To rebuild it from the sources in `scripts/`, run the following command with Python 3.9 or later.

```sh
python3 scripts/build_viewer.py
```

The default build checks SHA-256 digests for all six GEDCOM files and the ordered set of referenced images and previews in each demo directory. It also checks that every historical demo image has a matching Commons credit declaring public domain or CC0. Each distinct image is embedded once. The default build never looks for a personal tree. The validator and tests use Node.js 18 or later. Install the Python package to test the CLI and API. Set `GENEALIB_TEST_RENDER=1` to include tree exports with local Chrome or Chromium.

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

The validator checks file structure, identifiers, pointers and reciprocal family links. The viewer also accepts family records without reciprocal individual links. The importer reads a subset of GEDCOM for display. Keep the original file as the authoritative copy.

To create a page that opens directly to one or more trees, pass the inputs together after `--input`. These examples generate `local/index.html` and `local/filtered.html` respectively.

```sh
python3 scripts/build_viewer.py --input family.ged
python3 scripts/build_viewer.py --input family.ged relatives.ged --filtered
```

Both pages contain data. They are separate from the distributable `index.html`. These builds embed the imported records only. Open the folder in the browser to include linked media.

### Refresh the offline map

Ordinary builds use the three compressed files in `scripts/vendor/`. To refresh them, gather the Natural Earth 1:10m shapefile archives and GeoNames extracts listed in [map.LICENSE](scripts/vendor/map.LICENSE) in a separate directory. Keep the country ZIPs in its `alternatenames/` subdirectory. Run the following commands using that directory as the input.

```sh
python3 scripts/pack_map.py /path/to/map-sources
python3 scripts/build_viewer.py
```

The packer uses only the Python standard library. When updating the source data, refresh the source versions and hashes in the notice and check the label count in [the map tests](tests/map_atlas.test.js).

## License and bundled assets

Genealib uses the [GNU Affero General Public License v3](LICENSE). Open **Genealib license (AGPLv3)** on the welcome screen to read the full text offline. Each standalone page also embeds the [third-party notices](scripts/vendor). When distributing the viewer, provide the corresponding source under the AGPL. The software, fonts and map data have their own licenses, separate from the public domain and CC0 policy for demo inputs.

- jsPDF 4.2.1 and svg2pdf.js 2.8.1 provide PDF output. The bundles omit source map references and the unused jsPDF language metadata plugin.
- The viewer and manual use [Inter](scripts/vendor/inter/Inter.LICENSE) under the SIL Open Font License 1.1.
- DejaVu Sans and Serif from dejavu-fonts-ttf 2.37.3 supply PDF fonts.
- [Natural Earth physical](https://www.naturalearthdata.com/downloads/10m-physical-vectors/) and [cultural](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) layers at 1:10m provide land, lakes, rivers, borders, regions and selected labels. The fallback uses [1:110m land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/). Both scales are [public domain](https://www.naturalearthdata.com/about/terms-of-use/).
- Settlement labels are adapted from [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Genealib selects fields from [cities500 and alternative names](https://download.geonames.org/export/dump/), rounds map coordinates to thousandths of a degree, groups labels by zoom level and compresses the data. Family coordinates keep their original precision.
