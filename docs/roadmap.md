> French version: [roadmap.fr.md](roadmap.fr.md). Both are kept together; the newest revision comes first.

# Revision of 12 November 2026 — 1.2.2 grows; two ideas for 2027: the « agent » type and the « backup » use

*Additions to the revision of 11 November (the calendar does not change).*

- **In 1.2.2 (15 November)**: the **`compare/`** page (« What fits in the file? »: COF against Character Card V2 and V3 / `.charx`, the agents' Markdown, Letta Agent File, MacPaw Portable Memory and VRM, what COF does not do included), the **home page redone** (same template as the article pages, six languages, the two films of 1.2.2), two more buttons in the READMEs. Both pages are generated (`tools/announce/build_compare_pages.py`, `build_home_pages.py`) from texts per language.
- **« Agent » type** (Yann's idea, 12 Nov.) — to handle in the **« pro profile » RFC** (published with 1.2.4) and tooled in **1.3**: an optional field that declares an identity to be an agent (`identities.<id>.type`, default « character »); **completeness computed by type** (for an agent, personality, psyche, skills, memory, presets and rights count; 3D and motion do not); a **single builder and a single explorer** with a type selector that reorders the steps; a proposed psyche with the node types useful to an agent (values, rules, stances); presets by role, language or client; a declared **skill header** (name, version, signature, required tools, permissions) that characters benefit from too. The type (what the identity is) and the « pro » profile (under which rules it travels) remain **two distinct axes**. No `.aof` extension, no general `.gof` format: the type lives in the manifest, and COF keeps a precise subject.
- **« Backup » use** (Yann's idea, 12 Nov.) — saving and migrating what a user lived with an AI platform (conversations, attachments, memories, skills). Rather than a third type, a **declared origin** and a **« backup » profile** with strict privacy rules, within RFC 0006 (platform import). Hard points: who owns the memories (what the agent knows about its user, always personal), the **encryption of the whole file from outside** (the rule « nothing encrypted inside » stays), the size (command line, then a desktop builder). Deterministic converters per platform first; AI only to **propose** memories. A cheap step possible before: `cof import` of ChatGPT and Claude exports, on the model of Character.AI. « Backup » RFC in **Q1 2027**, after Pro.
- **To watch**: a designation of ChatGPT as a gatekeeper under the DMA (judged « possible » by the Commission on 30 July 2026; it would impose the portability of the user's data) — it would speed up the « backup » use; the Digital Fairness Act proposed on 11 November 2026 (subscriptions, dark patterns; nothing on portability); California's Digital Choice Act (portability of AI conversation histories); the work of the Data Transfer Initiative, the first contact for this use.
- **past.dev**: after the email of the 11th and issue #1, a second email on 16 November proposes complementarity (their service keeps and recalls memory live; a `.cof` carries it); the adapter remains conditional on a listing endpoint.

# Revision of 11 November 2026 — after 1.2.2: the player, the gallery, Pro

*Decided with Yann on 11 November, on the evening of the « go » for 1.2.2 (publication on the 15th). The numbering rule restated: the minor number is the **format**'s (`cof: "1.2"`); a release without a format change is a fix (1.2.x). Estimates are in days of development; dates are Sundays, with a code freeze the Thursday before for the bug hunt and the replay of the notebook.*

| Version | Date | Content |
|---|---|---|
| **1.2.3 — « The player »** (tools only) | ✅ published on Sun. 22 Nov. 2026 (freeze Fri. 20; moved from 29 to 22 Nov. on 14 Nov.) | the **COF player** (a conversation with your provider and your key, or the offline demonstration; « what she has in mind », memories as pictures, « Illustrate », group conversation, « Integrate as a memory », export and resumption of a conversation) · the **weighted selection** (`IMPLEMENTING.md` § 7 quater, `cof select` = `cofselect.js`) · the **API layer in the browser** shared by the player and the builder (⚙ Settings, one key per provider, technical log, test benches) · the builder: the **« New character »** screen (Simple, Guided, Advanced; Random, From a text or a file), the **guided mode**, the **four kinds of creation** and their levels, the « draft » contract, the CC0 kit, reading `.charx` files · H5-09 (the card, PNG and `.charx` exports carry the psyche; `cof export --format charx`), H5-10, H5-11 · the **hard rules applied the same way by every tool** (minors, consent of real people, convention for licensed characters) and the security review of 18 Nov. · the **merging of characters** repaired (builder and `cof merge`) · 437 text fixes · `IMPLEMENTING.md` redone for format 1.2. Notes: `docs/release-notes-1.2.3.md`. |
| **1.2.4 — « The gallery »** | Sun. 20 Dec. 2026, at the latest Sun. 27 | some thirty seed characters under CC BY 4.0 (adults or non-humans only; no real person, no franchise, no intimate content; batches of ten, a human review for each batch), produced by the pipeline on Yann's PC **in a dedicated conversation** · the `gallery/` page and its index (thumbnail, licence, link; files hosted as a GitHub release or on the HF Space) · Clara with 5,000 memories, with branches per preset (same conversation) · the follow-ups of the comments on RFC 0004 and 0005 (closed on 22 Nov.) · carried over from 1.2.3: the builder's « From an online source » box, the layout of the builder's settings aligned on the player's, Spanish with « tú », and for merging in the builder a consent per character and the merges of characters said · the **« pro profile » RFC published for comments** (four weeks, holidays included) — its writing starts « gently » in December, without pressure, alongside the gallery. |
| **1.3 — « Pro »** | Sun. 17 Jan. 2027, at the latest Sun. 31 | COF Pro: the professional profile in the format (forbidden, required, added: job description, knowledge, signed skills, required tools, data policy, « AI » notice) **and the « agent » type** (declared field, completeness by type, a type selector in the builder and the explorer, skill header — revision of 12 Nov.), the builder in pro mode, an « enterprise agent » example, a graphic style of its own · `until` on relations · the canon's reference date · the languages spoken. |
| **1.4** | Sun. 14 Feb. 2027, at the latest Sun. 28 | the rest of the 1.2 hunt (H4-06 unlisted entries, H4-13 performance at 10,000 memories, findings carried over) · the **tile and table views** in the explorer and the builder (pop-up window, sortable table of indicators) · the video recap regenerated from a single source · the 3D viewer, the builder's history · the **timeline by date** (an axis selector by age / by date in the explorer) and the age / date coherence checks · JSON and CHARX exports from the builder. |
| Q1 2027 | to be scheduled | the « cof » MCP server and the portable creation skill (`cof-draft` contract, a single-file packer-validator) · the ecosystem: SillyTavern extension, Blender add-on, a « .cof → H3 / LTX references » node, a desktop builder (Tauri) when the browser is no longer enough · thumbnailers per OS and size ceilings · the Pro pilot (AFCI) · the **« backup » RFC** and `cof import` of ChatGPT, Claude and Gemini exports (revision of 12 Nov.) · a past.dev adapter if their answer to issue #1 is positive (export of dated memories first, the way back next) · **Famous lives** (Yann's idea, 19 Nov.; Q1 2027) — three to five `.cof` files of historical people with as many memories as possible, the big events in clusters; each memory comes from the person's writings (public domain) and carries its source. Before: a written rule for real people and a source field per memory. List and sources investigated by Ideation; pilot on Napoleon. |
| 2027, later | depending on traction | **file certification** (an attestation on the fingerprint of the canonical manifest: intimate, nudity, consent; after the fingerprint index) · **COF-Vector v1** and standardisation (a vector code with specialists; MSF, VRM Consortium). |

# Revision of 8 November 2026 — 1.2 is published, before the professional version

- ✅ **1.2 published on 8 November 2026** (release [v1.2.0](https://github.com/yannsouetre/cof/releases/tag/v1.2.0), cof-cli 1.2.0 on PyPI, ComfyUI-COF 0.7.0 in the Comfy registry, DOI 10.5281/zenodo.24051451): the psyche as a graph (RFC 0004, with self-awareness, valence and end of a node, illustrations of nodes), the people, places and objects shared by memories and psyche (RFC 0005), the personality ↔ psyche converter (card, AI gateway or pasted proposal, 1.0 lists, astrological sign, Myers-Briggs type, enneagram, Big Five — always a proposal to read again), the declared age that bounds a preset's life; explorer 1.2.0 (Psyche tab, time slider, playback, step by step), builder 0.14.0 (Psyche step), cof-cli 1.2.0, ComfyUI-COF 0.7.0 (COF Psyche node). Release notes: `docs/release-notes-1.2.0.md`. RFC 0004 and 0005 opened for comments with 1.2.
- **Next** (unchanged): deep demonstration characters (Clara with 5,000 memories, branches per preset); weighted selection (softmax); timeline by date and coherence checks (1.1.2).
- **Before the professional version**:
  - **the creation skill updated and made portable**: a « draft » contract in plain JSON that the builder and `cof-cli` turn into a `.cof`, plus a kit (schemas, examples, a single-file Python packer-validator) usable by any LLM;
  - **the builder in automatic and assisted modes**: a fictional starter kit under a free licence, LLM and image APIs, JSON and CHARX exports; ✅ done on the 1.2.3 branch (13 Nov.): assisted and automatic creation in the welcome window, the « draft » contract 0.1 (`docs/draft-contract.md`, `tools/shared/cofdraft.js`), the CC0 kit as placeholder images, « Open in the player »; and `cof draft build` in `cof-cli` (the same result as the builder, without images);
  - **a COF player**: a standalone page that brings the character to life with the user's key and gives back a `.cof` enriched with what was lived ✅ published in 1.2.3 (22 Nov.).
- ✅ **COF 1.2.1 — published on 8 November 2026** (release [v1.2.1](https://github.com/yannsouetre/cof/releases/tag/v1.2.1), cof-cli 1.2.1 on PyPI, DOI 10.5281/zenodo.24055335): the Character.AI import (`cof import`, the `import/` page, the Character.AI version of the explorer `viewer/character-ai/`, builder 0.14.1, explorer 1.2.1; RFC 0006, comments until 22 November).
- ✅ **COF 1.2.2 — published on 15 November 2026** (release [v1.2.2](https://github.com/yannsouetre/cof/releases/tag/v1.2.2), cof-cli 1.2.2 on PyPI, ComfyUI-COF 0.7.1 in the Comfy registry, DOI 10.5281/zenodo.24243775; tools only, no format change): **builder 0.14.2** — generic keeping of everything the builder does not model on the round trip (decision D-H4, findings H3-08 to H3-14 closed; the « Known issue » of the 1.2.0 notes is lifted) and a **tile view** on every list (☰ / ▦, adapting to the width, choice remembered, no functional change — the pop-up window and the table view stay in 1.3, below); **explorer 1.2.2** — the **grey « undated » dot** per period in the timeline, a resizable timeline (decision of 8 November relayed by the Import conversation, drawing revised on the 10th: an undated memory attached to a period is no longer drawn at its start nor in « n.d. ») and the **share cards** of builder/ and viewer/ (a request of the Communication conversation, builder in `lang="en"`); **cof-cli 1.2.2 — agent hosts**: `AGENTS.md` in the agent export, `export --format hermes` (Hermes Agent profile), `memory add --from-agent` (the notes of an OpenClaw workspace or a Hermes profile come back into the `.cof` as lived, personal memories) — the loop « one character, two homes, one memory » shot as a demonstration film (8–9 November); **ComfyUI-COF 0.7.1** (the Memories node counts the personal memories left out).
- ✅ **COF 1.2.3 « The player » — published on 22 November 2026** (release [v1.2.3](https://github.com/yannsouetre/cof/releases/tag/v1.2.3), cof-cli 1.2.3 on PyPI, DOI 10.5281/zenodo.24438238; tools only, no format change): the player, the builder's « New character » screen and guided mode, the four kinds of creation, the hard rules applied by every tool, the merging of characters repaired — details in the 1.2.3 row of the table of the revision of 11 November and in `docs/release-notes-1.2.3.md`.
- ✅ **COF 1.2.3.3 — an update of 1.2.3, published on 13 December 2026** (release v1.2.3.3, cof-cli 1.2.3.3 on PyPI) (tools only, no format change): in a file with several characters, the rights follow each character — a licensed character whose rights are not stated gets the most closed rights and can be neither played nor exported until they are stated (« Build » stays possible for personal use), the « default » radio and the deletion of the default move the rights with their characters; « not original » with no work named warns and never blocks; a young preset's primary image is never a nude or intimate image; a common top bar in the builder, the player and the explorer, with the player's item selector; the command line no longer replaces an existing output without `--overwrite`, refuses damaged archives without a traceback, and `cof pack` is stable for git; Spanish in « tú »; six documents in English ([release notes](release-notes-1.2.3.3.md)).
- ✅ **COF 1.2.3.2 — an update of 1.2.3, published on 6 December 2026** (release [v1.2.3.2](https://github.com/yannsouetre/cof/releases/tag/v1.2.3.2), cof-cli 1.2.3.2 on PyPI, DOI 10.5281/zenodo.24890527) (tools only, no format change): in the builder, « Check: Heuristic | By AI » — an AI check of the images that never refuses the build and asks for the author's commitment, recorded in the file; a character without a human shape illustrated without an age in the player; flagged conversations (or whose words seem intimate) kept out of minor or unknown-age presets by every path (resumption, selection, « Integrate as a memory »), and offered for flagging in the builder when they date from before 1.2.3.1; what a real person excluded from their consent never applied; « original » with a work named written « not original » by every command; the player finds the memories a message names (time of life, person, place); quick fixes of the player, the command line and the explorer; notes: `docs/release-notes-1.2.3.2.md`.
- ✅ **COF 1.2.3.1 — an update of 1.2.3, published on 28 November 2026** (release [v1.2.3.1](https://github.com/yannsouetre/cof/releases/tag/v1.2.3.1), cof-cli 1.2.3.1 on PyPI, DOI 10.5281/zenodo.24624871) (tools only, no format change; an update, without a public announcement): the fixes reported by the first engaged user — the builder in the browser's language, imported conversations attached to the right character, the deletion of a preset visible, `cof pack` without `.git`, no age capped on the command line, card import fixed —, the validator (a face without an age outside a preset refused, in `cof validate` and in the builder), and a quieter player (column folded, one memory per conversation, icons, « 🏠 Home » button, discreet remarks, a one-line header); notes: `docs/release-notes-1.2.3.1.md`.
- **1.3 — follow-ups of the bug hunt of 5 November** (`docs/hunt-1.2.md`, 33 findings carried over): ✅ H5-09 (and the « works with » row), H5-10 and H5-11 done in 1.2.3; first, **H5-09** — the card / PNG export (SillyTavern) carries the psyche (rendered as text in the description). **When H5-09 is settled, update the last row (« works with ») of the table « A text personality, or a psyche? » of the announcement page `psyche/index.html`** (source: `TXT_ROWS` in `tools/announce/build_psyche_pages.py`). Then: « rule » node protected against injection (H5-10), secrets treated alike for memories and psyche (H5-11), unlisted entries refused (H4-06), performance at 10,000 memories (H4-13).
- **1.3 — the video recap regenerated from a single source** (finding of 7 November): the « memories » chapter of the 60 s recap exists only in the 1.1 render online (`docs/media/cof-clip.mp4`), not in `clip/`; 1.2 was therefore edited by cutting that render (cut at 55.0 s, 0.45 s fade to the scene colour). Bring that chapter back into `clip/index.html` / `clip/vertical.html` (and its recipe into `clip/README.md`) so that `clip/render.py` produces the full recap without cutting an old file.
- **1.3 — tile and table views** (Yann's request, 7 November; the builder's tile view ships in 1.2.2, the rest follows), builder and explorer, for the sections variants, memories, psyche and presets: (1) the **tile view in the explorer**, and in the builder a tile that opens as a pop-up window with the same dimensions and layout as the card of the list view, with a scroll bar on the side and a close cross at the top right; (2) a **table view of the parameters**, opened by a very small icon, that shows only the names and the indicators (age, strength, importance, number of media, labels…) to compare and sort quickly — sort by column, filter, and a magnifier per row that leads to the real card in list view. The list view remains the default view; the choice of view is remembered per section (a display setting, never a filter of the file).
- **Desktop builder** (Tauri / Rust) when the browser is no longer enough.

# Revision of 25 October 2026 — COF 1.1 (memories, cast), then 1.2 (psyche)

> **COF 1.1.0 published on 30 October 2026** — release [v1.1.0](https://github.com/yannsouetre/cof/releases/tag/v1.1.0), cof-cli 1.1.0 on PyPI, ComfyUI-COF 0.6.0 (Comfy registry), DOI 10.5281/zenodo.23805416. RFC 0002 and 0003 open for comments until 14 November 2026. **1.1.1 published on 2 November 2026** (tools only, no format change): the memories graph at the scale of a life, pages in every list, the builder opens 5,000 memories in a few seconds — release [v1.1.1](https://github.com/yannsouetre/cof/releases/tag/v1.1.1) (stress files attached), cof-cli 1.1.1 on PyPI, DOI 10.5281/zenodo.23879507, `docs/release-notes-1.1.1.md`.

*Written on the 1.1 working branch; published with it.*

**What 1.1 adds** (1.x rule: optional additions only; every 1.0 file stays valid, every 1.0 reader reads a 1.1 file — the new category appears to it as a library, with a warning, since cof-cli 1.0.1 and builder 0.11.8):
- **RFC 0002 — memories** (`rfcs/0002-memories.md`): a `memories` category of `moment` / `period` nodes (gist per language, when / where / with whom, feelings, clarity, importance, typed links, three axes origin / visibility / disclosure), media shared through `media_from`, the age and real-person rules inherited from 1.0, two purges (`--all-audiences`, personal memories), the writing path for hosts (`cof memory add`) and `COF.md`, the note through which each file describes itself. Clara (example 10) carries 16 memories and 31 media.
- **RFC 0003 — gender, archetype, role, relations** (`rfcs/0003-identity-gender-archetype-relations.md`): `gender` on the identity (never required), given name / family name / nicknames, `identity_override` per preset, archetype (Mark & Pearson's twelve, or free) and narrative role in `psyche.json`, relations between characters of one file (declared on one side, inverses computed), default prompts of a preset (scene, first line — the preset's own, not inherited).
- **Tools**: cof-cli 1.1 (validation, agent export, extraction, `memory add`, 61 tests), builder 0.13.0 (Memories step, richer character and preset cards, the build table, purges, six languages), explorer 1.1 (timeline and graph, LoRA / 3D tabs, detailed card 🔍), ComfyUI-COF 0.6.0 (COF Memories node, gender and scene in the prompt). `docs/IMPLEMENTING.md` § 7 bis sums up 1.1 for implementers; `docs/design-decisions.md` says why the format is as it is.

**Next — 1.2** (✅ the psyche as a graph and the conversion of the lists are done in 1.2, see the revision of 4 November; still to do: the 3D viewer, the builder's autosave and history, `until` on relations, the canon's reference date, the languages spoken): **RFC 0004, the psyche as a graph** (`rfcs/0004-psyche-graph.md`): values, beliefs, wants, needs, fears, wounds, stances, tastes, habits and owned contradictions, as nodes linked to the memories (`because`) — what gives memories their meaning and the card its depth; the `personality` category keeps its name and the voice; the card's « goals / fears / values » lists become nodes when a file is opened. Right after: the explorer's 3D viewer (GLB / VRM, with a size ceiling), the builder's autosave and history if adoption justifies it, `until` on relations, a canon reference date, the languages spoken. The rest of the roadmap (thumbnailers, size ceilings, scenes with several characters, certification) is unchanged.

---

# Points for Yann to decide (freeze of 14 Oct.)

Structure 1.0 is **frozen on 14 October** (1.0.0rc3) after a blind review by another model: 45 remarks, 5 of them blocking (all about age), all handled — followed in `docs/reviews/2026-10-14-blind-review.md`. After the freeze, only fixes are allowed; what follows can be reversed until Saturday, then only in 2.0 for what hardens a rule (a stricter 1.x validator would make valid 1.0 files invalid).

| # | Question | What is done | Recommendation |
|---|---|---|---|
| 1 | Real person: are missing consent scopes errors or warnings? | Error for `intimate`, for memories and for voice cloning; warning for the image (`likeness-image`), 3D, voice, motion and training. | ✅ **Decided (14 Oct.): warnings kept** — personal use, caricature of public figures, etc. must not be blocked. To do (1.0.x, builder): a window that **recommends** consent when a real person is declared, without imposing it. |
| 2 | Do motion clips and OpenPose skeletons stay *always* neutral? | ✅ **Decided (14 Oct.)**: OpenPose always stays neutral; clips become **the author's choice, neutral by default** (done: spec, CLI, builder, skill). | — |
| 1 bis | Is a real person **without any** consent possible? | ✅ **Decided (14 Oct.)**: yes — a warning, never a block. Personal use or satire of a public figure remain possible within the limits of local regulations; private person: consent required in principle; public sharing and above all selling: consent strongly recommended. The creator is responsible (« ignorance of the law is no excuse »); the format does not replace the law. **Two rules remain hard**: minors, and the intimate content of a real person without their explicit consent (scope `intimate`). Done: spec § 9.2, CLI, builder 0.11.5 (warning window), ComfyUI nodes, test corpus. | For 1.1: an optional `public_figure` field would let the warning adapt (public figure / private person). |
| 1 ter | Nudity without genitals and intimate content: the same rule? | ✅ **Decided (14 Oct.)**: no. `intimate` = visible genitals or a sexual act, the only place allowed. Nudity without genitals is possible elsewhere, declared by `nudity: true` and confirmed by the author; **never under 18**; real person (public or private): explicit consent required (satire does not require it, nudity does). AI check uncompromising on genitals and minors, flexible (confirmation) on nudity. | — |
| 3 | A preset is now **required** (the « implicit preset » was not deterministic). | Done; `cof migrate` adds `default`. Every tool already wrote one. | Keep. |
| 4 | Automatic age labels (`child`, `teen`…) for a robot or a non-human being. | ✅ **Decided (14 Oct.)**: only for human shapes (`human`, `humanoid`, `anthropomorphic-animal`). Done: CLI, builder, example 05; the safety rules on age remain valid for every class. | — |
| 5 | Fingerprints of the JSON sub-files (today only the ZIP's CRC). | Documented. | Add in 1.1 an optional `subfiles` index (path → sha256) — additive. |
| 6 | The name of the `age_override` field. | Kept, defined (« the age the preset declares for itself »). | Keep: renaming would cost a migration for a small gain in readability. |

# Revision of 13 October 2026 — adoption strategy and success goals

**Principle**: the goal is **adoption**, not monetisation. A format wins if it is **neutral** (no player, not even its author, gets an exclusive advantage from it), **useful from the first day** (it opens in real tools) and if there are **characters to open**. Everything that follows serves these three conditions.

## The levers, by order of impact

1. **Ready-to-use characters (phase 1, November)** — 30 seed characters under CC BY 4.0, produced by a **generation pipeline** that runs on Yann's PC: sheet → prompts → reference images and consistent views (Gemini API, Yann's key in an environment variable, never in a conversation or a skill) → voices if any → `cof pack` → `cof validate` → **human review** (consistency, rights). Variety: styles (photo, manga, 3D…), morphologies (adult humans, non-humans, robots), uses (companion, agent, game character), FR + EN. **Only adults and non-humans** in the seed gallery: no child version, no real person, no franchise, no intimate content — it is the showcase, it must pass every filter (see Gemini's refusal of 12 October). Terms of use of the image API to check before publication.
2. **Places where the format is consumed (phase 1)** — a read-only web explorer (`/viewer/` on GitHub Pages, a demonstration of the advanced reader: preset, primary photo, proposed outfits, voice, rights); a **SillyTavern** extension; a **ComfyUI** node; agent export (`cof export --agent`); then a Blender add-on. Each integration is a PR at the other project's, not a service at ours.
3. **An open gallery (phase 1 → 2)** — a **catalogue**, not a store: a public index (JSON + web page) where everyone lists their `.cof` files by PR, **hosted at their own place** (GitHub release, Hugging Face, personal site). Each entry passes `cof validate` in CI (age, rights, consent, flagged content); a rights declaration required; an issue template « report / removal » handled within 72 h. The repository hosts only the project's characters, which limits the obligations of a host. Excluded: real people without consent, franchises without a licence, intimate content.
4. **A store, later (phase 3, only if there is demand)** — first through platforms that already handle payment, VAT and seller verification (itch.io, Gumroad); a store of our own only if it serves adoption. In every case the spec stays neutral: the catalogue's API is open, other galleries and stores are welcome, the « COF-compatible » badge is free.

## Autonomy: what Claude holds alone, what stays with Yann

| Claude (scheduled tasks, from phase 2) | Validated by Yann |
|---|---|
| triage of issues and proposed answers; tests, fixes, updates of the docs and the CHANGELOG; preparation of releases; the gallery's CI; **weekly report** (Monday): stars, forks, downloads, traffic, integrations spotted, gap to the goals; watch (new formats, platforms, regulation); drafts of posts | any public statement in his name (HN, Reddit, social networks); moderation and rights decisions (real people, age, franchises); everything that touches money |

## Success goals (to recalibrate after Show HN)

| Indicator | 31 Oct. 2026 | end Nov. 2026 | end March 2027 | end 2027 |
|---|---|---|---|---|
| GitHub stars | 300 | 800 | 2,000 | 5,000 |
| Characters in the gallery (of which third parties) | 10 | 30 (5) | 150 (100) | 1,000 (900) |
| Third-party tools that read or write `.cof` | 1 | 3 | 6 | 12 |
| Platforms that **export** to `.cof` | 0 | 0 | 1 | 3 |
| External contributors | 1 | 10 | 25 | 50 |
| Unique visitors / month (site, builder, explorer) | 2,000 | 5,000 | 15,000 | 50,000 |

**Open questions for a later version** (without breaking 1.0 files):
- *Neutral intimate* — allowing one intimate image to serve several **fictional and original** characters (never a real person; a franchise only if its rights explicitly allow it; never in a preset under 18, a rule already in place). In 1.0, intimate stays « never neutral »: nothing prevents a fictional character from having its own intimate element, whatever it is; only **sharing the same file** between two characters is closed. To reopen collectively, by RFC.
- *Authors without an execution environment* — a chat assistant without code execution (Gemini web, test of 13 Oct.) cannot produce a `.cof`; the skill sends it to the builder. A lead: a JSON « patch » that an assistant writes and the builder applies.
- *Neutral concept latents* — a pre-encoded reference in `pooled` mode (an atmosphere, a lighting, a style) does not necessarily carry a likeness; in 1.0 every `identity_weights` stays « never neutral ». To reopen if authors ask for it.

**Competitive watch — RefMods (13 October)**: `ComfyUI-MiniMaxH3Mod` (Luisacaotica) and `ComfyUI-H3RefModPicker` (FranckyB) encode reference images / videos as `.safetensors` latents for **MiniMax H3**, without training; a Hugging Face library offers hundreds of them, public figures among them, with no consent mechanism. The same need (a reusable identity), another layer: a cache tied to a model, without personality, rights, age or presets. **The term « RefMod » is tied to MiniMax H3; the technique (pre-encoded references) is durable.** Decisions:
- **Format (done, rc2)**: a generic `identity_weights` `kind: reference-latent` + `encoding` (`method`, `mode`, `pool`, `frames`, `resolution`, `sources`); the `.cof` keeps the **sources**, the latent is only a cache that can be re-encoded for the next model. A header check of every `.safetensors` (truncated file, renamed pickle refused).
- **Phase 1, first**: the **ComfyUI « COF Loader »** node — for a preset: reference images, LoRAs, RefMods present (with strength), one output per character for scenes with several; then a slider between two presets (the « Axis » idea, e.g. ages) and a thumbnail picker.
- **Launch message**: « COF wraps your LoRAs and RefMods with the character, its rights and its sources » — never a criticism of third-party libraries.
- **After 17 October**: contact with the authors (Luisacaotica, FranckyB, malcolmrey) — a message written by Claude, sent by Yann.

**Ideas for later (Yann, 14 Oct.)** — optional additions, by RFC, without breaking 1.0:
- *Presets across characters* (dances, duos, trios): a **scene** lists roles (place, role, chosen character or « any ») and carries only **neutral** elements — poses, motions, places, accessories —, never a face, a body or a voice: each role takes its character's preset. The age rules apply to the whole scene (the youngest of the chosen presets).
- *Preset prompt* (partly done in 1.1: `prompts.scene` and `prompts.greeting`, RFC 0003 § 4 bis; the usage guide of combined elements is still to do): a text that guides the inference AI on how to use the combined elements (« the guitar is carried on a shoulder strap », « the environment is a background, not a set to describe ») and the proposed variants. Distinct from the personality, which says *who* the character is; the preset prompt says *how* to use this preset.
- ✅ *Consent recommended* (builder 0.11.4, 14 Oct.): a prompting window when a real person is declared — recommend, never impose (see point 1 above).

✅ **Next category of elements (idea of 16 Oct.)** — it was memories: RFC 0002, COF 1.1 (revision of 25 Oct. above).

**« .cof → Ref2VA references » node (idea of 17 Oct., launch)** — MiniMax H3's Ref2VA mode (several reference images + audio → video) consumes exactly what a `.cof` carries; a ComfyUI-COF node that outputs the character sheet, the views and the voice sample in the format expected by the H3 nodes is an afternoon of work and a demo for this audience (seen in the Comfy Org Discord on the day of the release: users assemble these sheets by hand). To do the week of 20 Oct.

**File certification (Yann's idea, 14 Oct. — phase 2 or 3, 2027)** — attesting that a `.cof` was checked, above all for intimate content, nudity and consent, and that it has not been changed since.
- *Fingerprint*: the certification bears on the fingerprint of the canonical manifest (RFC 8785), which already holds each asset's; the fingerprint index of the JSON sub-files planned in 1.1 comes first (review, F-15). Any change, even of one byte, invalidates the certificate.
- *Signature*: the certifier signs this fingerprint (JWS, the field `provenance.signatures` already planned in 1.0, § 9.3), with the date, the version of the validator and the list of checks passed. The signature travels in the file; any tool checks it offline.
- *Two levels*:
  1. automatic check: validator and AI check, signed by the gallery's CI;
  2. human review by a **third party independent** of the project: proofs of consent, ages, intimate content and nudity.
- *Revocation*: a public list of revoked certificates, for instance when a person withdraws their consent (the field `revocation_uri` already exists in the consent record).
- *What the certificate does not say*: it attests checks made on a date, not the legality of the content in every country; the author remains responsible.
- *Governance*: the certifier cannot be the format's author; to entrust to a neutral structure, with the governance planned from two independent adopters (GOVERNANCE.md).

**Steering rule**: if at the end of November no third-party integration exists, the project writes the SillyTavern extension and the ComfyUI node itself, then offers them as PRs. If the gallery receives no third-party character by the end of March, priority goes to the creation tooling (builder, pipeline) rather than to communication.

---

# Revision of 11 October 2026 — v1.0 of the **container**, announcement on the weekend of 17–18 October

**Decision**: COF is first a container. It can be published now: spec v0.5 (structure stabilised), 12 schemas, a reference CLI (20 tests), an offline builder (easy + advanced, 6 interface languages), 9 conforming examples, an implementation sheet (`docs/IMPLEMENTING.md`, in English). The **descriptive codes** (face / hair / FACS / LMA / skeleton vocabularies, voice measurements, pose extraction) move to **1.1 / 1.2**, by PR, without breaking 1.0 readers (§ 8 of the implementation sheet).

**Non-negotiable condition**: *structure freeze on Wednesday 14 October in the evening*. Since the 9th, the structure has changed three times (categories, age, files); a 1.0 that breaks within the month kills trust. After the freeze, optional additions only.

| Day | Claude | Yann |
|---|---|---|
| Mon. 12 | numbering `cof: "1.0"` + `cof migrate` 0.5 → 1.0; English README; a corpus of **negative** tests (`tests/invalid/`, one broken rule per file) | test the builder, enrich the test `.cof`, list the irritants |
| Tue. 13 | `cof export --agent` (SOUL.md + IDENTITY.md + skills/ + MEMORY.md); known debt: `tags.auto` recomputed by the CLI, `cof extract --no-intimate`, the rule `allowVoiceCloning ⇒ consent.scope ∋ voice-synthesis` | read the implementation sheet as an outside developer |
| Wed. 14 | **structure freeze**; cross-review (the grid of the handover notes) by another model | decide the open points of the review |
| Thu. 15 | builder online (GitHub Pages); `SECURITY.md`, `CONTRIBUTING.md`, issue templates; release notes | choose the announcement visual (logo validated) |
| Fri. 16 | announcement texts FR + EN (LinkedIn, X / Bluesky, Reddit, Discord, Show HN), screenshots, script of a 2-minute video | record the video (builder → `.cof` → PNG card in SillyTavern → SOUL.md for an agent) |
| **Sat. 17** | GitHub release **v1.0.0** (tag, example binaries) | **soft announcement**: LinkedIn FR / EN, r/SillyTavern, r/LocalLLaMA, the SillyTavern / OpenClaw / ComfyUI / VRM Discords |
| Tue. 20 | answers to feedback, 1.0.x fixes | **Show HN** (Tuesday morning US time: better visibility than a weekend) |

**What stands for a « real consumer » from day 1** (the principle « a spec without a consumer dies »): (1) the exported PNG card (`ccv3`) opens as it is in SillyTavern, Chub, Risu — native compatibility, without waiting for an extension; (2) `cof export --agent` produces an OpenClaw / Hermes / Agent Skills workspace; (3) the builder reopens and edits any `.cof`. The dedicated SillyTavern extension and the ComfyUI node stay in November (1.1). **Explorer** (proposal of 12 Oct.): a read-only page, separate from the builder, served by the same repository (`/viewer/` on GitHub Pages, next to `/builder/`) — you drop a `.cof`, choose a preset (filter by tags), see the primary photo, the *proposed* outfits and accessories, read the personality, listen to the voices, read the rights. It is the demonstration of an **advanced reader** (§ 2.3) and a better first contact for Show HN than the builder. It does not touch the format: aimed at Thu. 15 – Sat. 17 if Wednesday's freeze holds, otherwise 1.1.

**Additions to the plan (11 Oct., after the Clara v3 file)** — to handle before the freeze of the 14th:
- *Showcase example*: Clara Mercier (6 presets, 4 voices, OpenPose poses, agent persona) becomes `spec/examples/10-clara-mercier` — subject to Yann's agreement on the licence (CC-BY-4.0 proposed) and to the declared provenance of the images and voices (generation tools, `digitalSourceType: trainedAlgorithmicMedia`).
- *Schema identifiers*: the `$id` point to `cof.dev`, a domain the project does not own. Replace them with the GitHub Pages address (`https://yannsouetre.github.io/cof/schemas/1.0/…`) at the time of the 1.0 numbering.
- *Normative language*: the spec in English for the announcement (French becomes the translation) — Yann's decision.
- *Enabling GitHub Pages* on the repository (an administrator setting, on Yann's side) to publish the builder and the schemas.

**Additions to the plan (11 Oct. evening, Yann's feedback)** — done before the freeze:
- *Environments*: a type `appearance/environment` (cumulative, without an age, `use: background | location`) for chat backgrounds and places tied to the character; a type `volume3d/environment` (a place as GLB, USDZ or splat). No pack of sets: another container, later, if the need is confirmed.
- *Self-contained 3D*: every 3D variant is **a single file** that carries meshes, textures and rig (VRM, GLB, USDZ, 3MF, splats); OBJ and glTF with external resources refused by the validator, FBX discouraged. No « sub-container » of loose files: fragile relative paths, impossible to check, and the converters (Blender, gltf-transform, obj2gltf) exist.
- *System thumbnail*: a reserved path `Thumbnails/thumbnail.png` (≤ 256 px, 3rd entry, stored), generated by the CLI and the builder.
- *Size*: a total-size badge in the builder's header (detail per category, orange beyond the target class).

**After 1.0**:
- *Thumbnails in file managers* (a field of the file is not enough: each OS requires a small installed program) — 1.1: a freedesktop thumbnailer for Linux (a `.thumbnailer` file + a 20-line script); 1.2: a Windows extension (COM thumbnail provider, signed installer) and a Quick Look extension for macOS (in an app) — good candidates for contributors; Android: no system integration, only in a future viewing app.
- *Size ceilings*: recommended sizes by use / platform, a default ceiling that can be changed in the builder, an alert when exceeded — to define with Yann. Leads to lighten: Draco / meshopt compression and KTX2 textures in GLBs, LoRAs referenced by URL + hash (`uri`) rather than embedded, capped videos.
- *Animated backgrounds*: short video loops for video avatars (`environment` + `videos`) if the demand appears.

**Indicators at D+14**: 10 third-party `.cof` files, 1 external contributor, 1 third-party tool that reads or writes the format, 300 stars.

---

# COF — Roadmap and communication strategy (v2, tighter calendar)

> Guiding principle drawn from the state of the art: **a spec without a consumer dies** (llms.txt, OMI_personality, elizaOS characterfile, rokoss21/soul.md). MCP, A2A, VRM, Character Cards and safetensors won with: a reference implementation, a real consumer from day 1, a second independent adopter, a neutral governance announced early.
> **Calendar**: a short window of opportunity → **Phase 0 wrapped up on 31 October 2026**, **Phase 1 (launch) between the end of November and mid-December 2026**. The descriptive codes (face, body, voice, attitude) are in the schedule from phase 0, as « structure + proof of feasibility ».

## Positioning in one sentence

> **COF is the « MP4 of characters »: a single open file that carries the personality, the appearance, the voice, the 3D body and the motion of an AI character — with its rights and its consent embedded — and that opens just as well in a chat, an image or video generator, a game engine, Blender, or as an agent's soul.**

Three arguments, in this order:
1. **The end of juggling**: a folder of PNGs, WAVs, VRMs, LoRAs and notes becomes a file you drag and drop — and the **builder** makes it in seven screens, with nothing to install.
2. **Never a prisoner**: Ready Player Me closed on 31 January 2026 and the avatars not exported disappeared; Sora cameos, Kling Elements, Soul ID do not export. COF is the *exit* format these platforms do not offer.
3. **Compliant by construction**: EU AI Act art. 50 applicable since 2 August 2026, the NO FAKES Act out of committee, China's « one person, one code »: consent, marking, content tags and provenance are in the manifest, not in a PDF next to it.

And a **separate innovation** that deserves its own visibility: **COF-Vector**, the « SVG of the face and the body » (see `04_COF-Vector_concept.md`) — a character that can travel in a few KB, consistent from one tool to another.

## GitHub repositories (under `github.com/yannsouetre`)

| Repository | Role | Licence |
|---|---|---|
| `cof` | Specification, schemas, vocabularies, RFCs, examples, docs, site (GitHub Pages) | spec CC-BY-4.0, vocabularies CC0 |
| `cof-cli` | Validator / packer / converters in Python (+ acoustic measurements, vector extraction on the server side) | MIT |
| `cof-builder` | The builder's web page (HTML / JS, offline, GitHub Pages + a static Hugging Face Space) | MIT |
| `cof-vector` | The vector code for face / body / clothing: spec, schemas, JS + Python, a demo photo → code → SVG | spec CC-BY-4.0, code MIT |
| `cof-examples` (optional) | Heavy example characters (VRM, voices) in Git LFS / HF | CC-BY-4.0 |

## Following phase 0 (→ 31 October 2026) — 12 steps

**Closure decided by Yann on 14 October**: phase 0 ends with the publication of v1.0.0 (Sat. 17 Oct.). Steps 6 and 8 move to 1.1, step 9 to 1.2, and the rest of step 11 (VRM + clips, corporate, full consent) to 1.1.

| # | Step | State |
|---|---|---|
| 1 | Repository, licences, governance, RFC 0001 | ✅ |
| 2 | Specification + schemas + rules (completeness, tags) | ✅ (1.0 RC, schemas published on GitHub Pages) |
| 3 | `cof-cli`: validate / pack / unpack / tokens / completeness / PNG import-export / SOUL / migrate / merge / extract | ✅ |
| 4 | Examples 1–2 (text only; appearance) | ✅ (9 public examples, Clara everywhere; example 05 removed on 15 Oct.) |
| 5 | Slicing of sheets + post-processing (reference Python) | ✅ (optional derivatives) |
| 6 | Vocabularies: FDV (descriptive face), HAIR, FACS↔ARKit, LMA, skeletons | → 1.1 (visual styles done) |
| 7 | Sub-file schemas: card, psyche, weights, voice profile, attitude, pose, skeleton, hair, body, consent, visemes — validated by the CLI | ✅ (11 schemas; `outfit`, `voice.vec`, `face.mesh` remain) |
| 8 | `voice measure` (acoustic measurements → voice code) | → 1.1 |
| 9 | Pose from a photo → normalised OpenPose + « stick figure » rendering | → 1.2 |
| 10 | Builder (identities, 7 typed categories, multi-slot presets, merging, preset export, easy version — « simple mode » since 1.2.3 —, interface FR / EN / DE / ES / ZH / JA) | ✅ (0.11.6 online, fully translated, following the graphic charter) |
| 11 | Examples: agent with skills ✅, several characters ✅; mixed adult / minor kept as a neutral test file (decision of 14 Oct.); VRM + clips, corporate, full consent → 1.1 | ⏳ |
| 12 | Cross-review, **spec frozen as 1.0** (structure freeze Wed. 14 Oct.), builder ⇄ CLI validated | ✅ (freeze on 14 Oct. as 1.0.0rc3 after two blind review passes; 46 negative files) |

## Phases

**Carried over to phase 1**: translation of the specification and of the check messages (EN first, then DE / ES / ZH / JA); the builder's interface is already in six languages.

### Phase 0 — Foundations (→ 31 October 2026) · « nothing is announced »

**Week 1 (9 → 17 Oct.) — skeleton and core**
- Creation of the repositories `cof`, `cof-cli`, `cof-builder`, `cof-vector`; `README`, `LICENSE`, `GOVERNANCE.md`, `CHANGELOG.md`, `rfcs/0001-container.md`.
- `cof/SPEC.md` = specification v0.2 reviewed; `schemas/manifest.schema.json` (provided) + `psyche`, `consent`, `permissions`; `docs/completeness-rules.md` (the KPI's rules); `docs/tags-rules.md`.
- `cof-cli`: `validate`, `pack`, `unpack`, `tokens`, computation of `completeness` and `targets_ready`, `import --png` / `export --png` (CCv3), `export --soul`.
- Example no. 1: a text-only character (4 KB); example no. 2: + views + 8 s of synthetic voice.

**Week 2 (18 → 24 Oct.) — descriptive codes v1 (structure + feasibility)**
- `cof-vector`: `vocabularies/contours-face-1.0.json` (contours ← MediaPipe indices), `face.vec.schema.json`, `extract.js` (photo → 478 pts → Bézier → normalisation), `render.js` (→ line + flat SVG), `measure.js`, `describe.js`. **Demo**: drag a photo → code → downloadable SVG. A feasibility test on 3 synthetic portraits, regeneration through ControlNet, a side-by-side comparison published in `examples/`.
- `cof`: vocabularies `fdv-1.0.json` (descriptive face), `hair-1.0.json`, `facs-arkit-1.0.json`, `lma-effort-1.0.json`, **`skeletons-1.0.json`** (OpenPose BODY_25 / COCO-18 / WholeBody, MediaPipe 33, VRM, Mixamo / Unity, Unreal / MetaHuman, SMPL-X, Anny, MHR → canonical skeleton); schemas `attitude.schema.json`, `pose.schema.json`, `skeleton.schema.json`.
- `cof-cli` / builder: pose extraction from a photo (MediaPipe Pose 33 → BODY_25), rendering of the « OpenPose stick figure » PNG for ControlNet.
- `cof-cli`: `voice measure` (F0, rate, pauses, HNR, jitter / shimmer through parselmouth / librosa) → `voice.vec.json` + `renderings` (sentence, SSML, Parler); `face.vec` in Python (mediapipe) for automation.

**Week 3 (25 → 31 Oct.) — builder v0 and examples**
- `cof-builder` v0: 7 screens, PNG / CharX / SOUL.md import, drag and drop of images / WAV / VRM, automatic detection (MediaPipe) → vector code + `auto` tags + 52 blendshapes, acoustic measurements, coherence checks (age, duplicates, budgets), **Build** options (size class, PNG→WebP / JPEG compression, media → code substitution, Opus for long voice), ancillary exports. Deployed on GitHub Pages; a single downloadable HTML file.
- Examples no. 3 (VRM + clips, standard), no. 4 (« corporate character »: a training avatar, corporate rights, `targets: agent-persona, video-realtime`), no. 5 (full consent flow, fictional).
- A complete review: spec, schemas, rules, examples consistent; `cof validate` green on the 5 examples; `cof-builder` produces a `.cof` that `cof-cli` validates (and the other way round).

**Exit milestone of phase 0**: spec v0.3 frozen for the launch; builder v0 usable by a non-technical person; a COF-Vector demo that runs; 5 examples; no component announced publicly (public but silent repositories).

### Phase 1 — Consumers and launch (1 Nov. → 15 Dec. 2026)

**November — the consumers**
- **Web viewer** (`cof-builder` in reading mode or a separate page): drag a `.cof` → card, views, vector SVG, `three-vrm` avatar, playback of the samples, chat through a small model (WebLLM or an API of the user's choice), voice through the browser's TTS or Kyutai Unmute. Deployed as a static Hugging Face Space.
- **Killer integration no. 1**: a **SillyTavern** extension « Import / Export .cof » (card + lorebook + voice through local TTS + gallery of views + derived SOUL) — an issue opened from the first week of November with a prototype.
- **Integration no. 2** (light): an **OpenClaw** plugin / script: `.cof` → `SOUL.md` + `IDENTITY.md` + avatar; and a template « system instructions + avatar » for OpenAI / Anthropic / xAI agents (`cof export --agent`).
- **Integration no. 3** (if time allows): a minimal Blender add-on « Import .cof » (extracts the VRM / GLB, applies name / licence / thumbnail) — the format becomes an *asset*.
- `cof-cli push/pull` OCI (ghcr.io); a C2PA sidecar through `c2pa-python` for PNG / WAV; an Ed25519 signature of the manifest.
- IANA registration of `application/vnd.cof.character+zip` (vendor tree, a light procedure).
- **Import of Character.AI exports** (a project opened on 4 November 2026, alongside the publication of 1.2): Character.AI filed for Chapter 11 on 12 October 2026 and its sale is expected at the end of November – early December; its users are looking to save their characters and their conversations. `cof import` and the builder will accept the files of the CAI Tools extension (PNG or JSON card, « Tavern » conversation, history as a zip), of PersonaText, the SillyTavern format and, with a tolerant parser, the zip of the official export (whose structure is not documented). The character becomes an ordinary COF character, with cautious rights (personal use, no redistribution or training); **each conversation becomes a single memory of the period kind**, `lived`, `personal`, `guarded`, with the transcript attached as text: the protections of personal data of 1.1 (never extracted, exported or shared without an explicit request) apply without any change of format. A mini RFC 0006 will fix the transcript convention. No AI at this step; later, as an option: distilling precise memories with the user's API key, never automatically, with a review. **Target calendar**: private branch and RFC on 5-6 November; CAI Tools and SillyTavern formats on 12 November; PersonaText also on the 12th (structure confirmed); the official zip as soon as a real file is available (around the 16th); builder on 22 November; documentation and Yann's tests on 25-28 November; publication (cof-cli 1.2.x or 1.3) **after 1.2**, before the sale closes.

**Launch (target date: 1 → 15 December 2026, as soon as viewer + SillyTavern extension + builder + 5 examples are aligned)**
- The same day: Show HN (« COF – an open container for AI characters: personality, voice, 3D, motion and consent in one file »), r/SillyTavern, r/LocalLLaMA, r/StableDiffusion, r/VRchat, r/aivideo; the SillyTavern / OpenClaw / VRM / ComfyUI Discords; X / Bluesky / LinkedIn; a long post FR + EN; a 4-minute video (builder → viewer → SillyTavern → ControlNet); submissions to *Awesome lists*.
- **Second wave (+1 week)**: a post dedicated to **COF-Vector** (« the SVG of the face ») with the demo photo → code → SVG → regeneration; it is the most « viral » content and it deserves its own wave.

**Indicators**: 10 third-party characters as `.cof`; 1 external contributor; 1 third-party tool that *reads* or *writes* `.cof`; 500 stars in all.

### Phase 2 — Depth, specialists, allies (January → April 2027)
- COF-Vector v1.0 with specialists (anthropometry, computer graphics, legal): depth from the 478 3D points and FLAME, complete `body.vec` / `garment.vec`, a public similarity metric, a `face.vec ↔ FLAME ↔ VRM` bridge.
- Engines: an open-source TTS that reads `voice/` directly (Chatterbox, Fish, Kokoro); a VRM viewer (VSeeFace); video mocap → `motion/` (SAM 3D Body / GVHMR) with a declared `rig`; a ControlNet / ComfyUI node « COF reference » that loads the SVG + prompt.
- Standardisation by layer: a *use case* « portable multimodal character » filed with the MSF WG Interoperable Characters/Avatars; exchanges with the VRM Consortium (extended `meta`); Khronos CATSG if confirmed; a `cof ↔ ARF` bridge at the ISO publication (early 2027).
- **Enterprise / AFCI angle**: a « corporate characters » pilot (training avatars, internal agents) — COF as a **portable compliance file** (art. 50, consent, corporate permissions); an AFCI workshop; an article in the newsletter IA & Conseil Interne; Hub France IA / Cap Digital.
- Morphological extension: first contour profiles for non-humans (`applies_to`), without touching the container.

**Indicators**: 2 independent implementations reading / writing; 1 platform that *exports* to `.cof`.

### Phase 3 — v1.0 and governance (H2 2027)
- Freeze of `cof 1.0` after two independent implementations and a public conformance test suite.
- Transfer of the governance to a neutral group; a « COF-compatible » mark; a candidacy as a *package* format with the groups that standardise the layers.

## Communication strategy (summary)

| Axis | Content |
|---|---|
| **Name & identity** | COF — Character Open File; `.cof`; a simple logo (a silhouette in a folder that closes); a « COF-compatible » badge; COF-Vector has its own visual (a face in lines) |
| **Key message** | « Complete AI characters in a single open file — portable, with their rights. » (revised on 15 Oct.: a file can hold several characters) |
| **Proof before words** | Never an announcement without builder + viewer + a real integration + 5 examples |
| **Two waves** | 1) the container (usefulness, lock-in, compliance); 2) COF-Vector (innovation, visual demo) |
| **Priority targets** | 1) roleplay / local LLM (SillyTavern, Risu, Chub); 2) VTubing / VRM; 3) AI image / video creators (ComfyUI, Kling, Runway) frustrated by lock-in; 4) agent authors (OpenClaw, GPTs, Claude, Grok); 5) companies / consultants — compliance |
| **Channels** | GitHub (source of truth), Show HN, Reddit (6 subs), targeted Discords, X / Bluesky / LinkedIn, a post FR + EN, a 4-minute video, the AFCI newsletter |
| **Rhythm** | a release every two weeks until the launch then monthly; one public RFC at a time; answers to issues within 72 h for the first 3 months |
| **Alliances** | SillyTavern / Risu maintainers (they carried CCv3), the VRM Consortium, Anny's authors (Naver Labs Europe, Grenoble), Kyutai (voice), ComfyUI (node), the MSF avatars WG, Hub France IA |
| **Defensible differentiation** | the rights / consent / tags / provenance block (regulatory) + COF-Vector (technical) |
| **Risks & answers** | *indifferent platforms* → open source first, where an import is a PR; *Khronos publishes `KHR_character*`* → referenced through `mapping_vocabularies`, no conflict; *NSFW / IP drift* → restrictive defaults, required age, `content` / `ip` slots, « safe » examples only; *solo maintainer* → written governance from day 1; *someone takes the window* → a tight calendar, public repositories (timestamping) from week 1 |

## Who does what — the split of work between Yann and Claude

| Claude (in the session, directly in the repositories if access is given) | Yann (guided steps, one by one) |
|---|---|
| Writing spec / schemas / vocabularies / rules, code of `cof-cli`, `cof-builder`, `cof-vector`, examples, tests, docs, posts FR / EN | Creating the repositories (or access), choices and decisions (names, scopes, defaults), user tests of the builder « without reading the docs », generating the synthetic example portraits / voices with his tools, making contact (SillyTavern, AFCI, Kyutai), publishing the posts, the video |

## The first 10 actions (to do now)

1. **Yann**: create the empty public repositories `cof`, `cof-cli`, `cof-builder`, `cof-vector` on GitHub (or a single `cof` monorepo if you prefer — recommended to start: *a single `cof` repository with folders `spec/`, `cli/`, `builder/`, `vector/`*, split later), and give Claude access through the session's GitHub connector.
2. **Claude**: put in spec v0.2, schemas, an example, `GOVERNANCE.md`, `CHANGELOG.md`, `rfcs/0001`.
3. **Claude**: code `cof validate` / `pack` / `unpack` / `tokens` / `completeness` (Python).
4. **Claude**: code `import --png` / `export --png` (CCv3) and `export --soul`; tests.
5. **Claude**: `cof-vector`: `contours-face-1.0.json`, `extract.js`, `render.js`, a photo → SVG demo.
6. **Yann**: produce 3 synthetic portraits (front, and if possible profile) + 2 short synthetic voices for the examples; test the COF-Vector demo and say what « does not look like it ».
7. **Claude**: vocabularies FDV-1.0, HAIR-1.0, FACS↔ARKit-1.0, LMA-Effort-1.0; `voice measure`.
8. **Claude**: builder v0 (7 screens, Build, compression); **Yann**: a test « without reading the docs », feedback.
9. **Claude**: examples no. 3–5; a global coherence review; spec v0.3 frozen.
10. **Together**: prepare November — a SillyTavern issue with a prototype, the web viewer, posts, a video; set the launch date between 1 and 15 December.
