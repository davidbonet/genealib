# Names and keyword search

Use **Find a person** to go straight to one card. Use **Search by keyword** to highlight everyone whose record mentions a surname, place, occupation or phrase.

## Try a surname or keyword in the viewer

Open the [fictional Bellmere tree](https://genealib.com/en/?demo=sample) and click **Mercer** under **Try searching for**. Three cards turn yellow. Look at Nora Bellmere’s card. Her married name, Nora Mercer, explains why she appears alongside Francis and Ruth.

![The Bellmere tree with Nora, Francis and Ruth highlighted by a search for Mercer](../screenshots/bellmere-surname.en.webp)

Now click **military**, then **See results ↓**. Why does the search find a librarian? Leo was a military radio technician. Ruth’s biography says she sent him a book every month during his military service.

![The word “military” highlighted in Leo’s occupation and in Ruth’s biography, with both cards above the results](../screenshots/bellmere-keyword.en.webp)

Try typing a place or a phrase of your own in **Search by keyword**. Click **Show in tree ↑** beside a result to locate that person.

## Repeat the searches from the command line or Python

These commands save two interactive copies of the same tree. Open either HTML file in your browser to see the matching cards highlighted.

```sh
genealib tree examples/demo.ged --search Mercer -o local/mercer.html
genealib tree examples/demo.ged --search military -o local/military.html
```

In Python, you can also list the people who matched each search.

```python
import genealib

for word in ("Mercer", "military"):
    people = genealib.tree_data("examples/demo.ged", search=word)["people"]
    print(word, [person["name"] for person in people])
```

| Question | CLI | Python |
| --- | --- | --- |
| Which records could be the person I mean? | `tree --find` | `tree_data(find=...)` |
| Which records mention a topic or relationship? | `tree --search` | `tree_data(search=...)` |
| Which relatives belong in the drawing? | `--focus` or `--compare` with `--scope` | `focus` or `compare` with `scope` |

## Resolve a name first

```sh
genealib tree examples/kennedy/kennedy.ged --find JFK
```

Search returns both John F. Kennedy and John F. Kennedy Jr. Read the names, dates and other facts before selecting one. With a unique full name you can pass the name directly. With repeated names use the ID of the intended record.

```python
import genealib

source = "examples/kennedy/kennedy.ged"
candidates = genealib.tree_data(source, find="JFK")["people"]
for row in candidates:
    print(row["id"], row["name"], row["facts"][:1])

chosen = [p for p in candidates if p["name"] == "John F. Kennedy"]
if len(chosen) != 1:
    raise ValueError("Review the candidates before continuing.")
result = genealib.tree_data(source, focus=chosen[0]["id"],
                            scope="ancestors", generations=1)
assert len(result["people"]) == 3
```

A selector such as `focus` first accepts a generated ID. Otherwise it tries a normalized exact name, then the name picker. Multiple hits raise an ambiguity error. Unknown names also raise an error. A lookup with `find` simply returns the candidates.

Repeat the lookup if you change the order of the files, the records, the privacy settings or [matching](matching.md). Use the same language for both steps. The code `es` selects Spanish, `ca` Catalan, `ru` Russian, `el` Greek and `en` English. With translated data the same person's displayed name can change.

## Find the Muses in Greek

The Greek Mythology example opens with all 109 cards in view and Zeus selected. Open **Tree controls** to search for another name. The nine Muses share one card. You can find it by the group name or by the name of any sister. A Greek search accepts upper or lower case, optional accents and either form of lowercase sigma at the end of a word.

```sh
genealib tree examples/mythology/mythology.ged --language el --find ΜΟΥΣΕΣ
```

Use a translated name in either language to select a person. Compare Zeus and Hera to see how Genealib represents more than one relationship for a pair.

```python
import genealib

myths = "examples/mythology/mythology.ged"
names = genealib.tree_data(myths, language="el", find="μουσεσ")["people"]
assert [person["name"] for person in names] == ["Μούσες"]
calliope = genealib.tree_data(myths, language="el", find="Καλλιόπη")["people"]
assert calliope[0]["id"] == names[0]["id"]
pair = genealib.tree_data(myths, language="el", compare=("Zeus", "Ήρα"))
print(pair["comparison"]["description"])
```

Some myths give a figure different parents. The example records alternatives in the notes and marks disputed child links with `STAT CHALLENGED`. The private tree shows those links as red dashes and excludes them from kinship calculations. See the [sources and choices for Greek Mythology](https://github.com/davidbonet/genealib/blob/main/examples/mythology/CREDITS.md).

## Isolate the Labyrinth story

In **Tree controls**, type `Pasiphae` in **Find a person**, then select **Pasiphaë**. Click **Descendants**. This leaves Pasiphaë and the two children shown here, Ariadne and the Minotaur. Turn on **Show partners** after choosing **Descendants**, then click **Fit branch**. The seven cards show why Ariadne and the Minotaur are half-siblings and how Theseus and Dionysus connect to Ariadne.

To see the same branch from one generation further back, start with Perseis. For Minos’s side of the family, start with Europa.

```python
import genealib

story = genealib.tree_data("examples/mythology/mythology.ged", focus="Pasiphae",
                           scope="descendants", partners=True)
assert len(story["people"]) == 7
```

## Find a document, place or phrase

```sh
genealib tree examples/royals/britain.ged --search "Magna Carta" --data local/charter.json
```

Open John's entry in the JSON. The biography and its illustrations explain the match. A keyword search checks names, displayed facts, notes, media descriptions, references, associated family information and relationship terms. It reads the descriptions supplied in the file. It cannot read text embedded in the pixels of a scan.

For a private alias, a GEDCOM can mark a `NAME` record with `2 _GENEALIB_SEARCH_ONLY Y`. It is available through the name picker and `find` in the full edition. Keyword search excludes that name record. The text can still occur in other fields, the original file or full HTML. [Review what you share](sharing.md).

## Search inside or beyond a branch

With Leo as the reference, Ruth is his first cousin. She is outside the direct line. This example searches both ways.

```python
import genealib

source = "examples/demo.ged"
branch = dict(focus="Leo Bellmere", scope="direct", partners=False)
all_hits = genealib.tree_data(source, **branch, search="first cousin")
assert [(p["name"], p["in_view"]) for p in all_hits["people"]] == [
    ("Ruth Mercer", False)
]
visible = genealib.tree_data(source, **branch, search="first cousin",
                             search_scope="visible")
assert visible["people"] == []
```

```sh
genealib tree examples/demo.ged --focus "Leo Bellmere" --scope direct \
  --no-partners --search "first cousin" --search-scope visible
```

Without `search`, a name lookup within a selection only returns people in that selection. Supply `find` and `search` together to require both matches. The keyword scope then controls whether the search can go beyond the selection.

## Turn a hit into an export

Run a new query with the chosen ID as `focus`, or two IDs in `compare`. Inspect the selection **without the lookup terms**. The resulting report describes the diagram. Passing only a keyword to a regular HTML export starts the viewer with that query. A vector export still draws the selected tree.

For maps, `search` has its own meaning. It filters [events by participant, place or event type](maps.md).
