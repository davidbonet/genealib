"""Bundle Genealib as a single offline HTML page."""

import argparse
from base64 import b64encode
from hashlib import sha256
from html import escape
from pathlib import Path
import re
from shutil import copyfile
import sys

from validate import DEMO, ROOT, read_tree
from genealib._viewer import add_encoding_argument, explicit_encoding, script_json, source_filenames, write_page

SOURCE = ROOT / "scripts"
VENDOR = SOURCE / "vendor"
BRAND = SOURCE / "brand"
PAGE_INFO = {
    "en": dict(title="Genealib | Family tree", locale="en_US",
               description="Explore your family tree in your browser. Your files stay on your device."),
    "es": dict(title="Genealib | Árbol genealógico", locale="es_ES",
               description="Explora tu árbol genealógico sin que tus archivos salgan de tu dispositivo."),
    "ca": dict(title="Genealib | Arbre genealògic", locale="ca_ES",
               description="Explora el teu arbre genealògic. Els fitxers es queden al teu dispositiu."),
    "ru": dict(title="Genealib | Семейное древо", locale="ru_RU",
               description="Изучайте семейное древо в браузере. Файлы остаются на вашем устройстве."),
    "el": dict(title="Genealib | Γενεαλογικό δέντρο", locale="el_GR",
               description="Εξερευνήστε το γενεαλογικό σας δέντρο στο πρόγραμμα περιήγησης. Τα αρχεία σας μένουν στη συσκευή σας."),
}
MODULES = (
    "language_es", "language_ca", "language_ru", "language_el", "language",
    "gedcom_ansel", "gedcom_merge", "gedcom", "gedcom_matches", "match_dialog", "tree_export", "png_export", "tree_pdf", "family_sheet", "tree_print",
    "compact", "wildwood", "pedigree", "fan", "lineage", "kinship_es_ca", "kinship_ru", "kinship_el", "tree_kinship",
    "tree_search", "tree_navigation", "branch_book", "tree_history", "tree_selection", "reproduce", "map_places", "map_atlas", "map_core", "map_export", "map", "cards",
    "share_paths", "share_drawing", "share_config", "share_image", "tree_records", "album", "viewer", "open",
)
# A replaced example must never silently become part of the distributable page.
EXAMPLE_SHA256 = "a16ed6e04c06e724e1b896633af4f5582ed85bf553ce820ad37b110a0ab673af"
EXAMPLES = ROOT / "examples"
DEMO_SHA256 = {
    "royals/britain.ged": "3abf92f6f986e660d0b55145f9df945a88205ab76f67ce05b045a383c9421881",
    "royals/spain.ged": "317ff92207166a66d5993daa5c0d31cb74c8a199286d2feb804000d61cbee8f2",
    "royals/romanov.ged": "046d8fc6a2438fd47f4cab80e0266b42e1efe85418bc87f3ff2428699cff7ecb",
    "kennedy/kennedy.ged": "2025d9c01d208d9b5e18bb29577f31898deafd6e06a810458bdd5cb566f150fa",
    "mythology/mythology.ged": "05f02a21ceaaadafe3861fc5bcddcd3bda60fac3d0d32c6564fb5a565f2490ee",
}
PORTRAITS_SHA256 = {
    "royals": "74d050aaaab079b560b2705731d73d081250a2bfaca612b199105f22eb84dec8",
    "kennedy": "cf24e0ecb80788db0bcfb206846558f77b506e453c998735166ffa0bf78b341a",
    "mythology": "dc8ec1d47ad2bca5c24d10bf6a06ddd8b08ca7327be68295839434d229704c64",
}


def demo_portraits(text):
    """Check the declared rights and source of each public demo image."""
    credits = dict(re.findall(r"^0 @C(\d+)@ SOUR\n1 TITL (.+)\n(?=0 )", text, re.M))
    names = set()
    for record in re.split(r"^0 ", text, flags=re.M):
        if not re.match(r"@[^@]+@ OBJE\n", record):
            continue
        media = re.match(r"@M(\d+)@ OBJE\n1 FILE ((?:portraits|documents)/\1\.webp)\n", record)
        if not media or re.findall(r"^1 SOUR (.+)$", record, re.M) != [f"@C{media[1]}@"]:
            raise ValueError("Expected a demo image with a matching Commons credit.")
        image_id, name = media.groups()
        kind = "document" if name.startswith("documents/") else "thumbnail"
        if not re.fullmatch(
            rf".+ / https://commons\.wikimedia\.org/\?curid={image_id} / Public domain"
            r"(?: \(CC0\) / https://creativecommons\.org/publicdomain/zero/1\.0/)?"
            rf" / (?:Cropped )?WebP {kind}", credits.get(image_id, "")
        ):
            raise ValueError(f"Expected public domain or CC0 credit for {name}.")
        names.add(name)
    # Reject additional file links and duplicate or orphaned credit records.
    if (len(names) != len(re.findall(r"^\d+ FILE ", text, re.M))
            or len(names) != len(re.findall(r"^0 @C\d+@ SOUR$", text, re.M))):
        raise ValueError("Every demo image needs exactly one file and one credit.")
    # The card preview shares the document's ID and credit. Verify both
    # against the asset checksum and never auto-discover neighboring files.
    return names | {name.replace("documents/", "portraits/") for name in names}


def public_demos():
    """Bundle only verified public images and their card previews."""
    assets = {}
    paths = {folder: set() for folder in PORTRAITS_SHA256}
    for filename, digest in DEMO_SHA256.items():
        path = EXAMPLES / filename
        text = path.read_text(encoding="utf-8")
        if sha256(text.encode()).hexdigest() != digest:
            raise ValueError(f"Unexpected data in the {path.stem} demo.")
        assets[path.stem] = script_json(text)
        paths[path.parent.name].update(demo_portraits(text))
    portraits = {}
    for folder, names in paths.items():
        checksum = sha256()
        for name in sorted(names):
            data = (EXAMPLES / folder / name).read_bytes()
            checksum.update(sha256(data).digest())
            encoded = b64encode(data).decode("ascii")
            if portraits.setdefault(name, encoded) != encoded:
                raise ValueError(f"Conflicting demo images for {name}.")
        if checksum.hexdigest() != PORTRAITS_SHA256[folder]:
            raise ValueError(f"Unexpected portrait data in {folder}. Restore the public demo images before building.")
    assets["portraits"] = script_json(portraits)
    return assets


def inter_styles():
    """Inline the manual's font files so the viewer and SVGs work offline."""
    folder = VENDOR / "inter"
    css = (folder / "inter.css").read_text(encoding="utf-8")

    def inline(match):
        data = b64encode((folder / match[1]).read_bytes()).decode("ascii")
        return f"url(data:font/woff2;base64,{data})"

    return re.sub(r"url\((inter-[a-z-]+\.woff2)\)", inline, css)


def viewer_assets(tree=None):
    sample = DEMO.read_text(encoding="utf-8")
    if sha256(sample.encode()).hexdigest() != EXAMPLE_SHA256:
        raise ValueError("Unexpected example data. Restore the fictional demo before building.")
    fonts = {
        "tree-" + family.lower(): b64encode((VENDOR / f"DejaVu{family}.ttf").read_bytes()).decode("ascii")
        for family in ("Sans", "Serif")
    }
    return {
        **public_demos(),
        "favicon": b64encode((BRAND / "favicon.png").read_bytes()).decode("ascii"),
        "page_info": script_json(PAGE_INFO),
        "inter": inter_styles(),
        "styles": (SOURCE / "viewer.css").read_text(encoding="utf-8"),
        "license": escape((ROOT / "LICENSE").read_text(encoding="utf-8"), quote=False),
        "fonts": script_json(fonts),
        "notices": script_json({name: (VENDOR / name).read_text(encoding="utf-8") for name in (
            "inter/Inter.LICENSE",
            "dejavu-fonts-ttf-2.37.3.LICENSE", "jspdf-4.2.1.LICENSE", "svg2pdf.js-2.8.1.LICENSE",
            "pdfjs-3.11.174.LICENSE", "map.LICENSE",
        )}),
        **{"map_" + layer: b64encode((VENDOR / f"map-{layer}.gz").read_bytes()).decode("ascii")
           for layer in ("shapes", "names", "towns")},
        "land": (VENDOR / "land.path").read_text(encoding="utf-8"),
        "sample": script_json(sample),
        "preload": script_json(tree),
        "vendor": "\n".join((VENDOR / name).read_text(encoding="utf-8")
                            for name in ("jspdf.umd.min.js", "svg2pdf.umd.min.js",
                                         "pdf.worker.min.js", "pdf.min.js")),
        "tour": "\n".join((SOURCE / name).read_text(encoding="utf-8") for name in ("tour_lessons.js", "tour.js")),
        "scripts": "\n".join((SOURCE / f"{name}.js").read_text(encoding="utf-8") for name in MODULES),
    }


def render_viewer(assets, *, site_path=None):
    # Link previews read the original HTML before the viewer runs. Only the
    # deployed pages have a public URL. Offline trees keep their own address.
    language = site_path or "en"
    info = PAGE_INFO[language]
    head = [f'<title>{escape(info["title"])}</title>']
    if site_path is not None:
        url = "https://genealib.com/" + (site_path + "/" if site_path else "")
        head.extend([
            f'<meta name="description" content="{escape(info["description"])}">',
            '<meta property="og:type" content="website">',
            '<meta property="og:site_name" content="Genealib">',
            f'<meta property="og:url" content="{url}">',
            *(f'<meta property="og:{key}" content="{escape(value)}">' for key, value in info.items()),
            '<meta property="og:image" content="https://genealib.com/preview.png">',
            '<meta property="og:image:type" content="image/png">',
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            '<meta property="og:image:alt" content="Genealib">',
        ])
    assets = dict(assets, page_lang=language, page_head="\n".join(head))
    template = (SOURCE / "viewer.html.in").read_text(encoding="utf-8")
    return re.sub(r"{{(\w+)}}", lambda match: assets[match[1]], template)


def build(tree=None):
    return render_viewer(viewer_assets(tree))


def build_site(directory):
    assets = viewer_assets()
    for path in ("", *PAGE_INFO):
        write_page(directory / path / "index.html", render_viewer(assets, site_path=path), public=True)
    for filename in ("favicon.ico", "preview.png"):
        copyfile(BRAND / filename, directory / filename)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    output = parser.add_mutually_exclusive_group()
    output.add_argument("--input", type=Path, nargs="+", help="Build a separate local page with one or more GEDCOM files.")
    output.add_argument("--site", type=Path, help="Build the public viewer and localized pages in this directory.")
    privacy = parser.add_mutually_exclusive_group()
    privacy.add_argument("--filtered", action="store_true", help="Embed only eligible names and links.")
    privacy.add_argument("--anonymize", action="store_true", help="Keep family links with private placeholders for living people.")
    add_encoding_argument(parser)
    args = parser.parse_args()
    if args.encoding and not args.input:
        parser.error("--encoding requires --input")
    if (args.filtered or args.anonymize) and not args.input:
        parser.error("Privacy options require --input")
    if args.site:
        build_site(args.site)
    elif args.input:
        tree = read_tree(args.input, encoding=args.encoding, filtered=args.filtered, anonymize=args.anonymize)
        tree["source"] = {"files": source_filenames(args.input, tree["privateEdition"])}
        if explicit_encoding(args.encoding):
            tree["source"]["encoding"] = args.encoding
        name = "anonymized.html" if args.anonymize else "filtered.html" if args.filtered else "index.html"
        write_page(ROOT / "local" / name, build(tree))
        print(f"Built local/{name}. This file contains personal data. Review it before sharing.")
    else:
        write_page(ROOT / "index.html", build(), public=True)
        print("Built index.html with the public demo trees.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, RuntimeError) as error:
        sys.exit(f"Build failed. {error}")
