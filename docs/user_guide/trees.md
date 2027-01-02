# Tree layouts, pictures and print

Use **Copy code** in the viewer for a starting command or Python call. Keep the file order and check the paths. For a scripted workflow choose the [people](relationships.md) first, then the drawing settings and destination. All examples below write to `local/`.

## Choose the output

In the viewer, choose **Save as → PNG (350 dpi)** to save the entire diagram at print resolution. Zooming in or out on screen leaves the file size in pixels unchanged. The CLI and Python offer the following formats.

| Format | What the recipient gets | Requirements |
| --- | --- | --- |
| `.html` | An interactive page. A normal page embeds the whole imported edition, even with a narrow starting view. | Open the page in a browser. Add `selection_only=True` to restrict the embedded records. |
| `.svg` | A scalable drawing with editable text. Fonts can fall back on another computer. | Local Chrome or Chromium for rendering. |
| `.pdf` | A diagram or a print layout. You can search and select diagram text with any of the available fonts. | Same renderer as SVG. |

Use `view` to launch a saved HTML page. For an unattended run, use `export_tree` or `view(..., open_browser=False)`. [Installation](../installation.md) covers renderer discovery.

## Read a large branch

Choose **John F. Kennedy** in the [Kennedy example](https://genealib.com/en/?demo=kennedy), click **Ancestors** and choose **Generations** under **Layout**. The number above the diagram limits how many generations are included. The layout aligns cards in rows. **Label generations** adds a margin relative to the reference person. A row describes a generation, so the parents’ row can also contain aunts and uncles. Where a family crosses generations the diagram must choose one position per person.

1. Select **John Francis Fitzgerald**. The path to JFK stands out. Clicking the background clears it. **Trace to reference** follows one shortest visible path. Switch it off for immediate neighbors or use **Compare two people** to explore all paths.
2. Choose **Fold branch**. The number on the card counts relatives hidden behind that person. Click the **+** count or choose **Unfold branch** to reopen it. **Unfold all** restores every folded branch. Relatives reachable by another route and the two comparison endpoints stay visible. Folding is a view setting. Normal interactive HTML still contains the hidden records.
3. Open **Reading and spacing** to change the preferred card width, extra space in either direction, text scale and portrait limit. Long names, relationship labels and photos can require wider cards. Try one photo per card and 220 pixels. **Reset reading options** restores the defaults.
4. Enable **Adapt detail to zoom**. Zoom out from Detailed to see portraits and kinship with years, then names and years, then names alone. Zooming back in restores the chosen view. Drag the small **Navigation map** in the corner to move around an oversized tree. Turn it off in the same panel.
5. Choose **Print PDF → Tree by branch (multiple pages)**. The first pages follow the direct line and nearby family when available. Other sheets continue through shared people. Follow the page links or open the branch index at the end. A3 allows larger groups than A4. Each card includes at most one portrait and available years in the full edition. Use **Current diagram** for the exact arrangement of the viewer.

The Kennedy tour includes two hands-on steps for these tools. For a smaller test, fold Martin’s side in the fictional tree and highlight Leo’s mother.

```sh
genealib tree examples/demo.ged --focus "Leo Bellmere" --collapse "Martin Bellmere" \
  --highlight "Clara Vale" --layout generations --card-width 220 --auto-detail \
  --horizontal-gap 20 --vertical-gap 24 --text-size 110 --max-photos 1 -o local/reading.html
```

```python
import genealib

source = "examples/demo.ged"
options = dict(focus="Leo Bellmere", collapse=["Martin Bellmere"], highlight="Clara Vale")
data = genealib.tree_data(source, **options)
assert len(data["people"]) == 3
assert len(data["highlight_path"]) == 2
genealib.export_tree(source, "local/reading.html", layout="generations", auto_detail=True,
                     card_width=220, horizontal_gap=20, vertical_gap=24, text_size=110,
                     max_photos=1, **options)
genealib.export_tree(source, "local/branches.pdf", focus="Leo Bellmere",
                     print_mode="branches", paper="a4")
```

## Reproduce a viewer setup

Open the [fictional Bellmere family](https://genealib.com/en/?demo=sample), select **Leo Bellmere** and click **Show branch**. Choose **Basic** and switch **Layout** between the four options below. Follow Leo and his cousin Ruth to see how each layout places the same eight people.

| Standard | Pedigree | Wildwood tree |
| :---: | :---: | :---: |
| ![Leo and Ruth in the bottom row of cards](../screenshots/bellmere-standard.webp) | ![Leo and Ruth shown as a square and a circle](../screenshots/bellmere-pedigree.webp) | ![The cousins at the ends of two staggered branches](../screenshots/bellmere-wildwood.webp) |

In **Generations**, Leo and Ruth share a row. Look up one row for their parents and another for the grandparents they share.

![The Bellmere family with one labeled row per generation](../screenshots/bellmere-generations.webp)

This example chooses **Pedigree**, turns on **Diagonal branches** and **Align branch tips**, sets **Tree width** to 65% and saves the diagram as a PDF.

```sh
genealib tree examples/demo.ged --layout pedigree --diagonal \
  --align-tips --width 65 -o local/pedigree.pdf
```

```python
import genealib

path = genealib.export_tree("examples/demo.ged", "local/pedigree.pdf",
                            layout="pedigree", diagonal=True, align_tips=True,
                            width=65)
assert path.read_bytes()[:5] == b"%PDF-"
```

### Standard

Start with `layout="standard"`. Compact placement wraps long labels and packs large branches into columns. For a V-shaped lineage or a comparison where the paths matter more than width, try `compact=False`. `view="basic"` shortens cards, `"dates-places"` adds places and `"detailed"` provides the fullest card view.

Leave **Reading and spacing → Card width** on **Auto** to give dates and places more room while keeping basic cards compact. Clear a custom width to return to **Auto**.

Detailed cards group repeated occupations and addresses. A grouped residence lists each recorded year once, for example **Orchard, Haven (1965, 1969, 1972)**. These years show when records place someone there. A return to a town after living elsewhere appears on a separate line when the dates establish the order. **Dates and places** keeps the years and omits street addresses. Open **Details → Records and sources** for full dates, house numbers and individual entries.

Use a **TYPE** on an **OCCU** entry for a dated office, such as a council appointment. The card keeps its dates separate from ordinary trades. On a long card, **Show more** reveals the remaining passages after the first three. In **Details** or **Full biography**, expand **Records and sources** to see individual entries, name variants, repeated transcriptions and citations. Keyword search includes these passages. On a couple's connecting line, select the family label to see the full family record.

Static exports use the same summaries. To include the full passages beneath the diagram, check **Append biographies** or set `appendix=True`. The GEDCOM and the facts in `tree_data` keep the original entries.

### Pedigree

Squares, circles and diamonds represent male, female and other or unknown recorded sex. Names sit next to the symbols. Short codes can fit inside them. Horizontal bars connect siblings. `align_tips=True` spreads the extra space on shorter branches while keeping the last descendants on a common row. Where available, birth decades guide the spacing. Turn it off when rows should represent generations.

### Fan

Choose a single `focus` person first, because `layout="fan"` shows one person’s ancestors rather than a full tree or comparison. The 360-degree circle places that person in the center, their father and mother in the first ring, and divides the remaining rings into four 90-degree colored grandparent branches so differences in branch depth stand out immediately.

Repeated ancestors appear in every position without cross-links. In the interactive viewer, hovering over any ancestor shows their relationship, expected shared autosomal DNA, dates, places and note preview while highlighting every place they appear across the chart. For example, opening **Charles II of Spain** in the [Spanish monarchy](https://genealib.com/en/?demo=spain) and hovering over **Joanna I of Castile (Joanna the Mad)** lights up all 14 of her appearances across all four branches. Selecting a wedge opens the full record and offers **Center fan here** to rebuild the fan from that ancestor.

![Charles II of Spain’s 360-degree fan chart hovering over Joanna I of Castile to highlight all 14 appearances across four grandparent branches](../screenshots/charles-fan-hover.en.webp)

Fan mode defaults to `scope="ancestors"`, `partners=False`, `generations="all"` and `content="tree"`, with no fixed generation cap. Narrow outer generations render as colored zoom-to-read rays whose vector labels remain sharp when you zoom deeply in (for example, all 17 generations of **Nicholas II of Russia** back to Andrei Kobyla). Only extreme pedigree collapse reaches a safety slot budget of 6,000 positions, stopping on the last complete ring under budget (such as 13 of Charles II’s 40 recorded generations, or 16 of Felipe VI’s 52) so the chart stays fast and readable. Pass a smaller integer to `generations` whenever you want a closer view of the inner rings, as in this 6-generation fan of **Felipe VI of Spain**. Use `kinship_colors=False` for monochrome, `oldest_at_bottom=True` or `mirror=True` to flip the circle, and `white_background=True` or `font=` as in other layouts.

![Felipe VI of Spain’s ancestors across 6 generations in a four-color 360-degree fan chart](../screenshots/felipe-fan.en.webp)

```sh
genealib tree examples/royals/spain.ged --focus "Felipe VI of Spain" \
  --layout fan --generations 6 -o local/felipe-fan.svg
genealib tree examples/royals/romanov.ged --focus "Nicholas II of Russia" \
  --layout fan -o local/nicholas-fan.html
```

```python
import genealib

svg = genealib.export_tree("examples/royals/spain.ged", "local/felipe-fan.svg",
                           focus="Felipe VI of Spain", layout="fan", generations=6)
assert svg.read_text(encoding="utf-8").startswith("<svg")
page = genealib.export_tree("examples/royals/romanov.ged", "local/nicholas-fan.html",
                            focus="Nicholas II of Russia", layout="fan")
assert page.is_file()
```

### Wildwood

Wildwood uses birth decades to place branches. People born in a crowded decade can span several rows. Partners stay together. Family links guide placement when dates are missing. This is useful when branches have very different generation lengths.

```sh
genealib tree examples/demo.ged --layout wildwood --width 145 \
  --font Arial --white-background --mirror --oldest-at-bottom \
  --view dates-places -o local/wildwood.html
```

### Adjust spacing and lines

In a private tree, a red dashed line marks uncertain parentage (`2 STAT CHALLENGED` under `1 FAMC`). In a group of siblings, follow the separate line to each child. When the entire group shares the uncertainty, the common stem is dashed too. Comparisons, kinship calculations and chromosome views skip these links. Disproven links and private hypotheses in filtered exports stay hidden.

- `width` controls horizontal spacing across all layouts. Supply an integer from 60 to 500 in steps of 5. A value of 100 starts with the default spacing. Use wider settings to separate crowded routes. For a tree that grows upward from one person, select `scope="ancestors"` and `generations="all"`.
- In **Ancestors**, Standard and Pedigree center each child under their parents where possible. When two branches share ancestors, the diagram shows each person once and leaves space on the other path to keep nearby families aligned. Follow the connecting lines to see both paths. If the paths differ in length, a line can pass through an intermediate row.
- `diagonal` allows sloping branches. A small bridge marks a crossing. A line may bend to clear an obstacle. `rounded` curves connections. With both off, Standard uses right angles.
- `junction_dots` marks joins. `mirror` flips left and right while keeping the text upright. `oldest_at_bottom` reverses the vertical direction.
- `kinship_colors` and `all_relationships` control the display of existing relationships. `white_background` gives a plain backdrop. See the [complete option list](../options.md#tree-appearance-and-export) for defaults and font names.

## Include portraits and documents

Open the [British monarchy](https://genealib.com/en/?demo=britain) in **Detailed** view and search for `Magna Carta` by keyword. Open **Details** on John’s card. Choose **Full biography** for the wider view. Click either thumbnail in the biography to inspect the charter or John’s Great Seal. The seal shown here belonged to the earlier Articles of the Barons.

![John’s biography with Magna Carta and his Great Seal](../screenshots/john-biography.en.webp)

An illustration stays with the first note that cites it, then with the relevant event if no note cites it. Additional photos and documents follow the text. Different crops, captions and sources remain distinct. On a card, choose **Show more** to expand groups of more than four attachments. Illustrated exports include the entire group.

The default, `content="shown"`, preserves the view and visible card images. Use `"tree"` for the diagram alone, `"portraits"` for ordinary images, or `"profiles"` for images and biographies in the cards.

To put biographies and family notes below the diagram, use `appendix=True` with `view="detailed"` and either `content="shown"` or `content="tree"` in Standard, Generations or Wildwood. In the viewer, choose **Detailed** and either **As shown** or **Tree only**, open **Save as**, check **Append biographies** and select **PDF**, **SVG** or **PNG**. The full tree includes all family notes, even for a family with one recorded parent. A branch includes notes for the selected relationships.

**Include images and documents** appears when the selection has linked media for the appendix. It starts on, even when **Tree only** hides card images in the diagram. Clear it for a smaller, text-only appendix, or use `--no-appendix-images` in the CLI or `appendix_images=False` in Python. For local scans, use **Open folder** or pass the media directory with `--media` or `media=`. PDF attachments and download-only files keep their captions in the illustrated appendix. Open the interactive viewer for the original files.

```sh
genealib tree examples/kennedy/kennedy.ged \
  --compare "John F. Kennedy" "Robert F. Kennedy" --content portraits \
  --media examples/kennedy --no-compact -o local/portraits.svg
```

For a local GEDCOM with `1 FILE photos/group.jpg` under an object, set `media` to the directory **containing** `photos/`. Give each person a link to the same object. Put a different `CROP` rectangle on each link. For example, this person uses the upper part of a group picture.

```text
0 @P1@ INDI
1 NAME Ada /Test/
1 OBJE @PHOTO@
2 CROP
3 TOP 12
3 LEFT 40
3 WIDTH 80
3 HEIGHT 104
0 @PHOTO@ OBJE
1 FILE photos/group.jpg
2 FORM image/jpeg
```

The measurements are in original-image pixels from the top left. A card shows the crop. Opening it can reveal the full photograph. Repeat `OBJE` for several pictures, or attach media to a note for an illustration in a biography. The Spanish demo lets you try this with Felipe VI and Letizia.

```python
import genealib

genealib.export_tree("examples/royals/spain.ged", "local/photos.html",
                      focus="Felipe VI of Spain", scope="ancestors",
                      generations=1, partners=True, selection_only=True,
                      media="examples/royals")
```

For multiple inputs under a common media root, Genealib looks relative to each GEDCOM's folder inside that root. Use relative paths without `..`. Supported attachments include JPEG, PNG, GIF, WebP and PDF. Check the page for missing files and inspect original pictures and scans before [sharing](sharing.md).

### Family album

When a tree includes attached photographs, document scans, PDF documents or plain Markdown narrative chapters (`1 _GENEALIB_ROLE STORY` or `.md` files with `2 FORM text/markdown`), choose **View album** in the top toolbar or inside a person or family details dialog (or **Read story** when a narrative chapter is available) to browse them as a page-turning physical book. Switch **Scope** between the **Selected person**, their **Immediate family** (parents, partners and children), **Direct line**, **Extended branch**, **Current tree view** or the **Entire archive**, and filter by **All memories** (linked Markdown stories followed by photographs and documents), **Photographs**, **Documents** or **Stories**. Visual pages arrange images proportionally to their shapes so wide scans stack cleanly without wasted space, while each PDF renders its actual first page across a full album leaf. Hovering over or focusing a print reveals its title, event, linked people, notes and sources, and clicking opens the full zoomable inspection view (with page controls for multi-page PDFs) on top of the album. In **Stories** and **All memories**, linked Markdown chapters flow across book leaves with drop caps, serif paragraphs, clickable inline figures (`![Caption](relative/path.jpg)`), and numbered footnotes (`[^1]`). Use the **Full screen** icon button in either the main toolbar or the album header to expand the viewer across the entire screen.

## Documents on family branches

Use **Open folder** to load the GEDCOM and its images. In **Detailed** view, **Show record links** is on by default in **Tree options** when Genealib has an eligible image. Select the marker to open the original. A count such as **+2** opens a gallery with the first image and two more. Clear **Show record thumbnails** to use icons, or clear **Show record links** to hide them.

Choose the placement by linking an image to its subject. Genealib uses the GEDCOM links and never guesses from names in a scan.

| What the page records | Where to link the image | Where it appears |
| --- | --- | --- |
| A birth, baptism, christening or adoption | The child's `BIRT`, `BAPM`, `CHR` or `ADOP` event | On that child's branch, after the sibling lines split |
| Another document naming a child’s parents | A direct child document link with `_GENEALIB_BRANCH` | On the child's branch, with the document's own label |
| A register for the family | A `FAM` image marked `DOCUMENT`, a family census (`CENS`) or a document on a family `EVEN` | On the shared branch of a couple with a visible child |
| A death certificate naming surviving children | The deceased person's `DEAT` event | A document icon beside the death |
| A marriage contract | A direct image on the family's `MARR` event | Above the partner line, as before |

For example, Clara's baptism names Arthur as a witness. Link the scan to her baptism and cite it again in Arthur's biography if useful. Give the register its own link on the family. These excerpts use existing person and media records.

```text
0 @CLARA@ INDI
1 NAME Clara /Bell/
1 FAMC @F1@
1 BAPM
2 DATE 9 JUL 1902
2 OBJE @BAPTISM@
0 @F1@ FAM
1 HUSB @HENRY@
1 WIFE @NORA@
1 CHIL @ARTHUR@
1 CHIL @CLARA@
1 OBJE @REGISTER@
2 _GENEALIB_ROLE DOCUMENT
```

For other evidence of parentage, put a short label on the direct media link. The optional year at the end dates the document. For instance, a later deed might name the parents of a child whose birth date is unknown.

```text
1 OBJE @DEED@
2 _GENEALIB_ROLE DOCUMENT
2 _GENEALIB_BRANCH Deed 1894
2 TITL Clara Bell names both her parents
```

Use this link on the child for individual evidence or on the family to group complementary documents for siblings. State which people each document identifies in its title. The label stays with that link in its original language and creates no event.

Genealib shows a child's birth or baptism first, then the supporting documents in link order. If you also attach a supporting scan directly to the child's birth or baptism, the marker uses that event's label and date. On a shared branch, put the most informative document first.

Event citations can supply images too. A scan used in several places gets one marker in the diagram. A direct image link takes priority over a citation. For equally direct links, a shared register or death certificate takes priority over a child's branch. Other citations stay in the biographies. If parentage is ambiguous or challenged, open the child's biography to inspect the document. An image never changes the relationships.

With your media directory, `--record-links` defaults to `thumbnails` (`record_links="thumbnails"`). Use `icons` for small icons or `off` to hide the markers. **As shown** keeps the visible markers in diagram exports. Static markers cannot open the original. **Tree only** omits markers and images. PDF attachments and download-only files remain in the details. Review scans before sharing, since a page can name people outside the selection.

## Coats of arms

Open the [Spanish monarchy](https://genealib.com/en/?demo=spain). Select **Felipe VI**, choose **Ancestors** and set **Generations** to **1**. In **Basic**, enable **Show partners** and **Show coats of arms**. Try **Show portraits** off and then on. Select a shield to read its title and source. Felipe’s shield shows his arms as King of Spain since 2014. Search for **Joanna I of Castile** to see a shared shield over the marriage of Isabella and Ferdinand.

| Shields only | Shields and portraits |
| --- | --- |
| ![Felipe and his father with their coats of arms](../screenshots/shields.en.webp) | ![Portraits beside the same shields](../screenshots/shields-portraits.en.webp) |

To add your own shield, link a multimedia record from a person (`INDI`), a couple (`FAM`) or their marriage (`MARR`). Add the Genealib extension `_GENEALIB_ROLE ARMS` to the multimedia record or just to a particular link. One record can serve several people. Each link is explicit, even when two people share a surname.

```text
0 @I1@ INDI
1 NAME Ana /Vega/
1 OBJE @A1@
0 @A1@ OBJE
1 FILE images/arms.png
2 FORM image/png
2 TITL Coat of arms
1 _GENEALIB_ROLE ARMS
```

In a GEDCOM 7 header, declare `2 TAG _GENEALIB_ROLE https://genealib.com/gedcom/role` under `1 SCHMA`. Open the folder containing the GEDCOM and its images. The first available shield gets a separate slot alongside up to three ordinary images. Pedigree symbols have no image slots.

PDF, SVG and the viewer’s PNG export default to **As shown**, which keeps the current card images. **Tree only** omits both kinds, **Tree with portraits** omits shields, and **Portraits and biographies** includes both. Hiding images on cards leaves the attachments in the interactive HTML and full biographies.

```python
import genealib

genealib.export_tree("examples/royals/spain.ged", "local/arms.svg",
                      focus="Felipe VI of Spain", scope="ancestors", generations=1,
                      view="basic", portraits=False)
```

## Print a collection

Open the [Kennedy family](https://genealib.com/en/?demo=kennedy), select **John F. Kennedy** and choose **Ancestors**. Set **Generations** to **4**. In **Print PDF**, choose **Tree by family (one page)**, select **A4** and include birth and death years. Check the preview of the 27 people before clicking **Save PDF**.

![The A4 preview groups Kennedy’s ancestors into numbered families](../screenshots/kennedy-print.en.webp)

```sh
genealib tree examples/kennedy/kennedy.ged --focus "John F. Kennedy" \
  --scope ancestors --generations 4 --no-partners --print-mode groups \
  --years --paper a4 -o local/kennedy-ancestors.pdf
```

Choose a PDF destination and `paper="a4"` or `"a3"`. A regular PDF export without `print_mode` gives the diagram its own page size. Use the following modes for paper layouts.

| `print_mode` | Best use |
| --- | --- |
| `diagram` | Print the selected diagram on the chosen paper. |
| `groups` | Show a tree grouped by family on a single page. Add `years=True` to include birth and death years. |
| `branches` | Keep connected generations together on linked sheets and include a branch index. |
| `families` | Give each family its own page. Choose `tree`, `shown` or `portraits`. Each person has room for one ordinary picture and one shield. |
| `book` | Collect biographies into a book. Review which records contain notes before printing. |

```sh
genealib tree examples/demo.ged --print-mode groups --years --paper a3 \
  -o local/family-groups.pdf
genealib tree examples/demo.ged --print-mode book --paper a4 -o local/book.pdf
```

```python
import genealib

genealib.export_tree("examples/demo.ged", "local/households.pdf",
                      print_mode="families", paper="a4")
```

Family sheets and the book have their own typography. Print layouts cannot use the diagram's biography appendix. Review the selection, size, clipping and contents of the PDF before printing.
