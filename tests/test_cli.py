from contextlib import redirect_stderr, redirect_stdout
from importlib.util import find_spec
from io import StringIO
import json
from pathlib import Path
import re
import tempfile
import unittest
from unittest.mock import patch

from genealib._cli import main

ROOT = Path(__file__).resolve().parents[1]
SPAIN = ROOT / "examples/royals/spain.ged"


class CommandTests(unittest.TestCase):
    @unittest.skipUnless(find_spec("py_mini_racer"), "requires the JS engine")
    def test_branch_navigation(self):
        target = self.folder / "reading.html"
        report = self.folder / "reading.json"
        with redirect_stdout(StringIO()):
            main(["tree", str(ROOT / "examples/demo.ged"), "--focus", "Leo Bellmere",
                  "--layout", "generations", "--collapse", "Martin Bellmere", "--highlight", "Clara Vale",
                  "--card-width", "222", "--horizontal-gap", "15", "--vertical-gap", "12",
                  "--max-photos", "1", "--text-size", "113", "--auto-detail", "--no-minimap",
                  "--no-generation-labels", "--data", str(report), "-o", str(target)])
        data = json.loads(report.read_text(encoding="utf-8"))
        self.assertEqual(len(data["people"]), 3)
        self.assertEqual(len(data["highlight_path"]), 2)
        preset = json.loads(re.search(r'<script id="preload" type="application/json">([^<]*)</script>',
                                      target.read_text(encoding="utf-8"))[1])["preset"]
        self.assertEqual(preset["card_width"], 222)
        self.assertEqual(preset["text_size"], 113)
        self.assertFalse(preset["generation_labels"])

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.source = self.folder / "My tree.ged"
        self.source.write_text(
            "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @A@ INDI\n1 NAME Ada /Test/\n1 DEAT Y\n"
            "0 @B@ INDI\n1 NAME PrivateCanary\n1 NOTE </script><script>bad()</script>\n0 TRLR\n",
            encoding="utf-8",
        )

    def run_cli(self, *args, code=0):
        out, err = StringIO(), StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            try:
                result = main(list(map(str, args)))
            except SystemExit as exc:
                result = exc.code
        self.assertEqual(result or 0, code, err.getvalue())
        return err.getvalue() if code else out.getvalue()

    def test_appendix_images_can_be_switched_off_separately(self):
        target = self.folder / "diagram.svg"
        with patch("genealib._cli.export_tree", return_value=target) as render:
            for flags, images in [((), True), (("--no-appendix-images",), False)]:
                self.run_cli("tree", self.source, "--appendix", *flags, "-o", target)
                self.assertTrue(render.call_args.kwargs["appendix"])
                self.assertEqual(render.call_args.kwargs["appendix_images"], images)

    def test_graphic_cli_maps_editor_options_and_requires_separate_outputs(self):
        result = self.folder / "figure.png"
        with patch("genealib._cli.export_graphic", return_value=result) as render:
            self.run_cli("graphic", self.source, "--compare", "Ada", "Robert", "--layout", "generations",
                         "--me", "Ruth", "--mask", "0", "--include-me", "--third", "Clara", "--no-photos",
                         "--partners", "--language", "ca", "--route", 2, "--title", "Cousins", "-o", result)
            opts = render.call_args.kwargs
            self.assertEqual(opts["compare"], ["Ada", "Robert"])
            self.assertEqual([opts[k] for k in ("me", "mask", "include_me", "third", "photos", "partners",
                                               "language", "route", "title")],
                             ["Ruth", 0, True, "Clara", False, True, "ca", 2, "Cousins"])
        draft = self.folder / "config.json"
        draft.write_text('{"format":"genealib-graphic","version":1}')
        self.assertIn("separate", self.run_cli("graphic", self.source, "--config", draft, "-o", draft, code=1))
        self.run_cli("graphic", self.source, "--mask", 4, "-o", result, code=2)
        self.run_cli("graphic", self.source, "--layout", "paths", "-o", result, code=1)
        self.run_cli("graphic", self.source, code=2)

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package to test record matching.")
    def test_match_all_and_none(self):
        other = self.folder / "second.ged"
        other.write_text("0 HEAD\n0 @X@ INDI\n1 NAME Ada /Test/\n1 DEAT Y\n0 TRLR\n")
        files = [self.source, other]
        for flag, count in [("--match-all", 2), ("--match-none", 3)]:
            data = json.loads(self.run_cli("tree", *files, flag))
            self.assertEqual(len(data["people"]), count)
            self.assertEqual(len(data["suggestions"]), count - 2)
        self.run_cli("tree", *files, "--match-all", "--match-none", code=2)
        self.run_cli("tree", *files, "--match-all", "--match", "1:A", "2:X", code=2)
        self.run_cli("tree", *files, "--match-all", "--anonymize", code=1)
        self.run_cli("tree", *files, "--match-none", "--filtered")

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package to test interactive exports.")
    def test_hide_addresses_omits_fields_from_reports_and_embedded_trees(self):
        self.source.write_text(
            "0 HEAD\n0 @A@ INDI\n1 NAME Ada /Example/\n1 RESI\n2 DATE 1955\n2 PLAC Cedar Vale\n"
            "3 MAP\n4 LATI N41.73\n4 LONG E0.82\n2 ADDR 42 Raven Street\n2 SOUR AddressCanary\n0 TRLR\n"
        )
        report = self.folder / "result.json"
        target = self.folder / "result.html"
        for command in ("tree", "map"):
            with self.subTest(command=command):
                self.run_cli(command, self.source, "--hide-addresses", "--data", report, "-o", target)
                for path in (report, target):
                    text = path.read_text(encoding="utf-8")
                    self.assertIn("Cedar Vale", text)
                    self.assertNotIn("42 Raven Street", text)
                    self.assertNotIn("AddressCanary", text)
                row = next(e for e in json.loads(report.read_text())["events"] if e["tag"] == "RESI")
                self.assertEqual(row["lines"], ["Residence 1955, Cedar Vale"])
                self.assertEqual(row["coordinates"], [41.73, 0.82])
                self.assertEqual(row["sources"], [])
        self.run_cli("tree", self.source, "--data", report)
        self.assertIn("42 Raven Street", report.read_text())
        self.assertIn("AddressCanary", report.read_text())

    @unittest.skipUnless(find_spec("py_mini_racer"), "requires the JS engine")
    def test_confirm_encoding_in_file_order(self):
        old = self.folder / "older.ged"
        old.write_bytes(b"0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR ANSEL\n0 @I@ INDI\n1 NAME Anna /Mu\xf1oz/\n0 TRLR\n")
        for command in ("validate", "tree"):
            error = self.run_cli(command, self.source, old, code=1)
            self.assertIn("File 2", error)
            self.assertIn("--encoding", error)
            self.assertNotIn("Anna", error)
        args = (self.source, old, "--encoding", "auto", "--encoding", "windows-1252")
        self.assertIn("3 people", self.run_cli("validate", *args))
        self.assertEqual(json.loads(self.run_cli("tree", *args))["people"][-1]["name"], "Anna Muñoz")

    def test_validate_combined_and_failure(self):
        self.assertIn("1074 people and 571 family groups", self.run_cli("validate", SPAIN, SPAIN.with_name("britain.ged")))
        self.source.write_text("0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @A@ INDI\n1 FAMC @missing@\n0 TRLR\n")
        error = self.run_cli("validate", self.source, code=1)
        self.assertIn("genealib validate:", error)
        self.assertNotIn("Traceback", error)
        with patch("genealib._viewer.subprocess.run", side_effect=FileNotFoundError):
            self.assertIn("Node.js", self.run_cli("validate", SPAIN, code=1))

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package to test interactive exports.")
    @patch("genealib._cli.webbrowser.open")
    def test_view_preloads_tree_and_opens_file_uri(self, launch):
        target = self.folder / "nested" / "my family.html"
        self.run_cli("view", self.source, "-o", target)
        launch.assert_called_once_with(target.resolve().as_uri())
        page = target.read_text(encoding="utf-8")
        self.assertNotIn("<script>bad()", page)
        data = json.loads(re.search(r'<script id="preload" type="application/json">(.*?)</script>', page)[1])
        self.assertEqual([p["name"] for p in data["people"]], ["Ada Test", "PrivateCanary"])

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package to test interactive exports.")
    @patch("genealib._cli.webbrowser.open")
    def test_private_views_and_no_open(self, launch):
        for flag in ("--filtered", "--anonymize"):
            with self.subTest(flag=flag):
                target = self.folder / "private.html"
                self.run_cli("view", self.source, flag, "--no-open", "-o", target)
                page = target.read_text(encoding="utf-8")
                self.assertIn("Ada Test", page)
                self.assertNotIn("PrivateCanary", page)
                self.assertNotIn("bad()", page)
        self.run_cli("view", self.source, "--filtered", "--anonymize", code=2)
        self.run_cli("view", self.source, "-o", self.source, code=1)
        launch.assert_not_called()

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package to test map export.")
    def test_map_reproduces_documented_example_and_exports_pdf(self):
        output = self.folder / "map.svg"
        self.run_cli("map", SPAIN, "-o", output, "--title", "Spanish monarchy", "--century", 18, "--no-detailed")
        self.assertEqual(output.read_bytes(), (ROOT / "docs/screenshots/spanish-monarchy-map.svg").read_bytes())
        pdf = output.with_suffix(".pdf")
        self.run_cli("map", SPAIN, "--output", pdf, "--event", "BIRT")
        self.assertTrue(pdf.read_bytes().startswith(b"%PDF"))
        self.assertIn("No matching", self.run_cli("map", SPAIN, "-o", output, "--century", 1, code=1))

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package to test map export.")
    def test_custom_view_matches_python_and_exports_data(self):
        import genealib
        svg, report = self.folder / "region.svg", self.folder / "events.json"
        self.run_cli("map", SPAIN, "--bounds", 35, -10, 44, 5, "--century", 18,
                     "--language", "ca", "--data", report, "-o", svg)
        data = json.loads(report.read_text(encoding="utf-8"))
        self.assertEqual(len(data["events"]), 38)
        other = genealib.export_map(SPAIN, self.folder / "api.svg", bounds="35 -10 44 5", century=18, language="ca")
        self.assertEqual(other.read_bytes(), svg.read_bytes())
        self.assertIn(b"GeoNames", svg.read_bytes())
        self.run_cli("map", SPAIN, "--bounds", 35, -10, 44, 5, "--century", 18,
                     "--language", "ca", "--detailed", "-o", svg)
        self.assertEqual(other.read_bytes(), svg.read_bytes())
        self.assertIn("LATI", self.run_cli("map", "--prompt", "gedcom", "--language", "es"))
        self.run_cli("map", SPAIN, "--bounds", 44, 5, 35, -10, "-o", svg, code=1)
        self.run_cli("map", SPAIN, "--data", report, "--export-missing", report, code=1)
        self.run_cli("map", SPAIN, "--century", 18, "--decade", 1760, "-o", svg, code=2)

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package for tree reports.")
    def test_exclude_in_laws_preserves_scope(self):
        args = ["tree", ROOT / "examples/kennedy/kennedy.ged", "--focus", "John F. Kennedy",
                "--scope", "direct-2", "--exclude-in-laws", "--no-partners"]
        report = json.loads(self.run_cli(*args))
        self.assertEqual(report["scope"], "direct-2")
        self.assertEqual(len(report["people"]), 84)

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package for tree reports.")
    def test_earlier_shared_ancestors(self):
        args = ["tree", ROOT / "examples/kennedy/kennedy.ged", "--compare", "John F. Kennedy",
                "Robert F. Kennedy", "--no-partners", "--through", "Rose Fitzgerald Kennedy"]
        report = json.loads(self.run_cli(*args, "--compare-ancestors"))
        self.assertEqual(report["comparison"], json.loads(self.run_cli(*args))["comparison"])
        names = {p["name"] for p in report["people"]}
        self.assertIn("John Francis Fitzgerald", names)
        self.assertNotIn("P. J. Kennedy", names)

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package for tree reports.")
    def test_comparison_descendants(self):
        args = ["tree", ROOT / "examples/demo.ged", "--compare", "Martin Bellmere", "Nora Bellmere",
                "--no-partners", "--compare-descendants", "none", "children"]
        names = {p["name"] for p in json.loads(self.run_cli(*args))["people"]}
        self.assertIn("Ruth Mercer", names)
        self.assertNotIn("Leo Bellmere", names)
        self.run_cli(*args[:-1], code=2)

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package for tree reports.")
    def test_keyword_scope_for_reports_and_interactive_trees(self):
        args = ["tree", ROOT / "examples/demo.ged", "--focus", "Leo Bellmere", "--scope", "direct",
                "--search", "first cousin"]
        report = json.loads(self.run_cli(*args))
        self.assertEqual(report["scope"], "direct")
        self.assertEqual([(p["name"], p["in_view"]) for p in report["people"]], [("Ruth Mercer", False)])
        page, data = self.folder / "tree.html", self.folder / "results.json"
        self.run_cli(*args, "--search-scope", "visible", "--data", data, "-o", page)
        self.assertEqual(json.loads(data.read_text())["people"], [])
        preload = json.loads(re.search(r'<script id="preload" type="application/json">(.*?)</script>', page.read_text())[1])
        self.assertEqual(preload["preset"]["search_scope"], "visible")
        self.assertEqual(preload["preset"]["search"], "first cousin")
        self.run_cli(*args, "--search-scope", "invalid", code=2)

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package for tree reports.")
    def test_tree_selection_and_location_template(self):
        self.source.write_text("0 HEAD\n0 @A@ INDI\n1 NAME Secret /Person/\n1 BIRT\n2 PLAC A town\n0 TRLR\n")
        template = self.folder / "locations.json"
        self.run_cli("map", self.source, "--export-missing", template)
        locations = json.loads(template.read_text())
        self.assertEqual(locations, [dict(place="A town", latitude=None, longitude=None)])
        locations[0].update(latitude=0, longitude=0)
        template.write_text(json.dumps(locations))
        self.run_cli("map", self.source, "--coordinates", template, "-o", self.folder / "map.svg")
        actual = self.run_cli("tree", ROOT / "examples/kennedy/kennedy.ged",
                              "--focus", "Bobby Shriver", "--scope", "chrY-chrMT")
        self.assertEqual(len(json.loads(actual)["people"]), 13)
        self.run_cli("tree", SPAIN, "--width", 505, "-o", self.folder / "x.svg", code=1)

    @unittest.skipUnless(find_spec("py_mini_racer"), "Install the package to test fan exports.")
    def test_fan_cli_options(self):
        target = self.folder / "fan.html"
        self.run_cli("tree", SPAIN, "--focus", "Felipe VI of Spain", "--layout", "fan",
                     "--generations", "6", "-o", target)
        preload = json.loads(re.search(r'<script id="preload" type="application/json">(.*?)</script>',
                                       target.read_text(encoding="utf-8"))[1])
        self.assertEqual(preload["preset"]["layout"], "fan")
        self.assertEqual(preload["preset"]["scope"], "ancestors")
        self.assertEqual(preload["preset"]["generations"], 6)
        self.assertEqual(preload["preset"]["partners"], False)
        self.run_cli("tree", SPAIN, "--layout", "fan", "-o", target, code=1)
