from base64 import b64decode
from importlib.util import find_spec
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from xml.etree import ElementTree as ET

import genealib

if not find_spec("py_mini_racer"):
    raise unittest.SkipTest("Install the Python package to test tree queries and rendering.")

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "examples/demo.ged"
KENNEDY = ROOT / "examples/kennedy/kennedy.ged"
MYTHOLOGY = ROOT / "examples/mythology/mythology.ged"
ROYALS = [ROOT / "examples/royals" / file for file in ("britain.ged", "spain.ged")]
ROMANOV = ROOT / "examples/royals/romanov.ged"


class TreeTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def test_folds_and_reference_paths_apply_before_search_and_privacy_selection(self):
        settings = dict(focus="Leo Bellmere", collapse="Martin Bellmere", highlight="Clara Vale")
        report = genealib.tree_data(DEMO, **settings)
        names = {p["id"]: p["name"] for p in report["people"]}
        self.assertEqual(set(names.values()), {"Leo Bellmere", "Martin Bellmere", "Clara Vale"})
        self.assertEqual([names[p] for p in report["highlight_path"]], ["Leo Bellmere", "Clara Vale"])
        self.assertFalse(genealib.tree_data(DEMO, search="Arthur", search_scope="visible", **settings)["people"])
        with self.assertRaisesRegex(ValueError, "visible"):
            genealib.tree_data(DEMO, **(settings | {"highlight": "Arthur Bellmere"}))
        for reduced in (False, True):
            path = genealib.export_tree(DEMO, self.folder / "branch.html", selection_only=reduced,
                                        layout="generations", auto_detail=True, minimap=False,
                                        max_photos=1, text_size=130, **settings)
            tree = json.loads(re.search(r'<script id="preload" type="application/json">([^<]*)</script>',
                                        path.read_text(encoding="utf-8"))[1])
            self.assertEqual(len(tree["people"]), 3 if reduced else 8)
            preset = tree["preset"]
            self.assertEqual("collapse" in preset, not reduced)
            self.assertEqual(preset["max_photos"], 1)
            self.assertFalse(preset["minimap"])
            self.assertTrue(preset["auto_detail"])

    def test_reading_option_ranges(self):
        for key, value in [("text_size", 79), ("max_photos", 4), ("horizontal_gap", -1),
                           ("vertical_gap", 161), ("card_width", 92), ("card_width", True)]:
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                genealib.export_tree(DEMO, self.folder / "branch.html", **{key: value})

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_generation_export_and_branch_book(self):
        path = genealib.export_tree(DEMO, self.folder / "tree.svg", layout="generations",
                                    focus="Leo Bellmere", highlight="Arthur Bellmere",
                                    language="ca", card_width=248, text_size=120, horizontal_gap=20,
                                    vertical_gap=32, auto_detail=True)
        svg = ET.parse(path)
        labels = [e.text for e in svg.iter() if e.get("class") == "generation-caption"]
        self.assertEqual(labels, ["Avis", "Progenitors", "Generació de referència"])
        self.assertTrue(any("tree-path" in e.get("class", "") for e in svg.iter()))
        self.assertTrue(any(e.get("opacity") == ".24" for e in svg.iter()))
        self.assertFalse(any("zoom-summary" in e.get("class", "") for e in svg.iter()))
        book = genealib.export_tree(DEMO, self.folder / "branches.pdf", focus="Leo Bellmere",
                                    print_mode="branches", language="ca", paper="a4")
        self.assertIn(b"/Subtype /Link", book.read_bytes())
        if shutil.which("pdftotext"):
            text = subprocess.check_output(["pdftotext", "-raw", book, "-"]).decode()
            self.assertIn("Índex de branques", text)
            for person in genealib.tree_data(DEMO)["people"]:
                self.assertIn("".join(person["name"].split()), "".join(text.split()))

    def test_challenged_children_are_visible_but_reported_separately(self):
        source = self.folder / "uncertain.ged"
        source.write_text(DEMO.read_text(encoding="utf-8").replace("1 FAMC @F1@", "1 FAMC @F1@\n2 STAT CHALLENGED", 1),
                          encoding="utf-8")
        opts = dict(focus="Arthur Bellmere", scope="descendants", generations=1, partners=False)
        data = genealib.tree_data(source, **opts)
        people = {row["name"]: row for row in data["people"]}
        martin = people["Martin Bellmere"]
        self.assertEqual(martin["relationships"], [])
        self.assertFalse(any(martin["id"] in edge for edge in data["edges"]))
        family = next(f for f in data["families"] if f.get("challenged"))
        self.assertEqual(family["challenged"], [martin["id"]])
        self.assertEqual(family["children"], [people["Nora Bellmere"]["id"]])
        page = genealib.export_tree(source, self.folder / "one.html", selection_only=True, **opts)
        prepared = json.loads(re.search(r'<script id="preload" type="application/json">([^<]+)</script>', page.read_text())[1])
        self.assertEqual(prepared["families"][0]["challenged"], [martin["id"]])
        self.assertEqual(len(prepared["families"][0]["partners"]), 1)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_challenged_child_stroke_and_legend_in_svg(self):
        source = self.folder / "uncertain.ged"
        source.write_text(DEMO.read_text(encoding="utf-8").replace("1 FAMC @F1@", "1 FAMC @F1@\n2 STAT CHALLENGED", 1),
                          encoding="utf-8")
        for layout in ("standard", "pedigree", "wildwood"):
            target = genealib.export_tree(source, self.folder / (layout + ".svg"), layout=layout,
                                          focus="Arthur Bellmere", scope="direct", language="ca")
            root = ET.parse(target)
            strokes = [e.get("class", "").split() for e in root.iter() if "link" in e.get("class", "").split()]
            self.assertTrue(any("challenged" in c and "descent" in c for c in strokes), layout)
            self.assertTrue(any("challenged" not in c and "descent" in c for c in strokes))
            self.assertFalse(any("challenged" in c and "union" in c for c in strokes))
            svg = target.read_text(encoding="utf-8")
            self.assertIn("Filiació dubtosa", svg)
            self.assertRegex(svg, r"\.link\.challenged\{[^}]*stroke:#c12b32[^}]*stroke-dasharray:8 5")

    def test_utf16_and_ansel_match_a_utf8_export(self):
        file = self.folder / "older.ged"
        text = "0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR {}\n0 @A@ INDI\n1 NAME {}\n0 TRLR\n"
        for label, encoding in (("UTF-8", "utf-8"), ("UNICODE", "utf-16"), ("ANSEL", "latin-1")):
            with self.subTest(label=label):
                name = "Zo\xe8e /M\xe8uller/" if label == "ANSEL" else "Zoë /Müller/"
                file.write_bytes(text.format(label, name).encode(encoding))
                choice = "ansel" if label == "ANSEL" else "auto"
                self.assertEqual(genealib.tree_data(file, encoding=choice)["people"][0]["name"], "Zoë Müller")
                self.assertEqual(genealib.validate(file, encoding=choice)["people"], 1)
        file.write_bytes(text.format("ANSI", "Zoë /Müller/").encode("cp1252"))
        for read in (genealib.tree_data, genealib.validate):
            with self.assertRaisesRegex(ValueError, "Try a UTF-8 GEDCOM export"):
                read(file)

    def test_confirm_legacy_encodings_before_matching_or_export(self):
        file = self.folder / "old.ged"
        text = "\r\n  0 HEAD\r\n1 GEDC\r\n2 VERS 5.5.1\r\n1 CHAR ANSEL\r\n0 @A@ INDI\r\n1 NAME Anna /Muñoz/\r\n0 TRLR\r\n"
        file.write_bytes(text.encode("cp1252"))
        for read in (genealib.validate, genealib.tree_data, genealib.map_data):
            with self.assertRaisesRegex(ValueError, "File 2 .*--encoding ansel"):
                read([DEMO, file])
            with self.assertRaisesRegex(ValueError, "one encoding per file"):
                read([DEMO, file], encoding=["ansel"])
        for encoding, name in (("ansel", "Anna Muǫz"), ("windows-1252", "Anna Muñoz")):
            self.assertEqual(genealib.tree_data(file, encoding=encoding)["people"][0]["name"], name)
        choices = ["auto", "windows-1252"]
        self.assertEqual(genealib.validate([DEMO, file], encoding=choices)["people"], 9)
        self.assertEqual(genealib.map_data(file, encoding="windows-1252")["people"][0]["name"], "Anna Muñoz")
        for export in (genealib.export_tree, genealib.export_map):
            target = self.folder / (export.__name__ + ".html")
            with self.assertRaisesRegex(ValueError, "--encoding"):
                export([DEMO, file], target)
            self.assertFalse(target.exists())
            page = export([DEMO, file], target, encoding=choices).read_text(encoding="utf-8")
            preload = json.loads(re.search(r'<script id="preload" type="application/json">([^<]*)</script>', page)[1])
            self.assertEqual(preload["source"]["encoding"], choices)
            self.assertIn("Anna Muñoz", [p["name"] for p in preload["people"]])
        file.write_bytes(text.encode("utf-8"))
        with self.assertRaisesRegex(ValueError, "--encoding"):
            genealib.tree_data(file)
        self.assertEqual(genealib.tree_data(file, encoding="utf-8")["people"][0]["name"], "Anna Muñoz")
        for codec in ("utf-8-sig", "utf-16"):
            file.write_bytes(text.encode(codec))
            self.assertEqual(genealib.tree_data(file)["people"][0]["name"], "Anna Muñoz")
        file.write_bytes(text.replace("Muñoz", "Munoz").encode("ascii"))
        self.assertEqual(genealib.validate(file)["people"], 1)
        page = genealib.export_tree(file, self.folder / "auto.html", encoding="auto").read_text(encoding="utf-8")
        preload = json.loads(re.search(r'<script id="preload" type="application/json">([^<]*)</script>', page)[1])
        self.assertNotIn("encoding", preload["source"])
        file.write_bytes(text.replace("Muñoz", "José").encode("cp1252"))
        for read in (genealib.validate, genealib.tree_data, genealib.map_data):
            with self.assertRaisesRegex(ValueError, "File 2 .*Try a UTF-8 GEDCOM export"):
                read([DEMO, file], encoding=["auto", "ansel"])

    @unittest.skipUnless(Path("/dev/stdin").exists(), "Requires a path for piped input")
    def test_legacy_files_from_a_pipe_are_read_once(self):
        text = "0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR {}\n0 @A@ INDI\n1 NAME {}\n0 TRLR\n"
        for data, args in [(text.format("ANSEL", "Jos\xe2e").encode("latin-1"), ["--encoding", "ansel"]),
                           (text.format("UNICODE", "José").encode("utf-16"), [])]:
            result = subprocess.run([sys.executable, "-m", "genealib", "validate", "/dev/stdin", *args],
                                    cwd=ROOT, input=data, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn(b"Validated 1 people", result.stdout)

    def test_lineages_and_comparison_scopes_select_the_same_people_for_maps(self):
        lines = genealib.tree_data(KENNEDY, focus="Bobby Shriver", scope="chrY-chrMT")
        self.assertEqual(len(lines["lineage"]["paternal"]), 7)
        self.assertEqual(len(lines["lineage"]["maternal"]), 5)
        self.assertEqual(len(lines["people"]), 13)
        with self.assertRaisesRegex(ValueError, "Y tracing"):
            genealib.tree_data(DEMO, focus="Edith Harrow", scope="chrY")
        for source, options, count in (
            (KENNEDY, dict(compare=("John F. Kennedy", "Robert F. Kennedy")), 6),
            (KENNEDY, dict(focus="Bobby Shriver", scope="chrY-chrMT"), 13),
            (ROYALS, dict(compare=("Felipe VI of Spain", "Charles III"), through="Queen Victoria", partners=False), 22),
        ):
            with self.subTest(options=options):
                tree = genealib.tree_data(source, **options)
                self.assertEqual(len(tree["people"]), count)
                pins = genealib.map_data(source, **options)
                self.assertEqual([p["id"] for p in tree["people"]], [p["id"] for p in pins["people"]])
                if "through" in options:
                    self.assertEqual(tree["comparison"]["pathCounts"], [3, 2])

    def test_profiles_and_search(self):
        self.assertEqual(genealib.validate(DEMO)["people"], 8)
        data = genealib.tree_data(KENNEDY, find="JFK")
        self.assertIn("John F. Kennedy", [p["name"] for p in data["people"]])
        data = genealib.tree_data(KENNEDY, search="Brookline")
        self.assertIn("John F. Kennedy", [p["name"] for p in data["people"]])
        self.assertLess(len(data["people"]), 166)
        self.assertTrue(any(p["notes"] for p in data["people"]))
        for scope in ("branch", "direct", "direct-2", "blood-branch"):
            self.assertTrue(genealib.tree_data(DEMO, focus="Leo Bellmere", scope=scope)["people"])
        for scope in ("nearest", "shared-direct", "shared-direct-1"):
            self.assertTrue(genealib.tree_data(DEMO, compare=("Leo Bellmere", "Ruth Mercer"), scope=scope)["people"])

    def test_keyword_scope_keeps_the_diagram_and_marks_outside_matches(self):
        branch = dict(focus="Leo Bellmere", scope="direct")
        results = genealib.tree_data(DEMO, search="blue ledger", **branch)
        self.assertEqual(results["scope"], "direct")
        self.assertEqual([(p["name"], p["in_view"]) for p in results["people"]],
                         [("Arthur Bellmere", True), ("Leo Bellmere", True),
                          ("Edith Harrow", True), ("Ruth Mercer", False)])
        visible = genealib.tree_data(DEMO, search="blue ledger", search_scope="visible", **branch)
        self.assertEqual(visible["people"], results["people"][:-1])
        self.assertEqual(genealib.tree_data(DEMO, find="Ruth", **branch)["people"], [])
        self.assertEqual(genealib.tree_data(DEMO, search="  ", **branch), genealib.tree_data(DEMO, **branch))
        outside = genealib.tree_data(DEMO, search="Mercer", **branch)
        ids = {p["id"] for p in outside["people"]}
        self.assertEqual(len(ids), 3)
        self.assertEqual(len(outside["edges"]), 3)
        self.assertTrue(all(a in ids and b in ids for a, b, _ in outside["edges"]))
        self.assertTrue(all(set(f["partners"] + f["children"]) <= ids for f in outside["families"]))
        self.assertTrue(all(p["id"] in ids for e in outside["events"] for p in e["people"]))

    def test_keywords_use_the_full_relationship_outside_a_chosen_path(self):
        options = dict(compare=("Leo Bellmere", "Ruth Mercer"), through="Arthur Bellmere", partners=False)
        report = genealib.tree_data(DEMO, search="mother", **options)
        mother = next(p for p in report["people"] if p["name"] == "Clara Vale")
        self.assertFalse(mother["in_view"])
        self.assertEqual(mother["relationships"][0]["term"], "mother")
        visible = genealib.tree_data(DEMO, search="mother", search_scope="visible", **options)
        self.assertEqual(visible["comparison"], report["comparison"])
        self.assertEqual(visible["people"], [p for p in report["people"] if p["in_view"]])

    def test_keyword_names_respect_the_selected_privacy_mode_and_hidden_aliases(self):
        file = self.folder / "aliases.ged"
        file.write_text("0 HEAD\n0 @A@ INDI\n1 NAME Current /Name/\n1 NAME Hidden /Name/\n"
                        "2 _GENEALIB_SEARCH_ONLY Y\n1 NAME Former /Name/\n2 TRAN Nombre /Anterior/\n3 LANG es\n0 TRLR\n")
        self.assertEqual(genealib.tree_data(file, find="Hidden")["people"][0]["name"], "Current Name")
        self.assertEqual(genealib.tree_data(file, search="Hidden")["people"], [])
        self.assertEqual(genealib.tree_data(file, search="Anterior")["people"][0]["name"], "Current Name")
        self.assertEqual(genealib.tree_data(file, search="Anterior", anonymize=True)["people"], [])

    def test_illustrated_notes_and_marriage_search(self):
        options = dict(focus="Henry II", scope="chrMT", language="es", search="Carta Magna")
        data = genealib.tree_data(ROYALS[0], **options)
        self.assertEqual([(p["name"], p["in_view"]) for p in data["people"]],
                         [("Juan I de Inglaterra, sin Tierra", False)])
        self.assertEqual(genealib.tree_data(ROYALS[0], search_scope="visible", **options)["people"], [])
        data = genealib.tree_data(ROYALS, search="John’s Great Seal")
        self.assertEqual([p["name"] for p in data["people"]], ["John"])
        media = [m for n in data["people"][0]["notes"] for m in n.get("media", [])]
        self.assertEqual([m["title"] for m in media], ["Magna Carta, 1215", "John’s Great Seal"])
        data = genealib.tree_data(ROYALS[0], search="Marriage contract of Anne")
        self.assertEqual({p["name"] for p in data["people"]}, {"James VI and I", "Anne of Denmark"})

    def test_preloaded_view_and_private_reports(self):
        file = self.folder / "tree.ged"
        file.write_text("0 HEAD\n0 @A@ INDI\n1 NAME Test /Test/\n1 DEAT Y\n"
                        "0 @B@ INDI\n1 NAME SensitiveCanary\n1 BIRT\n2 DATE 2012\n0 TRLR\n")
        for privacy in ({"filtered": True}, {"anonymize": True}):
            report = genealib.tree_data(file, **privacy)
            self.assertNotIn("SensitiveCanary", json.dumps(report))
            self.assertEqual(report["events"], [])
        path = genealib.view(file, self.folder / "safe.html", language="es", anonymize=True,
                             layout="pedigree", mirror=True, width=500, open_browser=False)
        page = path.read_text(encoding="utf-8")
        self.assertNotIn("SensitiveCanary", page)
        tree = json.loads(re.search(r'<script id="preload" type="application/json">(.*?)</script>', page)[1])
        self.assertEqual(tree["preset"]["layout"], "pedigree")
        self.assertTrue(tree["preset"]["mirror"])
        self.assertEqual(tree["preset"]["width"], 500)
        self.assertEqual(tree["preset"]["language"], "es")

    def test_media_is_opt_in_and_confined_to_selected_directory(self):
        folder = self.folder / "photos"
        folder.mkdir()
        (folder / "shown.jpg").write_bytes(b"shown")
        secret = self.folder / "private.jpg"
        secret.write_bytes(b"hidden")
        if os.name != "nt":  # Windows refuses links without extra rights.
            (folder / "link.jpg").symlink_to(secret)
        source = self.folder / "tree.ged"
        source.write_text("0 HEAD\n0 @A@ INDI\n1 NAME Person\n"
                          "1 OBJE\n2 FILE shown.jpg\n1 OBJE\n2 FILE ../private.jpg\n"
                          "1 OBJE\n2 FILE link.jpg\n0 TRLR\n")
        path = genealib.export_tree(source, self.folder / "media.html", media=folder)
        page = path.read_text(encoding="utf-8")
        tree = json.loads(re.search(r'<script id="preload" type="application/json">(.*?)</script>', page)[1])
        self.assertEqual(list(tree["preset"]["files"]), ["shown.jpg"])

    def test_heraldry_in_reports_and_interactive_selections(self):
        opts = dict(focus="Felipe VI of Spain", scope="ancestors", generations=1)
        report = genealib.tree_data(ROYALS[1], **opts)
        arms = [m for p in report["people"] for m in p["media"] if m.get("role") == "arms"]
        self.assertEqual(len(arms), 2)
        self.assertIn("King of Spain since 2014", str(arms))
        target = genealib.export_tree(ROYALS[1], self.folder / "arms.html", **opts,
                                      selection_only=True, portraits=False)
        page = target.read_text(encoding="utf-8")
        data = json.loads(re.search(r'<script id="preload" type="application/json">(.*?)</script>', page)[1])
        self.assertTrue(data["preset"]["arms"])
        self.assertEqual(data["preset"]["content"], "shown")
        self.assertFalse(data["preset"]["portraits"])
        self.assertIn("3955930.webp", page)
        self.assertNotIn("2105147.webp", page)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_shields_and_portraits_are_independent_in_vector_exports(self):
        for content, arms, portraits, total, shields in (
                (None, True, False, 2, 2), (None, False, True, 4, 0),
                ("shown", True, True, 6, 2), ("tree", True, True, 0, 0),
                ("portraits", True, False, 4, 0)):
            with self.subTest(content=content, arms=arms, portraits=portraits):
                path = genealib.export_tree(ROYALS[1], self.folder / "arms.svg", view="basic",
                                            focus="Felipe VI of Spain", scope="ancestors", generations=1,
                                            content=content, portraits=portraits, arms=arms)
                root = ET.parse(path).getroot()
                self.assertEqual(len(root.findall(".//{*}image")), total)
                credits = root.findtext("{*}metadata") or ""
                self.assertEqual(credits.count("WebP thumbnail to PNG"), shields)
                self.assertEqual("curid=3955930" in credits, bool(shields))
                self.assertNotIn("curid=2105147", credits)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER") and shutil.which("pdfimages"),
                         "Requires Chrome or Chromium and Poppler")
    def test_family_print_respects_roles_on_links_to_one_picture(self):
        source = self.folder / "links.ged"
        source.write_text("""0 HEAD
1 GEDC
2 VERS 7.0
1 SCHMA
2 TAG _GENEALIB_ROLE https://genealib.com/gedcom/role
0 @I1@ INDI
1 NAME Ana /Vega/
1 FAMS @F1@
1 OBJE @A@
0 @I2@ INDI
1 NAME Leo /Luna/
1 FAMS @F1@
0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I1@
1 OBJE @A@
2 _GENEALIB_ROLE ARMS
0 @A@ OBJE
1 FILE 2105147.webp
2 FORM image/webp
0 TRLR
""", encoding="utf-8")
        for arms, portraits in ((True, True), (True, False), (False, True), (False, False)):
            with self.subTest(arms=arms, portraits=portraits):
                path = genealib.export_tree(source, self.folder / "family.pdf", view="basic",
                                            media=ROYALS[1].parent / "portraits", print_mode="families",
                                            arms=arms, portraits=portraits)
                listing = subprocess.check_output(["pdfimages", "-list", str(path)], encoding="utf-8")
                images = re.findall(r"^\s*\d+\s+\d+\s+image\s", listing, re.MULTILINE)
                self.assertEqual(len(images), int(arms) + int(portraits))

    def test_rejects_bad_combinations(self):
        for flags in (dict(scope="chrY"), dict(through="Someone"), dict(focus="Bellmere"), dict(search_scope="bad"),
                      dict(compare=("Leo Bellmere", "Ruth Mercer"), through="Ruth Mercer"),
                      dict(focus="Leo Bellmere", anonymize=True, scope="chrMT")):
            with self.subTest(flags=flags), self.assertRaises(ValueError):
                genealib.tree_data(DEMO, **flags)
        for width in (101, 505):
            with self.subTest(width=width), self.assertRaisesRegex(ValueError, "width"):
                genealib.export_tree(DEMO, self.folder / "x.svg", width=width)
        with self.assertRaisesRegex(ValueError, "search_scope"):
            genealib.export_tree(DEMO, self.folder / "x.html", search_scope="bad")

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_mythology_appendix_includes_all_person_and_family_notes(self):
        data = genealib.tree_data(MYTHOLOGY)
        target = genealib.export_tree(MYTHOLOGY, self.folder / "myths.svg", appendix=True)
        root = ET.parse(target).getroot()
        paragraphs = [" ".join("".join(el.itertext()).split()) for el in root.findall(".//{*}text")]
        for record in data["people"] + data["families"]:
            for note in record["notes"]:
                self.assertIn(" ".join(note["text"].split()), paragraphs, record["id"])
        self.assertEqual(sum(p.startswith("Family group of ") for p in paragraphs), 8)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER") and shutil.which("pdftotext"),
                         "Requires Chrome or Chromium and Poppler")
    def test_custom_font_pdf_searches_only_the_selected_profiles(self):
        target = genealib.export_tree(MYTHOLOGY, self.folder / "theseus.pdf", language="el",
                                      compare=("Poseidon", "Theseus"), scope="nearest",
                                      partners=False, font="Verdana", appendix=True)
        text = subprocess.check_output(["pdftotext", "-enc", "UTF-8", "-raw", str(target), "-"], encoding="utf-8")
        self.assertIn("Θησέας", text)
        self.assertIn("Οικογένεια – Ποσειδώνας", text)
        self.assertIn("Αίθρα", text)
        self.assertEqual(text.count("Οικογένεια – "), 1)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Set GENEALIB_TEST_RENDER=1 with local Chrome or Chromium")
    def test_illustrated_appendix_preserves_credits_and_respects_the_selected_branch(self):
        options = dict(focus="John", scope="ancestors", generations=1, content="tree", appendix=True)
        source = ROYALS[0]
        for illustrated in (True, False):
            path = genealib.export_tree(source, self.folder / "diagrams.svg",
                                        appendix_images=illustrated, **options)
            root = ET.parse(path).getroot()
            images = root.findall(".//{*}image")
            self.assertEqual(len(images), 2 if illustrated else 0)
            self.assertTrue(all(i.get("href").startswith("data:image/") for i in images))
            self.assertIn("Magna Carta", "".join(root.itertext()))
            self.assertEqual("curid=31452785" in path.read_text(encoding="utf-8"), illustrated)
            self.assertNotIn("curid=109919710", path.read_text(encoding="utf-8"))
        if shutil.which("pdfimages"):
            path = genealib.export_tree(source, self.folder / "diagram.pdf", **options)
            listing = subprocess.check_output(["pdfimages", "-list", str(path)], encoding="utf-8")
            self.assertEqual(len(re.findall(r"^\s*\d+\s+\d+\s+image\s", listing, re.MULTILINE)), 2)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Set GENEALIB_TEST_RENDER=1 with local Chrome or Chromium")
    def test_offline_tree_rendering(self):
        target = self.folder / "tree.svg"
        genealib.export_tree(KENNEDY, target, focus="Bobby Shriver", scope="chrY-chrMT", view="basic",
                             compact=False, diagonal=True, white_background=True)
        root = ET.parse(target).getroot()
        self.assertEqual(root.get("font-family"), "Inter,sans-serif")
        self.assertIn("data:font/woff2;base64,", root.find("{*}style").text)
        self.assertIn("SIL OPEN FONT LICENSE", root.find("{*}style").text)
        self.assertIn("Bobby Shriver", "".join(root.itertext()))
        self.assertEqual(sum(el.get("id", "").startswith("person-") for el in root.iter()), 13)
        genealib.export_tree(KENNEDY, target, compare=("John F. Kennedy", "Robert F. Kennedy"),
                             layout="wildwood", mirror=True, content="portraits", language="es")
        root = ET.parse(target).getroot()
        self.assertTrue(root.findall(".//{*}image"))
        self.assertEqual(root.get("lang"), "es")
        self.assertIn("commons.wikimedia.org", root.find("{*}metadata").text)
        genealib.export_tree(ROYALS[1], target, compare=("Felipe VI", "Letizia Ortiz"),
                             scope="nearest", partners=False, content="portraits", language="es")
        root = ET.parse(target).getroot()
        images = [el.get("href") for el in root.findall(".//{*}image")]
        # Felipe's solo portrait and two different crops of the same group photograph.
        self.assertEqual(len(images), 3)
        self.assertEqual(len(set(images)), 3)
        self.assertTrue(all(src.startswith("data:image/jpeg;base64,") for src in images))
        credits = root.find("{*}metadata").text
        self.assertEqual(credits.count("curid=193515841"), 1)
        self.assertIn("Felipe VI y Letizia", credits)
        genealib.export_tree(ROYALS[0], target, compare=("Anne of Denmark", "Henry Frederick, Prince of Wales"),
                             scope="nearest", partners=True, content="profiles")
        root = ET.parse(target).getroot()
        biographies = root.findall(".//{*}g[@class='export-description']")
        text = " ".join(line.text or "" for bio in biographies for line in bio.findall("{*}text"))
        self.assertIn("Anne was a daughter of Frederick II of Denmark", text)
        self.assertNotRegex(text, r"Photos and documents|Biography|Details|Download original")
        self.assertFalse(any(bio.find("{*}path") is not None for bio in biographies))
        images = root.findall(".//{*}image")
        self.assertEqual(len(images), 5)
        sizes = set()
        for image in images:
            jpeg = b64decode(image.get("href").split(",", 1)[1])
            frame = jpeg.index(b"\xff\xc0")
            height = int.from_bytes(jpeg[frame+5:frame+7], "big")
            width = int.from_bytes(jpeg[frame+7:frame+9], "big")
            sizes.add((width, height))
        self.assertTrue({(2466, 2208), (1240, 866)} <= sizes)
        credits = root.find("{*}metadata").text
        self.assertIn("curid=109918516", credits)
        self.assertIn("curid=109919710", credits)
        self.assertEqual(credits.count("WebP document to JPEG"), 2)
        genealib.export_tree(DEMO, target, layout="pedigree", width=65, oldest_at_bottom=True,
                             align_tips=True, font="Arial", junction_dots=True)
        self.assertIn("pedigree", target.read_text(encoding="utf-8"))
        self.assertNotIn("data:font/woff2", ET.parse(target).getroot().find("{*}style").text)
        for mode in (None, "diagram", "groups", "book", "families"):
            with self.subTest(mode=mode):
                path = genealib.export_tree(DEMO, self.folder / "print.pdf", print_mode=mode,
                                            years=mode == "groups", appendix=mode is None)
                self.assertTrue(path.read_bytes().startswith(b"%PDF-"))
                self.assertTrue(path.read_bytes().rstrip().endswith(b"%%EOF"))

    def test_fan_layout_validation_and_html_preset(self):
        with self.assertRaisesRegex(ValueError, "single focus person"):
            genealib.export_tree(DEMO, self.folder / "fan.html", layout="fan")
        with self.assertRaisesRegex(ValueError, "single focus person"):
            genealib.export_tree(DEMO, self.folder / "fan.html",
                                 compare=("Leo Bellmere", "Ruth Mercer"), layout="fan")
        with self.assertRaisesRegex(ValueError, "ancestors scope"):
            genealib.export_tree(DEMO, self.folder / "fan.html",
                                 focus="Leo Bellmere", scope="descendants", layout="fan")
        with self.assertRaisesRegex(ValueError, "extra partners"):
            genealib.export_tree(DEMO, self.folder / "fan.html",
                                 focus="Leo Bellmere", layout="fan", partners=True)
        with self.assertRaisesRegex(ValueError, "recent or exclude_in_laws"):
            genealib.export_tree(DEMO, self.folder / "fan.html",
                                 focus="Leo Bellmere", layout="fan", recent=True)
        with self.assertRaisesRegex(ValueError, "expand, collapse or highlight"):
            genealib.export_tree(DEMO, self.folder / "fan.html",
                                 focus="Leo Bellmere", layout="fan", collapse=["Martin Bellmere"])
        with self.assertRaisesRegex(ValueError, "Append biographies"):
            genealib.export_tree(DEMO, self.folder / "fan.html",
                                 focus="Leo Bellmere", layout="fan", appendix=True)
        page = genealib.export_tree(ROMANOV, self.folder / "nicholas-fan.html",
                                    focus="Nicholas II of Russia", layout="fan")
        preload = json.loads(re.search(r'<script id="preload" type="application/json">([^<]*)</script>',
                                       page.read_text(encoding="utf-8"))[1])
        self.assertEqual(preload["preset"]["layout"], "fan")
        self.assertEqual(preload["preset"]["scope"], "ancestors")
        self.assertEqual(preload["preset"]["generations"], "all")
        self.assertEqual(preload["preset"]["partners"], False)
        self.assertEqual(preload["preset"]["content"], "tree")
        # Deep numeric generation counts above 10 are accepted without artificial caps.
        deep = genealib.export_tree(ROMANOV, self.folder / "nicholas-17.html",
                                    focus="Nicholas II of Russia", layout="fan", generations=17)
        deep_preload = json.loads(re.search(r'<script id="preload" type="application/json">([^<]*)</script>',
                                            deep.read_text(encoding="utf-8"))[1])
        self.assertEqual(deep_preload["preset"]["generations"], 17)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Set GENEALIB_TEST_RENDER=1 with local Chrome or Chromium")
    def test_fan_svg_and_pdf_rendering(self):
        svg_path = genealib.export_tree(ROYALS[1], self.folder / "felipe-fan.svg",
                                        focus="Felipe VI of Spain", layout="fan", generations=6, language="es")
        svg_text = svg_path.read_text(encoding="utf-8")
        self.assertIn("fan-cell", svg_text)
        self.assertIn("Abuelo paterno", svg_text)
        self.assertEqual(svg_text.count('aria-label="Victoria del Reino Unido"'), 3)
        pdf_path = genealib.export_tree(ROMANOV, self.folder / "nicholas-fan.pdf",
                                        focus="Nicholas II of Russia", layout="fan")
        pdf_bytes = pdf_path.read_bytes()
        self.assertTrue(pdf_bytes.startswith(b"%PDF-"))
        self.assertTrue(pdf_bytes.rstrip().endswith(b"%%EOF"))
        custom_pdf = genealib.export_tree(ROYALS[1], self.folder / "felipe-georgia.pdf",
                                          focus="Felipe VI of Spain", layout="fan", generations=6, font="Georgia")
        self.assertTrue(custom_pdf.read_bytes().startswith(b"%PDF-"))
