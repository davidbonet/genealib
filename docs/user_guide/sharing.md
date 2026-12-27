# Privacy and sharing

Choose what the recipient should be able to explore before choosing an output format. A diagram that opens on five people can still contain thousands of other records.

## What travels with an export?

| Output | Scope of the saved material |
| --- | --- |
| Regular tree HTML, including `view` | Entire imported edition. A branch, keyword or comparison sets the initial view. |
| Tree HTML with `--selection-only` | People in the selected diagram and associated records. The initial keyword is cleared. A selection of the full tree still contains the full tree. |
| Tree PDF or SVG | The diagram includes visible portraits and shields by default. Choose **Tree only** (`--content tree`) to omit card images. For a text-only appendix, also clear **Include images and documents** (`--no-appendix-images`). Review any appendix, credits and metadata too. |
| **Create graphic** | The preview's labels, custom text, re-encoded images and any associated demo credits. No original GEDCOM, address fields or biography appendix. |
| Graphic draft (JSON) | Local identifiers, layout, card edits, document text and image choices for one graphic. Keep this file private. |
| Tree JSON | Matching records, relationships, facts, notes, citations and other [report fields](../reports.md). Keyword searches can reach outside a branch. Match suggestions can involve people beyond the results. |
| Map HTML | Full imported tree with the initial map settings. Map bounds and filters only set the view. |
| Map PDF or SVG | Rendered locations and counts. The title and points can disclose private information. |
| Map report or locations file | The full report includes participants and event details. The missing-place template contains original place labels, which can themselves contain addresses. |

## Make a graphic in the viewer

Open a tree in your browser and choose **Create graphic** next to **Print PDF** or under **Save as**. The editor works offline. You can start with the people in your current view or build a comparison in the editor.

Try **Leo Bellmere** and **Ruth Mercer** in the fictional family. In **Generations**, follow the two lines down from Arthur Bellmere and Edith Harrow. Turn on **Show partners** to see Clara Vale beside Martin Bellmere and Francis Mercer beside Nora Bellmere. Genealib follows the other recorded birth parent of each child, even if a parent had several partners. **Add a third person** follows a line from the same ancestors to another descendant.

| Layout | When to use it |
| --- | --- |
| **Current tree** | Recompose the people and connections in a branch, lineage or comparison as a graphic. |
| **Generations** | Follow one path in numbered rows. Choose another path when the same people connect in more than one way. |
| **All paths to shared ancestors** | See where branches meet. The counts use birth paths and stop at each first meeting. Two shared parents on the same pair of trails count as one family. |
| **Key branches** | Focus on one ancestral family. Dashed lines skip generations. The multiplication appears only if every line on one side pairs with every line on the other. |
| **Present documentary evidence** | Show how records support a family connection. Each row can include a date, an explanation, a source and up to two images. |

In **Current tree**, **All paths to shared ancestors** and **Key branches**, move **Tree width** to adjust the spacing between branches in the preview. The saved graphic uses the same spacing. A single vertical line has no horizontal spacing to adjust. **Zoom in** only changes how you inspect the preview.

In **Present documentary evidence**, select the people whose records you want to show. Genealib starts with one distinct document image per person when available, including images attached to citations. It skips automatic selection when names or images are hidden. The editor keeps separate drafts for different pairs while the tree is open.

If you see an empty preview, choose **Add record** and enter text or select a thumbnail. To load local images, open the folder containing the GEDCOM and its media. PDFs and missing files cannot be used as thumbnails. The download buttons become available once a row contains text or an image.

Person cards start with the first available portrait linked to that person. A card without a portrait starts with no image. You can still select a scan or another illustration manually.

Select a card in the preview or open **Edit person cards** to change its name, caption or thumbnail. Add a title, subtitle, callout and source note. Changes stay in the editor and leave the family file untouched.

For a family graphic, choose **Hide names and images**, set a generation and select yourself under **Me**. For example, **Through my grandparents** replaces your name and those of your parents and grandparents with relationship labels and removes their captions and thumbnails. In **Generations**, you can show yourself below a parent who is an endpoint.

Check the preview before saving as **PNG (350 dpi)**, **SVG** or **PDF**. Other people, group photos, scans and text you type can still identify relatives. The masking control applies to person cards and generated text. Check the images and text in **Present documentary evidence** separately.

### Save and reopen a draft

Choose **Save draft** to download a local JSON file. It remembers one graphic, including your selections, card edits, layout, width, mask, document rows and text. It does not contain the original images or GEDCOM. Keep it private. IDs and connections can identify relatives and custom text can include names and citations.

Reopen the same tree with the same language, privacy edition, file order, matching choices and media. Choose **Create graphic → Open draft** and select the JSON. Genealib checks the tree before applying the settings. Keep the original files together, since changing a tree or its images can invalidate a draft.

You can also [render a draft from the command line](../cli.md#graphic) or [create one in Python](../api.md#export-graphic).

### Three examples to try

Start the Kennedy tour from the [home page](https://genealib.com/en/) and jump to **Create a graphic**. Turn **Show partners** off and on to see where each cousin's surname comes from.

![Graphic editor showing the Kennedy cousins with partners and portraits](../screenshots/graphic-editor.en.webp)

**Generations.** Robert F. Kennedy Jr. and Maria Shriver share Joseph P. Kennedy Sr. and Rose Fitzgerald Kennedy as grandparents.

![Two lines of descent with the parents paired](../screenshots/graphic-generations.en.webp)

**All paths to shared ancestors.** Compare Sargent Shriver with Andrew Shriver. One path goes through his father and one through his mother.

![Two paths from Sargent Shriver to Andrew Shriver](../screenshots/graphic-paths.en.webp)

**Present documentary evidence.** In the [Spanish monarchy](https://genealib.com/en/?demo=spain), choose John of England. Add a second record and select his Great Seal. The seal shown belongs to the Articles of the Barons, an earlier agreement.

![Magna Carta and John’s Great Seal with the two British Library references](../screenshots/graphic-records.en.webp)

## Choose a tree edition

**Full** is the default. It can include living people and restricted records. Two other editions limit the data before selection.

**Deceased names only** uses `filtered=True` or `--filtered`. It keeps eligible named people with an explicit or dated death in every matched record. Conflicting death evidence, restricted people and families, disputed child links and private details are omitted. Eligible primary names, their translations and family connections remain.

**Numbered placeholders** uses `anonymize=True` or `--anonymize`. It retains more family structure while replacing names without confirmed deaths in every matched record with labels such as *Private 1*. Restricted people and families are omitted. The remaining relationships can identify someone.

```python
import genealib

source = "examples/demo.ged"
for options in ({}, {"filtered": True}, {"anonymize": True}):
    result = genealib.tree_data(source, **options)
    print(options, len(result["people"]), len(result["events"]))
```

In this example the full edition has eight people. Filtering leaves six. Anonymizing keeps eight with two masked names. The limited editions have no events. They omit dates, alternate names, notes, media and citations. Select people by the names or IDs returned **in that edition**.

```sh
genealib tree examples/demo.ged --filtered --focus "Arthur Bellmere" \
  --scope descendants --generations all --selection-only -o local/limited.html
genealib view examples/demo.ged --anonymize --no-open -o local/numbered.html
```

Use one edition at a time. Neither can be combined with manual matches, match-all, recent filtering, chromosome views, media, portrait or profile content, a biography appendix or printed years. Automatic identifier links still apply. Map commands have no equivalent privacy editions.

## Check a handoff

1. Preview the exact selection and edition with `tree_data`, without a keyword or name filter. Check the people and families that remain.
2. For interactive tree HTML, set `selection_only=True` if the recipient should stay inside a branch. For a fixed drawing, choose SVG or PDF.
3. Open the exported file itself. Inspect notes, scans, source titles and the full picture behind each crop. A name hidden from a card can still occur in free text. Check labels, relationships, map points and the filename.
4. Send only the reviewed deliverable. Keep the original GEDCOM, raw reports, coordinate overlays and unreviewed pictures separate.
