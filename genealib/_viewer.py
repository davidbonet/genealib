"""Shared GEDCOM reader and standalone viewer helpers."""

from codecs import BOM_UTF8, BOM_UTF16_BE, BOM_UTF16_LE
from filecmp import cmp
from functools import lru_cache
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
const {decodeAnsel} = require('./gedcom_ansel.js');
try {
  const files = JSON.parse(require('node:fs').readFileSync(0, 'utf8'))
    .map((file, index) => {
      if (typeof file === 'string') return file;
      try { return decodeAnsel(file.ansel); }
      catch (error) { error.fileIndex = index; throw error; }
    });
  const tree = readGedcom(files, {filtered:process.argv.includes('filtered'),
    anonymize:process.argv.includes('anonymize'), strict:process.argv.includes('strict')});
  process.stdout.write(JSON.stringify(process.argv.includes('counts')
    ? {people:tree.people.length, families:tree.families.length} : tree));
} catch (error) {
  const prefix = error.fileIndex === undefined ? '' : 'File ' + (error.fileIndex + 1) + ' – ';
  console.error(prefix + error.message);
  process.exitCode = 1;
}
"""


ENCODINGS = ("auto", "utf-8", "ansel", "windows-1252")


def explicit_encoding(encoding):
    if not encoding:
        return None
    values = [encoding] if isinstance(encoding, str) else list(encoding)
    return encoding if any(value != "auto" for value in values) else None


def add_encoding_argument(parser):
    parser.add_argument("--encoding", action="append", choices=ENCODINGS,
                        help="Confirm a GEDCOM encoding. For multiple files repeat in order, using auto for the others.")


def _read_source(data, encoding, decode_ansel):
    if encoding == "auto":
        if data.startswith((BOM_UTF16_LE, BOM_UTF16_BE)):
            return data.decode("utf-16")
        if not data.isascii() and not data.startswith(BOM_UTF8):
            # Some Windows exports claim ANSEL. Even valid UTF-8 can conflict with the label.
            start = data.lstrip()
            end = re.search(rb"[\r\n][ \t]*0[ \t]", start)
            header = start[:end.start()] if end else start
            label = re.search(rb"[\r\n][ \t]*1[ \t]+CHAR[ \t]+(\S+)", header, re.I)
            if label and label[1].upper() == b"ANSEL":
                raise ValueError('This file says ANSEL. Confirm with --encoding ansel (Python encoding="ansel") '
                                 'or specify windows-1252 or utf-8 if mislabeled.')
        encoding = "utf-8"
    if encoding == "ansel":
        return decode_ansel(data.decode("latin-1"))
    return data.decode("utf-8-sig" if encoding == "utf-8" else "cp1252")


def read_sources(paths, encoding, decode_ansel):
    """Read each input once, including pipes. Keep the file number in errors without quoting records."""
    if encoding is None:
        encoding = ["auto"] * len(paths)
    elif isinstance(encoding, str):
        encoding = [encoding]
    if (not isinstance(encoding, (list, tuple)) or len(encoding) != len(paths)
            or any(item not in ENCODINGS for item in encoding)):
        raise ValueError("Choose one encoding per file in order: auto, utf-8, ansel or windows-1252.")
    inputs = []
    for index, (path, choice) in enumerate(zip(paths, encoding), 1):
        data = Path(path).read_bytes()
        try:
            text = _read_source(data, choice, decode_ansel)
        except UnicodeDecodeError:
            raise ValueError(f"File {index} – Unable to open this file. Try a UTF-8 GEDCOM export.") from None
        except ValueError as error:
            raise ValueError(f"File {index} – {error}") from None
        inputs.append(text.replace("\r\n", "\n").replace("\r", "\n") if isinstance(text, str) else text)
    return inputs


def read_tree(path, *, filtered=False, anonymize=False, strict=False, encoding=None, counts_only=False):
    command = ["node", "-e", READER]
    if anonymize:
        command.append("anonymize")
    if strict:
        command.append("strict")
    if filtered:
        command.append("filtered")
    if counts_only:
        command.append("counts")
    paths = [path] if isinstance(path, (str, Path)) else list(path)
    data = json.dumps(read_sources(paths, encoding, lambda text: {"ansel": text}), ensure_ascii=False)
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


@lru_cache(maxsize=1)
def _viewer_template(path_str, mtime_ns, size):
    page = Path(path_str).read_text(encoding="utf-8")
    examples = {json.loads(data): key for key, data in re.findall(
        r'<script id="(sample|spain|britain|romanov|kennedy|mythology)" type="application/json">(.*?)</script>', page)}
    max_len = max((len(text) for text in examples), default=0)
    start = '<script id="preload" type="application/json">'
    empty = start + 'null</script>'
    if page.count(empty) == 1:
        head, tail = page.split(empty, 1)
        prefix, suffix = head + start, '</script>' + tail
    else:
        prefix = suffix = None
    return page, examples, max_len, prefix, suffix


def _load_viewer_template():
    path = BASE / "index.html"
    stat = path.stat()
    return _viewer_template(str(path), stat.st_mtime_ns, stat.st_size)


def standalone_page_json(tree_json):
    _, _, _, prefix, suffix = _load_viewer_template()
    if prefix is None:
        raise ValueError("Expected a public Genealib viewer with an empty preload.")
    return prefix + tree_json + suffix


def standalone_page(tree):
    if not tree.get("selectionOnly"):
        return standalone_page_json(script_json(tree))
    page = _load_viewer_template()[0]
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


def _source_options(paths, inputs, matches, *, private=True, media=False, encoding=None):
    # Never resolve paths from personal GEDCOMs against the demo collection.
    _, examples, max_len, _, _ = _load_viewer_template()
    demo = not media and all(len(text) <= max_len and text in examples for text in inputs)
    if demo:
        special = {"sample": "examples/demo.ged", "kennedy": "examples/kennedy/kennedy.ged",
                   "mythology": "examples/mythology/mythology.ged"}
        files = [special.get(key, f"examples/royals/{key}.ged") for key in map(examples.get, inputs)]
    else:
        files = source_filenames(paths, private)
    source = dict(files=files, demo=demo, matches=matches, media="." if media else None)
    if not demo and explicit_encoding(encoding):
        source["encoding"] = encoding
    return source
