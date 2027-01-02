# Genealib CLI and Python manual

[Read the searchable manual on genealib.com](https://genealib.com/docs/) or browse the guides below.

<!-- guide-index -->

## Explore the examples

| [![Queen Victoria and her family in three combined royal trees](screenshots/combined-royals.webp) **Explore a tree of 1,216 people**](user_guide/matching.md#combine-three-royal-trees) | [![Felipe VI with his parents and grandparents](screenshots/felipe-ancestors.webp) **Focus on one branch**](user_guide/relationships.md#choose-a-branch) | [![Five paths from Queen Victoria to Felipe VI and Charles III](screenshots/victoria-paths.webp) **See how two people are related**](user_guide/relationships.md#count-independent-routes) |
| :---: | :---: | :---: |
| [![Three relatives highlighted by a search for Mercer](screenshots/bellmere-surname.en.webp) **Search by surname or keyword**](user_guide/search.md#try-a-surname-or-keyword-in-the-viewer) | [![Bobby Shriver’s paternal and maternal lines](screenshots/shriver-branches.webp) **Trace Y and mitochondrial lines**](user_guide/relationships.md#trace-y-and-mitochondrial-lines) | [![Births and deaths in the Spanish royal family in the 18th century](screenshots/spanish-monarchy-map.webp) **Map your family history**](user_guide/maps.md#recreate-the-spanish-monarchy-map) |
| [![John’s biography with Magna Carta and his Great Seal](screenshots/john-biography.en.webp) **Explore biographies and documents**](user_guide/trees.md#include-portraits-and-documents) | [![Leo Bellmere and his relatives as pedigree symbols](screenshots/bellmere-pedigree.webp) **See one tree in four layouts**](user_guide/trees.md#reproduce-a-viewer-setup) | [![A print preview of 27 people grouped by family](screenshots/kennedy-print.en.webp) **Export a branch to PDF**](user_guide/trees.md#print-a-collection) |
| [![Charles II of Spain’s fan chart highlighting all 14 appearances of Joanna I of Castile](screenshots/charles-fan-hover.en.webp) **Compare ancestor branches in a fan chart**](user_guide/trees.md#fan) | [![Felipe VI and his father with their coats of arms](screenshots/shields.en.webp) **Show coats of arms**](user_guide/trees.md#coats-of-arms) | [![Two Kennedy cousins with both sets of parents](screenshots/graphic-generations.en.webp) **Create a shareable graphic**](user_guide/sharing.md#make-a-graphic-in-the-viewer) |

## Create a graphic

Follow two cousins from their grandparents to the present. The [graphic editor](user_guide/sharing.md#make-a-graphic-in-the-viewer) can also [show two routes to the same ancestor and present original documents](user_guide/sharing.md#three-examples-to-try). Keep an editable draft or export a PNG, SVG or PDF from the viewer, [Python](api.md#export-graphic) or the [command line](cli.md#graphic).

[![The graphic editor with the Kennedy cousins, their parents and their grandparents](screenshots/graphic-editor.en.webp)](user_guide/sharing.md#make-a-graphic-in-the-viewer)

## Install and run Genealib

Install the command-line interface (CLI) and Python library together in a Python 3.9+ virtual environment.

```bash
pip install genealib
```

For the CLI alone, use `uv tool install genealib` instead. See [installation](installation.md) for environment setup and other options.

Replace `family.ged` with the path to your GEDCOM file.

```bash
genealib --help
genealib tree family.ged -o tree.html
```

Open `tree.html` in a browser to explore the tree offline. The file can include the entire tree. [Check what’s included](user_guide/sharing.md) before sharing it.

For a worked example, try the [Kennedy quickstart](quickstart.md). The [CLI reference](cli.md) and [Python reference](api.md) cover the same operations.

## Choose a starting point

| I want to… | Read |
| --- | --- |
| Get the package working in a terminal or notebook | [Installation](installation.md) and [quickstart](quickstart.md) |
| Read a handwritten family tree | [Compare a manuscript from the Cádiz archive with an AI agent’s transcription](family-tree/en/start.md#read-old-handwriting-with-ai) |
| Find someone by an alias or a phrase in a record | [Names and keyword search](user_guide/search.md) |
| Trace ancestors, chromosome lines or several paths between relatives | [Branches and comparisons](user_guide/relationships.md) |
| Connect two family files without losing track of identities | [Matching across files](user_guide/matching.md) |
| Reproduce a browser view, add pictures or print a book | [Tree exports](user_guide/trees.md) |
| Plot events, filter decades or fill in missing coordinates | [Maps](user_guide/maps.md) and [the map notebook](tutorials/births.ipynb) |
| Follow a large family | [Fold branches, trace a path, adjust cards and print a linked PDF](user_guide/trees.md#read-a-large-branch) |
| Send just part of a tree to a relative | [Privacy and sharing](user_guide/sharing.md) |
| Translate a flag to a keyword or interpret a result | [Options](options.md) and [report fields](reports.md) |
| Diagnose a failed or empty export | [Troubleshooting](troubleshooting.md) |

## Reference and automation

[CLI reference](cli.md) / [Python reference](api.md) / [Agent guide](agents.md) / [Build and test the manual](building.md)

Only have a browser? Open [Genealib](https://genealib.com) and choose **See how it works**. To repeat a view in code, use **Copy code** on a tree, map or print panel.
