[English](../README.md) | [Español](README.es.md) | [Català](README.ca.md) | [Русский](README.ru.md) | [Ελληνικά](README.el.md) | [¿Echas en falta algún idioma?](#idioma)

# Genealib

**[Abre genealib.com](https://genealib.com/es/)** | **[Documentación en inglés](https://genealib.com/docs/)**

**Tu árbol genealógico es privado y se queda en tu dispositivo.** La web funciona íntegramente en tu navegador. No hace falta descargar ni instalar nada. Genealib no envía tus archivos a ningún servidor ni guarda copias.

Con Genealib puedes [buscar un apellido o una palabra clave en todo el árbol](#busca-un-apellido-o-una-palabra-en-todo-el-árbol), [seguir las líneas paterna y materna](#sigue-el-cromosoma-y-y-el-adn-mitocondrial), [recorrer la historia de tu familia en el mapa](#mapa-de-la-monarquía-española) y guardar el árbol en PDF, SVG o PNG. No hace falta que te crees una cuenta, que sepas programar ni que tengas tu propio árbol. Para cambiar de idioma, haz clic en el globo terráqueo de arriba a la derecha.

**Python y línea de comandos** · `pip install genealib` · [Instalación y ejemplos de la CLI](#instala-la-cli-y-la-biblioteca-de-python)

**Empieza con un ejemplo.** Pulsa **Ver cómo funciona** para hacer una visita guiada por el árbol de los Kennedy. Prueba los controles de cada paso o pulsa **Siguiente** para ver otro ejemplo. En el último paso, pulsa **Volver al inicio**.

**¿Ya tienes tu árbol?** En la pantalla de inicio, haz clic en **Elegir archivos**, selecciona tu [archivo GEDCOM](https://articles.familysearch.org/hc/es/articles/41700508794139--Qu%C3%A9-es-un-archivo-GEDCOM) (por ejemplo, `family.ged`) y pulsa **Abrir**.

<details>
<summary><strong>¿Cómo descargo mi árbol genealógico?</strong></summary>

<a name="download-gedcom"></a>Exporta una copia de tu árbol en formato **GEDCOM** (`.ged`). El árbol original se queda donde está. Haz clic en el nombre de la web o del programa que usas para ver las instrucciones completas.

| Web o programa | Cómo guardar un archivo GEDCOM |
| --- | --- |
| [Ancestry](https://help.ancestry.com/hc/es-mx/articles/53933352542867-C%C3%B3mo-cargar-y-descargar-%C3%A1rboles?geo-lang=es) | Solo el propietario del árbol puede exportarlo. Abre el árbol y pulsa los tres puntos de la izquierda. Elige **Configuración del árbol → Exportar árbol → Exportar**. Cuando esté listo, pulsa **Descargar tu archivo GEDCOM**. |
| [MyHeritage](https://www.myheritage.com/help/es/articles/12851866-como-descargo-exporto-un-archivo-gedcom-de-mi-arbol-familiar-desde-mi-sitio-familiar) | En tu sitio familiar, ve a **Árbol familiar → Administrar árboles**. Pulsa **Exportar a GEDCOM** junto al nombre de tu árbol y luego **Comenzar la exportación**. Recibirás el enlace de descarga por correo electrónico. Si creaste el árbol en [Family Tree Builder](https://www.myheritage.com/help/es/articles/12851975-como-puedo-exportar-un-archivo-gedcom-desde-el-family-tree-builder), abre el programa y elige **Archivo → Exportar GEDCOM**. |
| [FamilySearch](https://articles.familysearch.org/hc/es/articles/41603549884187--C%C3%B3mo-creo-un-archivo-GEDCOM) | El Árbol Familiar no permite descargar un GEDCOM directamente. Una opción es [crear un archivo nuevo en RootsMagic](https://help.rootsmagic.com/RM12/creating-a-new-database.html), elegir **Download from an online tree → FamilySearch** e iniciar sesión. Una vez importado el árbol, elige [**Export Data → GEDCOM File**](https://help.rootsmagic.com/RM12/exporting-data.html). |
| [Geneanet](https://es.geneanet.org/ayuda/como-exportar-su-arbol-genealogico-geneanet) | Ve a **Árbol genealógico → Import/Export y otras herramientas → Descarga**. Selecciona la versión actual de tu árbol, elige el formato **GEDCOM** y la codificación **UTF-8** y descarga el archivo. |
| [Findmypast](https://www.findmypast.co.uk/help/articles/206598369) | Ve a **My Family Tree → View all trees**. Pulsa el icono **Export tree** a la derecha de tu árbol. Si aparece **Download tree**, púlsalo. |
| [Gramps](https://gramps-project.org/wiki/index.php/Gramps_6.0_Wiki_Manual_-_Manage_Family_Trees#Exporting_data) | Abre tu árbol y pulsa **Ctrl+E** (**⌘+E** en Mac) para exportarlo. En el asistente, selecciona **GEDCOM**, revisa los filtros de privacidad, elige el nombre y la carpeta del archivo y pulsa **Aplicar**. |

Si has descargado un ZIP, descomprímelo primero. En [genealib.com](https://genealib.com/es/), pulsa **Elegir archivos** y selecciona el archivo `.ged`. Genealib lo lee en tu navegador.

**¿Dónde están mis fotos?** El GEDCOM puede contener enlaces a fotos y documentos. Si quieres conservarlos, descárgalos por separado. Genealib no los descarga de internet.

</details>

<details>
<summary>Cómo abrir Genealib sin conexión a internet (opcional)</summary>

Descarga el visor si quieres abrirlo más tarde sin conexión a internet. Tus archivos se quedan en tu dispositivo tanto si usas genealib.com como si usas la copia descargada.

### Si nunca has usado una herramienta como esta ni te has descargado un repositorio de código

1. Haz clic en **[Descargar Genealib (ZIP)](https://github.com/davidbonet/genealib/archive/refs/heads/main.zip)**. Se descargará un solo archivo llamado `genealib-main.zip`. Si te pregunta dónde guardarlo, elige **Descargas**.
2. **Abre la carpeta de descargas.** En Windows, haz clic en la carpeta amarilla para abrir el **Explorador de archivos**. En Mac, haz clic en la cara sonriente para abrir el **Finder**. A la izquierda, haz clic en **Descargas**.
3. **Descomprime el archivo ZIP.**
   - En **Windows**, haz clic con el botón derecho sobre `genealib-main.zip` (la carpeta con cremallera), elige **Extraer todo** y pulsa **Extraer**.
   - En un **Mac**, haz doble clic en `genealib-main.zip`. Si ya ves una carpeta llamada `genealib-main`, el Mac ya lo ha hecho por ti.
4. **Abre la nueva carpeta `genealib-main`.** Si dentro hay otra carpeta con el mismo nombre, ábrela también. Haz doble clic en **`index.html`**. Puede que solo veas **`index`** con el icono del navegador. Genealib se abrirá en el navegador.

**La próxima vez** solo tienes que hacer doble clic en `index.html` en tu ordenador. No hace falta instalar nada y puedes usar Genealib sin conexión a internet.

**¿Ves código en vez del árbol?** Busca `index.html` en la carpeta que descomprimiste en el paso 3. Haz clic con el botón derecho sobre el archivo, elige **Abrir con** y selecciona un navegador como Chrome, Edge, Firefox o Safari.

**¿No se ha descargado el archivo ZIP?**

1. Abre la [lista de archivos de Genealib en GitHub](https://github.com/davidbonet/genealib) en una pestaña nueva. Justo encima de la lista, a la derecha, haz clic en el botón verde **Code**.
2. Haz clic en **Download ZIP**, casi al final del menú. Cuando termine la descarga, vuelve al paso 2 de la guía de arriba.

![La primera flecha señala el botón verde Code, encima de los archivos. La segunda señala Download ZIP en el menú.](github-download.svg)

</details>

## Explora los ejemplos

| [![La reina Victoria y su familia en el árbol de las tres casas reales](screenshots/combined-royals.es.webp) **Explora un árbol de 1216 personas**](#combina-tres-casas-reales) | [![Felipe VI con sus padres y sus abuelos](screenshots/felipe-ancestors.es.webp) **Céntrate en una sola rama**](#muestra-solo-a-los-padres-y-abuelos) | [![Cinco caminos desde la reina Victoria hasta Felipe VI y Carlos III](screenshots/victoria-paths.es.webp) **Descubre qué une a dos familiares**](#sigue-cinco-vías-desde-la-reina-victoria) |
| :---: | :---: | :---: |
| [![Tres familiares resaltados al buscar Mercer](screenshots/bellmere-surname.es.webp) **Busca un apellido o una palabra clave**](#busca-un-apellido-o-una-palabra-en-todo-el-árbol) | [![Las líneas paterna y materna de Bobby Shriver](screenshots/shriver-branches.es.webp) **Sigue el cromosoma Y y el ADN mitocondrial**](#sigue-el-cromosoma-y-y-el-adn-mitocondrial) | [![Nacimientos y defunciones de la familia real española en el siglo XVIII](screenshots/spanish-monarchy-map.es.webp) **Recorre tu historia familiar en el mapa**](#mapa-de-la-monarquía-española) |
| [![Biografía de Juan sin Tierra con la Carta Magna y el gran sello real](screenshots/john-biography.es.webp) **Explora biografías y documentos**](#explora-documentos-en-biografías-y-matrimonios) | [![Leo Bellmere y su familia en el diagrama de pedigrí](screenshots/bellmere-pedigree.es.webp) **Mira el mismo árbol de cuatro formas**](#mira-el-mismo-árbol-de-cuatro-formas) | [![Vista previa de 27 personas agrupadas por familias](screenshots/kennedy-print.es.webp) **Exporta una rama en PDF**](#imprime-en-a4-o-a3) |
| [![Abanico de Carlos II resaltando las 14 apariciones de Juana I de Castilla](screenshots/charles-fan-hover.es.webp) **Compara las ramas en modo abanico**](#compara-las-ramas-en-modo-abanico) | [![Felipe VI y su padre con sus escudos de armas](screenshots/shields.es.webp) **Muestra escudos de armas**](#escudos-de-armas) | [![Dos primos Kennedy con ambos pares de padres](screenshots/graphic-generations.es.webp) **Crea un gráfico para compartir**](#crea-un-gráfico) |

## Empieza tu árbol genealógico

Ya sé que quieres hacer tu árbol genealógico, pero estás muy liado, no sabes por dónde empezar o nunca has oído hablar de [GEDCOM](https://articles.familysearch.org/hc/es/articles/41700508794139--Qu%C3%A9-es-un-archivo-GEDCOM) (`.ged`), el formato de archivo que lee Genealib. O a lo mejor llevas todo este tiempo dejándolo para mañana.

Igual que la IA te puede hacer un documento de Word, preparar unas diapositivas o escribir código, **también te puede crear el archivo de tu árbol genealógico** (`family.ged`). Luego solo tienes que arrastrar el archivo a Genealib para ver tu árbol, jugar con los distintos diseños y exportarlo en PDF, SVG o PNG.

Enséñale a tu IA este repositorio y sus [árboles de ejemplo](../examples/). Cuéntale lo que sepas con tus propias palabras, aunque solo sea «Mi madre se llama Ana Ruiz. Sus padres eran Rosa Gil y Luis Ruiz». También puedes adjuntar documentos familiares, como partidas de nacimiento o notas escritas a mano. Si quieres, te prepara el `family.ged`.

**Un prompt que puedes copiar**

> Mira https://github.com/davidbonet/genealib para ver cómo se puede estructurar el archivo de un árbol genealógico. Usa mis notas y los documentos que adjunte para crear un archivo GEDCOM para Genealib que pueda descargar con el nombre de `family.ged`. Omite los datos que no se conozcan y pregúntame si encuentras información contradictoria.

Descarga el archivo `family.ged` del chat. Abre [genealib.com](https://genealib.com/es/), haz clic en **Elegir archivos** y selecciona `family.ged` para comprobar los nombres y los parentescos. Cuando ves, exploras o exportas tu árbol con Genealib, todo se hace en local, en tu navegador.

Si quieres que se encargue tu asistente de IA, con [la CLI y la biblioteca de Python de Genealib](#instala-la-cli-y-la-biblioteca-de-python) es mucho más cómodo y rápido ir probando cambios. Tu asistente puede editar `family.ged`, comprobar los parentescos y exportar un PDF nuevo después de cada cambio. Ni siquiera necesitas usar herramientas de navegador.

¿No entiendes la letra? [Prueba a leer con IA un árbol manuscrito del archivo de Cádiz](https://genealib.com/docs/family-tree/es/start.html#lectura-paleográfica-con-ia).

<!-- family-research -->

## ¿Dónde puedo encontrar a más familiares?

¿Sabes más o menos cuándo y dónde se casaron tus abuelos? Prueba a buscar su acta de matrimonio. Con un poco de suerte, encontrarás los nombres de cuatro de tus bisabuelos de una sola vez.

- **Busca en los registros históricos.** Empieza por [FamilySearch](https://www.familysearch.org/es/search/), que es gratis. En [Ancestry](https://www.ancestry.com/search/) y [MyHeritage](https://www.myheritage.com/research) también hay censos, partidas de nacimiento y mucho más. Para consultar algunos registros necesitas una suscripción.
- **Mira quién más está investigando tu familia.** Prueba a buscar un apellido y un pueblo en [Geneanet](https://es.geneanet.org/), [WikiTree](https://www.wikitree.com/) o [Geni](https://www.geni.com/). Si tienes antepasados judíos, [JewishGen Family Finder](https://www.jewishgen.org/jgff/) te ayuda a encontrar a otras personas que investigan el mismo apellido o lugar.
- **¿Sabes dónde enterraron a alguien de tu familia?** Prueba con [Find a Grave](https://www.findagrave.com/). En la foto de una lápida quizá encuentres otro nombre o una fecha.

Si encuentras a alguien en otro árbol, comprueba las fechas, los lugares y los parentescos en los documentos originales antes de añadirlo a `family.ged`. En un mismo pueblo puede haber dos personas que se llamen igual.

<details open>
<summary><strong>Dónde buscar por país o región</strong></summary>

Busca donde vivía tu familiar en aquella época, aunque después se mudara. Si no lo ves en la tabla, [busca por lugar en FamilySearch](https://www.familysearch.org/es/search/location/list). Los registros disponibles varían según el municipio y el año.

| País o región | Por dónde empezar | Qué buscar |
| --- | --- | --- |
| Alemania y Austria | [Matricula Online](https://data.matricula-online.eu/en/) | Libros parroquiales por localidad y año |
| Andalucía | [@rchivAWeb](https://ws096.juntadeandalucia.es/archivaWeb/searchSimple) | Prueba con el municipio y *protocolos notariales* para localizar testamentos o capitulaciones matrimoniales |
| Aragón | [DARA](https://www.sipca.es/dara/censos/index.jsp) | Busca el censo electoral del municipio. Las mujeres aparecen a partir de 1932 |
| Argentina | [Archivo General de la Nación](https://www.argentina.gob.ar/interior/archivo-general-de-la-nacion/consulta-de-antecedentes-migratorios) | Pasajeros que llegaron en barco al puerto de Buenos Aires entre 1882 y 1937 |
| Australia | [Trove](https://trove.nla.gov.au/) | Anuncios de nacimientos, bodas y defunciones en la prensa local |
| Bélgica y Países Bajos | [Open Archives](https://www.openarchieven.nl/) | Prueba con los apellidos de ambos cónyuges para encontrar su matrimonio |
| Brasil | [Museu da Imigração](https://museudaimigracao.org.br/acervo/registro-de-matricula) | Busca por apellido a las familias que pasaron por la hospedería de inmigrantes de São Paulo |
| Canadá | [Library and Archives Canada](https://recherche-collection-search.bac-lac.gc.ca/eng/census/index) | Censos de 1825 a 1931. Fíjate en quién más vivía en la misma casa |
| Canarias | [Jable (ULPGC)](https://jable.ulpgc.es/), [Biblioteca Virtual de Prensa Histórica](https://prensahistorica.mcu.es/es/consulta/busqueda.do) | Busca un apellido y *esquela* en la prensa local para encontrar los nombres de otros familiares |
| Cataluña | [Arxius en línia](https://arxiusenlinia.cultura.gencat.cat/) | Busca el municipio y *padró d’habitants* para ver quién vivía allí |
| Chile | [FamilySearch](https://www.familysearch.org/es/search/collection/1630787) | Registros civiles de nacimientos, matrimonios y defunciones |
| China | [FamilySearch](https://www.familysearch.org/en/chinese/cms/jiapusearch) | Libros genealógicos familiares (*jiapu*) por apellido y pueblo de origen |
| Colombia | [FamilySearch](https://www.familysearch.org/es/search/collection/1726975) | Bautismos, matrimonios y expedientes matrimoniales de las parroquias |
| Comunidad de Madrid | [Archivos de la Comunidad de Madrid](https://www.comunidad.madrid/archivos/index.php/es/servicios/buscador-de-documentos-y-archivos) | Busca la calle donde vivía tu familia en fotografías y planos antiguos |
| Escocia | [Scotland’s People](https://www.scotlandspeople.gov.uk/search-records) | Censos y [actas de matrimonio desde 1855](https://www.scotlandspeople.gov.uk/help-and-support/guides/statutory-register-marriages), donde pueden figurar los padres de ambos cónyuges |
| España | [FamilySearch](https://www.familysearch.org/es/search/collection/1784529), [Geneanet](https://es.geneanet.org/pais/busquedas-Espa%C3%B1a-ESP), [MyHeritage](https://www.myheritage.com/research/collection-30056/spain-baptisms-1502-1940) | Libros parroquiales, árboles de familias del mismo pueblo e índices de bautismos |
| Estados Unidos | [National Archives](https://1950census.archives.gov/), [Ellis Island](https://www.statueofliberty.org/arrival-search) | Hogares en el censo de 1950 y llegadas de pasajeros a Nueva York |
| Filipinas | [FamilySearch](https://www.familysearch.org/es/search/collection/1410394) | Actas de matrimonio y defunción de los registros civiles locales |
| Francia | [Filae](https://www.filae.com/), [Archives de Paris](https://archives.paris.fr/archives-numerisees/etat-civil-de-paris/etat-civil-a-partir-de-1860/actes-detat-civil) | Registros civiles de toda Francia y actas digitalizadas de París desde 1860 |
| Galicia | [Galiciana (Xunta de Galicia)](https://arquivo.galiciana.gal/arpadweb/gl/inicio/inicio.do), [A Coruña (FamilySearch)](https://www.familysearch.org/es/search/collection/2015359) | Busca *padrón de habitantes* y filtra por lugar y período para ver quién vivía allí |
| India | [FamilySearch](https://www.familysearch.org/es/search/collection/1584960) | Índice de nacimientos y bautismos de distintas localidades |
| Inglaterra y Gales | [FreeBMD](https://www.freebmd.org.uk/), [Findmypast](https://www.findmypast.co.uk/newspapers) | Índices de nacimientos, matrimonios y defunciones desde 1837 y anuncios en la prensa local |
| Irlanda | [IrishGenealogy](https://www.irishgenealogy.ie/search/) | Registros civiles y parroquiales por nombre y condado |
| Italia | [Portale Antenati](https://antenati.cultura.gov.it/) | Nacimientos, matrimonios y defunciones por municipio (*comune*) y año |
| Japón | [FamilySearch](https://www.familysearch.org/en/search/collection/1398719) | Busca registros locales por prefectura y luego por ciudad o pueblo |
| México | [FamilySearch](https://www.familysearch.org/es/search/collection/1473011) | Índice de bautismos de distintas parroquias católicas |
| Navarra | [Archivo Abierto de Navarra](https://agn.navarra.es/es/consulta) | Busca por apellido y localidad en las fichas de combatientes y las sentencias de la Guerra Civil |
| Noruega | [Digitalarkivet](https://www.digitalarkivet.no/en/search/persons/advanced) | Personas en censos y libros parroquiales |
| Nueva Zelanda | [Papers Past](https://paperspast.natlib.govt.nz/newspapers/) | Busca un apellido y las palabras *family notices* en periódicos antiguos |
| País Vasco | [Archivo Histórico de Euskadi](https://www.artxibo.euskadi.eus/ad53aArchivoHistoricoWar/sacramentales/maintSimple?locale=es) | Busca un bautismo por apellido y municipio y comprueba los nombres de los padres |
| Polonia | [Geneteka](https://geneteka.genealodzy.pl/index.php?lang=eng) | Busca un apellido en los índices de una parroquia concreta |
| Portugal | [Digitarq](https://digitarq.arquivos.pt/) | Bautismos y matrimonios por parroquia (*freguesia*) |
| Puerto Rico | [FamilySearch](https://www.familysearch.org/es/search/collection/1682798) | Nacimientos, matrimonios y defunciones por municipio |
| Región de Murcia | [Archivo General de la Región de Murcia](https://archivogeneral.carm.es/archivoGeneral/arg.contenido?idsec=1010) | Busca a los hombres de tu familia mayores de 25 años en el censo electoral de 1893 |
| Rusia | [Archivos de Yandex](https://yandex.ru/archive) | Busca el apellido en cirílico en libros parroquiales y censos de hogares |
| Sudáfrica | [FamilySearch](https://www.familysearch.org/es/search/collection/2517051) | Expedientes de herencias de la provincia del Cabo, que pueden incluir los nombres de los herederos |
| Ucrania | [Portal de archivos de Ucrania](https://searcharchives.net.ua/) | Busca la localidad en los expedientes digitalizados y filtra por archivo |

</details>

### Cómo utilizar la IA para buscar en archivos

Puedes preguntarle a tu asistente de IA qué padrones, censos electorales o libros parroquiales se pueden consultar en línea para un pueblo y un año concretos. A mí me ha funcionado muy bien pasarle después **el enlace a un solo libro y hacerle una pregunta concreta**. Si no puede abrir las páginas, le adjunto el PDF o unas cuantas páginas escaneadas.

Imagina que no encuentras a tu bisabuela en un censo. Prueba a buscar a su hermano. Aunque alguien haya leído mal el nombre de tu bisabuela al transcribirlo, quizá encuentres a toda la familia en la página donde aparece él.

<details>
<summary><strong>Un prompt que puedes copiar para buscar en un archivo</strong></summary>

```text
¿Quiénes eran los padres de [nombre y apellidos]?
Vivía en [localidad] hacia [año] y tenía un hermano llamado [nombre del hermano].
Busca a los dos en [enlace al archivo o documento adjunto].
Prueba distintas formas de escribir los nombres y apellidos.
Si no puedes buscar en el texto, mira si hay un índice alfabético al principio o al final del libro.

Revisa la página original, incluidas las notas al margen.
¿Qué dice exactamente sobre el parentesco entre estas personas?
Copia las líneas relevantes, marca lo que no puedas leer y dame el enlace, el tomo y el número de página o de imagen.
Anota por separado las posibles coincidencias y dime qué habría que comprobar después.
```

</details>

Compartir domicilio es una pista. Una partida de nacimiento, un testamento o incluso una esquela pueden indicar el parentesco de forma explícita. Guardo las pistas en una lista aparte y, cuando puedo verificar un dato, lo añado a `family.ged` junto con su fuente.

### Lectura paleográfica con IA

¿De qué rey decía descender esta familia? Intenta leer los últimos cuatro renglones del manuscrito.

A finales de 2026 ya sorprende lo bien que los modelos de IA más avanzados con visión pueden descifrar manuscritos de hace siglos. Pídele a tu agente una **lectura paleográfica** con el documento a la izquierda y, a la derecha, todo lo que consiga leer, renglón por renglón.

Le pedimos a un agente de IA que leyera el óvalo de la portada de [*Fuentes de información genealógica*](https://www.juntadeandalucia.es/cultura/archivos_html/sites/default/contenidos/archivos/ahpcadiz/documentos/DM0617.pdf#page=1), del Archivo Histórico Provincial de Cádiz. Esto es lo que consiguió descifrar.

| Manuscrito | Lectura en castellano |
| --- | --- |
| ![Trece renglones manuscritos en el óvalo del árbol genealógico de Cádiz](screenshots/cadiz-oval.webp) | Árbol<br>Genealógico, de la<br>Yllustre, y muy antigua casa<br>de Sartane[?], oriunda del lugar, y<br>Parroquia de Lees, en el valle de<br>Aspe, Principado de Bearne, Obispado<br>de Oleron, que comprehende, las prin-<br>cipales alianzas de esta familia,<br>la qual, trayendo su origen del<br>Rey Roberto, llamado el devoto,<br>que vivió en 996, tiene más<br>de setecientos años de<br>antigüedad. |

**«Rey Roberto, llamado el devoto».** Justo debajo se lee «que vivió en 996». Es el año que el autor asocia al rey. Para comprobar si la familia descendía de él, habría que documentar cada generación. La primera letra del apellido en el cuarto renglón es dudosa.

<details>
<summary><strong>Prueba también con una partida de bautismo de 1795</strong></summary>

¿Cómo se llamaba la madre de Juan Ramón? Prueba a descifrar el quinto renglón antes de mirar la transcripción.

Le pasamos a un agente de IA dos imágenes del libro de bautismos de **Portoviejo, Ecuador**. Esto es lo que leyó.

| Libro de bautismos | Lectura en castellano |
| --- | --- |
| [PDF · 161](https://commons.wikimedia.org/wiki/File:Libro_Bautismos_Portoviejo_1789-1800.pdf?page=161)<br>![Ocho renglones al pie de la página y el nombre de Juan Ramón Zambrano al margen](screenshots/72849897-161.webp)<br>*«Juan Ramón Zambrano / blanco / h. l.»*<br>[PDF · 162](https://commons.wikimedia.org/wiki/File:Libro_Bautismos_Portoviejo_1789-1800.pdf?page=162)<br>![Continuación de la partida bajo el encabezamiento de abril y firma de Ramón Coello](screenshots/72849897-162.webp)<br>*«Abril = Año de 1796»* | En esta Ciuᵈ de Sⁿ Gregorio Magno de Puertoviejo a veinte y siete de<br>abril de mil y setecientos y noventa y cinco años. El Pᵉ Pdo fr. Joseph Toledo,<br>Comʳ de este Convᵗᵒ de la Merced, con licencia mía bautizó solemnemᵗᵉ a un niño<br>de ocho días de nacido, a quien puso los nombres de Juan Ramón, hijo legᵐᵒ<br>de Dⁿ Juan Zambrano y María Jesús Palma, blancos, feligreses de esta<br>Parroquia Matriz. Fueron sus padrinos Dⁿ Manuel Gabriel Ponce<br>y Dª Juana Evangelista Bravo, a quienes advirtió el parentesco es-<br>piritual y obligaciones, siendo testigos Dⁿ Do-<br>mingo Pereyra y Dⁿ Marcos Antonio Zambrano, como lo cer-<br>tifico para que conste. Dʳ Ramón Coello. |

**María Jesús Palma**. Un renglón antes aparece el niño, Juan Ramón. Si sigues leyendo, verás que su padre también se llamaba Juan. ¿Y el otro Zambrano de la página siguiente? A Marcos Antonio lo nombran como testigo.

Fíjate en el «Do-» que queda al final de la primera página. Al pasar la hoja, el nombre del primer testigo se completa con «mingo Pereyra».

**¿1795 o 1796?** El encabezamiento de la segunda página parece decir 1796. Vuelve al segundo renglón de la partida. Ahí se lee «mil y setecientos y noventa y cinco». A Juan Ramón lo bautizaron el **27 de abril de 1795**, cuando tenía ocho días.

</details>

<details>
<summary><strong>Pídele a tu agente que lea tu documento</strong></summary>

```text
Haz una lectura paleográfica utilizando solo las imágenes que adjunto. Si una palabra queda cortada al final de una página, indica dónde continúa en la siguiente.
Pon el manuscrito a la izquierda y la transcripción a la derecha, renglón por renglón. Incluye el encabezamiento, los márgenes y la firma.
Conserva la grafía original. Marca las letras que añadas al desarrollar abreviaturas con ( ), las lecturas dudosas con [?] y los huecos con [ilegible]. No los rellenes por contexto.
Después, explícamelo en castellano actual. Cita las palabras exactas que justifican cada nombre, parentesco y fecha. ¿Qué ocurrió ese día? ¿Qué datos faltan?
```

</details>

Genealib no envía tu documento a ninguna IA. Si lo adjuntas en otro servicio, ese servicio lo recibe. Oculta los datos privados y comprueba la lectura antes de añadirla al árbol.

<!-- /family-research -->

## ¿Solo vienes a curiosear? / ¿Quieres ver primero unos ejemplos y cómo funciona?

Elige un ejemplo en la pantalla de inicio. Los seis funcionan sin conexión. Pulsa **Ajustar árbol** para ver el conjunto o selecciona un nombre para acercarte. En pantallas estrechas, los controles se reparten en varias filas.

| Ejemplo | Personas | Familias | Qué puedes probar |
| --- | ---: | ---: | --- |
| [Monarquía británica](https://genealib.com/es/?demo=britain) · [GEDCOM](../examples/royals/britain.ged) | 759 | 419 | Compara a la emperatriz Matilde con Alfredo el Grande para ver cómo desciende de él tanto por parte de padre como de madre. |
| [Monarquía española](https://genealib.com/es/?demo=spain) · [GEDCOM](../examples/royals/spain.ged) | 745 | 410 | Compara a Alfonso II de Asturias con Pelayo para seguir la línea que pasa por Fruela I y Ermesinda. |
| [Dinastía Románov](https://genealib.com/es/?demo=romanov) · [GEDCOM](../examples/royals/romanov.ged) | 292 | 118 | Compara a Nicolás II con Jorge V para ver cómo sus madres unen a las familias reales rusa y británica. |
| [Familia Kennedy](https://genealib.com/es/?demo=kennedy) · [GEDCOM](../examples/kennedy/kennedy.ged) | 166 | 63 | Compara a Caroline Kennedy y Robert F. Kennedy Jr. para ver cómo sus padres, los hermanos John y Robert, hacen que sean primos hermanos. |
| [Mitología griega](https://genealib.com/es/?demo=mythology) · [GEDCOM](../examples/mythology/mythology.ged) | 109 | 50 | Compara a Zeus y Hera, hermanos y esposos. |
| [Familia Bellmere (ficticia)](https://genealib.com/es/?demo=sample) · [GEDCOM](../examples/demo.ged) | 8 | 3 | [Busca `Mercer` y después `militar`](#busca-un-apellido-o-una-palabra-en-todo-el-árbol). ¿Por qué aparece Ruth en las dos búsquedas? |

Para compartir un árbol de ejemplo, ábrelo en genealib.com, elige el idioma y copia la dirección del navegador. El enlace abre el ejemplo con su vista predeterminada.

### Combina tres casas reales

Abre **Combinar árboles de ejemplo**, elige las monarquías británica y española y la dinastía Románov y pulsa **Abrir el árbol combinado**. Las tres casas reales comparten parientes y juntas suman 1216 personas, 613 familias y 672 imágenes. [Ver captura](screenshots/combined-royals.es.webp).

Los Kennedy y la mitología griega forman grupos separados. Los cinco árboles suman 1491 personas, 726 grupos familiares y 728 imágenes.

Si combinas al menos dos árboles reales, la vista se centra en la reina Victoria. En las demás combinaciones que incluyen la mitología griega, la vista se centra en Zeus. Si abres el de los Kennedy solo o con una casa real, se centra en John F. Kennedy. Combina **Dinastía Románov** y **Familia Kennedy** para ver a John F. Kennedy y Tijon Kulikovski, ambos nacidos en 1917, a la misma altura.

### Muestra solo a los padres y abuelos

Abre la [monarquía española](https://genealib.com/es/?demo=spain) y selecciona a **Felipe VI**. Elige **Antepasados**, pon **2** en **Generaciones** y cambia a la vista **Detallada** para ver los retratos. De las 745 personas del árbol, solo verás a siete. [Ver captura](screenshots/felipe-ancestors.es.webp).

### Compara las ramas en modo abanico

Primero elige a una persona, porque la distribución **Abanico** muestra los antepasados de una sola persona y no el árbol completo. Abre la [monarquía española](https://genealib.com/es/?demo=spain), selecciona a **Carlos II** y elige **Abanico** en **Distribución**. El círculo de 360 grados se divide en cuatro ramas de abuelos de 90 grados con colores distintos para que veas de un vistazo hasta dónde llega cada línea.

Los antepasados repetidos aparecen en cada posición sin líneas cruzadas. Pasa el cursor sobre **Juana I de Castilla (Juana la Loca)** para ver su parentesco, el ADN autosómico compartido estimado, sus fechas, lugares y nota biográfica mientras se resaltan sus 14 apariciones en las cuatro ramas. Selecciona cualquier sector para abrir la ficha completa o elige **Centrar abanico aquí** para continuar desde ese antepasado.

![Abanico de 360 grados de Carlos II al pasar el cursor sobre Juana I de Castilla y resaltar sus 14 apariciones en las cuatro ramas](screenshots/charles-fan-hover.es.webp)

El modo abanico no fija un límite de generaciones. En la [dinastía Románov](https://genealib.com/es/?demo=romanov), selecciona a **Nicolás II** y elige **Abanico** para ver las 17 generaciones a la vez, y acércate al rayo azul del anillo 17 para leer **Andréi Kobyla**. Solo el colapso de pedigrí extremo alcanza un límite de seguridad de posiciones, como en las 40 generaciones registradas de Carlos II, donde el diagrama se detiene en el último anillo completo (13 generaciones, 5339 posiciones) y te invita a continuar desde un antepasado exterior.

Usa el control **Generaciones** cuando prefieras una vista más cercana de los primeros anillos, como en este abanico de 6 generaciones de **Felipe VI**. También funciona con **Colores de parentesco** (monocromo), **Antepasados abajo**, **Voltear horizontalmente**, **Fondo blanco**, **Fuente**, **Imprimir en PDF**, SVG, PNG y HTML.

![Antepasados de Felipe VI a lo largo de 6 generaciones en un abanico de 360 grados con cuatro colores](screenshots/felipe-fan.es.webp)

### Escudos de armas

Abre la [monarquía española](https://genealib.com/es/?demo=spain) y busca **Felipe VI**. Elige **Antepasados**, una generación y la vista **Básica**. Activa **Mostrar parejas** y **Mostrar escudos de armas** y prueba a activar y desactivar **Mostrar retratos**. Pulsa el escudo de Felipe VI para ver las armas que usa como rey de España desde 2014. Si buscas a **Juana I de Castilla**, verás el escudo conjunto de los Reyes Católicos sobre la línea que une a sus padres.

| Solo escudos | Escudos y retratos |
| --- | --- |
| ![Felipe y su padre con sus escudos de armas](screenshots/shields.es.webp) | ![Los retratos junto a los mismos escudos](screenshots/shields-portraits.es.webp) |

Con **Vista actual**, la opción predeterminada para PDF, SVG y PNG, se guardan los retratos y escudos que ves en las fichas. En tu GEDCOM, añade `1 _GENEALIB_ROLE ARMS` al registro multimedia `OBJE` del escudo. Enlázalo desde la persona (`INDI`) o la pareja (`FAM`) a la que corresponda. Genealib solo muestra el escudo donde lo hayas enlazado.

### Busca un apellido o una palabra en todo el árbol

<!-- search-examples -->

Abre el [árbol de los Bellmere](https://genealib.com/es/?demo=sample) y escribe `Mercer` en **Buscar por palabra clave**. También puedes pulsar **Mercer**. Se resaltan tres personas en amarillo. ¿Por qué aparece Nora Bellmere? En su ficha figura también su apellido de casada, Mercer.

![El árbol de los Bellmere con Nora, Francis y Ruth resaltados al buscar Mercer](screenshots/bellmere-surname.es.webp)

Ahora prueba con `militar`. ¿Qué tiene que ver Ruth, que era bibliotecaria, con esa palabra? Pulsa **Ver resultados ↓**. En la ficha de Leo, «militar» aparece en su profesión. En la biografía de Ruth se cuenta que le enviaba un libro cada mes mientras él hacía el servicio militar.

![La palabra «militar» resaltada en la profesión de Leo y en la biografía de Ruth](screenshots/bellmere-keyword.es.webp)

Busca `libro de cuentas azul` para ver cómo usaban el mismo cuaderno Arthur, Edith, Leo y Ruth. Prueba con cualquier otra palabra, como un oficio o el nombre de un pueblo. Pulsa **Ver en el árbol ↑** junto a un resultado para localizar a esa persona.

<!-- /search-examples -->

### Explora la mitología griega

La mitología griega se abre con todo el árbol a la vista y Zeus seleccionado. Haz clic en Zeus para seguir sus vínculos familiares. Abre **Controles del árbol** y cambia la **Vista** de **Básica** a **Detallada** para ver los retratos y leer las historias.

Busca `Calíope` o `Καλλιόπη` para abrir la ficha que comparten las nueve musas. Abre la ficha de Afrodita. En una versión nace de la espuma del mar y en otra es hija de Zeus y Dione.

Para ver la familia del Minotauro, escribe `Pasífae` en **Buscar persona** y selecciona su nombre. Pulsa **Descendientes** para ver a los dos hijos que aparecen en este árbol, Ariadna y el Minotauro. Después activa **Mostrar parejas** y pulsa **Ajustar rama** para ver a los siete personajes.

Los nombres están en los cinco idiomas. Los relatos están en inglés y griego e incluyen episodios de violencia e incesto. Una línea roja discontinua indica una filiación dudosa (`STAT CHALLENGED`). Las notas explican las versiones alternativas. Genealib las excluye del cálculo del parentesco. [Fuentes y créditos de las imágenes](../examples/mythology/CREDITS.md)

### Explora la familia Kennedy

![John F. Kennedy y Robert F. Kennedy con sus padres y sus esposas en la vista detallada](screenshots/kennedy-family.es.webp)

En el ejemplo **Familia Kennedy**, elige **Comparar dos personas** y selecciona a **John F. Kennedy** y **Robert F. Kennedy**. Deja activada la opción **Mostrar parejas** para incluir a Jacqueline y Ethel. Para ver el árbol como en la imagen, desactiva **Vista compacta**.

Busca **JFK**, **RFK Jr.**, **Ted Kennedy** o **Edward Moore Kennedy**. El árbol abarca ocho generaciones de las ramas Fitzgerald y Kennedy y nueve de la línea Shriver. Incluye a los nueve hijos de Joseph P. Kennedy Sr. y Rose Fitzgerald Kennedy, a los once hijos de Robert y Ethel y los dos matrimonios de Ted.

Compara a **John F. Kennedy** con **James Fitzgerald**. Sigue una vía por el abuelo de JFK, John Francis Fitzgerald, y la otra por su abuela, Mary Josephine Hannon. Eran primos segundos. El vínculo entre James y Michael es [provisional](../examples/kennedy/CREDITS.md#the-two-fitzgerald-branches).

Compara a **Sargent Shriver** con **Andrew Shriver** (nacido en 1762). El padre de Sargent descendía de Joseph y su madre, de William. Ambos eran hijos de Andrew. Retrocede dos generaciones más hasta **Andreas Schreiber**, que llegó a Filadelfia en 1721.

Busca a **Deborah Mitford** para encontrar a la familia del marido de Kathleen Kennedy. Compara a **Caroline Kennedy** y **Anthony Radziwill** para ver su parentesco a través de las hermanas Jacqueline y Lee.

Compara a **Robert F. Kennedy III** y **Conor Kennedy** para ver que tienen el mismo padre y distintas madres. Prueba con **Jean Kennedy Smith** y **Amanda Smith** para ver una adopción, o con **Joe Kennedy III** y **Matthew Rauch Kennedy** para ver un caso de gemelos. Las [fuentes y los créditos de los retratos de los Kennedy](../examples/kennedy/CREDITS.md) explican la selección.

### Explora documentos en biografías y matrimonios

Abre **Monarquía británica** en la vista **Detallada**. Compara a **Ana de Dinamarca** con su hijo **Enrique Federico, príncipe de Gales** y deja activada la opción **Mostrar parejas**. Despliega **Detalles** en la ficha de Ana para ver los sellos. Pulsa la fecha del matrimonio entre Ana y Jacobo para abrir la ficha familiar o la imagen sobre la fecha para ver las capitulaciones completas.

Para ver una biografía con dos ilustraciones, escribe **Carta Magna** en **Buscar por palabra clave** en el árbol británico o español y abre **Detalles** en la ficha de Juan. El sello pertenecía a los Artículos de los Barones, un acuerdo anterior.

| Sellos de las capitulaciones de Ana | Capitulaciones matrimoniales, 1589 | Carta Magna, 1215 | Gran sello de Juan |
| :---: | :---: | :---: | :---: |
| [![Sellos de las capitulaciones de Ana](../examples/royals/portraits/109918516.webp)](../examples/royals/documents/109918516.webp) | [![Capitulaciones matrimoniales, 1589](../examples/royals/portraits/109919710.webp)](../examples/royals/documents/109919710.webp) | [![Carta Magna, 1215](../examples/royals/portraits/31452785.webp)](../examples/royals/documents/31452785.webp) | [![Gran sello de Juan](../examples/royals/portraits/31451944.webp)](../examples/royals/documents/31451944.webp) |

Pulsa una miniatura para abrir la imagen ampliada. En el visor, elige **100%** para ver los detalles, arrastra la imagen para desplazarte o pulsa **Ajustar imagen** para ver el documento entero. Funciona sin conexión. [Fuentes y créditos](../examples/royals/CREDITS.md#archival-documents)

### Sigue el cromosoma Y y el ADN mitocondrial

En **Familia Kennedy**, busca a **Bobby Shriver** y selecciona **chrY & chrMT**. Elige **Estándar** y **Básica** y desactiva **Vista compacta** para que el árbol tenga forma de V. La rama izquierda recorre siete generaciones de padres hasta Andreas Schreiber. La derecha recorre cinco generaciones de madres hasta Mary Linnehan.

![Bobby Shriver en el vértice de una V con la línea paterna a la izquierda y la materna a la derecha](screenshots/shriver-branches.es.webp)

Para ver los retratos, combina **Monarquía británica** y **Dinastía Románov**. Busca **Zarévich Alekséi Nikoláyevich** y usa los mismos ajustes con la vista **Detallada** y **Fondo blanco**. Sigue la rama derecha hasta la reina Victoria y su madre.

![Línea paterna de Alekséi a través de Nicolás II y línea materna a través de Alejandra Fiódorovna y la reina Victoria](screenshots/alexei-lineages.es.svg)

**chrY** y **chrMT** siguen las líneas genéticas registradas. Al elegir una vista de cromosomas se desactiva **Mostrar parejas**. Por defecto, la línea Y requiere `1 SEX M` en cada generación. Con `F`, `X`, `U` o sin valor solo se ofrece **chrMT**. Ambos filtros de privacidad ocultan los controles de cromosomas.

Para permitir o bloquear el seguimiento del cromosoma Y de una persona, añade `1 _GENEALIB_CHRY Y` (permitir) o `1 _GENEALIB_CHRY N` (bloquear) directamente en su registro `INDI`, al mismo nivel que `SEX`. El bloqueo también detiene la línea Y de un descendiente antes de llegar a esa persona. Si los registros combinados se contradicen, prevalece `N`. Los nombres, los términos de parentesco, los símbolos del pedigrí y la línea materna no cambian.

Genealib no muestra este ajuste en las tarjetas, las biografías ni las exportaciones en PDF o SVG. Se puede leer en el GEDCOM y en el archivo HTML completo generado a partir de él. Los botones disponibles y las líneas visibles también pueden revelar el ajuste. El filtro de solo nombres omite la etiqueta.

### Mapa de la monarquía española

Este mapa se generó con la [**API de Python**](https://genealib.com/docs/api.html#genealib.export_map). Puedes obtener la misma imagen desde la [**CLI**](https://genealib.com/docs/cli.html#map) o el navegador. El mapa muestra 63 nacimientos y defunciones en 32 lugares entre 1701 y 1800.

![Mapa de eventos de la familia real española en Europa, con la mayor concentración en torno a Madrid](screenshots/spanish-monarchy-map.es.svg)

**Visor interactivo**

Abre **Monarquía española** en el modo de árbol completo, selecciona **Mapa**, elige **Siglo XVIII** y pulsa **Ver todas las marcas**. Selecciona una marca para ver los eventos registrados allí. En **Opciones del mapa y exportación**, escribe `Monarquía española` en **Título del mapa**, desmarca **Geografía detallada** y elige **SVG**, **PDF** o **PNG (350 ppp)** en el menú **Guardar como**. Elige el español para que las etiquetas se vean como en la imagen.

### Sigue cinco vías desde la reina Victoria

1. En el árbol británico, compara a **Carlos III del Reino Unido** con **Victoria del Reino Unido**. En el español, compara a **Felipe VI** con **Victoria del Reino Unido**. Elige a Victoria en **Alcance** para ver dos vías en el archivo británico y tres en el español.
2. Combina solo los árboles británico y español. El importador identifica 430 personas y 258 familias comunes a ambos archivos. El árbol combinado contiene 1074 personas y 571 familias, con una sola ficha para Victoria.
3. Selecciona **Cinco vías desde la reina Victoria**. El visor compara a **Felipe VI** y **Carlos III del Reino Unido** en un diagrama de 22 personas. Para crear tú mismo esa vista, elige **Comparar dos personas**, introduce los nombres de los monarcas, selecciona a **Victoria del Reino Unido** en **Alcance** y desactiva **Mostrar parejas**. Elige la vista **Detallada** y desactiva **Vista compacta** para ver los retratos en ramas separadas. [Ver captura](screenshots/victoria-paths.es.webp).
4. Mantén seleccionados a los dos monarcas. En **Alcance**, prueba con **Alberto de Sajonia-Coburgo-Gotha** para seguir las mismas cinco vías desde su otro antepasado común. Cambia a **Jorge I de Grecia** para seguir a los hermanos Constantino y Andrés, o a **Alejandro de Hesse** para seguir a los hermanos Enrique y Luis de Battenberg.

Para ver un ejemplo medieval, compara a **Eduardo I de Inglaterra** con **Leonor de Castilla** a través de **Enrique II de Inglaterra**. Dos ramas de la familia de Enrique vuelven a unirse en el matrimonio de 1254.

Abre solo el ejemplo español y compara a **Felipe II** con **María I de Inglaterra**. Se casaron en 1554 y no tuvieron hijos en común. Catalina de Aragón, madre de María, era hermana de las dos abuelas de Felipe, Juana I de Castilla y María de Aragón. Sigue la línea de **Manuel I de Portugal** por su madre Beatriz para descubrir otro vínculo con Isabel I de Castilla. La estimación del ADN compartido depende de los antepasados incluidos en el archivo.

### Otros puntos de partida

Los árboles reales muestran una selección de linajes. El ejemplo británico remonta la línea normanda hasta Rollón, la de Wessex hasta Egberto y la escocesa hasta Alpín, padre de Kenneth I. La rama danesa va de Svend I de Dinamarca a Gorm el Viejo y Thyra de Dinamarca a través de Harald I de Dinamarca. Matilde de Flandes conecta el árbol con Carlomagno y su antepasado Arnulfo de Metz, nacido hacia 582. Compara a Enrique VIII con Guillermo el Conquistador para seguir las ramas de Beaufort y York.

En el árbol británico, compara a **Ana Bolena** y **Catalina Howard** para ver qué abuelos tenían en común. En el árbol británico o en el de los Románov, compara a **Victoria del Reino Unido** y **Alberto de Sajonia-Coburgo-Gotha**. La madre de Victoria y el padre de Alberto eran hermanos.

El ejemplo español recorre seis ramas por Asturias y León, Pamplona, Aragón, Barcelona, la casa real francesa y los antepasados francos de Leonor Plantagenet. Compara a Felipe VI con Arnulfo de Metz para seguir la línea que pasa por Carlomagno. Alfonso II de Asturias, bisnieto de Pelayo, murió sin hijos. Felipe VI desciende de otra rama a través de Fruela de Cantabria, hermano de Alfonso I.

El ejemplo español incluye a los cinco hijos de los Reyes Católicos, Isabel I de Castilla y Fernando II de Aragón. También aparecen los seis hijos de Juana I de Castilla y Felipe I de Castilla, los cuatro matrimonios de Felipe II y los ocho nietos de Juan Carlos I y la reina Sofía. Prueba a buscar a Juana la Loca, Felipe el Hermoso, Carlos V o Froilán.

Para seguir la línea de los Románov hasta España, combina **Monarquía española** y **Dinastía Románov**. En **Comparar dos personas**, selecciona a **Felipe VI** y **Nicolás I de Rusia**. Elige **Nicolás I de Rusia** en **Alcance** y desactiva **Mostrar parejas** para ver solo a las siete personas de la línea que pasa por la reina Sofía. Compara a Felipe VI con **Carlos III del Reino Unido** para ver cómo las ramas griegas confluyen en Jorge I y Olga.

El ejemplo de los Románov se abre en Nicolás II. Sigue la línea paterna desde Andréi Kobyla hasta Miguel I y luego se divide entre las familias de Iván V y Pedro el Grande. Elige la vista **Detallada** para ver las fechas de los reinados y las notas sobre la sucesión de 1917.

Compara a Teodoro I de Rusia con su primo, el patriarca Filareto de Moscú, para ver el parentesco entre los Rúrik y los Románov. El árbol también incluye a los diez hijos de Pablo I y María Fiódorovna, a los siete hijos de Nicolás I y Alejandra Fiódorovna que llegaron a la edad adulta y la rama Yusúpov hasta 1983.

El ejemplo de los Románov incluye a los ocho hijos de Alejandro II y María de Hesse-Darmstadt, a los siete de la gran duquesa Xenia y Alejandro Mijaílovich y a los cinco hijos supervivientes del príncipe Alfredo y la gran duquesa María Aleksándrovna. Compara a **Vladímir Kiríllovich Románov** con **Alejandro II de Rusia**. Elige a Alejandro II en **Alcance** y desactiva **Mostrar parejas**. Sus padres, Cirilo Vladímirovich y Victoria Melita, eran primos hermanos. Ambas vías llevan al mismo bisabuelo.

Las ramas en el exilio incluyen a Vera Konstantínovna en Estados Unidos, la familia de Olga Aleksándrovna en Canadá, la de Román Petróvich y la línea que va de Vladímir Kiríllovich a María Vladímirovna y Jorge Mijáilovich. Las [fuentes y los créditos de los retratos](../examples/royals/CREDITS.md#the-extended-romanov-families) explican la selección.

Los Bellmere son una familia ficticia de ocho personas y tres generaciones. Todos los lugares, hechos y documentos son inventados. Las coordenadas del mapa son ilustrativas. Abre **Detalles** en la ficha de Leo Bellmere para leer su inscripción de nacimiento. Selecciona el matrimonio de Arthur Bellmere y Edith Harrow para leer el acta de 1906. Las biografías y las notas familiares están disponibles en los cinco idiomas.

Selecciona un retrato para ver su autor, su fuente y el aviso de dominio público o CC0. Los enlaces solo abren sitios externos cuando los sigues. Las listas de créditos de las [familias reales](../examples/royals/CREDITS.md), de los [Kennedy](../examples/kennedy/CREDITS.md) y de la [mitología griega](../examples/mythology/CREDITS.md) cubren todas las imágenes, incluidas las de la pantalla de inicio. Los metadatos de los archivos SVG y PNG y el campo de asunto del PDF conservan esta información.

## Idioma

Antes de añadir un idioma a Genealib, me gustaría que un hablante nativo o alguien que lo domine revisara la traducción, sobre todo los términos de parentesco. No hace falta saber programar para echar una mano. Si te animas, [escríbeme en GitHub](https://github.com/davidbonet/genealib/issues/new) o [abre una pull request](https://github.com/davidbonet/genealib/compare).

Usa el botón del globo terráqueo en la pantalla de inicio o junto a **Adelante** para elegir [**English**](https://genealib.com/en/), [**Español**](https://genealib.com/es/), [**Català**](https://genealib.com/ca/), [**Русский**](https://genealib.com/ru/) o [**Ελληνικά**](https://genealib.com/el/). Se conservan el árbol actual, la selección, la comparación, el historial de navegación y el texto de búsqueda. Si el navegador permite guardar datos, Genealib solo recuerda el código del idioma.

Para compartir Genealib en un idioma concreto, elígelo en el menú del globo terráqueo de genealib.com y copia la dirección del navegador. Al abrir el enlace se conserva la preferencia de idioma de quien lo recibe.

La interfaz, las fechas, la búsqueda de parentescos, los diagramas y las impresiones se adaptan al idioma elegido. Los ejemplos de las casas reales también incluyen nombres, lugares, notas, indicaciones de reinados y pies de retrato en los cinco idiomas. Los títulos de las fuentes y los créditos originales conservan el texto publicado. Busca `Nicolás II` en el árbol de los Románov y cambia de idioma. Genealib reconoce todas las [versiones del nombre que figuran en su ficha](../examples/royals/romanov.ged#L2798-L2808) y muestra la del idioma elegido.

El GEDCOM de los Kennedy solo está en inglés. Al cambiar de idioma, los nombres, lugares, notas y títulos de retratos siguen en inglés, incluso en los árboles combinados.

En tus propios archivos, Genealib lee las traducciones de [GEDCOM 7](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html). Define el idioma predeterminado con `1 LANG` bajo `HEAD`. Añade cada traducción bajo el `NAME`, `PLAC` o `NOTE` correspondiente mediante `TRAN` y su etiqueta de idioma. Este ejemplo muestra un archivo completo.

<details>
<summary><strong>Ver el código GEDCOM</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
1 LANG es
0 @I1@ INDI
1 NAME Nicolás II de Rusia
1 NOTE Abdicó en 1917.
2 TRAN He abdicated in 1917.
3 LANG en
1 EXID Q40787
2 TYPE https://www.wikidata.org/
0 TRLR
```

</details>

Tiene prioridad la coincidencia exacta de idioma. Después se busca el mismo idioma base o una variante regional. Si no hay coincidencias, se usa el valor original. Genealib no genera traducciones. Un segundo `NAME` registra otro nombre y admite sus propias traducciones. Los ejemplos de las casas reales usan la extensión `_TRAN`, declarada en sus cabeceras, para los tipos de eventos personalizados y los títulos de los archivos multimedia. El ejemplo de los Bellmere usa la misma extensión para los oficios. La mitología griega también usa `_TRAN` para los hechos, sus tipos y las descripciones de relaciones en `ASSO.ROLE.PHRASE`.

Para probar la búsqueda por parentesco, selecciona a Leo Bellmere en el ejemplo ficticio y pulsa **Mostrar rama**. Busca `prima hermana` para encontrar a Ruth Mercer.

El padre de Leo y la madre de Ruth son hermanos, así que Leo y Ruth son primos hermanos. Si cada uno tuviera un hijo, los niños serían primos segundos entre sí. Leo sería el `tío segundo` del hijo de Ruth y el niño sería el `sobrino segundo` de Leo.

## Abre tu propio árbol

- Arrastra a la vez uno o varios archivos `.ged` o `.gedcom` en UTF-8, UTF-16 o ANSEL, o selecciónalos con **Elegir archivos**. El importador reconoce los registros habituales de GEDCOM 7.0, 5.5.1 y 5.5. Primero descomprime las exportaciones y convierte a UTF-8 los archivos con otras codificaciones.
- UTF-16 requiere una marca de orden de bytes. Si el archivo indica ANSEL, comprueba la ortografía antes de elegir la codificación. Algunos programas antiguos usaban Windows-1252. Los modos de privacidad ocultan las vistas previas.
- Para incluir fotos y documentos, usa **Abrir carpeta** con los archivos GEDCOM y sus medios vinculados. Las rutas relativas se interpretan desde la carpeta de cada GEDCOM, incluidas las subcarpetas. Si seleccionas los archivos sueltos, ábrelos juntos y usa nombres únicos. Los archivos con nombres ambiguos no estarán disponibles. Se admiten JPEG, PNG, WebP, GIF y PDF. El visor nunca accede a enlaces externos ni a rutas absolutas.
- Usa **Cerrar árbol** para borrar la sesión actual y elegir otro archivo. El visor mantiene la navegación en memoria. No modifica tus archivos ni guarda el árbol en el navegador.

### Usa una foto de grupo en varias fichas

Abre la [monarquía española](https://genealib.com/es/?demo=spain) en la vista **Detallada**. Pulsa el segundo retrato de la ficha de Felipe VI o el retrato de la ficha de Letizia. Ambos abren la [misma fotografía](../examples/royals/portraits/193515841.webp). En la [monarquía británica](https://genealib.com/es/?demo=britain), prueba con Carlos y Camila o con Guillermo y Catalina.

Define la foto una sola vez en un registro `OBJE`. Enlaza a cada persona con ese registro y añade `CROP` bajo el enlace de cada una. Este ejemplo usa la foto de la monarquía española con identificadores más cortos.

<details>
<summary><strong>Ver el código GEDCOM</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Felipe VI
1 OBJE @M1@
2 CROP
3 TOP 2
3 LEFT 49
3 WIDTH 49
3 HEIGHT 63
0 @I2@ INDI
1 NAME Letizia Ortiz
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

Mide en píxeles desde la esquina superior izquierda de la imagen original. `LEFT` cuenta hacia la derecha y `TOP` hacia abajo, ambos desde cero. `WIDTH` y `HEIGHT` indican la anchura y la altura del recorte. Aquí cada retrato mide 49 × 63 píxeles. Parece complicado, pero el agente de IA te lo hace en un segundo. Igual solo tienes que decirle quién es quién, de izquierda a derecha.

Para usar tu propia foto, cambia la ruta de `FILE` y las coordenadas. Usa **Abrir carpeta** para cargar el GEDCOM y la foto juntos. Añade más enlaces `1 OBJE` para mostrar hasta tres fotos por ficha. Quien abra la foto verá la imagen completa, incluidas las personas que quedan fuera del recorte.

### Añade un documento escaneado a una biografía o a un matrimonio

Para ilustrar un párrafo, enlaza la imagen bajo la cita de la fuente de la nota (`NOTE → SOUR → OBJE`). Para añadir una segunda imagen, incluye otro `3 OBJE` bajo la misma cita. Para mostrar un documento entre dos personas, enlázalo directamente a `MARR` en el registro familiar.

<details>
<summary><strong>Ver el código GEDCOM</strong></summary>

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Ana de Dinamarca
1 NOTE Unos cordones de colores sujetan los sellos al pergamino.
2 SOUR @S1@
3 OBJE @M1@
1 FAMS @F1@
0 @I2@ INDI
1 NAME Jacobo VI de Escocia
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
2 TITL Sellos de las capitulaciones de Ana
0 @M2@ OBJE
1 FILE documents/109919710.webp
2 FORM image/webp
2 TITL Capitulaciones matrimoniales, 1589
0 TRLR
```

</details>

Este ejemplo abreviado usa los archivos del [árbol británico](../examples/royals/britain.ged). Para usar tus propios documentos, cambia las rutas y los títulos y pulsa **Abrir carpeta**. Elige **Retratos y biografías** para incluir las ilustraciones en PDF o SVG.

### Identifica a las mismas personas en varios archivos

Selecciona las dos ramas de tu familia a la vez con **Elegir archivos** o arrastra los archivos juntos. Genealib vincula automáticamente a quienes comparten un `UID` inequívoco (o el antiguo `_UID`) o tienen el mismo `EXID` y la misma URI de la entidad emisora en `TYPE`. Los identificadores como `@I1@` solo tienen sentido dentro de su archivo.

Si una importación local completa detecta otras coincidencias posibles, se abre **Revisar posibles coincidencias** antes de mostrar el árbol. Al principio, ninguna sugerencia está marcada. El nivel de confianza refleja las semejanzas entre nombres, fechas y lugares de nacimiento y familiares. La ausencia de datos es neutra. Las fechas de nacimiento contradictorias aparecen señaladas. Usa **Detalles** para comparar otros nombres, datos de defunción, padres, parejas e hijos.

1. Marca **Fusionar** para cada par o usa **Seleccionar todas** y **Desmarcar todas** para cambiar la selección de todas las coincidencias del filtro actual, incluidas las que aparecen al pulsar **Mostrar más**. Borra el filtro para actuar sobre toda la lista. Revisa la selección antes de fusionar. Genealib da prioridad a las coincidencias más sólidas y deja sin marcar las alternativas empatadas y las nuevas sugerencias de familiares.
2. Si falta alguien, abre **Vincular manualmente**, elige un archivo y una persona a cada lado y pulsa **Añadir coincidencia**. Para llegar a este paso aunque no haya sugerencias, marca **Revisar coincidencias aunque no haya sugerencias** antes de elegir los archivos.
3. Pulsa **Fusionar selección** para aplicar las coincidencias marcadas. **Omitir sugerencias** mantiene solo las coincidencias automáticas por identificador. **Cancelar** vuelve a la pantalla de inicio.

Por ejemplo, si un archivo recoge a un niño con su padre y otro al mismo niño con su madre, al vincular las dos fichas del niño se conectan ambas ramas. No se añade un matrimonio. Puedes vincular registros de tres o más archivos, con un máximo de una persona por archivo en cada coincidencia. Las ramas sin parentesco quedan una junto a otra.

Las decisiones se conservan hasta que cierras el árbol. Tus archivos quedan intactos. Los modos de privacidad y los ejemplos incluidos solo usan coincidencias automáticas por identificador.

Usa un `UID` común en los registros `FAM` correspondientes para reunir a los hijos y los datos familiares. Sin identificador de familia, ambos miembros de la pareja deben coincidir entre archivos y tener una única fecha de matrimonio registrada, la misma en ambos. El visor conserva los datos distintos y las citas de las fuentes. Combinar archivos solo cambia la vista.

Cuando los registros coincidentes difieren, un sexo conocido tiene prioridad sobre un valor desconocido. Si hay valores explícitos contradictorios, se usan términos de parentesco neutros. Si un tercer archivo relaciona dos grafías mediante traducciones del nombre principal, Genealib usa esas traducciones independientemente del orden de los archivos. El visor completo permite seguir buscando por nombres alternativos.

Al importar varios archivos completos, **En común entre archivos** cuenta las personas y familias que el importador ha identificado en al menos dos archivos. Cada persona o familia se cuenta una vez, aunque figure en tres archivos.

En el visor completo, **Buscar persona** y ambos campos de comparación buscan en los registros `NAME` principales y alternativos y en sus traducciones. El visor muestra los valores de `NICK` entre paréntesis en las fichas y los incluye en las búsquedas. Si el `NAME` principal ya contiene una forma entre paréntesis, se respetan su grafía, posición y puntuación.

Para describir antepasados cuya generación exacta desconoces, añade un `FACT` individual con `TYPE Ancestors`. Genealib muestra la descripción en el lado de la ficha que mira hacia los antepasados, o dentro de la ficha si ya llega una línea desde los padres. Esta anotación deja intactos los vínculos familiares y los cálculos de parentesco.

## Explora y exporta el árbol

Selecciona una ficha o busca un nombre. Arrastra para desplazarte y usa los controles de zoom para cambiar la escala. **Mostrar rama** incluye a las familias relacionadas. **Línea directa** permite añadir hasta cinco grados de parentesco. Marca **Sin familia política** para ocultar las ramas vinculadas solo por matrimonio y mantener el grado elegido. Si también quieres ocultar las parejas, desmarca **Mostrar parejas**. **Generaciones recientes** conserva a quienes no tienen una defunción registrada y a los antepasados necesarios para conectarlos.

**Mostrar parejas** está activado de forma predeterminada. Si el único vínculo familiar registrado de una persona es con su pareja, **Buscar persona** muestra la misma familia que al buscar a la pareja. La persona que buscaste sigue seleccionada y sirve de referencia para los parentescos. Desactiva **Mostrar parejas** para ver solo su propia línea.

**Comparar dos personas** muestra los parentescos y los antepasados comunes. Los controles de línea paterna y materna siguen los vínculos de paternidad y maternidad registrados sin ambigüedad. Los colores de parentesco y la proporción esperada de ADN compartido se basan en estimaciones a partir de las relaciones registradas. Las adopciones se excluyen de los cálculos de ascendencia biológica. Si también existe un parentesco biológico, esa vía sí contribuye a la estimación.

Cada persona aparece una sola vez en el árbol y en los diagramas exportados, con líneas continuas hacia la familia biológica y la adoptiva. Los botones de cromosomas siguen siempre las líneas biológicas.

Si los padres biológicos figuran en registros separados y no consta una relación de pareja, sus líneas se unen debajo de ellos. Una línea centrada llega hasta el hijo o hasta una barra común a los hermanos. Esto funciona en las cuatro distribuciones, con uno o varios archivos. Los registros familiares originales siguen separados.

Si para el mismo progenitor y el mismo hijo constan de forma explícita tanto el nacimiento como la adopción, aparece el aviso **Filiación contradictoria**. El vínculo sigue visible en el árbol y se excluye de las estimaciones genéticas. La ausencia del tipo de filiación en otro archivo no contradice una adopción.

Sin persona de referencia, haz clic en una ficha o en un símbolo del pedigrí para resaltar los padres, las parejas y los hijos visibles de esa persona y las líneas que los unen. El resto del árbol se atenúa. Haz clic en un espacio vacío o pulsa **Esc** para quitar el resaltado. Funciona en las cuatro distribuciones.

### Mira el mismo árbol de cuatro formas

En la [familia Bellmere](https://genealib.com/es/?demo=sample), selecciona a **Leo Bellmere** y pulsa **Mostrar rama**. Elige la vista **Básica** y fíjate en dónde aparecen Leo y su prima Ruth al cambiar de distribución.

| Estándar | Diagrama de pedigrí | Árbol Wildwood |
| :---: | :---: | :---: |
| ![Estándar](screenshots/bellmere-standard.es.webp) | ![Diagrama de pedigrí](screenshots/bellmere-pedigree.es.webp) | ![Árbol Wildwood](screenshots/bellmere-wildwood.es.webp) |

En **Generaciones**, Leo y Ruth comparten fila. Una fila más arriba verás a sus padres y, en la siguiente, a los abuelos que tienen en común.

![La familia Bellmere con una fila etiquetada por generación](screenshots/bellmere-generations.es.webp)

En **Distribución**, elige **Estándar**, **Generaciones**, **Diagrama de pedigrí** o **Árbol Wildwood** para árboles completos y ramas, o elige **Abanico** tras seleccionar a una persona para comparar sus ramas de antepasados en un [abanico de 360 grados](#compara-las-ramas-en-modo-abanico). En todas las distribuciones, **Antepasados abajo** sitúa las generaciones anteriores debajo de sus descendientes (o invierte el abanico verticalmente).

Usa **Voltear horizontalmente** para intercambiar los lados izquierdo y derecho de todo el árbol sin invertir el texto ni las fotos. Puedes combinarlo con **Antepasados abajo**. Los diagramas SVG y PDF mantienen la orientación elegida.

Activa **Ramas diagonales** en cualquier distribución para inclinar las líneas entre generaciones. **Diagrama de pedigrí** mantiene las barras horizontales entre hermanos. Las líneas pueden doblarse para evitar un nombre, una ficha u otra rama. Un arco semicircular señala cada cruce y se reduce si hay poco espacio. Cuando una diagonal cruza una barra de hermanos, el arco va en la diagonal.

En **Estándar**, **Vista compacta** viene activada y **Ramas redondeadas** viene desactivada por defecto. Para obtener ángulos rectos, desactiva **Ramas redondeadas** y **Ramas diagonales**. Con las diagonales activadas, **Ramas redondeadas** sigue curvando las líneas entre parejas. **Vista compacta** reparte los textos largos en varias líneas y mantiene a los hermanos en la misma fila si hay espacio. En árboles anchos, apila ramas enteras en columnas, con las más cortas primero para acercar a los hermanos.

**Diagrama de pedigrí** reserva en cada rama espacio para sus descendientes. Las líneas de hijo único son verticales y las barras horizontales señalan dónde se separan los hermanos. Los cuadrados representan a los hombres, los círculos a las mujeres y los rombos a las personas de otro sexo o de sexo desconocido. En un archivo de solo nombres, todos los símbolos son rombos. Los nombres van fuera de los símbolos. Los códigos cortos como `A1` y los signos de interrogación caben dentro. Selecciona un símbolo o pulsa Intro sobre él para ver datos familiares, notas y fotos disponibles. Los diagramas PDF y SVG conservan los símbolos y sus etiquetas.

El diagrama de pedigrí suele colocar cada generación en una fila. Activa **Alinear los extremos de las ramas** para situar a los últimos descendientes de todas las ramas de un árbol en la misma fila. Así pueden quedar juntas personas de generaciones distintas.

La primera generación en que se separan las ramas queda a la misma altura si esas líneas continúan. Genealib reparte el espacio adicional de manera uniforme entre las generaciones restantes de cada línea más corta y deja sitio para los nombres y las conexiones. Si se conocen las décadas de nacimiento y permiten situar al hijo entre su progenitor y el extremo de la rama, se usan para ajustar la separación. Solo cambia el dibujo. Desactiva la alineación para recuperar las filas originales.

Con **Árbol Wildwood** es más fácil ver qué familiares vivieron en la misma época, aunque pertenezcan a generaciones distintas o a ramas lejanas de la familia. Esta distribución agrupa a las personas por década de nacimiento y muestra los vínculos familiares mediante ramas curvas.

Dentro de cada década, quienes nacieron más tarde se sitúan más lejos de la raíz. Las décadas con muchas personas pueden ocupar varias filas. Los hermanos nacidos en décadas distintas aparecen en filas separadas. Las parejas permanecen juntas según el año de nacimiento de quien las conecta con la rama. Si faltan fechas, Wildwood estima la posición a partir de los vínculos familiares. Mantén **Vista compacta** activada para usar fichas más estrechas.

Cuando hay fechas de nacimiento para familias sin parentesco entre sí, las distribuciones Estándar y Wildwood las sitúan una junto a otra y alinean las décadas en todo el diagrama. Si una década ocupa varias filas en una familia, las demás siguen los mismos saltos de fila. Los núcleos familiares con el mismo año de nacimiento se mantienen a la misma altura, aunque haya que ensanchar el diagrama. Las familias sin fechas de nacimiento conservan su propio orden generacional. El diagrama de pedigrí siempre se basa en los vínculos familiares para situar las generaciones.

Las cuatro distribuciones admiten varios matrimonios y ramas que vuelven a unirse. Cada pareja tiene su propia línea. Cuando sus miembros no pueden quedar juntos, las líneas adicionales pasan por debajo de la fila. Las ramas que abarcan varias filas pasan entre las familias intermedias.

Activa **Puntos de unión** para marcar dónde se unen las ramas. Los puntos están desactivados de forma predeterminada, salvo cuando abres solo la mitología griega. Los diagramas PDF y SVG respetan este ajuste.

Activa **Fondo blanco** junto a **Fuente** para ver el árbol sobre un fondo blanco liso sin la cuadrícula de puntos. Se conservan los colores de parentesco. La opción se aplica a las cuatro distribuciones y a los diagramas SVG y PDF.

Ajusta **Ancho del árbol** entre el 60 % y el 500 % cuando esté disponible. En **Estándar** y **Diagrama de pedigrí**, las ramas independientes se separan para que cada hijo quede justo debajo de la línea que une a sus padres. Si hay antepasados comunes, algunas líneas pueden tener codos. Al 100 %, Genealib elige la separación automáticamente. En **Estándar** con **Vista compacta** activada, Genealib prueba primero una distribución estrecha. Si muchas ramas tuvieran que recorrer en paralelo el espacio entre filas, da más anchura a esa parte del árbol. Deslízalo hacia la derecha para separar las ramas o hacia la izquierda para acercarlas hasta dejar el espacio necesario para etiquetas y conexiones. Los diagramas SVG y PDF usan el ancho, la distribución y la orientación elegidos.

Genealib suele centrar cada rama de hermanos a medio camino entre los dos hijos de los extremos. El diagrama de pedigrí da prioridad a las bifurcaciones más cercanas a las puntas de las ramas. En generaciones anteriores, la línea puede llegar a la barra de hermanos fuera del centro para mantener las generaciones superiores en una columna recta. Si una fila se divide o varias familias comparten a una persona, puede ser necesario doblar una rama para esquivar otras fichas.

En el diagrama de pedigrí, el control desplaza columnas enteras sin cambiar el tamaño de los símbolos ni de los nombres. Para obtener un diagrama compacto, prueba el 80 % con **Ramas diagonales** y **Alinear los extremos de las ramas**. En la vista compacta y en Wildwood, desplazar el control hacia la izquierda puede repartir las fichas en más filas. Wildwood conserva la agrupación por décadas de nacimiento.

### Dos madres, dos padres y concepción por donación

Usa un `HUSB` y un `WIFE` en `FAM` para cualquier pareja. Genealib usa el `SEX` de cada persona para los términos de parentesco. Si hay dos madres o dos padres, ambos aparecen en el árbol familiar aunque no haya adopción. Sus aportaciones genéticas quedan sin especificar hasta que las registres.

En este fragmento GEDCOM, Bea y Lea están casadas. Ambas son madres de Sam. La línea mitocondrial de Sam lleva a Bea y la del cromosoma Y a Jay. Jay aparece por separado como donante.

<details>
<summary><strong>Ver el código GEDCOM</strong></summary>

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

Añade un `1 _GENEALIB_PARENT` por persona en el registro del hijo o hija. Si usas esta extensión, indica todas las aportaciones genéticas conocidas para ese hijo o hija. Los demás progenitores del grupo familiar conservan su vínculo sin que se les atribuya ADN compartido. Repite el proceso para cada hermano según corresponda.

Usa `EGG` o `SPERM` para un progenitor genético, `PARENT` para un progenitor sin aportación genética, `EGG_DONOR` o `SPERM_DONOR` para donantes y `SURROGATE` para la persona gestante. Para dos padres, por ejemplo, puedes indicar `SPERM`, `PARENT`, `EGG_DONOR` y `SURROGATE` en cuatro vínculos distintos. Cada identificador debe corresponder a una persona del archivo. Omite las aportaciones desconocidas. Otros programas pueden ignorar las extensiones de Genealib.

### Buscar un nombre sin mostrarlo

Añade `2 _GENEALIB_SEARCH_ONLY Y` bajo un `NAME` para buscar a la persona por ese nombre o sus traducciones. El selector muestra el primer nombre sin marcar. Las tarjetas, las biografías y las exportaciones omiten el nombre marcado.

<details>
<summary><strong>Ver el código GEDCOM</strong></summary>

```gedcom
1 NAME Lea /Vale/
1 NAME Lea /Lake/
2 _GENEALIB_SEARCH_ONLY Y
```

</details>

El nombre sigue siendo legible en el GEDCOM y en el código fuente del HTML completo. Revisa por separado notas, pies de foto y otros textos libres. La etiqueta solo se aplica a ese registro de nombre.

### Cómo indicar una relación de pareja o filiación incierta

Para dejar un hueco en un extremo de la línea de pareja, edita el registro `FAM` de esa familia en tu GEDCOM. Añade `2 _GENEALIB_GAP ?` justo debajo del `1 HUSB` o `1 WIFE` cuyo extremo quieras dejar abierto. Usa `2 _GENEALIB_GAP Y` para dejar el hueco vacío. Omite la etiqueta para obtener una línea continua. Estos dos registros muestran a una misma persona con dos parejas distintas.

<details>
<summary><strong>Ver el código GEDCOM</strong></summary>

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

En la primera familia, la interrogación aparece en el hueco junto a `@I1@`. En la segunda, el hueco junto a `@I2@` queda vacío. Los hijos siguen conectados a la parte visible de la línea. Una persona con `1 NAME ?` conserva su propio símbolo. Una interrogación sobre la línea no añade a nadie.

`_GENEALIB_GAP` es una extensión de visualización de Genealib. Otras aplicaciones pueden ignorarla. Genealib distribuye la familia completa y después acorta solo el extremo marcado, tanto en el visor como en los diagramas exportados. La etiqueta no añade ningún matrimonio ni altera la filiación registrada, las vías de parentesco o las estimaciones de ADN. Explica la incertidumbre en una `1 NOTE` de la familia para quienes lean el archivo.

### Vistas y exportaciones

Alterna entre fechas, fechas con lugares y fichas detalladas. La búsqueda por palabra clave abarca notas, pies de foto y descripciones de medios, eventos y citas. **Mapa** representa las coordenadas explícitas `PLAC / MAP / LATI` y `LONG` y permite filtrar por evento, generación, siglo y década. Los lugares sin coordenadas siguen en la lista.

En **Fuente**, junto a **Ancho del árbol**, elige Arial, Georgia, Times New Roman o Verdana para todo el diagrama. En el visor y en las exportaciones SVG, la opción **Predeterminada** usa Georgia para los nombres e Inter para el resto del texto. Genealib ajusta el ancho de las fichas y los saltos de línea. Si la fuente elegida no está en el dispositivo, el visor y el SVG usan otra de reserva.

En SVG, el texto sigue siendo editable. Puedes buscar y seleccionar texto en el PDF con cualquier fuente. Si eliges una fuente personalizada, Genealib combina la imagen de alta resolución de cada etiqueta con una capa de texto que permite hacer búsquedas. La fuente elegida también se aplica a **Árbol por familias (una página)**. Las opciones **Una página por familia** y **Libro de biografías** conservan su propia tipografía.

Al exportar a PDF, SVG o PNG, **Vista actual** incluye por defecto los retratos y escudos visibles en las fichas. Elige **Solo árbol** para omitir las imágenes, **Árbol con retratos** para guardar solo los retratos o **Retratos y biografías** para incluir los retratos, los escudos y las biografías.

Abre **Guardar como** y elige **PDF**, **SVG**, **PNG (350 ppp)** o **HTML**. En la vista **Detallada**, con **Vista actual** o **Solo árbol**, puedes marcar **Añadir biografías** antes de elegir **PDF**, **SVG** o **PNG** para incluir las fichas biográficas y las notas debajo del árbol. La casilla empieza desmarcada y no afecta a **Imprimir en PDF**. La leyenda de parentesco se alinea con la ficha situada más a la izquierda tanto en pantalla como en los tres formatos. Aparece encima del árbol de forma predeterminada y debajo si activas **Antepasados abajo**. Revisa la selección, el nombre del archivo y su contenido antes de compartirlo.

### Crea un gráfico

Elige **Crear gráfico** para exportar una rama o comparación en PNG (350 ppp), SVG o PDF. En **Generaciones**, activa **Mostrar parejas** para seguir los dos apellidos. También puedes añadir a un tercer descendiente, contar las vías por familia o simplificar las ramas largas. Con **Presentar pruebas documentales** puedes mostrar imágenes de los documentos junto con tus explicaciones y las fuentes. Pulsa una ficha para cambiar el nombre o la miniatura. Con **Ocultar nombres e imágenes** puedes proteger tu identidad y la de tus antepasados hasta tus bisabuelos.

<table>
<tr>
<td width="50%"><img src="screenshots/graphic-generations.es.webp" alt="Dos primos con sus padres y sus madres" width="100%"><br><img src="screenshots/graphic-records.es.webp" alt="La Carta Magna y el gran sello de Juan con sus fuentes" width="100%"></td>
<td width="50%"><img src="screenshots/graphic-paths.es.webp" alt="Dos vías de Sargent Shriver a Andrew Shriver" width="100%"></td>
</tr>
</table>

En la visita guiada de los Kennedy, ve al paso **Crea un gráfico** para probar el primer ejemplo. **Guardar borrador** guarda los ajustes en un archivo JSON privado. Abre el mismo árbol con sus imágenes y en el mismo idioma, y pulsa **Abrir borrador**. También puedes crear el gráfico desde la [CLI](cli.md#graphic) o con [Python](api.md#export-graphic) si tienes Chrome o Chromium.

```sh
genealib graphic examples/kennedy/kennedy.ged --compare "Robert F. Kennedy Jr." "Maria Shriver" --partners --language es -o cousins.png
```

```python
import genealib

genealib.export_graphic(
    "examples/kennedy/kennedy.ged", "cousins.png",
    compare=("Robert F. Kennedy Jr.", "Maria Shriver"), partners=True, language="es",
)
```

### Explora el mapa sin conexión

Abre **Mapa** para ver los eventos familiares en un mapamundi. Elige **Ver todas las marcas** para encuadrar todos los eventos con coordenadas o selecciona un lugar de la lista para acercarte a él. Arrastra el mapa para desplazarte. Usa la rueda del ratón, el gesto de pellizcar con dos dedos, un doble clic o los botones de zoom para ver ríos, lagos, regiones, ciudades y pueblos más pequeños. Cuando hay poco espacio, tienen prioridad las marcas familiares y sus etiquetas.

Las fronteras reflejan la geografía actual, incluso al filtrar por una fecha histórica. La cobertura regional varía según el país. En España se muestran los límites provinciales y los nombres de las localidades, sin límites comarcales ni municipales. El mapa usa nombres en el idioma elegido cuando están disponibles. Los rótulos del mapa de fondo nunca se usan para asignar coordenadas a los eventos familiares.

La página independiente contiene el mapa comprimido y lo descomprime la primera vez que abres **Mapa**. Los navegadores que no pueden descomprimir gzip muestran un contorno costero básico y las mismas marcas familiares. Ningún servidor de mapas ni servicio de búsqueda de lugares recibe tus datos.

### Sitúa en el mapa los lugares sin coordenadas

En **Mapa**, elige **Añadir coordenadas** si quedan lugares por localizar. Genealib funciona sin conexión y nunca envía tu árbol a un servicio de IA.

1. Si lo necesitas, filtra el mapa. Mantén seleccionada la opción **Solo lugares (JSON)** y revisa la lista. Desmarca las direcciones privadas y cualquier texto sensible que figure en los nombres de lugares. Genealib recuerda estas exclusiones hasta que cierras el árbol. **Exportar lugares sin coordenadas** guarda una sola vez cada nombre de lugar marcado, tal como figura en el archivo y con las coordenadas en blanco. Omite los campos independientes de nombres, fechas, direcciones, notas y vínculos familiares.
2. Rellena el JSON a mano o pulsa **Copiar instrucciones para la IA** y envía las instrucciones y el JSON revisado a un asistente como ChatGPT. Conserva los nombres de los lugares exactamente como están. Usa grados decimales con signo, negativos para el sur o el oeste. Si la ubicación es incierta, deja ambos valores en `null`.
3. Elige **Importar coordenadas** y contrasta la latitud y la longitud propuestas con las fuentes. Desmarca las coincidencias dudosas, sobre todo cuando varias localidades comparten nombre. **Aplicar coordenadas** completa los valores que faltan en todas las coincidencias exactas del árbol, incluidos los eventos que quedan fuera de los filtros actuales. Genealib omite las entradas contradictorias y conserva las coordenadas existentes.

Las marcas importadas se mantienen hasta que cierras el árbol o las borras. Guarda el JSON completado para volver a importarlo. El GEDCOM original queda intacto.

Para obtener otro GEDCOM con las coordenadas incorporadas, **Árbol completo (GEDCOM)** ofrece instrucciones distintas para usar con tu propio archivo. Antes de compartirlo, revisa el archivo entero en busca de información privada. Comprueba la copia que recibas y ábrela como un árbol nuevo.

<!-- branch-reading -->
### Cómo leer una rama grande

En la [familia Kennedy](https://genealib.com/es/?demo=kennedy), selecciona a **John F. Kennedy**, pulsa **Antepasados** y elige **Generaciones** en Distribución. Cada generación ocupa una fila. Desmarca **Etiquetar generaciones** para quitar las etiquetas del margen.

Pulsa en John Francis Fitzgerald para resaltar uno de los caminos más cortos hasta JFK. Pulsa en el fondo para quitar el resaltado. **Plegar rama** oculta a los familiares que solo se conectan a través de esa tarjeta. Pulsa el recuento con el signo **+** para recuperarlos. Un antepasado conectado también por otra rama sigue visible. Para ver todos los caminos, compara a las dos personas.

En **Lectura y espaciado** puedes ensanchar las tarjetas, separarlas en horizontal y vertical, aumentar la letra y limitar las fotos. Activa **Adaptar el detalle al zoom** y aleja la vista hasta ver solo nombres. Acércala para recuperar fechas, retratos y el detalle elegido. Arrastra el **Minimapa** para desplazarte. Desmarca **Resaltar el camino hasta la persona de referencia** para destacar a los familiares inmediatos.

En **Imprimir en PDF → Árbol por ramas (varias páginas)**, empieza por la línea directa y la familia cercana. Los enlaces y el índice te llevan a otras ramas. En A3 caben grupos más grandes que en A4. En un HTML completo se pueden desplegar las ramas. Para excluir sus registros, exporta solo la selección.

<!-- /branch-reading -->

### Imprime en A4 o A3

En la [familia Kennedy](https://genealib.com/es/?demo=kennedy), selecciona a **John F. Kennedy** y elige **Antepasados**. Pon **4** en **Generaciones**. En **Imprimir en PDF**, elige **Árbol por familias (una página)**, selecciona **A4** e incluye los años de nacimiento y defunción. En la vista previa verás a las 27 personas en una sola hoja. [Ver captura](screenshots/kennedy-print.es.webp).

Al abrir **Imprimir en PDF** está seleccionada la opción **Diagrama actual**. En las cuatro distribuciones, el diagrama actual cabe en una hoja.

- **Diagrama actual** ajusta todo el dibujo y su leyenda a una hoja. Genealib elige automáticamente la orientación vertical u horizontal. Si la letra queda pequeña, prueba **Árbol por familias**, el tamaño A3 o una rama más pequeña.
- **Árbol por familias** agrupa a padres, parejas e hijos en bloques numerados. Cada bloque ocupa una sola columna. La flecha junto a un nombre indica el número de otra familia en la que aparece esa persona. La vista previa muestra la página y el tamaño de los nombres. Puedes añadir los años de nacimiento y defunción cuando se conozcan.

Las opciones **Una página por familia** y **Libro de biografías** generan documentos de consulta independientes. El libro incluye un índice alfabético.

### Busca un parentesco

Elige a una persona y pulsa **Mostrar rama**. Cada ficha indica el parentesco con la persona de referencia de la rama. En **Comparar dos personas**, la referencia es la primera persona. El alcance predeterminado muestra **Todas las vías a los antepasados comunes**. Para una vista más breve, elige **Antepasados comunes más cercanos**. **Buscar por palabra clave** también busca en los términos de parentesco, incluso para personas que no aparecen en la vista actual. En el ejemplo ficticio, elige a Leo Bellmere como referencia, pulsa **Mostrar rama** y prueba a buscar `prima hermana por parte de padre`.

**Por un antepasado común** enumera las personas en las que dos líneas de descendencia confluyen por primera vez. Cada vía termina en ese punto, así que las generaciones anteriores solo aparecen si otro par de vías llega a ellas de forma independiente. Al elegir un nombre, el diagrama y los parentescos se limitan a esa rama. Las cifras junto a las dos personas cuentan las vías distintas hasta el antepasado elegido, aunque varias correspondan al mismo término de parentesco. Mostrar a las parejas añade contexto sin cambiar los recuentos.

Si no consta ningún antepasado común, **Todas las vías a los antepasados comunes** muestra todas las rutas de longitud mínima por los vínculos familiares registrados, incluidas las parejas. **Antepasados comunes más cercanos** elige una sola ruta mínima. Desactiva **Mostrar parejas** para ocultar a las parejas adicionales y mantener a todas las personas de las rutas seleccionadas. Compara a Enrique VIII y Charles Brandon en el árbol británico. Brandon se casó con María Tudor, hermana de Enrique. Las dos rutas pasan por los padres de los hermanos, una por Enrique VII y la otra por Isabel de York.

Para un ejemplo más largo, compara a Pelayo y Felipe VI en el árbol español. Ermesinda, hija de Pelayo, se casó con Alfonso I de Asturias. Así se unió su familia a los descendientes de Pedro de Cantabria.

La comparación muestra todas las relaciones encima del árbol. Si consta una relación de pareja, aparece primero, incluso si se trata de un matrimonio anterior o un compromiso. A continuación se muestran los parentescos, empezando por el más cercano. Pulsa **Solo el más cercano** para acortar la lista y **Todos los parentescos** para desplegarla de nuevo. Por ejemplo, compara a Fernando VII con María Luisa de Borbón y Sajonia en el árbol español. Era su tía paterna y también prima hermana de su madre. La búsqueda por palabra clave encuentra ambos parentescos.

Cada ficha muestra la primera relación en una línea. Un **+1** indica que hay otra relación. Selecciona el número para ver la lista completa de esa persona o activa **Todos los parentescos en las tarjetas** para verlos todos en todo el árbol. Si un mismo término aparece dos veces, la ficha también muestra las vías que los distinguen. Los diagramas impresos y las exportaciones SVG y PDF respetan esta opción.

- **Antepasados y primos.** Materno y paterno indican el lado de la familia de la persona de referencia cuando la filiación registrada permite determinarlo. Los términos para primos tienen en cuenta el grado y la diferencia de generaciones. Dos parejas distintas de antepasados comunes a distancias equivalentes pueden dar lugar a un parentesco de primos por partida doble. **Todas las vías a los antepasados comunes** muestra ambas vías.
- **Parientes lejanos.** Después de `abuela`, `bisabuela` y `tatarabuela`, Genealib pasa a `ascendiente de 5.ª generación`. Para los descendientes, usa `chozno` o `chozna` en la quinta generación y empieza a numerar en la sexta con `descendiente de 6.ª generación`.
- **Parejas y familia política.** Los registros de matrimonio, compromiso, divorcio y anulación precisan el término que describe a la pareja. Para identificar a una persona como viuda o a su cónyuge como fallecido, deben constar el matrimonio y las fechas de defunción que indiquen quién sobrevivió a quién. Los términos de parentesco por afinidad siguen los vínculos de pareja, incluidas las exparejas registradas.
- **Familias reconstituidas y acogimiento.** Una relación con un padrastro o una madrastra puede constar explícitamente o deducirse si se conocen ambos progenitores y uno se casó con otra persona después del nacimiento del hijo y en vida de este. El visor sigue como máximo un vínculo de familia reconstituida o de acogimiento por cada lado del parentesco.
- **Adopciones.** Usa `FAMC` con `PEDI ADOPTED` o vincula el evento individual `ADOP` a una familia mediante `FAMC`. Un `ADOP HUSB` o `ADOP WIFE` anidado identifica a un único adoptante. La filiación de su pareja debe constar por separado. El visor conserva las adopciones sucesivas, muestra las fechas y los lugares registrados en los detalles y sigue los vínculos adoptivos a través de las generaciones.
- **Otras relaciones.** Las asociaciones registradas permiten identificar a gemelos y otros hermanos de parto múltiple, padrinos, madrinas, tutores y personas bajo tutela. Compartir fecha de nacimiento no basta. Los vínculos sociales y de acogimiento no añaden ADN compartido ni antepasados biológicos.

Si no se especifica el sexo, se usan términos neutros. Si no existe un término para una conexión registrada, el visor muestra la ruta y omite la etiqueta de parentesco.

## Privacidad

Tanto genealib.com como el visor descargado procesan tus archivos localmente en tu navegador. De forma predeterminada se muestra todo el árbol, incluidas las personas vivas y los registros restringidos. Para limitar la vista, marca **Mostrar solo los nombres de las personas fallecidas** antes de abrir el archivo.

El filtro conserva los nombres principales y sus traducciones de las personas identificadas por su nombre cuya defunción consta de forma explícita o con fecha en todos los registros coincidentes. Omite las declaraciones de defunción contradictorias, las personas y familias restringidas, los vínculos de filiación en disputa, los nombres alternativos, los apodos registrados por separado, las fechas, las notas, los medios y las citas. Los vínculos familiares que cumplen los requisitos siguen visibles sin indicaciones de adopción, eventos ni avisos de conflicto. Los nombres y las conexiones aún pueden identificar a familiares. Revisa cada exportación antes de compartirla.

Para conservar la estructura familiar, elige **Conservar el árbol y sustituir los nombres de las personas vivas por etiquetas numeradas** antes de abrir los archivos. Si la defunción no consta en todos los registros coincidentes, la persona aparece como **Privado 1**, **Privado 2**, etc. Se omiten personas y familias restringidas. El visor y las exportaciones solo incluyen nombres y vínculos familiares. Ambos modos de privacidad omiten la revisión manual de coincidencias y los archivos multimedia. Los vínculos pueden permitir identificar a las personas.

Para generar esta vista sin conexión, usa `python3 scripts/build_viewer.py --input family.ged --anonymize`. El archivo `local/anonymized.html` omite los nombres originales de las personas anonimizadas.

Siempre que puedas, guarda tus archivos personales fuera de la copia del repositorio. Git ignora las compilaciones locales, los archivos GEDCOM importados y los formatos multimedia habituales. Los ejemplos públicos, sus carpetas de retratos y documentos y la página distribuible son excepciones que Git sí registra. Nunca guardes datos personales en esos archivos. Una regla de exclusión de Git no protege un archivo que ya figura en el historial.

## CLI y API de Python

### Instala la CLI y la biblioteca de Python

**El navegador, la CLI y la API de Python ofrecen las mismas funciones de diseño del árbol, búsqueda, comparación, seguimiento de linajes, mapas y exportación.**

Puedes consultar el [manual de la CLI y de Python](https://genealib.com/docs/), probar el [ejemplo paso a paso de los Kennedy](https://genealib.com/docs/quickstart.html) o pasarle a tu asistente la [guía para agentes de IA](https://genealib.com/docs/agents.html). Los tres recursos están en inglés.

**Python y CLI.** En un entorno virtual con Python 3.9 o posterior, instala la biblioteca y el comando `genealib` desde [PyPI](https://pypi.org/project/genealib/).

```sh
pip install genealib
```

**Solo la CLI.** Para ejecutar `genealib` desde cualquier carpeta, puedes instalar la CLI por separado con [uv](https://docs.astral.sh/uv/getting-started/installation/).

```sh
uv tool install genealib
```

**Pruébalo con tu árbol.** Sustituye `family.ged` por la ruta de tu archivo GEDCOM. La primera orden muestra los comandos disponibles. La segunda guarda un árbol interactivo que puedes abrir sin conexión.

```sh
genealib --help
genealib tree family.ged -o tree.html --language es
```

Abre `tree.html` en el navegador. El archivo puede contener el árbol completo, así que [revisa qué incluye](https://genealib.com/docs/user_guide/sharing.html) antes de compartirlo.

Consulta la [guía de instalación](https://genealib.com/docs/installation.html) para instalar desde el código fuente o la [referencia de la CLI](https://genealib.com/docs/cli.html) para ver más comandos. Ejecuta los ejemplos que siguen desde la raíz del repositorio para que funcionen las rutas a los árboles de ejemplo.

### [Mapa de la monarquía española](#mapa-de-la-monarquía-española)

La exportación de mapas funciona sin conexión, sin navegador y sin Node.js. La geografía detallada está activada por defecto. En estos ejemplos se desactiva para reproducir la imagen.

#### Línea de comandos (CLI)

```sh
genealib map examples/royals/spain.ged -o spain.svg --title "Monarquía española" --language es --century 18 --no-detailed
genealib map examples/royals/spain.ged -o spain.pdf --title "Monarquía española" --language es --century 18 --no-detailed
```

#### API de Python

```python
import genealib

tree = "examples/royals/spain.ged"
genealib.export_map(tree, "spain.svg", title="Monarquía española", language="es", century=18, detailed=False)
genealib.export_map(tree, "spain.pdf", title="Monarquía española", language="es", century=18, detailed=False)
```

Para representar otra familia, cambia la ruta del GEDCOM y el título. Omite el siglo para incluir todas las fechas. Para mostrar solo nacimientos, usa `--event BIRT` o `event="BIRT"`. Ambos métodos leen el archivo completo, incluidas las personas vivas, y solo muestran lugares con nombre y coordenadas válidas. Revisa las ubicaciones antes de compartir el mapa.

#### Reutilizar una zona del mapa

Ajusta el zoom o desplaza el mapa y pulsa **Copiar límites del mapa**. Los cuatro números describen las esquinas suroeste y noreste, cada una en orden de latitud y longitud. Pégalos en **Opciones del mapa y exportación** y pulsa **Aplicar límites** o úsalos como en este ejemplo. Esta zona contiene 38 eventos en 16 lugares. Omite los límites para ver todas las marcas.

```sh
genealib map examples/royals/spain.ged -o iberia.svg --language es --century 18 --bounds 35 -10 44 5
genealib map examples/royals/spain.ged -o iberia.html --language es --century 18 --bounds 35 -10 44 5
```

```python
genealib.export_map(tree, "iberia.svg", language="es", century=18, bounds=((35, -10), (44, 5)))
genealib.export_map(tree, "iberia.html", language="es", century=18, bounds="35 -10 44 5")
```

| Filtro | CLI | Python |
| --- | --- | --- |
| Década | `--decade 1780` | `decade=1780` |
| Nacimientos | `--event BIRT` | `event="BIRT"` |
| Lugar | `--place Madrid` | `place="Madrid"` |
| Una persona | `--person "Felipe VI"` | `person="Felipe VI"` |
| Progenitores | `--reference "Felipe VI" --generation -1` | `reference="Felipe VI", generation=-1` |
| Búsqueda | `--search Madrid` | `search="Madrid"` |
| Idioma y capas adicionales | `--language es --detailed` | `language="es", detailed=True` |

Usa `unknown` para el siglo desconocido y `other` para familiares fuera de la línea directa. Las generaciones negativas suben por el árbol, las positivas bajan y 0 selecciona a la persona de referencia. Repite `--person` o pasa una lista. Las opciones de rama y comparación de abajo también funcionan en el mapa, como **Árbol actual** en el visor.

```sh
genealib map family.ged --data events.json --export-missing locations.json
genealib map family.ged --coordinates locations.json -o family.pdf
```

```python
report = genealib.map_data("family.ged")
places = report["missing"]
genealib.export_map("family.ged", "family.pdf", coordinates="locations.json")
```

El informe JSON incluye nombres, fechas, marcas, recuentos por década y posibles coincidencias. Puede incluir personas vivas. Para compartir solo los lugares sin coordenadas, usa el archivo de ubicaciones. Revisa los nombres y omite los datos sensibles con `--exclude-place` o `exclude=[...]`. Rellena `latitude` y `longitude` y pasa el JSON revisado con `--coordinates` o `coordinates=`. El GEDCOM permanece intacto.

### Buscar, comparar y exportar árboles

Elige uno o varios GEDCOM en el orden deseado. La validación usa Node.js 18 o posterior. El paquete de Python permite consultar los registros y crear páginas interactivas sin conexión. Para exportar árboles en PDF y SVG se utiliza Chrome o Chromium instalado en el equipo, sin abrir una ventana, para medir el texto igual que el visor. Si hace falta, indica la ruta del ejecutable en `GENEALIB_CHROME`.

```sh
genealib validate examples/royals/spain.ged
genealib view examples/royals/spain.ged --language es
genealib tree examples/kennedy/kennedy.ged --find JFK --data results.json
genealib tree examples/royals/britain.ged --language es --search "Carta Magna"
genealib tree examples/royals/spain.ged --language es --focus "Felipe VI" --scope ancestors --generations 3 --selection-only -o branch.html
genealib tree examples/kennedy/kennedy.ged --focus "John F. Kennedy" --language es --layout pedigree --diagonal --align-tips --width 65 -o pedigree.pdf
genealib tree examples/kennedy/kennedy.ged --focus "Bobby Shriver" --scope chrY-chrMT --view basic --no-compact --diagonal -o lines.svg
genealib tree examples/royals/britain.ged examples/royals/spain.ged --language es --compare "Felipe VI" "Carlos III del Reino Unido" --through "Victoria del Reino Unido" --no-partners -o paths.pdf
```

```python
import genealib

kennedy = "examples/kennedy/kennedy.ged"
royals = ["examples/royals/britain.ged", "examples/royals/spain.ged"]
counts = genealib.validate(royals)
genealib.view(kennedy, "kennedy.html", open_browser=False)
results = genealib.tree_data(kennedy, find="JFK")
genealib.export_tree(royals[1], "branch.html", focus="Felipe VI", language="es",
                     scope="ancestors", generations=3, selection_only=True)
matches = genealib.tree_data(royals[0], language="es", search="Carta Magna")
genealib.export_tree(kennedy, "pedigree.pdf", focus="John F. Kennedy", language="es", layout="pedigree",
                     diagonal=True, align_tips=True, width=65)
genealib.export_tree(kennedy, "lines.svg", focus="Bobby Shriver", scope="chrY-chrMT",
                     view="basic", compact=False, diagonal=True)
genealib.export_tree(royals, "paths.pdf", compare=("Felipe VI", "Carlos III del Reino Unido"),
                     through="Victoria del Reino Unido", language="es", partners=False)
```

Las búsquedas por palabra clave abarcan todo el árbol en el modo de privacidad elegido. El campo `in_view` indica si la persona aparece en el diagrama. Para buscar solo en él, marca **Solo en la vista actual**, usa `--search-scope visible` o indica `search_scope="visible"`.

Selecciona a una persona y elige **Antepasados** o **Descendientes**. Ambas vistas empiezan con tres generaciones y sin parejas. Mueve el control **Generaciones** para ajustar el número o verlas todas. Para seguir una sola rama, selecciona a alguien en el extremo y pulsa **Ampliar desde aquí**. Al mover el control se reinician las ampliaciones individuales. Usa `--expand "Nombre"` o `expand=["Nombre"]` para hacer lo mismo desde el código. Estos filtros también funcionan en los mapas.

**Guardar como → HTML** crea un árbol interactivo sin conexión que solo incluye a las personas del diagrama. Incluso al mostrar el árbol completo se mantiene ese límite. Antes de compartirlo, revisa si en las notas, fuentes o fotos aparecen otras personas. En la CLI o en Python, usa `--selection-only` o `selection_only=True`. Las exportaciones HTML habituales de árboles y mapas conservan todo el árbol en el modo de privacidad elegido. Usa `--filtered` para incluir solo los nombres de personas fallecidas o `--anonymize` para sustituir a las personas vivas por identificadores numerados. Revisa los informes JSON antes de compartirlos.

Pulsa [**Copiar código**](https://genealib.com/docs/user_guide/trees.html#reproduce-a-viewer-setup) en el árbol, el mapa o el panel de impresión para revisar los ajustes y elegir **Copiar comando CLI** o **Copiar código Python**. Ejecuta los ejemplos desde la raíz del repositorio. Con archivos propios, comprueba las rutas relativas y conserva el orden de los archivos. Si has importado coordenadas, guarda también el archivo `coordinates.json`.

Consulta `genealib tree --help` y `genealib map --help` para ver [todas las opciones](https://genealib.com/docs/options.html). En Python los guiones se convierten en guiones bajos, por ejemplo `white_background=True` o `partners=False`. Revisa los nombres y las pruebas de las coincidencias en `suggestions`. Acepta una pareja de registros con `--match 1:I1 2:I8` o `matches=[("1:I1", "2:I8")]`. Los números indican el orden de los archivos. Usa `--match-all` o `matches="all"` para aceptar las sugerencias compatibles de una vez. La opción predeterminada, `--match-none` o `matches="none"`, conserva solo las coincidencias automáticas por identificador.

## Cómo aportar contenido a los ejemplos

Para las aportaciones externas al proyecto, usa solo material de dominio público o CC0. Por ejemplo, los árboles de Chronoplex están en internet, pero aquí no los usamos por sus condiciones de uso y las restricciones de derechos de autor. La [lista de fuentes](../examples/SOURCES.md) distingue el material reutilizable de las referencias históricas. Guarda los originales fuera del repositorio y optimiza los retratos como miniaturas WebP pequeñas antes de añadirlos a Git.

## Generación y pruebas

La página incluida en el repositorio está lista para usar. Para volver a generarla a partir de los archivos de `scripts/`, ejecuta el siguiente comando con Python 3.9 o posterior.

```sh
python3 scripts/build_viewer.py
```

La generación predeterminada comprueba los valores SHA-256 de los seis archivos GEDCOM y del conjunto ordenado de imágenes y miniaturas referenciadas en cada carpeta de ejemplos. También comprueba que cada imagen histórica tenga un crédito correspondiente de Wikimedia Commons que indique dominio público o CC0. Cada imagen distinta se incrusta una sola vez. El proceso predeterminado nunca busca un árbol personal. El validador y las pruebas requieren Node.js 18 o posterior. Instala el paquete de Python para probar la CLI y la API. Define `GENEALIB_TEST_RENDER=1` para incluir las exportaciones de árboles con Chrome o Chromium.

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

El validador comprueba la estructura del archivo, los identificadores, los punteros y los vínculos familiares recíprocos. El visor también admite registros de familia sin vínculos recíprocos en las fichas individuales. El importador lee un subconjunto de GEDCOM para su visualización. Conserva el archivo original como referencia definitiva.

Para crear una página que se abra directamente con uno o varios árboles, indica todos los archivos de entrada juntos después de `--input`. Estos ejemplos generan `local/index.html` y `local/filtered.html`, respectivamente.

```sh
python3 scripts/build_viewer.py --input family.ged
python3 scripts/build_viewer.py --input family.ged relatives.ged --filtered
```

Ambas páginas contienen datos y se guardan por separado de la página distribuible `index.html`. Solo incorporan los registros importados. Abre la carpeta en el navegador para incluir los archivos multimedia vinculados.

### Actualiza el mapa sin conexión

El proceso habitual usa los tres archivos comprimidos de `scripts/vendor/`. Para actualizarlos, reúne en una carpeta aparte los archivos shapefile de Natural Earth a escala 1:10m y los extractos de GeoNames que se indican en [map.LICENSE](../scripts/vendor/map.LICENSE). Guarda los ZIP de cada país en la subcarpeta `alternatenames/`. Ejecuta los siguientes comandos con esa carpeta como entrada.

```sh
python3 scripts/pack_map.py /path/to/map-sources
python3 scripts/build_viewer.py
```

La herramienta de empaquetado solo usa la biblioteca estándar de Python. Cuando actualices los datos de origen, actualiza también las versiones y los valores hash de las fuentes en el aviso y comprueba el número de etiquetas en las [pruebas del mapa](../tests/map_atlas.test.js).

## Licencia y recursos incluidos

Genealib usa la [Licencia Pública General Affero de GNU v3](../LICENSE). Abre **Licencia de Genealib (AGPLv3)** en la pantalla de bienvenida para leer el texto completo sin conexión. Cada página independiente incorpora también los [avisos de terceros](../scripts/vendor). Al distribuir el visor, proporciona el código fuente correspondiente conforme a la AGPL. El software, las fuentes tipográficas y los datos cartográficos tienen licencias propias, independientes de la política de dominio público y CC0 para los materiales de los ejemplos.

- jsPDF 4.2.1 y svg2pdf.js 2.8.1 generan los PDF. Las versiones incluidas omiten las referencias a mapas de código fuente y el complemento de metadatos de idioma de jsPDF que no se utiliza.
- El visor y el manual usan [Inter](../scripts/vendor/inter/Inter.LICENSE) con la licencia SIL Open Font License 1.1.
- DejaVu Sans y Serif del paquete dejavu-fonts-ttf 2.37.3 proporcionan las fuentes de los PDF.
- Las capas [físicas](https://www.naturalearthdata.com/downloads/10m-physical-vectors/) y [culturales](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) de Natural Earth a escala 1:10m proporcionan tierras emergidas, lagos, ríos, fronteras, regiones y una selección de etiquetas. La versión básica usa [tierras emergidas a escala 1:110m](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/). Ambas escalas son de [dominio público](https://www.naturalearthdata.com/about/terms-of-use/).
- Los nombres de poblaciones se adaptan de [GeoNames](https://www.geonames.org/) con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Genealib selecciona campos de [cities500 y nombres alternativos](https://download.geonames.org/export/dump/), redondea las coordenadas del mapa a milésimas de grado, agrupa las etiquetas por nivel de zoom y comprime los datos. Las coordenadas familiares conservan su precisión original.
