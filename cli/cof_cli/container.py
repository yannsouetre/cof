"""ZIP container: pack / unpack / read, with the COF rules (sentinel, paths, storage)."""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import tempfile
import lzma
import zipfile
import zlib
from pathlib import Path, PurePosixPath

from . import MIMETYPE

SAFE_PATH = re.compile(r"^(?!/)(?!.*\.\.)[A-Za-z0-9._/-]+\Z")          # \Z, not $: "$" also matches before a final newline (hunt H4-04)

# High-entropy media that gains nothing from deflate → stored (ZIP_STORED)
STORED_EXT = {
    ".jpg", ".jpeg", ".webp", ".avif", ".png", ".gif",
    ".opus", ".ogg", ".mp3", ".flac", ".m4a",
    ".mp4", ".webm", ".mkv",
    ".glb", ".vrm", ".spz", ".ply", ".3mf", ".safetensors", ".onnx", ".pt", ".npz", ".zip",
}

MAX_RATIO = 100          # anti zip-bomb: uncompressed / compressed
RATIO_FLOOR = 1 << 20    # H5 (1.2.3.2): the ratio is checked above 1 MiB uncompressed, as the platform import (a few KiB of repetitive JSON reach 100:1)
MAX_UNCOMPRESSED = 4 * 1024 ** 3  # 4 GiB default ceiling
# Review of lot 2, F-6: what the per-entry floor lost — many entries of 1 MiB each, each under the floor, expanded 900:1 in all (a 351 KB
# file wrote 314 MB during `cof validate`). The archive as a whole is bounded too, from its central directory, BEFORE anything is written:
# - the TOTAL ratio: above 1 MiB uncompressed in all, the members together may not expand more than MAX_RATIO:1;
# - an absolute ceiling proportionate to the archive: EXPAND_BASE + EXPAND_PER_BYTE × the archive's size (64 MiB + 16 × its size). A
#   real character is mostly stored pictures (≈ 1:1) and JSON (≈ 5–20:1): the largest the project plans, 5,000 memories with
#   pictures, is about 50 MB compressed and well under 1:2 in all; the ceiling keeps a padded bomb (stored noise to lower the ratio)
#   to a few times what 1.2.2's per-entry 100:1 allowed on a small file, and far less on a large one.
TOTAL_FLOOR = 1 << 20
EXPAND_BASE = 64 << 20
EXPAND_PER_BYTE = 16


class ContainerError(Exception):
    pass


THUMBNAIL_PATH = "Thumbnails/thumbnail.png"   # reserved: ≤ 256 px PNG for file managers (ODF convention)


def make_thumbnail(src: Path, manifest: dict, size: int = 256) -> str | None:
    """Derive Thumbnails/thumbnail.png from manifest['thumbnail'] (an image asset). Returns the path or None."""
    rel = manifest.get("thumbnail")
    if not rel or rel == THUMBNAIL_PATH or not (src / rel).is_file():
        return None
    try:
        from PIL import Image
    except ImportError:
        return None
    try:
        im = Image.open(src / rel)
        im.thumbnail((size, size))
        if im.mode not in ("RGB", "RGBA"):
            im = im.convert("RGBA")
        out = src / THUMBNAIL_PATH
        out.parent.mkdir(parents=True, exist_ok=True)
        im.save(out, "PNG", optimize=True)
    except Exception:
        return None
    srca = next((a for a in manifest.get("assets", []) if a.get("path") == rel), {})
    manifest["assets"] = [a for a in manifest.get("assets", []) if a.get("path") != THUMBNAIL_PATH]
    manifest["assets"].append({"id": "thumbnail", "path": THUMBNAIL_PATH, "role": "derived", "method": "thumbnail",
                               "source": srca.get("id"), "mediaType": "image/png", "bytes": out.stat().st_size,
                               "sha256": sha256_file(out), "license": srca.get("license", "LicenseRef-Unknown")})
    if not manifest["assets"][-1]["source"]:
        manifest["assets"][-1].pop("source")
    manifest["thumbnail"] = THUMBNAIL_PATH
    return THUMBNAIL_PATH


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def check_path(rel: str) -> None:
    if not SAFE_PATH.match(rel):
        raise ContainerError(f"non-conformant path (ASCII, no '..', no leading '/'): {rel!r}")
    if rel in ("mimetype",):
        raise ContainerError("'mimetype' is reserved for the packer")


# H28 (1.2.4): what `cof pack` never puts in a .cof — version-control data (a character kept in git would otherwise ship its
# whole private history) and the debris operating systems leave in folders. Matched by name, at any depth; `.git` may be a
# folder or a file (a submodule or a worktree). The list is documented in docs/IMPLEMENTING.md « Versioning a character ».
IGNORED_VCS_DIRS = frozenset({".git", ".hg", ".svn"})
IGNORED_VCS_FILES = frozenset({".gitignore", ".gitattributes", ".gitmodules", ".hgignore"})
IGNORED_OS_FILES = frozenset({".DS_Store", "Thumbs.db", "desktop.ini"})
IGNORED_OS_DIRS = frozenset({"__MACOSX"})
APPLEDOUBLE = "._"      # N3 (review of lot 1): macOS AppleDouble files (« ._photo.png », a copy's resource fork on a non-Mac disk)


def ignored_kind(rel: str) -> str | None:
    """'vcs' or 'os' when the relative path `rel` (posix) is version-control data or OS debris that `cof pack` leaves out;
    None for a file that belongs to the character."""
    parts = PurePosixPath(rel).parts
    if any(p in IGNORED_VCS_DIRS for p in parts):
        return "vcs"
    if any(p in IGNORED_OS_DIRS for p in parts[:-1]):
        return "os"
    if parts and parts[-1] in IGNORED_VCS_FILES:
        return "vcs"
    if parts and (parts[-1] in IGNORED_OS_FILES or (parts[-1].startswith(APPLEDOUBLE) and len(parts[-1]) > 2)):
        return "os"
    return None


def ignored_summary(rels) -> str:
    """One line saying what was left out: '.git/ (293 files), .DS_Store (2 files)' — grouped by the top ignored name."""
    groups: dict[str, int] = {}
    for rel in rels:
        parts = PurePosixPath(rel).parts
        key = next((p + "/" for p in parts[:-1] if p in IGNORED_VCS_DIRS or p in IGNORED_OS_DIRS or p.startswith(".cof-pack-")),
                   parts[-1] if parts else rel)
        if key.startswith(APPLEDOUBLE) and not key.endswith("/"):
            key = APPLEDOUBLE + "*"                                   # AppleDouble files counted together

        groups[key] = groups.get(key, 0) + 1
    return ", ".join(f"{k} ({n} file{'s' if n > 1 else ''})" for k, n in sorted(groups.items()))


def ignored_files(src: Path) -> list[str]:
    """The relative paths under `src` that `cof pack` leaves out (version control, OS debris), sorted."""
    out = []
    for root, dirs, files in os.walk(src):
        for name in files + [d for d in dirs if (Path(root) / d).is_symlink()]:
            rel = (Path(root) / name).relative_to(src).as_posix()
            if ignored_kind(rel):
                out.append(rel)
    return sorted(out)


def iter_source_files(src: Path, skipped: list | None = None):
    """Every file of a character folder that goes into the .cof, in a deterministic order. Version-control data and OS debris
    (ignored_kind) are left out — never read, a symbolic link among them included; their paths are appended to `skipped`."""
    for root, dirs, files in os.walk(src):
        dirs.sort()
        for dname in list(dirs):
            drel = (Path(root) / dname).relative_to(src).as_posix()
            if ignored_kind(drel + "/x"):                       # a whole ignored folder: counted, never walked into for packing
                dirs.remove(dname)
                if skipped is not None:
                    dp = Path(root) / dname
                    if dp.is_symlink():
                        skipped.append(drel)
                    else:
                        skipped.extend((Path(r) / f).relative_to(src).as_posix() for r, _, fs in os.walk(dp) for f in fs)
        for name in sorted(files):
            rel0 = (Path(root) / name).relative_to(src).as_posix()
            if ignored_kind(rel0):
                if skipped is not None:
                    skipped.append(rel0)
                continue
            p = Path(root) / name
            if p.is_symlink():
                raise ContainerError(f"symbolic link forbidden: {p}")
            rel = p.relative_to(src).as_posix()
            if rel == "mimetype":
                continue
            yield rel, p


def refresh_asset_index(src: Path, manifest: dict, strict: bool = True) -> list[str]:
    """Fill bytes/sha256 for every asset entry that points to a packed path. Returns notes."""
    notes = []
    for a in manifest.get("assets", []):
        rel = a.get("path")
        if not rel:
            continue
        p = src / rel
        if not p.is_file():
            if a.get("uri"):
                notes.append(f"external asset without local copy: {rel}")
                continue
            msg = f"asset declared but missing: {rel}"
            if strict:
                raise ContainerError(msg)
            notes.append(msg)
            continue
        a["bytes"] = p.stat().st_size
        a["sha256"] = sha256_file(p)
    return notes


def output_inside(src: str | os.PathLike, dest: str | os.PathLike) -> str | None:
    """The path of `dest` relative to the folder `src` when the output file lies inside it (H4), else None."""
    try:
        return Path(os.path.realpath(dest)).relative_to(Path(os.path.realpath(src))).as_posix()
    except ValueError:
        return None


def pack(src: str | os.PathLike, dest: str | os.PathLike, *, refresh: bool = True, aligned: int = 0, skipped: list | None = None) -> Path:
    """Folder → .cof. `skipped`, when given, receives the relative paths left out (version control, OS debris: H28)."""
    src, dest = Path(src), Path(dest)
    mpath = src / "manifest.json"
    if not mpath.is_file():
        raise ContainerError("manifest.json not found at the root of the folder")
    manifest = json.loads(mpath.read_text("utf-8"))
    if refresh:
        refresh_asset_index(src, manifest)
        mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", "utf-8")

    out_inside = output_inside(src, dest)
    # written beside `dest` under a temporary name, then moved into place: a write that fails (disk full, a file that cannot
    # be read) leaves the previous archive whole (relevé of 30 Nov.: it was truncated)
    with tempfile.TemporaryDirectory(dir=dest.parent if str(dest.parent) else ".", prefix=".cof-pack-") as td:
        part = Path(td) / dest.name
        tmp_inside = output_inside(src, Path(td))                  # never pack the temporary folder either (H4)
        tmp_root = output_inside(src, Path(td).parent)             # … nor one left by an earlier pack that was killed (review of 30 Nov.)
        _write_archive(src, mpath, manifest, part, out_inside, tmp_inside, skipped, tmp_root)
        os.replace(part, dest)
    return dest


PACK_TMP_PREFIX = ".cof-pack-"


def _pack_leftover(rel: str, tmp_root: str | None) -> bool:
    """Review of 30 Nov.: a pack killed mid-way (power cut, kill -9) leaves its temporary folder `.cof-pack-*` beside the output,
    with a partial archive inside. When the output lies inside the source folder, the next pack must not put that folder in
    the .cof: it is never part of the character."""
    if tmp_root is None:
        return False
    base = () if tmp_root in ("", ".") else PurePosixPath(tmp_root).parts
    parts = PurePosixPath(rel).parts
    return len(parts) > len(base) + 1 and parts[:len(base)] == base and parts[len(base)].startswith(PACK_TMP_PREFIX)


def _write_archive(src: Path, mpath: Path, manifest: dict, dest: Path, out_inside, tmp_inside, skipped, tmp_root=None) -> None:
    with zipfile.ZipFile(dest, "w", allowZip64=True) as z:
        # 1) sentinel, stored, first
        zi = zipfile.ZipInfo("mimetype", date_time=(1980, 1, 1, 0, 0, 0))
        zi.compress_type = zipfile.ZIP_STORED
        z.writestr(zi, MIMETYPE)
        # 2) manifest second
        when = _entry_date(manifest)
        _put(z, mpath, "manifest.json", zipfile.ZIP_DEFLATED, when)
        # 3) OS thumbnail third (reserved path, stored) so file-manager thumbnailers find it at once
        tp = src / THUMBNAIL_PATH
        if tp.is_file():
            _put(z, tp, THUMBNAIL_PATH, zipfile.ZIP_STORED, when)
        # 4) everything else, deterministic order — never the archive being written (H4: `pack D -o D/x.cof` copied the
        # growing archive into itself until the disk was full)
        for rel, p in iter_source_files(src, skipped):
            if rel in ("manifest.json", THUMBNAIL_PATH):
                continue
            if out_inside is not None and rel == out_inside:
                continue
            if tmp_inside is not None and (rel == tmp_inside or rel.startswith(tmp_inside + "/")):
                continue
            if _pack_leftover(rel, tmp_root):                       # said in the « left out » line, as OS debris is
                if skipped is not None:
                    skipped.append(rel)
                continue
            check_path(rel)
            ct = zipfile.ZIP_STORED if p.suffix.lower() in STORED_EXT else zipfile.ZIP_DEFLATED
            _put(z, p, rel, ct, when)


def previous_manifest(previous: str | os.PathLike) -> dict | None:
    """H29: the manifest of the archive at `previous` (the last pack of this folder), or None when there is none to read."""
    try:
        return read_manifest(previous) if Path(previous).is_file() else None
    except (OSError, zipfile.BadZipFile, ContainerError, ValueError):
        return None


def same_files_as(src: str | os.PathLike, previous: str | os.PathLike) -> bool:
    """H29: True when the archive `previous` (the last pack of this folder) holds exactly the files `pack(src, previous)` would
    write, manifest aside — same names, same sizes, same CRC-32 (read from its central directory, nothing decompressed)."""
    import zlib
    src, previous = Path(src), Path(previous)
    if not previous.is_file():
        return False
    try:
        with zipfile.ZipFile(previous) as z:
            have = {i.filename: (i.file_size, i.CRC) for i in z.infolist() if i.filename not in ("mimetype", "manifest.json")}
        out_inside = output_inside(src, previous)
        want = {}
        tp = src / THUMBNAIL_PATH
        files = ([(THUMBNAIL_PATH, tp)] if tp.is_file() else []) + [(r, p) for r, p in iter_source_files(src)
                                                                     if r not in ("manifest.json", THUMBNAIL_PATH) and r != out_inside]
        if {r for r, _ in files} != set(have):
            return False
        for r, p in files:
            size, crc = have[r]
            if p.stat().st_size != size:
                return False
            c = 0
            with open(p, "rb") as f:
                for chunk in iter(lambda: f.read(1 << 20), b""):
                    c = zlib.crc32(chunk, c)
            if c != crc:
                return False
        return True
    except (OSError, zipfile.BadZipFile, ContainerError, ValueError):
        return False


def _entry_date(manifest: dict) -> tuple:
    """H29: the one date every entry of the archive carries — the manifest's provenance.modified (ZIP keeps even seconds), else
    1980-01-01 — so that the archive's bytes depend on its content only, not on the files' times on disk."""
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})", str(((manifest.get("provenance") or {}) if isinstance(manifest.get("provenance"), dict) else {}).get("modified") or ""))
    if m:
        y, mo, d, h, mi, se = (int(x) for x in m.groups())
        if 1980 <= y <= 2107 and 1 <= mo <= 12 and 1 <= d <= 31 and h < 24 and mi < 60 and se < 62:
            return (y, mo, d, h, mi, min(se, 59) // 2 * 2)
    return (1980, 1, 1, 0, 0, 0)


def _put(z: zipfile.ZipFile, path: Path, arcname: str, compress_type: int, when: tuple) -> None:
    """One entry with fixed metadata (H29): the given date, Unix attributes rw-r--r--, streamed (assets may be large)."""
    zi = zipfile.ZipInfo(arcname, date_time=when)
    zi.compress_type = compress_type
    zi.create_system = 3
    zi.external_attr = 0o100644 << 16
    size = path.stat().st_size
    zi.file_size = size                                    # declared: zipfile then switches to ZIP64 in time (its 5 % margin)
    with open(path, "rb") as src, z.open(zi, "w", force_zip64=size * 1.05 > zipfile.ZIP64_LIMIT) as dst:
        shutil.copyfileobj(src, dst, 1 << 20)


def read_manifest(cof: str | os.PathLike) -> dict:
    with zipfile.ZipFile(cof) as z:
        guard_archive(z, cof)                              # H1: duplicates, encrypted entries and unknown methods too (`cof info`)
        names = z.namelist()
        if not names or names[0] != "mimetype":
            raise ContainerError("the first entry must be 'mimetype'")
        info = z.getinfo("mimetype")
        if info.compress_type != zipfile.ZIP_STORED:
            raise ContainerError("'mimetype' must be stored uncompressed")
        try:
            mt = z.read("mimetype")
        except MEMBER_ERRORS as e:
            raise damaged("mimetype", e) from None
        if mt.decode("ascii", "replace").strip() != MIMETYPE:
            raise ContainerError("unexpected 'mimetype' content")
        if "manifest.json" not in names:
            raise ContainerError("manifest.json missing")
        if names.count("manifest.json") > 1:           # H15: zipfile reads the last one, other readers the first — never guess which
            raise ContainerError("duplicate entry: manifest.json — the archive is not opened")
        def _nc(name):
            raise ContainerError(f"manifest.json: {name} is not valid JSON (RFC 8259) — write a number")
        try:
            raw = z.read("manifest.json")
        except MEMBER_ERRORS as e:
            raise damaged("manifest.json", e) from None
        try:
            m = json.loads(raw.decode("utf-8"), parse_constant=_nc)
        except ValueError as e:
            raise ContainerError(f"manifest.json unreadable: {e}") from e
        if not isinstance(m, dict):
            raise ContainerError(f"manifest.json must hold a JSON object (found {type(m).__name__})")
        return m


def safe_rel(rel) -> str:
    """A relative path read from a manifest, about to touch the filesystem: the container grammar (SPEC § 1 — no leading
    '/', no '..'), whatever the archive or folder it came from said."""
    if not isinstance(rel, str) or not SAFE_PATH.match(rel):
        raise ContainerError(f"non-conformant path in manifest: {rel!r}")
    return rel


def inside_file(src: Path, rel) -> Path | None:
    """src/rel when it is a regular file reached inside `src` without any symbolic link on the way (a folder given to
    `cof export` may hold links to files outside it: they are never read, as `cof pack` refuses them — review 13 Nov.,
    CB-06); None otherwise (unsafe path, missing, a link, not a file)."""
    try:
        rel = safe_rel(rel)
    except ContainerError:
        return None
    p = Path(src)
    for part in PurePosixPath(rel).parts:
        p = p / part
        if p.is_symlink():
            return None
    return p if p.is_file() else None


def copy_rel(src: Path, rel: str, dst: Path, newrel: str | None = None) -> Path:
    """Copies src/rel to dst/newrel (default: same path), both paths checked by safe_rel; a symbolic link is refused."""
    safe_rel(rel); newrel = safe_rel(newrel or rel)
    if inside_file(src, rel) is None:
        raise ContainerError(f"not a regular file inside the folder (symbolic link or missing): {rel}")
    (dst / newrel).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(src / rel, dst / newrel)
    return dst / newrel


def expansion_errors(infos, archive_bytes: int) -> list[str]:
    """The anti zip-bomb rules read from the central directory alone (nothing is decompressed): the per-entry ratio above
    RATIO_FLOOR, the total ratio above TOTAL_FLOOR, the ceiling proportionate to the archive's size, and MAX_UNCOMPRESSED.
    One function for `inspect` (cof validate) and for every command that unpacks or reads members (`unpack`, `read_manifest`,
    `cof diff`): the same rules everywhere (review of lot 2, F-6)."""
    errors = []
    total_u = total_c = 0
    for i in infos:
        if i.file_size > RATIO_FLOOR and i.file_size / max(i.compress_size, 1) > MAX_RATIO:
            errors.append(f"suspicious compression ratio (> {MAX_RATIO}:1 on {i.file_size:,} bytes): {i.filename}")
        total_u += i.file_size
        total_c += i.compress_size
    if not errors and total_u > TOTAL_FLOOR and total_u / max(total_c, 1) > MAX_RATIO:     # one ratio line: the entry's, when there is one
        errors.append(f"suspicious compression ratio in all (> {MAX_RATIO}:1: {total_u:,} bytes from {total_c:,} compressed)")
    ceiling = EXPAND_BASE + EXPAND_PER_BYTE * max(int(archive_bytes or 0), 0)
    if total_u > MAX_UNCOMPRESSED:
        errors.append("uncompressed size > 4 GiB")
    elif total_u > ceiling:
        errors.append(f"uncompressed size {total_u:,} bytes is more than this archive of {archive_bytes:,} bytes may expand to "
                      f"({ceiling:,} bytes: 64 MiB + {EXPAND_PER_BYTE} × its size)")
    return errors


def _archive_bytes(cof) -> int:
    try:
        return os.path.getsize(cof)
    except (OSError, TypeError):
        return 0


# H1: the compression methods zipfile reads (stored, deflate, bzip2, LZMA); SPEC § 1 names stored and deflate
READABLE_METHODS = (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED, zipfile.ZIP_BZIP2, zipfile.ZIP_LZMA)
# H1: what reading a damaged member raises (a bad CRC is a BadZipFile; zlib, LZMA and a cut stream have their own errors)
MEMBER_ERRORS = (zipfile.BadZipFile, zlib.error, lzma.LZMAError, EOFError, NotImplementedError, RuntimeError)


def damaged(name: str, e: BaseException) -> ContainerError:
    """H1: one sentence for a member that cannot be read, instead of a traceback."""
    return ContainerError(f"entry unreadable ({type(e).__name__}): {name} — the archive is damaged")


def guard_archive(z: zipfile.ZipFile, cof, members: bool = True) -> None:
    """Raises ContainerError when the archive breaks the anti zip-bomb rules (expansion_errors) or, with `members`, the member rules
    that `inspect` makes errors and that unpacking would hide (a duplicate name, a symbolic link, an encrypted entry); called before any
    member is decompressed — the one check of every command that unpacks (validate, export, merge, tokens, select, extract, diff…)."""
    infos = z.infolist()
    errs = expansion_errors(infos, _archive_bytes(cof))
    if members:
        seen: set[str] = set()
        for i in infos:
            if i.filename in seen:
                errs.append(f"duplicate entry: {i.filename}")
            seen.add(i.filename)
            if ((i.external_attr >> 16) & 0o170000) == 0o120000:
                errs.append(f"symbolic link entry forbidden: {i.filename}")
            if i.flag_bits & 0x1:
                errs.append(f"encrypted entry forbidden: {i.filename}")
            if i.compress_type not in READABLE_METHODS:       # H1: zipfile would raise NotImplementedError half-way
                errs.append(f"unsupported compression method {i.compress_type}: {i.filename}")
    if errs:
        raise ContainerError(errs[0] + " — the archive is not opened")


def inspect(cof: str | os.PathLike) -> dict:
    """Structural checks on the archive itself (no schema): returns {'errors': [...], 'warnings': [...], 'entries': n}."""
    errors, warnings = [], []
    with zipfile.ZipFile(cof) as z:
        infos = z.infolist()
        names = [i.filename for i in infos]
        if not names or names[0] != "mimetype":
            errors.append("first entry ≠ 'mimetype'")
        elif infos[0].compress_type != zipfile.ZIP_STORED:
            errors.append("'mimetype' compressed")
        else:
            try:
                raw = z.read("mimetype")
            except MEMBER_ERRORS as e:
                raw = None
                errors.append(str(damaged("mimetype", e)))
            if raw is None:
                pass
            elif raw.decode("ascii", "replace").strip() != MIMETYPE:
                errors.append("unexpected 'mimetype' content")
            elif raw != MIMETYPE.encode("ascii") or infos[0].extra or infos[0].header_offset != 0:
                warnings.append("'mimetype' entry not byte-exact (extra field, offset or whitespace) — the media type is no longer at byte 38 for file-type sniffers (SPEC § 1)")
        if len(names) > 1 and names[1] != "manifest.json":
            warnings.append("manifest.json is not the second entry (slower partial reads)")
        total_u = total_c = 0
        seen: set[str] = set()
        for i in infos:
            n = i.filename
            if n in seen:                                   # a second entry of the same name: readers disagree on which one wins
                errors.append(f"duplicate entry: {n}")
            seen.add(n)
            if n != "mimetype" and not SAFE_PATH.match(n):
                errors.append(f"non-conformant path: {n}")
            if n.endswith("/"):
                warnings.append(f"unnecessary directory entry: {n}")
            if ((i.external_attr >> 16) & 0o170000) == 0o120000:      # S_IFLNK: unzip would create a link (SPEC § 1: no symbolic links)
                errors.append(f"symbolic link entry forbidden: {n}")
            if i.flag_bits & 0x1:
                errors.append(f"encrypted entry forbidden: {n}")
            if i.compress_type not in READABLE_METHODS:
                errors.append(f"unsupported compression method {i.compress_type}: {n}")
            total_u += i.file_size
            total_c += i.compress_size
            ext = Path(n).suffix.lower()
            if ext in STORED_EXT and i.compress_type != zipfile.ZIP_STORED:
                warnings.append(f"high-entropy binary compressed (should be stored): {n}")
        errors += expansion_errors(infos, _archive_bytes(cof))
    return {"errors": errors, "warnings": warnings, "entries": len(names), "uncompressed": total_u, "compressed": total_c}


def unpack(cof: str | os.PathLike, dest: str | os.PathLike) -> Path:
    dest = Path(dest)
    dest.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(cof) as z:
        guard_archive(z, cof)                               # F-6 (review of lot 2): the bomb rules before the first byte is written
        for info in z.infolist():
            n = info.filename
            if n == "mimetype" or n.endswith("/"):           # directory entries (zip -r) carry nothing
                continue
            if not SAFE_PATH.match(n):
                raise ContainerError(f"non-conformant path: {n}")
            target = (dest / n).resolve()
            if not str(target).startswith(str(dest.resolve())):
                raise ContainerError(f"zip-slip detected: {n}")
            target.parent.mkdir(parents=True, exist_ok=True)
            try:
                with z.open(info) as s, open(target, "wb") as d:
                    left = info.file_size                   # never more than the central directory declared (the guard's sizes)
                    while True:
                        chunk = s.read(min(1 << 20, left + 1))
                        if not chunk:
                            break
                        left -= len(chunk)
                        if left < 0:
                            raise ContainerError(f"entry larger than declared: {n}")
                        d.write(chunk)
            except MEMBER_ERRORS as e:
                raise damaged(n, e) from None
    return dest


def verify_hashes(cof: str | os.PathLike, manifest: dict) -> list[str]:
    """Return list of error strings for assets whose sha256/bytes do not match the archive."""
    errs = []
    with zipfile.ZipFile(cof) as z:
        names = set(z.namelist())
        for a in manifest.get("assets", []):
            rel = a.get("path")
            if not rel:
                continue
            if rel not in names:
                if not a.get("uri"):
                    errs.append(f"declared asset missing from archive: {rel}")
                continue
            h, n = hashlib.sha256(), 0
            try:
                with z.open(rel) as s:                      # streamed: a declared asset is never held whole in memory
                    for chunk in iter(lambda: s.read(1 << 20), b""):
                        h.update(chunk); n += len(chunk)
            except MEMBER_ERRORS as e:                      # H1: a damaged asset is an error line, not a traceback
                errs.append(str(damaged(rel, e)))
                continue
            if a.get("bytes") is not None and a["bytes"] != n:
                errs.append(f"size mismatch: {rel} ({a['bytes']} declared, {n} actual)")
            if a.get("sha256") and a["sha256"] != h.hexdigest():
                errs.append(f"sha256 mismatch: {rel}")
    return errs
