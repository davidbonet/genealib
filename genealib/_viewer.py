"""Shared GEDCOM reader and standalone viewer helpers."""

from codecs import BOM_UTF16_BE, BOM_UTF16_LE
from filecmp import cmp
import json
from pathlib import Path
import re
import subprocess
from tempfile import NamedTemporaryFile

# The installed wheel carries the same public viewer and parser as the checkout.
BASE = Path(__file__).resolve().parent / "_bundle"
if not BASE.is_dir():
    BASE = Path(__file__).resolve().parents[1]

READER = """
const {readGedcom} = require('./gedcom.js');
const decodeAnsel = require('./gedcom_ansel.js');
try {
  const files = JSON.parse(require('node:fs').readFileSync(0, 'utf8'))
    .map(file => file.ansel ? decodeAnsel(file.ansel) : file);
  const tree = readGedcom(files, {filtered:process.argv.includes('filtered'),
    anonymize:process.argv.includes('anonymize'), strict:process.argv.includes('strict')});
  process.stdout.write(JSON.stringify(tree));
} catch (error) {
  const prefix = error.fileIndex === undefined ? '' : 'File ' + (error.fileIndex + 1) + ' – ';
  console.error(prefix + error.message);
  process.exitCode = 1;
}
"""


def read_source(path, decode_ansel):
    """Read UTF-8 or UTF-16 text. ``decode_ansel`` gets any other file, one character per byte."""
    path = Path(path)
    try:
        return path.read_text(encoding="utf-8-sig")
    except UnicodeDecodeError:
        data = path.read_bytes()
    if data.startswith((BOM_UTF16_LE, BOM_UTF16_BE)):
        return data.decode("utf-16")
    return decode_ansel(data.decode("latin-1"))


def read_tree(path, *, filtered=False, anonymize=False, strict=False):
    command = ["node", "-e", READER]
    if anonymize:
        command.append("anonymize")
    if strict:
        command.append("strict")
    if filtered:
        command.append("filtered")
    paths = [path] if isinstance(path, (str, Path)) else path
    data = json.dumps([read_source(item, lambda text: {"ansel": text}) for item in paths], ensure_ascii=False)
    try:
        result = subprocess.run(command, cwd=BASE / "scripts", input=data.encode("utf-8"), capture_output=True)
    except FileNotFoundError as error:
        raise RuntimeError("Install Node.js 18 or later to validate or view GEDCOM files.") from error
    if result.returncode:
        raise ValueError(result.stderr.decode("utf-8").strip())
    return json.loads(result.stdout)


def script_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")


def write_page(path, page, *, public=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = NamedTemporaryFile(dir=path.parent, delete=False)
    try:
        with temp:
            temp.write(page.encode("utf-8"))
        if public:
            Path(temp.name).chmod(0o644)
        Path(temp.name).replace(path)
    finally:
        Path(temp.name).unlink(missing_ok=True)


def standalone_page(tree):
    page = (BASE / "index.html").read_text(encoding="utf-8")
    if tree.get("selectionOnly"):
        # A public demo can itself be the source. Omit the bundled originals
        # and retain only the verified images referenced by this selection.
        paths = set()
        if tree["preset"].get("demo"):
            for record in tree["people"] + tree["families"]:
                for group in [record, *record["notes"]]:
                    for item in group["media"]:
                        paths.add(item["path"])
                        paths.add(item["path"].replace("documents/", "portraits/"))

        def reduce_asset(match):
            start, key, data = match.groups()
            if key != "portraits":
                return start + "null"
            images = json.loads(data) if paths else {}
            return start + script_json({name: images[name] for name in sorted(paths) if name in images})

        page = re.sub(r'(<script id="(sample|spain|britain|romanov|kennedy|mythology|portraits)" type="application/json">)([^<]*)',
                      reduce_asset, page)
        page = re.sub(r'<script id="kennedy-tour">.*?</script>', '', page, flags=re.DOTALL)
    start = '<script id="preload" type="application/json">'
    empty = start + 'null</script>'
    if page.count(empty) != 1:
        raise ValueError("Expected a public Genealib viewer with an empty preload.")
    return page.replace(empty, start + script_json(tree) + '</script>')


def check_output(output, paths):
    public = BASE / "index.html"
    if output.resolve() == public or any(output.resolve() == file.resolve() for file in paths):
        raise ValueError("Choose a separate output file for the tree.")
    if output.is_file():
        if any(output.samefile(file) for file in paths):
            raise ValueError("Choose an output separate from the input files.")
        if output.name == "index.html" and cmp(output, public, shallow=False):
            raise ValueError("Choose another output to keep the public viewer free of personal data.")


def source_filenames(paths, private):
    """Keep absolute paths out of every page, and filenames out of privacy editions."""
    if private:
        return [path.name for path in paths]
    return ["family.ged"] if len(paths) == 1 else [f"family-{i+1}.ged" for i in range(len(paths))]


def _source_options(paths, inputs, matches, *, private=True, media=False):
    # Never resolve paths from personal GEDCOMs against the demo collection.
    page = (BASE / "index.html").read_text(encoding="utf-8")
    examples = {json.loads(data): key for key, data in re.findall(
        r'<script id="(sample|spain|britain|romanov|kennedy|mythology)" type="application/json">(.*?)</script>', page)}
    demo = not media and all(text in examples for text in inputs)
    if demo:
        special = {"sample": "examples/demo.ged", "kennedy": "examples/kennedy/kennedy.ged",
                   "mythology": "examples/mythology/mythology.ged"}
        files = [special.get(key, f"examples/royals/{key}.ged") for key in map(examples.get, inputs)]
    else:
        files = source_filenames(paths, private)
    return dict(files=files, demo=demo, matches=matches, media="." if media else None)
