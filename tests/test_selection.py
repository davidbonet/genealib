"""Directional views, reduced interactive pages and browser reproduction."""

import ast
from base64 import b64decode, b64encode
from importlib.util import find_spec
import json
import math
import os
from pathlib import Path
import re
import shlex
import struct
import subprocess
import sys
import tempfile
import unittest
import zlib

import genealib
from genealib._tree import _render_page

if not find_spec("py_mini_racer"):
    raise unittest.SkipTest("Install the Python package to test tree selections.")

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "examples/demo.ged"
SPAIN = ROOT / "examples/royals/spain.ged"


def payload(page, key="preload"):
    return json.loads(re.search(r'<script id="' + key + r'" type="application/json">([^<]*)</script>', page)[1])


def run_viewer(page, actions):
    # Exercise the offline DOM with the same isolated renderer used by PDF/SVG.
    code = """<script>
    (async () => {
      const get = id => document.getElementById(id);
      const pause = () => new Promise(done => setTimeout(done,50));
      await pause();
      const opening = JSON.parse(get('preload').textContent);
      while ((opening || get('welcome').hidden) && get('tree-controls').inert) await pause();
      const count = () => document.querySelectorAll('#tree .person').length;
      const send = value => {
        document.body.textContent = 'GenealibFile:' + btoa('<svg>' + unescape(encodeURIComponent(JSON.stringify(value))));
      };
    """ + actions + """
    })().catch(error => {document.body.textContent='GenealibError:'+error.message});
    </script>"""
    return json.loads(_render_page(page.replace("</body>", code + "</body>"), "SVG")[5:])


class SelectionTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.folder = Path(directory.name)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_reading_controls_fold_unfold_and_restore_the_diagram(self):
        page = genealib.export_tree(DEMO, self.folder / "explore.html", focus="Leo Bellmere",
                                    layout="generations", view="basic", auto_detail=True,
                                    card_width=242, text_size=110)
        result = run_viewer(page.read_text(encoding="utf-8"), """
            const tree = get('tree');
            const click = node=>node.dispatchEvent(new MouseEvent('click',{bubbles:true}));
            const sizes = [count()];
            click(get('person-2').querySelector('rect'));
            await pause();
            const traced = tree.querySelectorAll('.reference-path .person[data-connected]').length;
            await get('fold-branch').onclick();
            sizes.push(count());
            const folded = get('person-2').querySelector('.fold-count');
            const message = folded.textContent;
            click(folded);
            await pause();
            sizes.push(count());
            await get('tree-back').onclick();
            sizes.push(count());
            await get('unfold-all').onclick();
            sizes.push(count());
            get('card-width').value = '320';
            await get('card-width').onchange();
            const width = +get('person-6').querySelector('rect').getAttribute('width');
            for(let i=0;i<8;i++) get('minus').click();
            const detail = tree.querySelector('svg').dataset.zoomDetail;
            for(let i=0;i<10;i++) get('plus').click();
            await pause();
            const map = !get('tree-overview').hidden;
            get('show-minimap').click();
            await pause();
            send({sizes,traced,message,width,detail,map,hidden:get('tree-overview').hidden});
        """)
        self.assertEqual(result["sizes"], [8, 3, 8, 3, 8])
        self.assertEqual(result["traced"], 2)
        self.assertIn("5", result["message"])
        self.assertEqual(result["width"], 320)
        self.assertIn(result["detail"], ["zoom-names", "zoom-dates", "zoom-basic"])
        self.assertTrue(result["map"] and result["hidden"])

    def record_tree(self):
        source = self.folder / "bell.ged"
        image = next((SPAIN.parent / "portraits").glob("*.webp")).read_bytes()
        media = []
        for key in ("birth", "baptism", "copy", "register", "death", "wedding"):
            (self.folder / f"{key}.webp").write_bytes(image)
            media.append(f"0 @{key}@ OBJE\n1 FILE {key}.webp\n2 TITL {key}\n")
        source.write_text("""0 HEAD
1 GEDC
2 VERS 7.0
0 @A@ INDI
1 NAME Henry /Bell/
1 FAMS @F@
1 DEAT
2 DATE 1937
2 OBJE @death@
0 @B@ INDI
1 NAME Nora /Vale/
1 FAMS @F@
0 @C@ INDI
1 NAME Arthur /Bell/
1 FAMC @F@
1 BIRT
2 DATE 1884
2 OBJE @birth@
2 SOUR @S@
3 OBJE @death@
0 @D@ INDI
1 NAME Clara /Bell/
1 FAMC @F@
1 BAPM
2 DATE 1902
2 SOUR @S@
3 OBJE @baptism@
3 OBJE @copy@
0 @F@ FAM
1 HUSB @A@
1 WIFE @B@
1 CHIL @C@
1 CHIL @D@
1 MARR
2 DATE 1882
2 OBJE @wedding@
1 OBJE @register@
2 _GENEALIB_ROLE DOCUMENT
0 @S@ SOUR
1 TITL Parish records
""" + "".join(media) + "0 TRLR\n", encoding="utf-8")
        return source

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_parentage_captions_use_each_document_date(self):
        source = self.record_tree()
        data = source.read_text(encoding="utf-8").replace("2 OBJE @birth@\n", "")
        data = data.replace("0 @D@ INDI", "1 OBJE @birth@\n2 _GENEALIB_ROLE DOCUMENT\n"
                            "2 _GENEALIB_BRANCH ID 1908\n0 @D@ INDI")
        data = data.replace("1 OBJE @register@\n2 _GENEALIB_ROLE DOCUMENT",
                            "1 OBJE @register@\n2 _GENEALIB_ROLE DOCUMENT\n2 _GENEALIB_BRANCH Census 1910\n"
                            "1 OBJE @copy@\n2 _GENEALIB_ROLE DOCUMENT\n2 _GENEALIB_BRANCH Will 1915")
        source.write_text(data, encoding="utf-8")
        page = genealib.export_tree(source, self.folder / "records.html", media=self.folder,
                                    selection_only=True, record_links="thumbnails").read_text(encoding="utf-8")
        result = run_viewer(page, """
            const open = selector => {
              const marker = document.querySelector(selector);
              marker.dispatchEvent(new MouseEvent('click',{bubbles:true}));
              return marker.getAttribute('aria-label');
            };
            await document.fonts.ready;
            const marker = get('person-2').querySelector('.record-link');
            const box = marker.querySelector('.record-box').getBBox();
            const year = marker.querySelector('.record-year').getBBox();
            const yearInset = box.x + box.width - year.x - year.width;
            const child = open('#person-2 .record-link');
            const detail = get('photo-viewer').textContent;
            get('photo-viewer').close();
            const family = open('#tree .family .record-link');
            send({child,detail,yearInset,family,gallery:get('family-viewer').textContent});
        """)
        self.assertGreaterEqual(result["yearInset"], 7)
        self.assertIn("ID 1908", result["child"])
        self.assertIn("ID 1908", result["detail"])
        self.assertNotIn("1884", result["detail"])
        self.assertIn("Census 1910", result["family"])
        self.assertIn("Will 1915", result["gallery"])

    def test_record_links_preset(self):
        source = self.record_tree()
        path = self.folder / "bell.html"
        genealib.export_tree(source, path, media=self.folder, selection_only=True)
        self.assertEqual(payload(path.read_text(encoding="utf-8"))["preset"]["record_links"], "thumbnails")
        for mode in ("off", "icons", "thumbnails"):
            genealib.export_tree(source, path, media=self.folder, record_links=mode, selection_only=True)
            self.assertEqual(payload(path.read_text(encoding="utf-8"))["preset"]["record_links"], mode)
        with self.assertRaisesRegex(ValueError, "record_links"):
            genealib.export_tree(source, path, record_links="scans")

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_record_links_on_the_diagram(self):
        source = self.record_tree()
        page = genealib.export_tree(source, self.folder / "bell.html", media=self.folder).read_text(encoding="utf-8")
        result = run_viewer(page, """
            const tree = get('tree'), report = {};
            const all = selector => [...tree.querySelectorAll(selector)];
            const buttons = () => all('.record-link');
            const click = node => node.dispatchEvent(new MouseEvent('click',{bubbles:true}));
            report.labels = buttons().map(b=>b.getAttribute('aria-label'));
            report.children = all('.child-record').map(b=>b.closest('.person').id).sort();
            report.photos = all('.record-link image').length;
            report.weddings = all('.family image[data-photo]').length;
            const box = node => node.getBoundingClientRect();
            function layout(inverted) {
              const parent = box(get('person-0').querySelector('rect'));
              const family = box(tree.querySelector('.family .record-box'));
              const record = box(get('person-2').querySelector('.record-box'));
              const person = box(get('person-2').querySelector('rect'));
              return family.left > parent.right || family.right < parent.left
                ? (inverted ? family.top > record.bottom && record.top > person.bottom
                            : family.bottom < record.top && record.bottom < person.top) : false;
            }
            report.normal = layout(false);
            click(get('person-2').querySelector('.record-link image'));
            report.open = get('photo-viewer').open && get('photo-heading').textContent;
            get('photo-viewer').close();
            const group = get('person-3').querySelector('.record-link');
            group.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Enter'}));
            report.group = [...get('family-viewer').querySelectorAll('img')].map(img=>img.alt);
            report.source = get('family-viewer').textContent.includes('Parish records');
            get('family-viewer').close();
            click(get('person-0').querySelector('.record-link'));
            report.death = get('photo-viewer').open && get('photo-heading').textContent;
            get('photo-viewer').close();
            for (const id of ['oldest-at-bottom','flip-horizontal','rounded-branches']) {
              get(id).checked = true;
              await get(id).onchange();
            }
            report.inverted = layout(true);
            get('record-thumbnails').checked = false;
            await get('record-thumbnails').onchange();
            report.icons = all('.record-icon').length;
            report.images = all('.record-link image').length;
            get('show-records').checked = false;
            await get('show-records').onchange();
            report.off = buttons().length;
            send(report);
        """)
        self.assertEqual(len(result["labels"]), 4, result)
        self.assertTrue(any("+1" in label for label in result["labels"]))
        self.assertEqual(result["children"], ["person-2", "person-3"])
        self.assertEqual((result["photos"], result["weddings"]), (3, 1))
        self.assertEqual((result["open"], result["death"]), ("birth", "death"))
        self.assertEqual(result["group"], ["baptism", "copy"])
        self.assertTrue(result["source"])
        self.assertTrue(result["normal"] and result["inverted"], result)
        self.assertEqual((result["icons"], result["images"], result["off"]), (4, 0, 0))

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_record_links_in_diagram_exports(self):
        source = self.record_tree()
        for mode, content, images in [("thumbnails", "shown", 3), ("icons", "shown", 0),
                                      ("off", "shown", 0), ("thumbnails", "tree", 0)]:
            svg = genealib.export_tree(source, self.folder / "bell.svg", media=self.folder,
                                       content=content, record_links=mode, layout="generations",
                                       portraits=False).read_text(encoding="utf-8")
            self.assertEqual(svg.count("<image"), images, (mode, content))
            self.assertNotIn("data-records=", svg)
            self.assertNotIn("blob:", svg)
            self.assertEqual('class="record-box"' in svg, mode != "off" and content == "shown")
        pdf = genealib.export_tree(source, self.folder / "bell.pdf", media=self.folder,
                                  record_links="thumbnails", layout="wildwood", rounded=True)
        self.assertEqual(pdf.read_bytes()[:5], b"%PDF-")

    def check_png(self, data):
        png = b64decode(data)
        self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
        chunks = {}
        offset = 8
        while offset < len(png):
            length, kind = struct.unpack_from(">I4s", png, offset)
            end = offset + 8 + length
            self.assertEqual(zlib.crc32(png[offset + 4:end]), struct.unpack_from(">I", png, end)[0])
            chunks.setdefault(kind, []).append(png[offset + 8:end])
            offset = end + 4
        self.assertEqual(chunks[b"IEND"], [b""])
        self.assertEqual(struct.unpack(">IIB", chunks[b"pHYs"][0]), (13780, 13780, 1))
        width, height = struct.unpack_from(">II", chunks[b"IHDR"][0])
        pixels = zlib.decompress(b"".join(chunks[b"IDAT"]))
        self.assertEqual(len(pixels), height * (1 + width * 4))
        return width, height, chunks, pixels

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_renderer_waits_for_work_on_other_threads(self):
        # Like decoding a photo, this leaves the page itself idle for a moment.
        page = """<!DOCTYPE html><html><body><script>(async () => {
          const key = await crypto.subtle.importKey('raw',new Uint8Array(1),'PBKDF2',false,['deriveBits']);
          await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-512',salt:new Uint8Array(1),iterations:1e6},key,256);
          document.body.textContent = 'GenealibFile:' + btoa('<svg/>');
        })()</script></body></html>"""
        self.assertEqual(_render_page(page, "SVG"), b"<svg/>")

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_renderer_stops_when_the_page_cannot_start(self):
        with self.assertRaisesRegex(RuntimeError, "Could not render the tree"):
            _render_page("<!DOCTYPE html><html><body><script>throw Error()</script></body></html>", "SVG")

    def test_graphic_rejects_bad_options_before_rendering(self):
        for kwargs in ({"layout": "generations"}, {"layout": "unknown"}, {"compare": ["Leo"]},
                       {"layout": "records", "records": [{"images": [1, 2, 3]}]},
                       {"route": 3}, {"third": "Ruth"}, {"mask": 0}, {"width": 73},
                       {"config": {"format": "genealib-graphic", "version": 5}}, {"cards": [{}]},
                       {"config": {"format": "genealib-graphic", "version": 1}, "layout": "tree"}):
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                genealib.export_graphic(DEMO, self.folder / "figure.svg", **kwargs)
        config = self.folder / "draft.json"
        config.write_text("{}")
        with self.assertRaises(ValueError):
            genealib.export_graphic(DEMO, config, config=config)
        self.assertEqual(config.read_text(), "{}")
        with self.assertRaises(ValueError):
            genealib.export_graphic(DEMO, self.folder / "family.html")

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_graphic_drafts_round_trip_between_browser_python_and_cli(self):
        draft = genealib.export_graphic(DEMO, self.folder / "family.json", compare=("Leo Bellmere", "Ruth Mercer"),
                                       mask=1, me="Leo Bellmere", title="Our cousins", partners=True,
                                       cards=[{"person": "Ruth Mercer", "name": "Ruth M.", "caption": "1938"},
                                              {"person": "Leo Bellmere", "name": "PrivateCanary"}])
        self.assertNotIn("PrivateCanary", draft.read_text())
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            const input = get('share-file');
            const load = async draft => {
              const data = new DataTransfer();
              data.items.add(new File([JSON.stringify(draft)], 'graphic.json'));
              input.files = data.files;
              await input.onchange();
            };
            get('language-options').querySelector('[lang=en]').click();
            await get('demo').onclick();
            get('open-share').click();
            const draft = DRAFT;
            await load(draft);
            const first = get('share-preview').textContent;
            if (!first.includes('Ruth M.') || !first.includes('My dad') || first.includes('Leo Bellmere'))
              throw Error('Draft failed: '+get('share-feedback').textContent+first);
            for (const invalid of [{...draft,identity:'other'}, {...draft,version:2}, {...draft,route:999}]) {
              await load(invalid);
              if (first !== get('share-preview').textContent || !get('share-feedback').textContent ||
                  get('share-feedback').textContent === 'Draft opened.') throw Error('Bad draft replaced preview');
            }
            get('share-note').value = 'From the browser';
            get('share-note').oninput();
            let saved;
            downloadTree = file => saved = file;
            await get('share-save').onclick();
            send(JSON.parse(await saved.text()));
        """.replace("DRAFT", draft.read_text()))
        self.assertEqual(result["note"], "From the browser")
        svg = genealib.export_graphic(DEMO, self.folder / "family.svg", config=result).read_text()
        for value in ("Ruth M.", "My dad", "1938", "From the browser"):
            self.assertIn(value, svg)
        for value in ("PrivateCanary", "Leo Bellmere", "Martin Bellmere", "person-6"):
            self.assertNotIn(value, svg)
        output = self.folder / "image.png"
        subprocess.run([sys.executable, "-m", "genealib", "graphic", str(DEMO), "--config", str(draft),
                        "-o", str(output)], capture_output=True, check=True)
        self.check_png(b64encode(output.read_bytes()))

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_graphic_records_paths_and_selected_tree(self):
        case = self.folder / "graphic.json"
        output = self.folder / "graphic.svg"
        for layout in ("tree", "paths", "branches"):
            selection = (dict(focus="Leo Bellmere", scope="ancestors", generations=1) if layout == "tree"
                         else dict(compare=("Leo Bellmere", "Ruth Mercer"), route=1))
            genealib.export_graphic(DEMO, case, layout=layout, width=170, language="es", **selection)
            svg = genealib.export_graphic(DEMO, output, config=case, title="Prueba").read_text()
            self.assertIn("Prueba", svg)
            self.assertIn("Leo Bellmere", svg)
            self.assertEqual("Ruth Mercer" in svg, layout != "tree")
            if layout == "tree":
                self.assertNotIn("Arthur Bellmere", svg)
        genealib.export_graphic(SPAIN, case, records=[{"name": "Charter", "images": ["Magna Carta, 1215"]},
                                                      {"citation": "British Library", "images": ["John’s Great Seal"]}])
        self.assertNotIn("data:image", case.read_text())
        self.assertNotIn(".webp", case.read_text())
        svg = genealib.export_graphic(SPAIN, output, config=case).read_text()
        self.assertEqual(svg.count("<image"), 2)
        self.assertIn("British Library", svg)
        self.assertIn("Charter", svg)
        self.assertTrue(genealib.export_graphic(SPAIN, self.folder / "records.pdf", config=case).read_bytes().startswith(b"%PDF-"))
        with self.assertRaisesRegex(RuntimeError, "same tree"):
            genealib.export_graphic(DEMO, output, config=case)


    def test_in_law_filter_intersects_each_degree_and_maps(self):
        source = ROOT / "examples/kennedy/kennedy.ged"
        options = dict(focus="John F. Kennedy", partners=False)

        def ids(report):
            return {person["id"] for person in report["people"]}

        relatives = ids(genealib.tree_data(source, scope="blood-branch", **options))
        self.assertEqual(ids(genealib.tree_data(source, exclude_in_laws=True, **options)), relatives)
        for degree in range(6):
            scope = f"direct-{degree}" if degree else "direct"
            with self.subTest(scope=scope):
                original = ids(genealib.tree_data(source, scope=scope, **options))
                filtered = dict(**options, scope=scope, exclude_in_laws=True)
                report = genealib.tree_data(source, **filtered)
                self.assertEqual(report["scope"], scope)
                self.assertEqual(ids(report), original & relatives)
                self.assertEqual(ids(genealib.map_data(source, **filtered)), ids(report))
        for args in ({}, dict(**options, scope="ancestors"), dict(compare=("John F. Kennedy", "Robert F. Kennedy"))):
            with self.assertRaisesRegex(ValueError, "exclude_in_laws"):
                genealib.tree_data(source, exclude_in_laws=True, **args)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_in_law_filter_keeps_direct_degree_in_viewer(self):
        source = ROOT / "examples/kennedy/kennedy.ged"
        options = dict(focus="John F. Kennedy", scope="direct-2", language="ca", view="basic")
        page = genealib.export_tree(source, self.folder / "full.html", **options).read_text()
        result = run_viewer(page, """
            const strict = get('filter-strict-branch'), line = get('filter-direct'), partners = get('show-partners');
            const state = () => [line.value,count(),strict.checked,partners.checked];
            const steps = [state()];
            strict.checked = true;
            await strict.onchange();
            steps.push(state());
            await get('tree-back').onclick();
            steps.push(state());
            await get('tree-forward').onclick();
            steps.push(state());
            partners.checked = false;
            await partners.onchange();
            steps.push(state());
            get('copy-tree').click();
            const cli = get('code-cli').value, python = get('code-python').value;
            get('code-panel').close();
            const degrees = [];
            for (let i = 0; i <= 5; i++) {
              line.value = String(i);
              await line.onchange();
              degrees.push([state(),line.selectedOptions[0].textContent]);
            }
            strict.checked = false;
            await strict.onchange();
            send({steps,cli,python,degrees,last:state()});
        """)
        original, filtered = ["2", 118, False, True], ["2", 112, True, True]
        self.assertEqual(result["steps"], [original, filtered, original, filtered, ["2", 84, True, False]])
        self.assertIn("--scope direct-2", result["cli"])
        self.assertIn("--exclude-in-laws", result["cli"])
        self.assertIn("exclude_in_laws=True", result["python"])
        for i, (state, label) in enumerate(result["degrees"]):
            self.assertEqual(state, [str(i), [46, 53, 84, 108, 108, 108][i], True, False])
            self.assertTrue(label.endswith(f"({state[1]})"))
        self.assertEqual(result["last"], ["5", 141, False, False])
        limited = genealib.export_tree(source, self.folder / "limited.html", **options,
                                       selection_only=True, exclude_in_laws=True, partners=False).read_text()
        self.assertEqual(run_viewer(limited, """
            send([get('filter-direct').value,count(),get('filter-strict-branch').checked]);
        """), ["2", 84, True])

    def test_earlier_shared_ancestors_match_separate_branches(self):
        source = ROOT / "examples/kennedy/kennedy.ged"
        pair = ("John F. Kennedy", "Robert F. Kennedy")
        settings = dict(compare=pair, partners=False, compare_descendants=("children", "none"))
        base = genealib.tree_data(source, **settings)
        roots = base["comparison"]["ancestors"]
        self.assertEqual(len(roots), 2)

        def ids(report):
            return {p["id"] for p in report["people"]}

        lines = {root: ids(genealib.tree_data(source, focus=root, scope="ancestors", generations="all",
                                             partners=False)) for root in roots}
        for through in (None, *roots):
            original = genealib.tree_data(source, through=through, **settings)
            options = dict(**settings, through=through, compare_ancestors=True)
            expanded = genealib.tree_data(source, **options)
            self.assertEqual(expanded["comparison"], original["comparison"])
            wanted = ids(original).union(*(lines.values() if through is None else [lines[through]]))
            self.assertGreater(len(wanted), len(ids(original)))
            self.assertEqual(ids(expanded), wanted)
            self.assertEqual(ids(genealib.map_data(source, **options)), wanted)
        for kwargs in (dict(compare_ancestors=True), dict(compare=pair, compare_ancestors="false")):
            with self.assertRaisesRegex(ValueError, "compare_ancestors"):
                genealib.tree_data(source, **kwargs)
        with self.assertRaisesRegex(ValueError, "tree layout"):
            genealib.export_graphic(source, self.folder / "pair.svg", compare=pair,
                                    compare_ancestors=True, layout="paths")

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_earlier_shared_ancestors_in_viewer_history_and_exports(self):
        source = ROOT / "examples/kennedy/kennedy.ged"
        options = dict(compare=("John F. Kennedy", "Robert F. Kennedy"), compare_ancestors=True, partners=False)
        limited = genealib.export_tree(source, self.folder / "limited.html", selection_only=True, **options).read_text()
        expected = len(payload(limited)["people"])
        self.assertGreater(expected, 4)
        self.assertEqual(run_viewer(limited, "send(count());"), expected)
        page = genealib.export_tree(source, self.folder / "pair.html", **options).read_text()
        result = run_viewer(page, """
            const box = get('compare-ancestors');
            const state = () => [count(),box.checked,box.disabled];
            const steps = [state()];
            box.checked = false;
            await box.onchange();
            steps.push(state());
            await get('tree-back').onclick();
            steps.push(state());
            get('copy-tree').click();
            const cli = get('code-cli').value, python = get('code-python').value;
            get('code-panel').close();
            get('open-share').click();
            await pause();
            send({steps,cli,python,mode:get('share-layout').value,preview:get('share-preview').textContent});
        """)
        opened = [expected, True, False]
        self.assertEqual(result["steps"], [opened, [4, False, False], opened])
        self.assertIn("--compare-ancestors", result["cli"])
        self.assertIn("compare_ancestors=True", result["python"])
        self.assertEqual(result["mode"], "tree")
        svg = genealib.export_graphic(source, self.folder / "extended.svg", **options).read_text()
        # Names can wrap across separate text elements in both drawings.
        for drawing in (result["preview"], re.sub(r"<[^>]+>", "", svg)):
            self.assertIn("JohnFrancisFitzgerald", drawing.replace(" ", ""))
            self.assertIn("P.J.Kennedy", drawing.replace(" ", ""))

    def test_compare_descendants_per_person_and_shared_children(self):
        pair = ("Martin Bellmere", "Nora Bellmere")
        report = genealib.tree_data(DEMO, compare=pair, partners=False)
        base = {p["name"] for p in report["people"]}
        for choices, extra in [(("none", "none"), set()), (("children", "none"), {"Leo Bellmere"}),
                               (("none", "all"), {"Ruth Mercer"}),
                               (("children", "children"), {"Leo Bellmere", "Ruth Mercer"})]:
            settings = dict(compare=pair, partners=False, compare_descendants=choices)
            expanded = genealib.tree_data(DEMO, **settings)
            self.assertEqual(expanded["comparison"], report["comparison"])
            for view in (expanded, genealib.map_data(DEMO, **settings)):
                self.assertEqual({p["name"] for p in view["people"]}, base | extra)
        via = dict(compare=pair, through="Arthur Bellmere", partners=False)
        before = genealib.tree_data(DEMO, **via)
        after = genealib.tree_data(DEMO, **via, compare_descendants=("children", "children"))
        self.assertEqual(before["comparison"], after["comparison"])
        self.assertEqual(len(after["people"]), len(before["people"]) + 2)
        parents = dict(compare=("Arthur Bellmere", "Edith Harrow"), partners=False)
        one_side = genealib.tree_data(DEMO, **parents, compare_descendants=("children", "none"))
        self.assertEqual(len(one_side["edges"]), 5)
        for depth, size in (("children", 4), ("all", 6)):
            shared = genealib.tree_data(DEMO, **parents, compare_descendants=(depth, depth))
            self.assertEqual(len(shared["people"]), size)
            self.assertEqual(len(set(map(tuple, shared["edges"]))), len(shared["edges"]))
            self.assertEqual(len(shared["edges"]), size + 1)
        for bad in [dict(compare_descendants=("children", "all")), dict(compare=pair, compare_descendants="all"),
                    dict(compare=pair, compare_descendants=("none", "parents"))]:
            with self.assertRaisesRegex(ValueError, "compare_descendants"):
                genealib.tree_data(DEMO, **bad)
        with self.assertRaisesRegex(ValueError, "tree layout"):
            genealib.export_graphic(DEMO, self.folder / "pair.svg", compare=pair, layout="generations",
                                    compare_descendants=("all", "none"))

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_comparison_descendants_in_history_selection_and_graphic(self):
        settings = dict(compare=("Martin Bellmere", "Nora Bellmere"), partners=False,
                        compare_descendants=("children", "none"))
        page = genealib.export_tree(DEMO, self.folder / "pair.html", **settings).read_text()
        result = run_viewer(page, """
            const second = get('compare-second-descendants');
            const state = () => [count(),get('compare-first-descendants').value,second.value];
            const steps = [state()];
            second.value = 'all';
            await second.onchange();
            steps.push(state());
            await get('tree-back').onclick();
            steps.push(state());
            await get('tree-forward').onclick();
            steps.push(state());
            get('copy-tree').click();
            const cli = get('code-cli').value;
            get('code-panel').close();
            get('open-share').click();
            await pause();
            send({steps,cli,mode:get('share-layout').value,preview:get('share-preview').textContent});
        """)
        self.assertEqual(result["steps"], [[5, "children", "none"], [6, "children", "all"]] * 2)
        self.assertIn("--compare-descendants children all", result["cli"])
        self.assertEqual(result["mode"], "tree")
        self.assertIn("Leo Bellmere", result["preview"])
        self.assertIn("Ruth Mercer", result["preview"])
        page = genealib.export_tree(DEMO, self.folder / "limited.html", **settings, selection_only=True).read_text()
        self.assertEqual(len(payload(page)["people"]), 5)
        self.assertEqual(run_viewer(page, "send(count());"), 5)
        svg = genealib.export_graphic(DEMO, self.folder / "pair.svg", **settings).read_text()
        self.assertIn("Leo Bellmere", svg)
        self.assertNotIn("Ruth Mercer", svg)

    def test_direction_and_individual_extensions_match_map_selection(self):
        report = genealib.tree_data(SPAIN, focus="Felipe VI", scope="ancestors")
        self.assertEqual(report["generations"], 3)
        self.assertEqual(len(report["people"]), 13)
        self.assertGreater(report["max_generations"], 20)
        options = dict(focus="Arthur Bellmere", scope="descendants", generations=1)
        children = genealib.tree_data(DEMO, **options)
        self.assertEqual([p["name"] for p in children["people"]], ["Arthur Bellmere", "Martin Bellmere", "Nora Bellmere"])
        self.assertEqual(set(children["expandable"]), {p["id"] for p in children["people"][1:]})
        options["expand"] = "Martin Bellmere"
        branch = genealib.tree_data(DEMO, **options)
        self.assertEqual([p["name"] for p in branch["people"]], ["Arthur Bellmere", "Martin Bellmere", "Nora Bellmere", "Leo Bellmere"])
        self.assertEqual([p["id"] for p in branch["people"]], [p["id"] for p in genealib.map_data(DEMO, **options)["people"]])
        self.assertEqual(len(genealib.tree_data(DEMO, partners=True, **options)["people"]), 7)
        self.assertEqual(len(genealib.tree_data(DEMO, focus="Arthur Bellmere", scope="descendants", generations="all")["people"]), 5)
        self.assertEqual(len(genealib.tree_data(DEMO, focus="Leo Bellmere", scope="descendants")["people"]), 1)
        for bad in (dict(generations=0), dict(generations=True), dict(generations=-1), dict(scope="direct"),
                    dict(recent=True), dict(expand="Ruth Mercer")):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                genealib.tree_data(DEMO, **{**options, **bad})

    def test_shared_html_filters_relationships_events_notes_and_files(self):
        source = self.folder / "OriginalCanary.ged"
        source.write_text("""0 HEAD
0 @A@ INDI
1 NAME First /Example/
1 NAME HiddenCanary
2 _GENEALIB_SEARCH_ONLY Y
1 NOTE Kept note
1 OBJE
2 FILE portrait.jpg
1 ASSO @B@
2 ROLE FRIEND
0 @B@ INDI
1 NAME ExcludedCanary
1 BIRT
2 PLAC AddressCanary
1 OBJE
2 FILE secret.jpg
0 @C@ INDI
1 NAME Child /Example/
0 @F@ FAM
1 HUSB @A@
1 WIFE @B@
1 CHIL @C@
1 MARR
2 PLAC WeddingCanary
1 NOTE FamilyCanary
0 @X@ _COLLECTION
1 TITL CollectionCanary
0 TRLR
""", encoding="utf-8")
        (self.folder / "portrait.jpg").write_bytes(b"portrait")
        (self.folder / "secret.jpg").write_bytes(b"secret")
        options = dict(focus="First Example", scope="descendants", media=self.folder, search="QueryCanary")
        full = genealib.export_tree(source, self.folder / "full.html", **options).read_text(encoding="utf-8")
        self.assertIn("ExcludedCanary", full)
        self.assertIn("WeddingCanary", full)
        path = genealib.view(source, self.folder / "shared.html", selection_only=True, open_browser=False, **options)
        page = path.read_text(encoding="utf-8")
        self.assertNotIn("Canary", page)
        self.assertNotIn("secret.jpg", page)
        self.assertIn("Kept note", page)
        self.assertIsNone(payload(page, "sample"))
        self.assertEqual(payload(page, "portraits"), {})
        tree = payload(page)
        self.assertEqual(len(tree["people"]), 2)
        self.assertNotIn("mother", tree["people"][1])
        self.assertEqual(tree["families"][0]["partners"], ["person-0"])
        self.assertEqual(tree["relations"]["associations"], [])
        self.assertEqual(tree["links"], [["person-0", "person-2", 1]])
        self.assertEqual(list(tree["preset"]["files"].values()), [["image/jpeg", b64encode(b"portrait").decode()]])
        self.assertNotIn("source", tree)
        with self.assertRaisesRegex(ValueError, "HTML"):
            genealib.export_tree(source, self.folder / "wrong.pdf", selection_only=True)

    def test_shared_html_keeps_distinct_media_with_the_same_relative_path(self):
        inputs = []
        for name in ("Alex", "Robin"):
            base = self.folder / name
            base.mkdir()
            (base / "portrait.jpg").write_bytes(name.encode())
            source = base / "family.ged"
            source.write_text(f"0 HEAD\n0 @I1@ INDI\n1 NAME {name}\n1 OBJE\n2 FILE portrait.jpg\n0 TRLR\n",
                              encoding="utf-8")
            inputs.append(source)
        path = genealib.export_tree(inputs, self.folder / "shared.html", media=self.folder, selection_only=True)
        tree = payload(path.read_text(encoding="utf-8"))
        self.assertEqual(len(tree["preset"]["files"]), 2)
        for person in tree["people"]:
            key = person["media"][0]["path"]
            self.assertEqual(b64decode(tree["preset"]["files"][key][1]).decode(), person["name"])

    def test_only_selected_demo_images_survive_and_credits_stay_with_them(self):
        page = genealib.export_tree(SPAIN, self.folder / "royals.html", focus="Felipe VI", scope="ancestors",
                                    generations=1, selection_only=True).read_text(encoding="utf-8")
        for key in ("sample", "britain", "spain", "romanov", "kennedy", "mythology"):
            self.assertIsNone(payload(page, key))
        self.assertNotIn('id="kennedy-tour"', page)
        tree = payload(page)
        self.assertEqual(len(tree["people"]), 3)
        media = [item for p in tree["people"] + tree["families"] for group in [p, *p["notes"]] for item in group["media"]]
        self.assertTrue(media)
        self.assertTrue(all(item["refs"] for item in media))
        expected = {item["path"] for item in media}
        self.assertEqual(set(payload(page, "portraits")), expected | {s.replace("documents/", "portraits/") for s in expected})

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_bellmere_search_examples_highlight_cards_and_explain_matches(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            get('language-options').querySelector('[lang=es]').click();
            await get('demo').onclick();
            const [surname, keyword] = get('word-examples').querySelectorAll('button');
            const names = () => Array.from(get('tree').querySelectorAll('.person[data-word-match]'),
                card => card.getAttribute('aria-label')).sort();
            const visible = surname.offsetWidth > 0 && keyword.offsetWidth > 0;
            surname.click();
            const family = names();
            keyword.click();
            const hits = names();
            const marks = selector => Array.from(get('word-list').querySelectorAll(selector), m => m.textContent);
            const facts = marks('.word-facts mark'), notes = marks('.description mark');
            const dates = get('word-list').innerText.match(/1936/g).length;
            keyword.click();
            const cleared = !names().length && !get('word-search').value && get('word-results').hidden;
            await get('tree-back').onclick();
            send({visible, family, hits, facts, notes, dates, cleared, restored:get('word-search').value});
        """)
        self.assertTrue(result["visible"] and result["cleared"])
        self.assertEqual(result["family"], ["Francis (Frank) Mercer", "Nora Bellmere", "Ruth Mercer"])
        self.assertEqual(result["hits"], ["Leo Bellmere", "Ruth Mercer"])
        self.assertEqual(result["facts"], ["militar"])
        self.assertEqual(result["notes"], ["militar"])
        self.assertEqual(result["dates"], 1)
        self.assertEqual(result["restored"], "militar")

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_mythology_overview_and_interactive_connections(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            get('language-options').querySelector('[lang=en]').click();
            await get('demo-mythology').onclick();
            const tree = get('tree'), layout = get('tree-layout');
            const card = name => tree.querySelector('.person[aria-label="' + name + '"]');
            const click = name => card(name).dispatchEvent(new MouseEvent('click', {bubbles:true}));
            const names = () => Array.from(tree.querySelectorAll('.person[data-connected]'),
                c => c.getAttribute('aria-label')).sort();
            const box = tree.querySelector('svg').getBoundingClientRect();
            const start = [count(), get('demo-controls').getAttribute('aria-expanded'),
                layout.value, get('view-mode').value, get('tree-font').value, get('tree-width').value,
                get('compact-layout').checked, get('junction-dots').checked, get('white-background').checked,
                get('kinship-colors').checked, card('Zeus').classList.contains('selected'), names(),
                box.width <= tree.clientWidth+1 && box.height <= tree.clientHeight+1];
            click('Zeus');
            const views = [];
            for (const mode of ['standard','wildwood','pedigree','aligned']) {
                if (mode === 'aligned') {
                    get('align-tips').checked = true;
                    await get('align-tips').onchange();
                } else {
                    layout.value = mode;
                    await layout.onchange();
                }
                const challenged = tree.querySelector('.link.descent.challenged[data-connected]');
                const style = challenged && getComputedStyle(challenged);
                views.push([names(), Boolean(tree.querySelector('.link.union[data-connected]')),
                    Boolean(tree.querySelector('.link.descent[data-connected]')),
                    Boolean(tree.querySelector('.joint[data-connected]')),
                    getComputedStyle(tree.querySelector('.link:not([data-connected])')).opacity < 0.5,
                    style?.stroke, style?.strokeDasharray, !get('kinship-legend').hidden]);
            }
            click('Apollo');
            await pause();
            const child = names();
            document.querySelector('dialog[open]').close();
            document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));
            const cleared = names();
            layout.value = 'standard';
            await layout.onchange();
            click('Athena');
            const single = names();
            tree.click();
            send({start,views,child,cleared,single,after:names(),links:tree.querySelectorAll('[data-connected]').length});
        """)
        self.assertEqual(result["start"], [109, "false", "standard", "basic", "Verdana, sans-serif", "85",
                                           True, True, True, False, True, [], True])
        for names, union, descent, dot, faded, stroke, dashes, legend in result["views"]:
            self.assertEqual(names, result["views"][0][0])
            self.assertTrue({"Zeus", "Cronus", "Rhea", "Hera", "Alcmene", "Mnemosyne", "Athena", "Muses"} <= set(names))
            self.assertNotIn("Hades", names)
            # The alternative link to Zeus is visible even with kinship colors off.
            self.assertIn("Aphrodite", names)
            self.assertEqual(stroke, "rgb(193, 43, 50)")
            self.assertEqual(dashes, "8px, 5px")
            self.assertTrue(legend)
            self.assertTrue(union and descent and dot and faded)
        self.assertEqual(result["child"], ["Apollo", "Leto", "Zeus"])
        self.assertEqual(result["single"], ["Athena", "Zeus"])
        self.assertEqual(result["cleared"], [])
        self.assertEqual(result["after"], [])
        self.assertEqual(result["links"], 0)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_labyrinth_descendants_with_partners(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            get('language-options').querySelector('[lang=en]').click();
            await get('demo-mythology').onclick();
            get('demo-controls').click();
            const input = get('person-search');
            input.focus();
            input.value = 'Pasiphae';
            input.dispatchEvent(new Event('input'));
            get('person-results').querySelector('[role="option"]').click();
            await pause();
            const names = () => [...get('tree').querySelectorAll('.person')].map(n => n.getAttribute('aria-label')).sort();
            document.querySelector('[data-direction="descendants"]').click();
            await pause();
            const children = names();
            get('show-partners').click();
            await pause();
            get('fit').click();
            send([children,names()]);
        """)
        self.assertEqual(result[0], ["Ariadne", "Minotaur", "Pasiphaë"])
        self.assertEqual(result[1], ["Ariadne", "Cretan Bull", "Dionysus", "Minos", "Minotaur", "Pasiphaë", "Theseus"])

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_mythology_cards_keep_aliases_and_kinship_paths_together(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            get('language-options').querySelector('[lang=en]').click();
            await get('demo-mythology').onclick();
            get('filter-branch').click();
            await pause();
            get('view-mode').value = 'detailed';
            await get('view-mode').onchange();
            const all = get('all-card-relationships');
            all.checked = true;
            await all.onchange();
            await document.fonts.ready;
            const views = [];
            for (const mode of ['standard','wildwood']) {
                get('tree-layout').value = mode;
                await get('tree-layout').onchange();
                const tree = get('tree').querySelector('.stage > svg');
                const lines = [...tree.querySelectorAll('.person .fact,.person .kinship-label')];
                const fits = line => line.getComputedTextLength() <=
                    line.closest('.person').querySelector('rect').width.baseVal.value - 12;
                views.push([lines.some(l => l.textContent === 'Also known as – Mountains'),
                    lines.some(l => l.textContent === 'Father in another account – Zeus'),
                    lines.some(l => l.textContent.includes('first cousin once removed (2 up, 3 down) via Gaia')),
                    lines.every(fits), Boolean(tree.querySelector('.card-info .gallery-link'))]);
            }
            send(views);
        """)
        for view in result:
            self.assertEqual(view, [True] * 5)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_crowded_cards_reserve_room_for_crossing_arches(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            get('language-options').querySelector('[lang=en]').click();
            await get('demo-mythology').onclick();
            const svg = () => get('tree').querySelector('.stage > svg');
            const card = (name, root=svg()) => root.querySelector('.person[aria-label="' + name + '"]');
            const width = node => Number(node.querySelector('rect').getAttribute('width'));
            const measure = name => {
                const person = card(name), w = width(person);
                const {e:x,f:y} = person.transform.baseVal.getItem(0).matrix;
                const bottom = y + person.querySelector('rect').height.baseVal.value/2;
                const ports = Array.from(svg().querySelectorAll('line.link'))
                    .filter(line => Math.abs(line.y1.baseVal.value-bottom) < 0.01)
                    .map(line => line.x1.baseVal.value-x)
                    .filter(dx => Math.abs(dx) <= w/2).sort((a,b) => a-b);
                return [w,ports];
            };
            const original = width(card('Hermes'));
            get('filter-branch').click();
            await pause();
            const views = [];
            for (const mode of ['standard','wildwood']) {
                get('tree-layout').value = mode;
                await get('tree-layout').onchange();
                views.push([measure('Zeus'),measure('Hermes')]);
            }
            const file = await makeTreeSvg(svg(),'Tree',[],new Map()).text();
            const exported = new DOMParser().parseFromString(file,'image/svg+xml');
            const saved = width(card('Hermes',exported));
            get('tree-layout').value = 'standard';
            await get('tree-layout').onchange();
            get('clear-branch').click();
            await pause();
            send({views,saved,original,restored:width(card('Hermes'))});
        """)
        for view in result["views"]:
            for width, ports in view:
                self.assertGreaterEqual(len(ports), 4)
                self.assertGreaterEqual(width, 24 * (len(ports) - 1) + 16)
                self.assertTrue(all(b-a >= 23.99 for a, b in zip(ports, ports[1:])), ports)
        self.assertEqual(result["saved"], result["views"][-1][1][0])
        self.assertGreater(result["saved"], result["original"])
        self.assertEqual(result["restored"], result["original"])

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_homepage_detects_language_and_only_remembers_explicit_choices(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8").replace("<body>", """<body><script>
            Object.defineProperty(navigator, 'languages', {value:['fr-FR','ca-ES','es-ES']});
        </script>""", 1)
        result = run_viewer(page, """
            const heading = document.querySelector('#welcome h1');
            const menu = get('language-options');
            const fonts = await document.fonts.load('550 13.12px Inter', 'Català Łódź Русский Ελληνικά Ζεύς Ἀθήνη');
            const labels = [get('language-button'), ...menu.querySelectorAll('button'),
                            ...document.querySelectorAll('.demo-trees .demo-name')];
            const saved = () => localStorage.getItem('genealib.language');
            const report = {
              fonts: fonts.map(face => face.status),
              labelStyle: labels.every(label => {
                const style = getComputedStyle(label);
                return style.fontFamily.startsWith('Inter') && style.fontWeight === '550';
              }),
              lang: document.documentElement.lang, heading: heading.textContent, title: document.title,
              visible: getComputedStyle(heading).visibility,
              checked: menu.querySelector('[aria-checked=true]').lang,
              guide: get('tree-guide').href, download: get('download-guide').href, detected: saved()
            };
            menu.querySelector('[lang=ca]').click();
            report.confirmed = saved();
            menu.querySelector('[lang=es]').click();
            report.changed = [saved(), document.documentElement.lang, heading.textContent];
            report.changedTitle = document.title;
            report.guides = {};
            for (const button of menu.querySelectorAll('button[lang]')) {
              button.click();
              report.guides[button.lang] = [get('tree-guide').href, get('download-guide').href];
            }
            send(report);
        """)
        self.assertEqual(result["fonts"], ["loaded"] * 5)
        self.assertTrue(result["labelStyle"])
        self.assertEqual(result["lang"], "ca")
        self.assertEqual(result["heading"], "El teu arbre genealògic, però mil maneres d’explorar-lo.")
        self.assertEqual(result["title"], "Genealib | Arbre genealògic")
        self.assertEqual(result["changedTitle"], "Genealib | Árbol genealógico")
        self.assertEqual(result["visible"], "visible")
        self.assertEqual(result["checked"], "ca")
        base = "https://genealib.com/docs/family-tree"
        self.assertEqual(result["guide"], f"{base}/ca/start.html")
        self.assertEqual(result["download"], f"{base}/ca/download.html")
        for language in ("en", "es", "ca", "el", "ru"):
            self.assertEqual(result["guides"][language], [
                f"{base}/{language}/start.html", f"{base}/{language}/download.html",
            ])
        self.assertIsNone(result["detected"])
        self.assertEqual(result["confirmed"], "ca")
        self.assertEqual(result["changed"], ["es", "es", "Tu árbol genealógico, pero mil formas de explorarlo."])

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_graphic_width_changes_live_geometry_and_saved_drawing(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            await get('demo').onclick();
            get('open-share').click();
            const preview = get('share-preview'), width = get('share-width');
            const layout = mode => {
              get('share-layout').value = mode;
              get('share-layout').onchange();
            };
            const choose = async (id,name) => {
              get(id).value = name;
              get(id).oninput();
              get(id+'-results').querySelector('li').click();
              await pause();
            };
            layout('generations');
            await choose('share-first','Leo Bellmere');
            await choose('share-second','Ruth');
            const report = {hidden:get('share-width-control').hidden, widths:[]};
            const geometry = root => [...root.querySelectorAll('g[transform]')].map(g => g.getAttribute('transform'));
            let file;
            downloadTree = blob => { file = blob; };
            for (const mode of ['tree','paths','branches']) {
              layout(mode);
              const spreads = [60,100,105,250,500].map(percent => {
                width.value = percent;
                width.dispatchEvent(new Event('input',{bubbles:true}));
                if (width.closest('[hidden]') || get('share-width-value').value !== percent+'%') throw Error(mode);
                const cards = [...preview.querySelectorAll('[data-card-index] rect')].map(r=>r.getBoundingClientRect());
                const lefts = cards.map(r=>r.left);
                return (Math.max(...lefts)-Math.min(...lefts))/cards[0].width;
              });
              await get('share-svg').onclick();
              const saved = new DOMParser().parseFromString(await file.text(),'image/svg+xml');
              report.widths.push([mode,spreads,JSON.stringify(geometry(saved)) === JSON.stringify(geometry(preview))]);
            }
            layout('records');
            report.empty = [preview.childElementCount,get('share-status').textContent,get('share-start').hidden,
              ...['png','svg','pdf','zoom'].map(k=>get('share-'+k).disabled)];
            get('share-start').click();
            const input = document.activeElement;
            input.value = 'Ledger entry';
            input.dispatchEvent(new Event('input'));
            report.manual = preview.textContent.includes('Ledger entry') && !get('share-svg').disabled;
            send(report);
        """)
        self.assertTrue(result["hidden"])
        for mode, spreads, matches in result["widths"]:
            self.assertTrue(all(b > a for a, b in zip(spreads, spreads[1:])), (mode, spreads))
            self.assertTrue(matches, mode)
        self.assertEqual(result["empty"][0], 0)
        self.assertIn("No images", result["empty"][1])
        self.assertEqual(result["empty"][2:], [False, True, True, True, True])
        self.assertTrue(result["manual"])

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_graphic_records_follow_people_and_omit_portraits_and_masked_data(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, r"""
            const ged = ['0 HEAD','1 GEDC','2 VERS 7.0','1 SCHMA',
              '2 TAG _GENEALIB_ROLE https://genealib.com/gedcom/role',
              '0 @A@ INDI','1 NAME Clara','1 OBJE @P@','1 OBJE @D@','1 FAMC @F@',
              '0 @B@ INDI','1 NAME Ada','1 BIRT','2 DATE 1910','2 SOUR @S@','3 OBJE @E@','1 FAMC @F@',
              '0 @C@ INDI','1 NAME Alex','1 OBJE @P@','1 FAMS @F@',
              '0 @F@ FAM','1 HUSB @C@','1 CHIL @A@','1 CHIL @B@',
              '0 @P@ OBJE','1 FILE photo.png','2 FORM image/png','2 TITL Portrait only',
              '0 @D@ OBJE','1 _GENEALIB_ROLE DOCUMENT','1 FILE doc1.png','2 FORM image/png','2 TITL Census',
              '0 @E@ OBJE','1 FILE doc2.png','2 FORM image/png','2 TITL Birth record',
              '0 @S@ SOUR','1 TITL Book','0 TRLR'].join('\n');
            const files = new DataTransfer(), canvas = document.createElement('canvas');
            files.items.add(new File([ged],'test.ged'));
            for (const name of ['photo','doc1','doc2']) {
              const blob = await new Promise(resolve=>canvas.toBlob(resolve));
              files.items.add(new File([blob],name+'.png',{type:'image/png'}));
            }
            get('files').files = files.files;
            get('files').onchange();
            for (let i=0; i<80 && !get('open-share').onclick; i++) await pause();
            const choose = async (id,name) => {
              get(id).value = name;
              get(id).oninput();
              get(id+'-results').querySelector('li').click();
              await pause();
            };
            const select = (id,value) => { get(id).value = value; get(id).onchange(); };
            get('compare-toggle').click();
            await choose('compare-first','Clara');
            await choose('compare-second','Ada');
            get('open-share').click();
            select('share-layout','records');
            const preview = get('share-preview');
            const read = () => [preview.textContent,preview.querySelectorAll('image').length];
            const both = read();
            await choose('share-first','Alex');
            const one = read();
            await choose('share-first','Clara');
            const restored = read();
            select('share-layout','paths');
            select('share-mask','1');
            select('share-layout','records');
            send({both,one,restored,hidden:read(),disabled:get('share-svg').disabled});
        """)
        self.assertEqual(result["both"][1], 2)
        self.assertIn("Census", result["both"][0])
        self.assertIn("Birth record", result["both"][0])
        self.assertNotIn("Portrait", result["both"][0])
        self.assertEqual(result["one"][1], 1)
        self.assertNotIn("Clara", result["one"][0])
        self.assertEqual(result["restored"], result["both"])
        self.assertEqual(result["hidden"], ["", 0])
        self.assertTrue(result["disabled"])

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_share_image_partners_masking_and_downloads(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            await get('demo-spain').onclick();
            const choose = async (id, name) => {
              const input = get(id);
              input.value = name;
              input.oninput();
              get(id+'-results').querySelector('li').click();
              await pause();
            };
            const select = (id, value) => {
              get(id).value = value;
              get(id).onchange();
            };
            get('compare-toggle').click();
            await choose('compare-first','Princess of Asturias');
            await choose('compare-second','Froilán');
            get('save-as').click();
            get('save-image').click();
            const preview = get('share-preview'), text = () => preview.textContent;
            const original = text();
            const card = Array.from(preview.querySelectorAll('[data-card-index]')).find(c => c.textContent.includes('Leonor'));
            card.dispatchEvent(new MouseEvent('click',{bubbles:true}));
            get('share-caption').value = 'CaptionCanary';
            get('share-caption').oninput();
            const edited = get('share-cards').open && text().includes('CaptionCanary');
            get('share-partner').click();
            const single = text();
            get('share-partner').click();
            select('share-mask','1');
            await choose('share-me','Princess of Asturias');
            const masked = text();
            let output;
            downloadTree = (file, name) => { output = {file,name}; };
            const save = async format => {
              output = null;
              await get('share-'+format).onclick();
              if (!output) throw Error(get('share-status').textContent);
              return output.file;
            };
            const xml = await (await save('svg')).text();
            const doc = new DOMParser().parseFromString(xml,'image/svg+xml');
            const pdf = await save('pdf');
            const png = await save('png');
            const bytes = new Uint8Array(await png.slice(0,54).arrayBuffer());
            select('share-layout','paths');
            const paths = text();
            select('share-layout','branches');
            const branches = text();
            select('share-layout','records');
            const row = get('share-rows').firstElementChild;
            const title = row.querySelectorAll('input')[1];
            title.value = 'Register <one>';
            title.oninput();
            const image = row.querySelector('select');
            image.value = '0';
            image.onchange();
            send({original,edited,single,masked,paths,branches,records:text(),
              recordsImages:preview.querySelectorAll('image').length,
              svg:doc.documentElement.localName,
              safe:!/Leonor|Letizia|Felipe VI|CaptionCanary|data-card-index|person-|blob:|<foreignObject/.test(xml),
              credits:xml.includes('curid='), images:doc.querySelectorAll('image').length,
              pdf:await pdf.slice(0,4).text(),png:Array.from(bytes.slice(0,4)),
              dpi:new DataView(bytes.buffer).getUint32(41)});
        """)
        self.assertIn("Letizia", result["original"])
        self.assertTrue(result["edited"])
        self.assertNotIn("Letizia", result["single"])
        self.assertIn("My dad", result["masked"])
        self.assertIn("My mom", result["masked"])
        self.assertIn("Froilán", result["masked"])
        self.assertIn("5 paths", result["paths"])
        self.assertIn("4 paths", result["branches"])
        self.assertIn("Register <one>", result["records"])
        self.assertEqual(result["recordsImages"], 1)
        self.assertEqual(result["svg"], "svg")
        self.assertTrue(result["safe"])
        self.assertTrue(result["credits"])
        self.assertGreater(result["images"], 0)
        self.assertEqual(result["pdf"], "%PDF")
        self.assertEqual(result["png"], [137, 80, 78, 71])
        self.assertEqual(result["dpi"], 13780)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_png_print_size_pixels_and_credits(self):
        page = genealib.export_tree(SPAIN, self.folder / "royals.html", focus="Felipe VI", scope="ancestors",
                                    generations=1, selection_only=True, view="basic", arms=True,
                                    portraits=True, language="es").read_text(encoding="utf-8")
        result = run_viewer(page, """
            let output;
            downloadTree = (file, name) => { output = {file, name}; };
            const save = async format => {
              get('save-as').click();
              await get('save-' + format).onclick();
              return output;
            };
            const vector = await save('svg');
            const doc = new DOMParser().parseFromString(await vector.file.text(), 'image/svg+xml');
            const {width, height} = doc.documentElement.viewBox.baseVal;
            get('plus').click();
            const {file, name} = await save('png');
            const reader = new FileReader();
            reader.onload = () => send({name, width, height, data:reader.result.split(',')[1]});
            reader.readAsDataURL(file);
        """)
        self.assertTrue(result["name"].endswith(".png"))
        width, height, chunks, pixels = self.check_png(result["data"])
        self.assertEqual((width, height), tuple(math.ceil(result[k] * 350 / 96) for k in ("width", "height")))
        self.assertIn(b"curid=3955930", b"".join(chunks[b"iTXt"]))
        self.assertGreater(len(set(pixels)), 32)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_png_preserves_pixels_across_tiles(self):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            // The blue block crosses both the horizontal and vertical tile boundaries.
            const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="96" viewBox="0 0 2400 96">' +
              '<rect x="2208" y="48" width="96" height="48" fill="blue"/></svg>';
            const png = await svgToPng(new Blob([svg], {type:'image/svg+xml'}));
            const reader = new FileReader();
            reader.onload = () => send(reader.result.split(',')[1]);
            reader.readAsDataURL(png);
        """)
        width, height, _, pixels = self.check_png(result)
        self.assertEqual((width, height), (8750, 350))
        blank = bytes(1 + 4 * width)
        stripe = bytes(1 + 4 * 8050) + b"\x00\x00\xff\xff" * 350 + bytes(4 * 350)
        for y in range(height):
            row = pixels[y * len(blank):(y + 1) * len(blank)]
            self.assertEqual(row, blank if y < 175 else stripe, f"Unexpected pixels in row {y}")

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_kennedy_tour_uses_live_controls_and_restores_the_viewer(self):
        result = run_viewer((ROOT / "index.html").read_text(encoding="utf-8"), """
            get('language-options').querySelector('[lang=en]').click();
            const controls = ['person-search','filter-direct','compare-first','tree-layout',
                'kinship-legend','tree','archive-panel','map-options','tree-save','save-pdf','save-selection','open-share'];
            const parents = controls.map(id => get(id).parentNode);
            const next = () => get('tour-next').onclick();
            const report = {sizes:[],relationships:[],files:[]};
            downloadTree = file => report.files.push(file.size && file.type.split(';')[0]);
            await get('start-tour').onclick();
            report.total = count();
            await next();
            await next();
            for (const button of get('tour-tools').querySelectorAll('[data-degree]')) {
              await button.onclick();
              report.sizes.push(count());
            }
            const steps = Object.keys(kennedyLessons.en);
            for (const [i, key] of steps.entries()) {
              if (i < 3) continue;
              await next();
              if (get('tour-title').textContent !== kennedyLessons.en[key][0]) throw Error('Missing step '+key);
              const tools = get('tour-tools');
              if (tools.scrollWidth > tools.clientWidth + 1) throw Error('Clipped tour controls on '+key);
              for (const button of tools.querySelectorAll('button')) {
                if (button.scrollWidth > button.clientWidth + 1) throw Error('Clipped button on '+key);
              }
              if (key === 'generations' && [...tools.querySelectorAll('[data-direction]')].some(b => b.clientWidth < 100))
                throw Error('Direction buttons are too narrow');
              if (key === 'compact' || key === 'wildwood') {
                if (get('tree-layout').offsetWidth < tools.clientWidth - 1 ||
                    get('tree-width-control').offsetWidth < tools.clientWidth - 1)
                  throw Error('Layout and width must have their own rows');
                for (const id of ['tree-layout','tour-jump']) {
                  const menu = get(id), parent = menu.parentElement;
                  const arrow = getComputedStyle(parent,'::after');
                  const box = menu.getBoundingClientRect();
                  const y = parent.getBoundingClientRect().top + parseFloat(arrow.top);
                  if (arrow.right !== '13px' || Math.abs(y - box.top - box.height/2) > 1 ||
                      getComputedStyle(menu).paddingRight !== '32px') throw Error('Misplaced arrow on '+id);
                }
              }
              if (['nephew','arnold','pratt','grandfather','paths'].includes(key))
                report.relationships.push(get('compare-relationships').textContent);
              if (key === 'grandfather') {
                report.routes = [];
                const scope = get('compare-scope');
                for (const name of ['John Francis Fitzgerald','James Fitzgerald']) {
                  scope.value = [...scope.options].find(option => option.text === name).value;
                  await scope.onchange();
                  report.routes.push(count());
                }
              }
              if (key === 'lineage') report.lineages = count();
              if (key === 'decades') {
                get('map-decade').value = '1950';
                get('map-decade').oninput();
                get('archive-list').querySelector('button').click();
                report.preview = get('family-viewer').open && get('archive-panel').open;
                get('family-viewer').close();
              }
              if (key === 'graphic') {
                if (!tools.contains(get('open-share'))) throw Error('Missing graphic editor');
                get('open-share').click();
                const labels = () => [...get('share-preview').querySelectorAll('text')].map(t=>t.textContent).join(' ');
                if (!get('share-panel').open || get('share-layout').value !== 'generations' ||
                    !labels().includes('Maria Shriver') || !labels().includes('Ethel Kennedy'))
                  throw Error('Wrong graphic example '+labels());
                get('share-partner').click();
                if (labels().includes('Ethel Kennedy')) throw Error('Partners not toggled');
                get('share-panel').close();
              }
              if (key === 'mapExport') report.year = get('map-period').textContent;
              if (key === 'mapExport' || key === 'save') {
                const map = key === 'mapExport';
                const trigger = get(map ? 'map-save-as' : 'save-as');
                for (const format of ['pdf','svg','png']) {
                  trigger.click();
                  const button = get((map ? 'map-' : 'save-') + format);
                  if (!get('tour-guide').contains(button) || !button.getClientRects().length)
                    throw Error('Missing export button');
                  button.click();
                  if (trigger.getAttribute('aria-expanded') !== 'false') throw Error('Menu stayed open');
                  while (trigger.disabled) await pause();
                }
              }
            }
            // Intercept the home action so the test page can report before it reloads.
            report.finishLabel = get('tour-next').textContent;
            const help = get('tour-story').querySelector('a');
            report.help = help.textContent === 'GEDCOM' && help.target === '_blank' &&
              help.href === get('welcome').querySelector('[data-gedcom-help] a').href;
            get('close-tree').onclick = () => { report.home = true; };
            await next();
            await get('tour-back').onclick();
            get('close-tree').onclick = () => { report.exitHome = true; };
            get('tour-exit').click();
            // The home navigation was intercepted. Escape returns to the open tree.
            document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));
            report.misplaced = controls.filter((id,i) => get(id).parentNode !== parents[i]);
            report.restored = get('tree-controls').contains(get('language')) &&
              get('tour-guide').hidden && !get('tree-controls').inert;
            report.menuWeight = getComputedStyle(get('language-button')).fontWeight;
            get('open-map').click();
            report.modal = get('archive-panel').matches(':modal');
            send(report);
        """)
        self.assertEqual(result["total"], 166)
        self.assertEqual(result["sizes"], [64, 88, 129, 143])
        expected = ["nephew", "former first cousin by marriage", "great-nephew by marriage",
                    "maternal second cousin twice removed", "paternal great-great-grandfather"]
        for text, relationship in zip(result["relationships"], expected):
            self.assertIn(relationship, text)
        self.assertEqual(result["routes"], [3, 9])
        self.assertIn("maternal great-great-grandfather", result["relationships"][-1])
        self.assertEqual(result["lineages"], 13)
        self.assertTrue(result["preview"])
        self.assertEqual(result["finishLabel"], "Back to home")
        self.assertTrue(result["help"])
        self.assertTrue(result["home"])
        self.assertTrue(result["exitHome"])
        self.assertIn("1950", result["year"])
        self.assertEqual(result["files"], ["application/pdf", "image/svg+xml", "image/png"] * 2)
        self.assertEqual(result["misplaced"], [])
        self.assertTrue(result["restored"])
        self.assertEqual(result["menuWeight"], "550")
        self.assertTrue(result["modal"])

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_tree_controls_collapse_on_an_offline_tree_without_resetting_the_view(self):
        page = genealib.export_tree(DEMO, self.folder / "tree.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            const toggle = get('demo-controls'), tree = get('tree');
            const visible = id => !!get(id).getClientRects().length;
            const tools = ['person-search','word-search','tree-layout','white-background','save-as','open-print'];
            const navigation = ['demo-controls','close-tree','language-button','minus','plus','fit'];
            const report = {initial:toggle.getAttribute('aria-expanded') === 'true' && tools.every(visible)};
            get('white-background').click();
            const height = tree.clientHeight, people = count();
            toggle.click();
            report.collapsed = toggle.getAttribute('aria-expanded') === 'false' && !tools.some(visible)
                && navigation.every(visible) && tree.clientHeight >= height && count() === people;
            const level = get('level').value;
            get('plus').click();
            const zoomed = get('level').value;
            report.zoom = zoomed !== level;
            toggle.click();
            report.restored = toggle.getAttribute('aria-expanded') === 'true' && tools.every(visible)
                && get('level').value === zoomed && get('white-background').checked && count() === people;
            send(report);
        """)
        self.assertTrue(all(result.values()), result)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_detailed_card_summarizes_addresses_and_keeps_searchable_biography(self):
        source = self.folder / "residences.ged"
        source.write_text("""0 HEAD
1 GEDC
2 VERS 7.0
0 @P@ INDI
1 NAME Robin /Bay/
1 NAME Robin
1 FACT The Mill
2 TYPE House
1 OCCU Baker
2 DATE 1920
2 SOUR @S@
1 OCCU Baker
2 DATE 1931
1 RESI
2 PLAC Cedar Vale
2 ADDR Orchard Street, 27
2 DATE 3 JAN 1920
1 RESI
2 PLAC Cedar Vale
2 ADDR Orchard Street, 27
2 DATE 1931
1 RESI
2 PLAC Cedar Vale
2 ADDR East Avenue, 34
2 DATE BEF 1940
1 EVEN Sold the riverside bakery to the village cooperative
2 TYPE Transfer
1 DEAT
2 DATE ABT 1970
2 PLAC Pine Hill
3 SNOTE @LLOC_CONFIRMAT@
0 @S@ SOUR
1 TITL Guild register
0 @LLOC_CONFIRMAT@ SNOTE Confirmed place
0 TRLR
""", encoding="utf-8")
        page = genealib.export_tree(source, self.folder / "summary.html").read_text()
        result = run_viewer(page, """
            const card = () => document.querySelector('#tree .person');
            const fields = () => [...card().querySelectorAll('text.fact')].map(row => row.textContent);
            async function notes() {
              const details = card().querySelector('.card-info');
              details.open = true;
              await pause();
              return details.textContent;
            }
            const rows = fields();
            const width = () => +card().querySelector('rect').getAttribute('width');
            const setting = get('card-width'), autoWidth = width();
            setting.value = '140';
            await setting.onchange();
            const narrowWidth = width(), narrowRows = fields();
            setting.value = '';
            await setting.onchange();
            const restoredWidth = width(), biography = await notes();
            const sources = card().querySelector('details.record-sources');
            const closedHeight = sources.offsetHeight;
            const collapsed = !sources.open && closedHeight > 0;
            sources.open = true;
            await pause();
            const readable = sources.offsetHeight > closedHeight && sources.querySelector('p').getClientRects().length > 0;
            const approx = card().querySelector('tspan.approximate').textContent;
            const word = get('word-search');
            word.value = 'riverside';
            word.oninput();
            const found = card().hasAttribute('data-word-match');
            const addresses = get('hide-addresses');
            addresses.checked = true;
            await addresses.onchange();
            const hidden = fields().join(' ') + await notes();
            addresses.checked = false;
            await addresses.onchange();
            send({rows,autoWidth,narrowWidth,narrowRows,restoredWidth,biography,approx,found,collapsed,readable,hidden,restored:fields()});
        """)
        self.assertGreater(result["autoWidth"], result["narrowWidth"])
        self.assertEqual(result["narrowWidth"], 140)
        self.assertGreater(len(result["narrowRows"]), len(result["rows"]))
        self.assertEqual(result["restoredWidth"], result["autoWidth"])
        self.assertEqual(" ".join(result["rows"]),
                         "House The Mill Occupation – Baker Orchard Street / East Avenue, Cedar Vale "
                         "(1920, 1931, before 1940) † ≈ 1970, Pine Hill")
        self.assertEqual(result["restored"], result["rows"])
        self.assertTrue(result["collapsed"])
        self.assertTrue(result["readable"])
        self.assertEqual(result["approx"], "≈ 1970")
        self.assertTrue(result["found"])
        for text in ("Guild register", "Baker, 1920", "Baker, 1931", "before 1940", "riverside bakery",
                     "Also known as – Robin", "Orchard Street, 27", "East Avenue, 34"):
            self.assertIn(text, result["biography"])
        self.assertNotIn("Orchard Street", result["hidden"])
        self.assertNotIn("East Avenue", result["hidden"])
        self.assertIn("Cedar Vale (1920, 1931, before 1940)", result["hidden"])
        for content in ("shown", "tree"):
            diagram = genealib.export_tree(source, self.folder / "diagram.svg", content=content).read_text()
            self.assertEqual(diagram.count("Orchard Street"), 1)
            self.assertNotIn("riverside bakery", diagram)
        appendix = genealib.export_tree(source, self.folder / "appendix.svg", appendix=True,
                                        appendix_images=False).read_text()
        self.assertIn("riverside bakery", appendix)
        self.assertIn("Guild register", appendix)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_illustrations_in_the_card_full_biography_and_appendix(self):
        # Arbitrary relative paths, with a scan shared by a note and an event.
        source = self.folder / "tree.ged"
        image = next((SPAIN.parent / "portraits").glob("*.webp")).read_bytes()
        scans = []
        for i in range(6):
            (self.folder / f"scan{i}.webp").write_bytes(image)
            scans.append(f"0 @M{i}@ OBJE\n1 FILE scan{i}.webp\n2 TITL Scan {i}\n1 _GENEALIB_ROLE DOCUMENT\n")
        source.write_text(
            "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @A@ INDI\n1 NAME Reader\n"
            "1 OBJE @M0@\n1 EDUC University\n2 DATE 1900\n2 SOUR @S@\n3 OBJE @M0@\n"
            "1 NOTE A short account.\n2 SOUR @S@\n" +
            "".join(f"3 OBJE @M{i}@\n" for i in range(1, 6)) +
            "0 @S@ SOUR\n1 TITL Register\n" + "".join(scans) + "0 TRLR\n", encoding="utf-8")
        page = genealib.export_tree(source, self.folder / "test.html", media=self.folder,
                                    language="ca", content="tree").read_text(encoding="utf-8")
        result = run_viewer(page, """
            const card = document.querySelector('#tree .card-info'), report = {};
            card.open = true;
            await pause();
            report.link = card.querySelector('.gallery-link').textContent;
            const list = selector => Array.from(document.querySelectorAll(selector+' .note-photos img'),img=>img.alt);
            report.card = list('#tree .card-info');
            report.full = list('#biographies');
            const more = card.querySelector('.more-photos');
            const visible = () => [...card.querySelectorAll('figure')].filter(f=>f.getClientRects().length).length;
            report.before = visible();
            more.click();
            report.after = visible();
            more.click();
            get('save-as').click();
            const check = get('appendix-images');
            report.hidden = check.parentElement.hidden;
            get('export-appendix').click();
            report.available = !check.parentElement.hidden && check.checked;
            async function save(mode, format = 'svg') {
              get('export-content').value = mode;
              get('export-content').onchange();
              let file;
              downloadTree = blob => { file = blob; };
              get('save-'+format).click();
              while (get('save-as').disabled) await pause();
              if (format === 'png') {
                const header = new DataView(await file.slice(0,24).arrayBuffer());
                return header.getUint32(0) === 0x89504e47 && header.getUint32(20) > 1000;
              }
              const text = await file.text();
              const doc = new DOMParser().parseFromString(text,'image/svg+xml');
              return [doc.querySelectorAll('image').length, text.includes('A short account.'),
                text.includes('Scan 5'), text.includes('blob:')];
            }
            report.illustrated = await save('tree');
            report.png = await save('tree', 'png');
            check.click();
            report.plain = await save('tree');
            report.cards = await save('profiles');
            send(report);
        """)
        self.assertEqual(result["link"], "Biografia completa")
        self.assertEqual(result["card"], result["full"])
        self.assertEqual(result["full"], [f"Scan {i}" for i in (1, 2, 3, 4, 5, 0)])
        self.assertEqual((result["before"], result["after"]), (5, 6))
        self.assertTrue(result["hidden"] and result["available"] and result["png"])
        self.assertEqual(result["illustrated"], [6, True, True, False])
        self.assertEqual(result["plain"], [0, True, False, False])
        self.assertEqual(result["cards"], [6, True, True, False])

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_save_picker_appendix_and_keyboard(self):
        page = genealib.export_tree(DEMO, self.folder / "base.html", view="detailed").read_text(encoding="utf-8")
        result = run_viewer(page, """
            const trigger = get('save-as'), options = get('save-options'), appendix = get('export-appendix');
            const key = (node, key) => node.dispatchEvent(new KeyboardEvent('keydown', {key,bubbles:true,cancelable:true}));
            const report = {initial:options.hidden && !appendix.checked};
            trigger.click();
            report.available = !!appendix.getClientRects().length;
            appendix.click();
            report.open = !options.hidden && appendix.checked;
            report.noImages = get('appendix-images').parentElement.hidden;
            key(appendix, 'Escape');
            report.closed = options.hidden && document.activeElement === trigger;
            key(trigger, 'End');
            report.last = document.activeElement.id;
            get('export-content').focus();
            report.dismissed = options.hidden;
            trigger.click();
            downloadTree = (blob, name) => { report.file = name; };
            get('save-svg').click();
            while (trigger.disabled) await pause();
            report.saved = options.hidden && trigger.getAttribute('aria-expanded') === 'false';
            get('export-content').value = 'portraits';
            get('export-content').onchange();
            trigger.click();
            report.cleared = appendix.parentElement.hidden && !appendix.checked;
            send(report);
        """)
        self.assertEqual(result.pop("last"), "save-selection")
        self.assertIn("_notes", result.pop("file"))
        self.assertTrue(all(result.values()), result)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_browser_reopens_selection_and_replays_copied_settings(self):
        page = genealib.export_tree(DEMO, self.folder / "base.html", focus="Arthur Bellmere",
                                    scope="descendants", generations=1).read_text(encoding="utf-8")
        result = run_viewer(page, """
            document.getElementById('person-2').dispatchEvent(new MouseEvent('click',{bubbles:true}));
            await pause();
            await get('expand-line').onclick();
            const after = count();
            await get('tree-back').onclick();
            const before = count();
            await get('tree-forward').onclick();
            get('copy-tree').click();
            get('code-format').value='selection';
            get('code-format').onchange();
            const cli = get('code-cli').value, python = get('code-python').value;
            get('code-panel').close();
            let file;
            downloadTree = blob => { file = blob };
            get('save-as').click();
            get('save-selection').click();
            if (!get('selection-panel').open || !get('save-options').hidden) throw Error('Missing HTML review');
            await get('selection-go').onclick();
            const html = await file.text();
            const sizes = [];
            for (const value of [2,1]) {
              get('generations').value = value;
              get('generations').oninput();
              get('generations').onchange();
              await pause();
              sizes.push(count());
            }
            send({before,after,sizes,cli,python,html:btoa(unescape(encodeURIComponent(html)))});
        """)
        self.assertEqual((result["before"], result["after"]), (3, 4))
        self.assertEqual(result["sizes"], [5, 3])
        html = b64decode(result["html"]).decode()
        self.assertNotIn('id="kennedy-tour"', html)
        self.assertEqual(run_viewer(html, "get('clear-branch').click();await pause();send(count());"), 4)
        expected = [p["id"] for p in payload(html)["people"]]
        args = shlex.split(result["cli"])
        cli = self.folder / "cli.html"
        args[args.index("-o") + 1] = str(cli)
        subprocess.run([sys.executable, "-m", *args], cwd=ROOT, check=True, capture_output=True)
        call = ast.parse(result["python"]).body[1].value
        self.assertEqual(call.func.attr, "export_tree")
        options = {arg.arg: ast.literal_eval(arg.value) for arg in call.keywords}
        api = genealib.export_tree(ROOT / ast.literal_eval(call.args[0]), self.folder / "api.html", **options)
        for output in (cli, api):
            self.assertEqual([p["id"] for p in payload(output.read_text(encoding="utf-8"))["people"]], expected)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_large_local_tree_opens_focused_with_lazy_crops(self):
        # Create a small valid 4x4 PNG for local crop testing.
        def png_chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
        raw = b"".join(b"\x00" + b"\x20\x60\x40\xff" * 4 for _ in range(4))
        png = (b"\x89PNG\r\n\x1a\n"
               + png_chunk(b"IHDR", struct.pack(">IIBBBBB", 4, 4, 8, 6, 0, 0, 0))
               + png_chunk(b"IDAT", zlib.compress(raw))
               + png_chunk(b"IEND", b""))
        (self.folder / "group.png").write_bytes(png)
        small = self.folder / "cropped.ged"
        small.write_text(
            "0 HEAD\n1 GEDC\n2 VERS 7.0\n"
            "0 @P1@ INDI\n1 NAME Ada /Crop/\n1 OBJE @O1@\n2 CROP\n3 LEFT 0\n3 TOP 0\n3 WIDTH 2\n3 HEIGHT 2\n"
            "0 @O1@ OBJE\n1 FILE group.png\n2 FORM image/png\n0 TRLR\n",
            encoding="utf-8",
        )
        svg = genealib.export_tree(small, self.folder / "cropped.svg", media=self.folder).read_text(encoding="utf-8")
        self.assertEqual(svg.count("<image"), 1)
        self.assertIn("data:image/png;base64,", svg)
        self.assertNotIn("data-crop-pending", svg)

        page = (ROOT / "index.html").read_text(encoding="utf-8")
        png_b64 = b64encode(png).decode("ascii")
        result = run_viewer(page, f"""
            const bytes = Uint8Array.from(atob('{png_b64}'), c => c.charCodeAt(0));
            const lines = ['0 HEAD','1 GEDC','2 VERS 7.0','1 _ROOT @R1@',
              '0 @O1@ OBJE','1 FILE group.png','2 FORM image/png',
              '0 @R1@ INDI','1 NAME Root /Person/','1 FAMS @F1@',
              '1 OBJE @O1@','2 CROP','3 LEFT 0','3 TOP 0','3 WIDTH 2','3 HEIGHT 2',
              '0 @R2@ INDI','1 NAME Partner /Person/','1 FAMS @F1@',
              '0 @R3@ INDI','1 NAME Child /Person/','1 FAMC @F1@',
              '0 @F1@ FAM','1 HUSB @R1@','1 WIFE @R2@','1 CHIL @R3@'];
            for (let i = 1; i <= 517; i++) {{
              lines.push('0 @X' + i + '@ INDI', '1 NAME Extra' + i + ' /Branch/');
              if (i === 500) lines.push('1 BIRT','2 PLAC CanaryTown','1 OBJE @O1@','2 _PROFILE_ONLY Y','2 CROP','3 LEFT 2','3 TOP 2','3 WIDTH 2','3 HEIGHT 2');
            }}
            lines.push('0 TRLR');
            const dt = new DataTransfer();
            dt.items.add(new File([lines.join('\\n')], 'big.ged', {{type: 'text/plain'}}));
            dt.items.add(new File([bytes], 'group.png', {{type: 'image/png'}}));
            const input = get('files');
            input.files = dt.files;
            input.onchange();
            while (get('welcome').hidden === false || get('tree-controls').inert) await pause();
            for (let i = 0; i < 40 && document.querySelector('#tree image[data-crop-pending]'); i++) await pause();
            const img = document.querySelector('#tree image');
            const initial = {{
              cards: count(),
              status: get('branch-status').textContent,
              showFullVisible: !get('clear-branch').hidden,
              backDisabled: get('tree-back').disabled,
              cropHydrated: Boolean(img && !img.hasAttribute('data-crop-pending') && /^(blob:|data:)/.test(img.getAttribute('href') || ''))
            }};
            const word = get('word-search');
            word.value = 'CanaryTown';
            word.oninput();
            const search = get('word-status').textContent;
            word.value = '';
            word.oninput();
            get('clear-branch').click();
            while (count() < 520) await pause();
            send({{initial, search, fullCount: count()}});
        """)
        self.assertEqual(result["initial"]["cards"], 3, result)
        self.assertIn("Root Person", result["initial"]["status"])
        self.assertTrue(result["initial"]["showFullVisible"])
        self.assertTrue(result["initial"]["backDisabled"])
        self.assertTrue(result["initial"]["cropHydrated"], result)
        self.assertIn("1 person", result["search"])
        self.assertIn("0 in this view", result["search"])
        self.assertEqual(result["fullCount"], 520)

    def test_miniracer_deep_recursion_raises_value_error(self):
        from genealib._runtime import _engine
        with self.assertRaises(ValueError):
            with _engine() as engine:
                engine.eval("function boom(n) { return n ? boom(n + 1) : 0; } boom(1);")

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_out_of_bounds_crop_falls_back_in_profiles_export(self):
        def png_chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
        raw = b"".join(b"\x00" + b"\x30\x50\x70\xff" * 4 for _ in range(4))
        png = (b"\x89PNG\r\n\x1a\n"
               + png_chunk(b"IHDR", struct.pack(">IIBBBBB", 4, 4, 8, 6, 0, 0, 0))
               + png_chunk(b"IDAT", zlib.compress(raw))
               + png_chunk(b"IEND", b""))
        (self.folder / "tiny.png").write_bytes(png)
        ged = self.folder / "bad_crop.ged"
        ged.write_text(
            "0 HEAD\n1 GEDC\n2 VERS 7.0\n"
            "0 @P1@ INDI\n1 NAME Ada /Bounds/\n1 NOTE Inline scan\n"
            "2 OBJE @O1@\n3 CROP\n4 LEFT 0\n4 TOP 0\n4 WIDTH 999\n4 HEIGHT 999\n"
            "0 @O1@ OBJE\n1 FILE tiny.png\n2 FORM image/png\n0 TRLR\n",
            encoding="utf-8",
        )
        svg = genealib.export_tree(ged, self.folder / "bad_crop.svg", content="profiles", media=self.folder).read_text(encoding="utf-8")
        self.assertIn("data:image/png;base64,", svg)
        self.assertNotIn("data-crop-pending", svg)

    @unittest.skipUnless(os.getenv("GENEALIB_TEST_RENDER"), "Requires Chrome or Chromium")
    def test_album_mode_pages_scopes_hover_zoom_and_dropdowns(self):
        plain = genealib.export_tree(DEMO, self.folder / "plain.html").read_text(encoding="utf-8")
        plain_report = run_viewer(plain, """
            send({albumHidden: get('open-album').hidden});
        """)
        self.assertTrue(plain_report["albumHidden"])

        page = (ROOT / "index.html").read_text(encoding="utf-8")
        result = run_viewer(page, """
            get('demo-spain').click();
            while (get('welcome').hidden === false || get('tree-controls').inert) await pause();
            const openBtn = get('open-album');
            const report = {buttonVisible: !openBtn.hidden && openBtn.getClientRects().length > 0};
            const mainFs = get('toggle-fullscreen');
            report.mainFsVisible = Boolean(mainFs && mainFs.getClientRects().length > 0);
            get('demo-controls').click();
            await pause();
            report.mainFsVisibleCollapsed = Boolean(mainFs && mainFs.getClientRects().length > 0);
            get('demo-controls').click();
            await pause();

            openBtn.click();
            await pause();
            const panel = get('album-panel');
            report.modal = panel.matches(':modal');
            report.leaves = get('album-spread').querySelectorAll(':scope > .album-leaf').length;
            const mounts = [...get('album-spread').querySelectorAll(':scope > .album-leaf .album-mount')];
            report.mountCount = mounts.length;
            report.textFree = mounts.every(m => !m.textContent.trim());
            const frames = [...get('album-spread').querySelectorAll(':scope > .album-leaf .album-frame')];
            report.noCorners = frames.every(f => getComputedStyle(f, '::after').content === 'none');
            report.noSeals = panel.querySelectorAll('.album-folio-seal').length === 0;

            const albumFs = get('album-fullscreen');
            report.albumFsVisible = Boolean(albumFs && albumFs.getClientRects().length > 0);
            albumFs.click();
            await pause(120);
            const fsBox = panel.getBoundingClientRect();
            report.albumFsPressed = albumFs.getAttribute('aria-pressed') === 'true';
            report.albumFsFullViewport = Math.abs(fsBox.width - window.innerWidth) <= 2 &&
              Math.abs(fsBox.height - window.innerHeight) <= 2;
            albumFs.click();
            await pause(120);
            report.albumFsRestored = albumFs.getAttribute('aria-pressed') === 'false';

            function checkDropdown(select) {
              const label = select.closest('label');
              const sRect = select.getBoundingClientRect();
              const lRect = label.getBoundingClientRect();
              const after = getComputedStyle(label, '::after');
              const padEnd = parseFloat(getComputedStyle(select).paddingInlineEnd);
              const insetRight = parseFloat(after.right);
              const arrowTop = parseFloat(after.top);
              const arrowCenterY = lRect.top + arrowTop;
              const selectCenterY = sRect.top + sRect.height / 2;
              return {
                padEnd,
                insetRight,
                centerDiff: Math.abs(arrowCenterY - selectCenterY)
              };
            }
            report.scopeDropdown = checkDropdown(get('album-scope'));
            report.filterDropdown = checkDropdown(get('album-filter'));

            const scope = get('album-scope');
            scope.value = 'all';
            scope.onchange();
            await pause();
            report.allSummary = get('album-summary').textContent;
            report.firstLabel = get('album-page-label').value;
            report.sliderMax = Number(get('album-page-slider').max);
            get('album-next').click();
            report.flipActiveOnArrow = Boolean(get('album-spread').querySelector('.album-flip-stage'));
            await pause();
            report.secondLabel = get('album-page-label').value;
            const slider = get('album-page-slider');
            slider.value = '2';
            slider.oninput();
            report.flipSkippedOnSlider = !get('album-spread').querySelector('.album-flip-stage');
            await pause();
            report.thirdLabel = get('album-page-label').value;
            panel.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true}));
            await pause();
            report.backLabel = get('album-page-label').value;

            const filter = get('album-filter');
            filter.value = 'documents';
            filter.onchange();
            await pause();
            report.docSummary = get('album-summary').textContent;
            report.docCount = get('album-spread').querySelectorAll(':scope > .album-leaf .album-mount[data-kind="document"]').length;

            const firstMount = get('album-spread').querySelector(':scope > .album-leaf .album-mount');
            const mBox = firstMount.getBoundingClientRect();
            firstMount.dispatchEvent(new PointerEvent('pointermove', {
              bubbles: true, pointerType: 'mouse',
              clientX: mBox.left + mBox.width / 2, clientY: mBox.top + mBox.height / 2
            }));
            const tip = get('album-tooltip');
            report.tooltipShown = !tip.hidden && tip.textContent.trim().length > 0 && panel.contains(tip);
            get('album-book').dispatchEvent(new PointerEvent('pointerleave', {bubbles: false, pointerType: 'mouse'}));
            report.tooltipHiddenAfterLeave = tip.hidden;

            firstMount.click();
            await pause();
            const photoViewer = get('photo-viewer');
            report.photoStacked = photoViewer.matches(':modal') && panel.open;
            photoViewer.close();
            await pause();
            report.albumStillOpen = panel.open && !photoViewer.open;
            const closed = new Promise(done => panel.addEventListener('close', done, {once: true}));
            panel.close();
            await closed;
            report.spreadClearedOnClose = get('album-spread').children.length === 0;

            get('tree-layout').value = 'pedigree';
            await get('tree-layout').onchange();
            await pause();
            const felipe = document.querySelector('#tree .person.selected');
            felipe.dispatchEvent(new MouseEvent('click', {bubbles: true}));
            await pause();
            const personAlbumBtn = get('family-viewer').querySelector('.album-entry-action');
            report.personDialogButton = Boolean(personAlbumBtn);
            personAlbumBtn.click();
            await pause();
            report.openedFromPerson = panel.matches(':modal') && !get('family-viewer').open;
            panel.close();
            send(report);
        """)
        self.assertTrue(result["buttonVisible"], result)
        self.assertTrue(result["mainFsVisible"], result)
        self.assertTrue(result["mainFsVisibleCollapsed"], result)
        self.assertTrue(result["modal"], result)
        self.assertEqual(result["leaves"], 2, result)
        self.assertGreaterEqual(result["mountCount"], 2, result)
        self.assertTrue(result["textFree"], result)
        self.assertTrue(result["noCorners"], result)
        self.assertTrue(result["noSeals"], result)
        self.assertTrue(result["albumFsVisible"], result)
        self.assertTrue(result["albumFsPressed"], result)
        self.assertTrue(result["albumFsFullViewport"], result)
        self.assertTrue(result["albumFsRestored"], result)
        for key in ("scopeDropdown", "filterDropdown"):
            self.assertGreaterEqual(result[key]["padEnd"], 30, result)
            self.assertAlmostEqual(result[key]["insetRight"], 13, delta=1, msg=result)
            self.assertLessEqual(result[key]["centerDiff"], 3, result)
        self.assertGreater(result["sliderMax"], 20, result)
        self.assertTrue(result["flipActiveOnArrow"], result)
        self.assertTrue(result["flipSkippedOnSlider"], result)
        self.assertNotEqual(result["firstLabel"], result["secondLabel"], result)
        self.assertNotEqual(result["secondLabel"], result["thirdLabel"], result)
        self.assertEqual(result["backLabel"], result["secondLabel"], result)
        self.assertGreaterEqual(result["docCount"], 2, result)
        self.assertTrue(result["tooltipShown"], result)
        self.assertTrue(result["tooltipHiddenAfterLeave"], result)
        self.assertTrue(result["photoStacked"], result)
        self.assertTrue(result["albumStillOpen"], result)
        self.assertTrue(result["spreadClearedOnClose"], result)
        self.assertTrue(result["personDialogButton"], result)
        self.assertTrue(result["openedFromPerson"], result)

        # Verify offline PDF Page 1 rendering in Album Mode under strict CSP.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            objs = [
                b"<< /Type /Catalog /Pages 2 0 R >>",
                b"<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>",
                b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 560] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
                b"<< /Length 48 >>\nstream\nBT /F1 24 Tf 40 480 Td (Charter Page One) Tj ET\nendstream",
                b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
                b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 560] /Contents 7 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
                b"<< /Length 48 >>\nstream\nBT /F1 24 Tf 40 480 Td (Charter Page Two) Tj ET\nendstream",
            ]
            buf = bytearray(b"%PDF-1.4\n")
            offsets = [0]
            for idx, body in enumerate(objs, 1):
                offsets.append(len(buf))
                buf.extend(f"{idx} 0 obj\n".encode("ascii"))
                buf.extend(body)
                buf.extend(b"\nendobj\n")
            xref_pos = len(buf)
            buf.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
            for off in offsets[1:]:
                buf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
            buf.extend(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii"))
            (root / "docs").mkdir()
            (root / "docs" / "charter.pdf").write_bytes(bytes(buf))
            ged = root / "tree.ged"
            ged.write_text(
                "0 HEAD\n1 GEDC\n2 VERS 7.0\n"
                "0 @P1@ INDI\n1 NAME Clara /Bell/\n1 OBJE @M1@\n"
                "0 @M1@ OBJE\n1 FILE docs/charter.pdf\n2 FORM application/pdf\n1 TITL Charter 1890\n"
                "0 TRLR\n",
                encoding="utf-8",
            )
            pdf_html = genealib.export_tree(ged, root / "album-pdf.html", media=root).read_text(encoding="utf-8")
            pdf_report = run_viewer(pdf_html, """
                const cspErrors = [];
                document.addEventListener('securitypolicyviolation', e => cspErrors.push(e.violatedDirective));
                while (get('tree-controls').inert) await pause();
                get('open-album').click();
                const deadline = Date.now() + 8000;
                let leafImg = null;
                while (Date.now() < deadline) {
                  leafImg = get('album-spread').querySelector('.album-mount img');
                  if (leafImg && leafImg.complete && leafImg.naturalWidth > 0) break;
                  await pause(60);
                }
                const grid = get('album-spread').querySelector('.album-page-grid');
                const mount = get('album-spread').querySelector('.album-mount');
                const report = {
                  cspErrors,
                  layout: grid?.dataset.layout,
                  hasImage: Boolean(leafImg && leafImg.naturalWidth > 0 && leafImg.naturalHeight > 0),
                  noSeals: get('album-panel').querySelectorAll('.album-folio-seal').length === 0,
                  textFree: !mount?.textContent.trim()
                };
                mount.click();
                const modalDeadline = Date.now() + 8000;
                let modalImg = null;
                while (Date.now() < modalDeadline) {
                  modalImg = get('photo-viewer').querySelector('img');
                  if (modalImg && modalImg.complete && modalImg.naturalWidth > 0) break;
                  await pause(60);
                }
                const nav = get('photo-viewer').querySelector('.album-pdf-nav');
                report.modalRendered = Boolean(modalImg && modalImg.naturalWidth > 0);
                report.modalPageLabel = nav?.querySelector('output')?.value || '';
                const nextBtn = nav?.querySelectorAll('button')[1];
                if (nextBtn) {
                  nextBtn.click();
                  await pause(250);
                  report.modalPageTwoLabel = nav?.querySelector('output')?.value || '';
                }
                send(report);
            """)
            self.assertEqual(pdf_report["cspErrors"], [], pdf_report)
            self.assertEqual(pdf_report["layout"], "single", pdf_report)
            self.assertTrue(pdf_report["hasImage"], pdf_report)
            self.assertTrue(pdf_report["noSeals"], pdf_report)
            self.assertTrue(pdf_report["textFree"], pdf_report)
            self.assertTrue(pdf_report["modalRendered"], pdf_report)
            self.assertIn("1", pdf_report["modalPageLabel"], pdf_report)
            self.assertIn("2", pdf_report["modalPageTwoLabel"], pdf_report)

        tour_dropdown = run_viewer(page, """
            get('start-tour').click();
            while (get('tour-guide').hidden || get('tree-controls').inert) await pause();
            const select = get('tour-jump');
            const wrapper = select.parentElement;
            const sRect = select.getBoundingClientRect();
            const wRect = wrapper.getBoundingClientRect();
            const after = getComputedStyle(wrapper, '::after');
            send({
              padEnd: parseFloat(getComputedStyle(select).paddingInlineEnd),
              insetRight: parseFloat(after.right),
              centerDiff: Math.abs((wRect.top + parseFloat(after.top)) - (sRect.top + sRect.height / 2))
            });
        """)
        self.assertGreaterEqual(tour_dropdown["padEnd"], 30, tour_dropdown)
        self.assertAlmostEqual(tour_dropdown["insetRight"], 13, delta=1, msg=tour_dropdown)
        self.assertLessEqual(tour_dropdown["centerDiff"], 3, tour_dropdown)
