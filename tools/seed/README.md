# Seed pipeline — the characters of the COF gallery

> French version: [README.fr.md](README.fr.md).

This script makes the gallery's example characters. For each JSON sheet, it generates the reference images with the Gemini API, assembles the COF folder, then runs `cof pack` and `cof validate`. It then writes a `REVIEW.md` file for a human to tick.

It runs **on your PC**. It publishes, sends and shares **nothing**.

## Rules of the seed gallery (checked by the script)

- **Fictional and original** characters only: no real person, no franchise, no « in the style of » a living artist.
- **Adults** (18 or older) or **non-humans** only. No intimate content: `tags.content` is `["none"]`.
- A sheet that breaks one of these rules is refused before any call to the API.

## Installation (once)

```powershell
# Python 3.10+ (or: winget install astral-sh.uv, then uv venv && .venv\Scripts\activate)
pip install -U google-genai pillow
pip install -e ..\..\cli              # cof-cli, from a clone of the repository
# without a clone: pip install "git+https://github.com/yannsouetre/cof#subdirectory=cli"
```

## The API key

In an environment variable, **never** in a file, a sheet or a conversation:

```powershell
setx GEMINI_API_KEY "your-key"        # then open a NEW terminal
```

The name of the image model changes often. Check the current name in Google's documentation (the « Nano Banana » page), then pass it with `--model`, or once and for all with `setx COF_GEMINI_MODEL "model-name"`. By default the scripts use `gemini-nano-banana-2.1` (October 2026; `gemini-3-pro-image` for complex scenes, `gemini-2.5-flash-image` is the former model). The **paid** tier of the API is recommended for images published under CC-BY-4.0 (on the free tier, Google may use the data sent).

## Use

```powershell
cd tools\seed
python seed.py sheets\example-aiko.json --prompts-only     # 1. read the prompts again
python seed.py sheets\example-aiko.json --dry-run          # 2. try the whole chain, without the API (placeholder images)
python seed.py sheets\*.json --out out                     # 3. for real (6 images per character)
```

Outputs in `out\`:
- `<name>.cof`, the validated file;
- `<name>\`, the source folder;
- `<name>.REVIEW.md`, the list to tick before any publication.

The first view generated (the face from the front) is the reference for all the others, to keep the same character. If a view fails, delete the folder and run the sheet again. A sheet costs 6 calls.

## The sheet

A complete example: `sheets/example-aiko.json`.

- **Required fields**: `name`, `summary`, `morphology.class`, `style` (vocabulary `visual-styles-1.0`), `appearance` (a **precise** physical and clothing description, in English), `card` (`description`, `personality`, `scenario`, `first_mes`, `mes_example`).
- **Age**: `age` is required, and must be at least 18, for the classes `human`, `humanoid` and `anthropomorphic-animal`.
- **Optional**: `nickname`, `language` (`en` by default), `tags`, `license` (`CC-BY-4.0` by default), `creator`.

## Before publishing (`REVIEW.md`)

1. The 6 images show the same character.
2. It looks the declared age, without ambiguity.
3. It looks like no real person (reverse image search on the front views).
4. It is fully clothed, with nothing suggestive, no text and no watermark.
5. The text of the card matches the images.
6. The terms of the image API allow publishing these images under the declared licence.

**Yann** validates and publishes.

## Memories (`memories.py`, format 1.1 — RFC 0002)

The second script adds **memories** to an existing `.cof` (or to a COF folder): a memories sheet → one image per memory (same API, same key) → `elements/memories/` → `cof pack` → `cof validate` → `REVIEW.md`. The source file is never changed: the result is written to `out\<name>-memories.cof`.

```powershell
python memories.py sheets\clara.memories.json --prompts-only      # 1. read the prompts again
python memories.py sheets\clara.memories.json --dry-run --out out  # 2. the whole chain without the API (placeholder images)
python memories.py sheets\clara.memories.json --out out            # 3. for real (the images to generate; « keep » media are taken as they are)
```

The sheet (`sheets/clara.memories.json`, a complete example): `source` (the `.cof` or the folder to extend), `identity`, `language` (the primary language written on the identity), `reference` (the likeness asset sent to the API when the character appears), `presets` (which presets list which memories; presets that inherit from another also inherit its memories), and `memories[]`: `id`, `kind` (`moment` / `period`), `label`, `node` (the content of `memory.json`: `gist` required, in one or more languages), `image` (optional: `prompt`, `shows_character`, `aspect`, `style`) and `age` (the character's age if it is shown).

Rules checked before any call: no `explicit` memory, no real person, and an image that shows the character requires an age ≥ 18 — the gallery never depicts a minor; a childhood memory shows a place or an object, not the child.

**One to three media per memory.** Each memory carries `images: [...]` (one entry per image: `prompt`; `refs` = additional reference images, relative to the sheet, for instance another cast character's sheet or the validated image of the same scene; `base` = an existing image to edit, sent first, generated with `--edit-model` when it is given — the Pro model, Flash edits badly; `keep` = an image already validated, taken without a call; `shows_character` / `shows_person`, `aspect`, `style`) and `media_files: [...]` for media made elsewhere (audio, video with `poster`, short texts with `language`). A failed image is noted in the REVIEW and skipped; the chain goes on. A sheet made only of `keep` and `media_files` runs without a key. Validated media live in `sheets/<character>.memories/`. The rules for prompts, consistency and editing are in the `gemini-media-generation` skill.

**Running without a screen** (Yann's PC): `pipeline\watch_runs.cmd` runs in the background; dropping a file `pipeline\RUN.flag` starts `run_memories.cmd`, log in `out\run.log`.

Both scripts share `gen.py` (client, generation with a reference image, placeholder images for the `--dry-run` mode).
