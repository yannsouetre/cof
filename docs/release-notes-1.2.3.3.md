# COF 1.2.3.3 — release notes (13 December 2026)

**An update of 1.2.3: rights that follow each character, a common top bar in the three tools, and a command line that never overwrites or crashes without a word.** Tools only, no change to the format — a 1.2.3.3 tool reads and writes the same format (1.2) as a 1.2.3 tool, and `cof: "1.2"` stays what a file declares.

▶ [Open the player](https://yannsouetre.github.io/cof/player/) · [Create a character](https://yannsouetre.github.io/cof/builder/) · [Changelog](https://github.com/yannsouetre/cof/blob/main/CHANGELOG.md)

> **Two changes can surprise you.** Both concern a file with several characters.
>
> 1. **A licensed character without rights of its own.** A character other than the default whose card names a work (it is not your original creation) used to borrow the file's rights. From this version, when you build the file, it gets the most closed rights instead, until you state its own. While they are closed, « Open in the player » refuses the file and names that character; in the built .cof, the player refuses that character and `cof export` refuses to make a card of it. « Build » still writes the .cof, for your personal use, and says so. **What to do:** at the Rights step, choose that character, tick « This character has its own rights » and set the rights its rights holder grants you — embodiment « everyone » to play it, modification allowed to export it and to use « Open in the player ». Or, if the character is in fact your own creation, set « Intellectual property » to « original character » on its card.
> 2. **A real person as a second character.** Consent is now checked for every character of the file, not only the default one: a real person without valid consent, wherever it is in the file, blocks « Open in the player ».
>
> A file with a single character is not affected, and a .cof built with an earlier version plays as before until you build it again. Such a file names the work for the whole file, not for one character: when you reopen it in the builder, every character other than the default without rights of its own is treated as in point 1 until you state its rights or remove the work from its card.

## The hard rules, in plain words

COF has three hard rules: nothing intimate, nude or sexual with a minor character, declared or detected (an age that is not declared counts as a minor's); the consent of real persons; the rights of licensed characters. This update changes how some of them are applied — never to loosen them.

- **The rights follow each character in a file with several characters.** A licensed character (its card names a work) never gets a right its author did not state for it. Until now, a licensed character other than the default, without rights of its own, borrowed the file's rights (those of the default character). It now gets the most closed rights (modification prohibited, embodiment by the author only, …; the file's age rating and minimum user age are kept), written as its own in the file, and a line under the character list counts such characters. While its rights stay closed:
  - « Open in the player » refuses the file, with that character's name and the reason, and the player refuses to embody that character in the built file;
  - « Build » writes the .cof and says, after the character's name, « licensed, no rights stated. This .cof stays possible for personal use; the character can be neither played nor exported. State its rights at the Rights step. »;
  - exported alone (« Export a character (.cof) »), it carries the most closed rights, and `cof export` refuses to make a card of it;
  - made the default character (the « default » radio, or the deletion of the default), it gives the file the most closed rights: the PNG card, SOUL.md and the player stay blocked, and `cof export` refuses the built file.
  « This character has its own rights » opens its rights closed (« The most closed rights to start with: choose below the ones the rights holder grants. »); the blocks are lifted by the rights you then choose: embodiment « everyone » lets the player embody it, modification allowed lets it be exported and opened from the builder. No new field in the format.
- **The « default » radio moves the rights with their characters.** Each character keeps exactly the rights it had — nothing is widened or narrowed, and one line says how many kept their own. Deleting the default character works the same way. After the radio, « Build » writes a file `cof validate` accepts (the default preset follows the default character). Every character written is checked, not only the default one: the Checks count the other characters that block the player, and a real person without valid consent as a second character is blocked the same way.
- **A file of several characters with one licence mark**: when the file names a work without saying for which character, a character without rights of its own is still blocked, but is described as « carries the work named by the file », with the way out: state its rights, or remove the work from its card if it is original.
- **« Not original » with no work named warns and never blocks**, as before — that is how every card of unknown origin is imported. The Checks and the window before building now say « Character declared not original, with no work named: the file will be marked as protected. Name the work or state your rights at the Rights step. »; the player still refuses to embody such a character unless its embodiment right is « everyone ». Only a named work blocks.
- **A young preset's primary image is never a nude or intimate image.** For a preset under 18 or of undeclared age, neither the automatic choice, nor an inherited image, nor the preset's own choice can be such an image; a preset that applies only such images gets no image, never its adult parent's portrait (`cof-cli` and the builder's card and SOUL.md exports alike). An adult preset keeps its images; a child preset that redeclares its appearance now shows its own image instead of its parent's.
- **Safer requests and pages.** The AI layer of the builder and the player refuses every redirection, so a prompt never follows a 3xx to another address (the hint of an unreachable « Other online service (OpenAI-compatible) » says to give the final address). The explorer's embed mode takes a file only from the page that framed it, and the builder's graph preview sends the file only to the explorer of its own origin. The pages follow a preset's `extends` only to the file's own presets, as `cof-cli` does.
- **`cof merge` keeps each voice with its own consent.** A merged voice profile's `consent_asset` follows its own character (it could name the first character's consent record); the builder's « Import a character (.cof) » does the same.

## The builder

- **A common top bar** in the builder, the player and the explorer: what is open on the left, the tool's name at the centre, on the right the icons each tool has, in the same slots in the three tools — 📖 Guide (in the advanced mode) · 🏠 Home · ☀️/🌙 · the language pill · ⚙ Settings in the builder; 🏠 Home · ☀️/🌙 · the language pill · ⚙ Settings in the player; 🏠 Home · ☀️/🌙 · the language pill in the explorer — named in their tooltips and for screen readers. On a narrow screen the bar gives way in one order instead of covering itself. The version moved to the foot of ⚙ Settings (« COF Builder · format 1.2 · tools 1.2.3.3 · builder 1.2.3.3 · page … »); the builder's own number now follows the tools' version. The header's « Open a .cof » is gone: the home page's « 2 · Open a .cof » does the same, and 🏠 on an untouched builder opens the home page at once.
- **Images**: an unreadable image is reported as soon as it is added, in words that fit the mode; an image put right on disk is checked again; an SVG (such as the kit's portraits) is kept as a PNG drawn by your browser — its script never runs, only its pixels enter the file.
- **Guided mode**: the same image given twice is reported and added only if you confirm; refused files are each named; the end screen shows your character's thumbnail; a removed image or recording counts as a change.
- **Touch screens and keyboards**: a line says nothing is saved until the file is built; no more zoom at every field on iOS; larger check boxes and buttons; windows that fit Safari's visible height; drop zones, fields and windows reachable and named for keyboards and screen readers; native controls follow the dark theme.
- **Smaller changes**: « Build the .cof? » says how many presets the file holds; a preset identical to another is reported in the Checks; « Adult, no specific age » has a « ? » that explains it by touch and keyboard; the size badge says « not built »; « Narrative archetype » names the principal archetype (and « (optional) Secondary narrative archetype 1 / 2 »); a described voice is cut at its commas, and a kit voice's age band that contradicts an adult's typed age is left out; rebuilding an opened file keeps the order of its memory and psyche lists; the COF.md the builder writes is the same as `cof-cli`'s; « Build » works on a page served over plain http on a local network.

## The player

- **The item selector**: one pill with the portrait, the name and the preset opens the list of the file's characters — the preset changed on a character's line, a box to tick each for a group scene. It always says « — minor » or « — no age » for such a preset, and adds no rule of its own: the age gates, consent and rights notices and the prompt sent are those of the former lists.
- **« Illustrate »** asks for a landscape picture (Gemini no longer chooses a shape itself), shows a tall picture whole on a low screen, and keeps the scene's capitals.
- After « Open in the player », the model box says why a model is asked and where the demonstration is; the local-model provider waits for your address before reading its model list; a model never tested or refused shows « ⚠ not tested » / « ✗ Connection refused » in the bar; screen readers hear the new reply only, not the whole conversation again.

## The explorer and the import page

- The explorer gets the common bar and a 🏠 Home button; a file that is not conformant is reported in one line above the presets (and still shown); a revised psyche node links to its revision and back; a very old character's strip of years is readable; « Open in the player » no longer sends a file you have closed; the tab icon works offline.
- Every page says, in its language, when the browser is too old for it, instead of staying inert. The import page writes Spanish quotation marks «x».

## The command line

- **An existing output is no longer replaced without asking**: `unpack`, `extract`, `merge`, `export`, `draft build`, `embed-text`, `psyche text --out` and `psyche propose --out` refuse an existing file or a non-empty folder; add `--overwrite` to replace it, as 1.2.3 did. `pack` and the in-place editing commands are unchanged. Scripts that re-export to the same path need `--overwrite`. `cof import` of a card also refuses a folder that is not empty (it has no `--overwrite`: give it a new folder).
- **No more tracebacks**: a damaged or hostile archive, a manifest with fields of the wrong type, or a corrupt member of a platform export is refused or skipped with one sentence and a non-zero exit.
- **`cof pack` is stable**: packing a folder that has not changed gives the same `.cof` byte for byte and leaves its manifest alone; it never packs its own output or a leftover temporary folder, and a failed pack keeps the previous `.cof`.
- `cof extract` gives the same id to the same extraction; `cof merge` follows renames inside a variant's own files and keeps two assets as one only when their bytes are the same; `cof merge --json` and `cof extract --json` write one JSON document; the agent exports say when the lorebook is not carried; `cof tokens` is fifty times faster on a file of 5 000 memories, `cof validate` takes a third less time.

## Translations and documents

- Spanish now addresses you as « tú » everywhere; German, Chinese and Japanese wordings corrected (« Bauen », « token », 「が原因で」…).
- The specification says what the reference tools write today and where the 1.1 and 1.2 additions are specified; six documents that were in French only are now in English, their French kept beside them.

## Known issues

- On a page served over plain http on a local network, « Build » works, but the creation from a text, a card or a file does not yet: use the site or a copy opened from the disk.
- On a touch screen the builder keeps no draft: leaving the page or switching to another app can lose unbuilt work (a line says so).
- Everything listed under « Known issues » in the [1.2.3.1 notes](release-notes-1.2.3.1.md) still applies, except what [1.2.3.2](release-notes-1.2.3.2.md) and this version correct (the player's two-line header, building over plain http, the drop zones from the keyboard, Spanish mixing « tú » and « usted »).

## How to get it

- **The pages**, nothing to install: the [player](https://yannsouetre.github.io/cof/player/), the [builder](https://yannsouetre.github.io/cof/builder/), the [explorer](https://yannsouetre.github.io/cof/viewer/) and the [import page](https://yannsouetre.github.io/cof/import/).
- **The command line**: `pip install --upgrade cof-cli` (version 1.2.3.3).
- Files written with 1.2.3, 1.2.3.1 or 1.2.3.2 open unchanged; nothing to convert.

Full history: `CHANGELOG.md`. Feedback: GitHub issues.
