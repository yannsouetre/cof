#!/usr/bin/env python3
"""Generate import/index.html (the Character.AI → COF page) from template.html.

The page shares its reading and writing code with the builder: every block marked
/* <shared:NAME> */ … /* </shared:NAME> */ in builder/index.html is copied as is in
place of /*@shared:NAME@*/ in the template. Edit those blocks in the builder only,
then run:  python tools/import-page/gen.py   (tests/builder/import_page_test.js checks
that the generated page is up to date).
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
BLOCKS = ("zip", "png", "payloads", "selfdesc", "cai-core", "ageparse")
INLINE = ("tools/shared/cofage.js",)


def shared_blocks(builder: str) -> dict:
    out = {}
    for name in BLOCKS:
        m = re.search(r"/\* <shared:%s>[^\n]*\*/\n(.*?)/\* </shared:%s> \*/" % (re.escape(name), re.escape(name)), builder, re.S)
        if not m:
            sys.exit(f"builder/index.html: shared block {name!r} not found")
        out[name] = m.group(1)
    return out


# 1.2.3.2 (owner's decision 5c): the age words of the import page ARE the builder's — « Adulte | Mineur », its lines, its recall
# sentences, its parser's messages, its build window — copied with their five translations into the page's UI dictionary
BUILDER_KEYS = (
    "Ce preset est…", "Adulte", "Mineur", "l'âge saisi décide", "Choix par défaut : vérifiez-le.",
    "Sans âge dans le fichier : ce preset est traité comme celui d'un mineur.",
    "Un texte du personnage évoque un mineur ({s}) : pas de choix « Adulte » par défaut.",
    "« {n} », preset « {p} » : déclaré « Adulte » par défaut. En construisant, vous confirmez cette déclaration.",
    "« {n} », preset « {p} » et ses images : déclarés « Adulte » par défaut. En construisant, vous confirmez cette déclaration.",
    "« {n} », preset « {p} » : déclaré « Adulte » par défaut. Ce preset contient du contenu intime : vérifiez que cette déclaration est juste, elle est sous votre responsabilité.",
    "« {n} », preset « {p} » et ses images : déclarés « Adulte » par défaut. Ce preset contient du contenu intime : vérifiez que cette déclaration est juste, elle est sous votre responsabilité.",
    "Âge refusé : un âge ne peut pas être négatif.", "Âge illisible : saisissez un nombre, par exemple 34 ou 34,5.",
    "Plus de 150 ans : vérifiez cet âge (une créature peut être très âgée).",
    "Construire le .cof ?", "Confirmer et construire", "Confirmer : adulte",
    "Rien n'a été écrit.", "« {n} », preset « {p} » : « Adulte » par défaut n'a pas été confirmé dans la fenêtre avant d'écrire — recommencez et confirmez-le.",
    "Ce choix ferait lire « Adulte » un preset « Mineur » : rien ne peut être écrit ainsi.",
    "Aucun preset écrit n'est « Adulte » : 1 souvenir, image ou conversation nu, intime ou explicite n'est pas écrit. Pour le garder, déclarez un preset « Adulte ».",
    "Aucun preset écrit n'est « Adulte » : {n} souvenirs, images ou conversations nus, intimes ou explicites ne sont pas écrits. Pour les garder, déclarez un preset « Adulte ».",
)
LANGS = ("en", "de", "es", "zh", "ja")


def builder_translations(builder: str) -> dict:
    """FR key → [en, de, es, zh, ja] for BUILDER_KEYS: from builder/i18n_src.py (T, W2, AICHECK), else from the builder page's
    own I18N blocks (Object.assign(I18N.xx, {...}) and the base I18N object); a key missing in one language stops the generation."""
    ns = {}
    exec((ROOT / "builder/i18n_src.py").read_text("utf-8").split('\nif __name__ == "__main__":')[0], ns)
    src = {}
    for d in ("T", "W2", "AICHECK"):
        src.update(ns.get(d, {}))
    chunks = {l: [] for l in LANGS}
    i = builder.index("const I18N=")
    try:
        import json as _j
        base = _j.loads(builder[i + len("const I18N="):builder.index("\n", i)].rstrip().rstrip(";"))
        for l in LANGS:
            chunks[l].append(base.get(l, {}))
    except Exception:
        pass
    for m in re.finditer(r"Object\.assign\(I18N\.(en|de|es|zh|ja),\{", builder):
        k, depth, j, q = m.end() - 1, 0, m.end() - 1, False
        while j < len(builder):
            c = builder[j]
            if q:
                if c == "\\": j += 1
                elif c == '"': q = False
            elif c == '"': q = True
            elif c == "{": depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0: break
            j += 1
        try:
            import json as _j
            chunks[m.group(1)].append(_j.loads(builder[k:j + 1]))
        except Exception:
            continue
    out = {}
    for key in BUILDER_KEYS:
        if key in src:
            out[key] = list(src[key]); continue
        vals = []
        for l in LANGS:
            v = next((c[key] for c in chunks[l] if isinstance(c, dict) and key in c), None)
            if v is None:
                sys.exit(f"builder/index.html: no {l} translation for {key!r}")
            vals.append(v)
        out[key] = vals
    return out


# G5 (1.2.4): the builder's ZIP reader (`zipRead`, for a whole .cof) is never called on this page — the import reads its sources
# with the readers of cai-core — so it is left out of the copy (dead code is code a review must still read). The block must hold it
# exactly once; nothing else on the page may name it.
UNUSED_ZIP = re.compile(r"/\* ---- ZIP reader ---- \*/\nasync function zipRead\(buf\)\{\n.*?\n  return files;\n\}\n", re.S)


def drop_unused(zip_block: str) -> str:
    found = UNUSED_ZIP.findall(zip_block)
    if len(found) != 1:
        sys.exit("builder/index.html: the shared zip block no longer holds zipRead exactly once — update UNUSED_ZIP in tools/import-page/gen.py")
    return UNUSED_ZIP.sub("", zip_block)


def render() -> str:
    builder = (ROOT / "builder/index.html").read_text("utf-8")
    tpl = (ROOT / "tools/import-page/template.html").read_text("utf-8")
    blocks = shared_blocks(builder)
    blocks["zip"] = drop_unused(blocks["zip"])
    for name, body in blocks.items():
        mark = f"/*@shared:{name}@*/"
        if tpl.count(mark) != 1:
            sys.exit(f"template.html: marker {mark} must appear once")
        tpl = tpl.replace(mark, f"/* <shared:{name}> (from builder/index.html) */\n{body}/* </shared:{name}> */")
    for rel in INLINE:                              # shared files of tools/shared (1.2.3: cofage.js, the ageless-adult helpers)
        mark = f"/*@inline:{rel}@*/"
        if tpl.count(mark) == 1:
            tpl = tpl.replace(mark, f"/* <inline:{rel}> (copied by tools/import-page/gen.py — edit the source) */\n{(ROOT / rel).read_text('utf-8')}/* </inline:{rel}> */")
    mark = "/*@i18n:builder@*/"
    if tpl.count(mark) == 1:
        import json as _j
        tpl = tpl.replace(mark, "/* <i18n:builder> (the builder's own words, copied by tools/import-page/gen.py) */Object.assign(UI," + _j.dumps(builder_translations(builder), ensure_ascii=False, separators=(",", ":")) + ");/* </i18n:builder> */")
    if "zipRead" in tpl:
        sys.exit("import page: zipRead is named although it is left out of the copy (G5) — keep it in the page, or stop calling it")
    left = re.findall(r"/\*@shared:[\w-]+@\*/", tpl)
    if left:
        sys.exit(f"template.html: unknown markers {left}")
    return tpl


def main():
    out = ROOT / "import/index.html"
    html = render()
    if "--check" in sys.argv:
        cur = out.read_text("utf-8") if out.exists() else ""
        if cur != html:
            sys.exit("import/index.html is out of date: run python tools/import-page/gen.py")
        print("import/index.html is up to date")
        return
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, "utf-8", newline="\n")
    print(f"wrote {out.relative_to(ROOT)} ({len(html.encode()):,} bytes)")


if __name__ == "__main__":
    main()
