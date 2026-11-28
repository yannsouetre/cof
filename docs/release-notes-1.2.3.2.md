# COF 1.2.3.2 — release notes (6 December 2026)

**An update of 1.2.3: an AI check that never blocks, characters that are not human-shaped, and memories that come back when you name them.** Tools only, no change to the format — a 1.2.3.2 tool reads and writes exactly the files a 1.2.3 tool does, and `cof: "1.2"` stays what a file declares.

▶ [Open the player](https://yannsouetre.github.io/cof/player/) · [Create a character](https://yannsouetre.github.io/cof/builder/) · [Changelog](https://github.com/yannsouetre/cof/blob/main/CHANGELOG.md)

## The hard rules, in plain words

COF has three hard rules: nothing intimate, nude or sexual with a minor character, declared or detected (an age that is not declared counts as a minor's); the consent of real persons; the rights of licensed characters. This update changes how some of them are applied — never to loosen them.

- **An AI check never refuses a build; it asks for your commitment.** In the builder's Checks, « Check: Heuristic | By AI » lets your own AI look at each preset's pictures. When it thinks a picture in a preset with intimate content could show someone under 18, a window says so in its title, and you choose: « Review this preset », or « I confirm: this character is an adult ». Your answer is recorded in the file, with the date and the model. An AI can be wrong — a young-looking adult, a drawing — so its opinion alone never stops you; an age under 18 written in the file still does, exactly as before.
- **A character that is not human-shaped can be illustrated without an age.** A bird, a robot or a living cloud (SPEC § 2.2) with no declared age can now use « Illustrate » in the player. Everything intimate stays impossible for it, exactly as for a minor; an elf, an anthropomorphic animal, a character whose shape is not known and any age under 18 are unchanged. A robot whose age says 5 is a minor: the number you typed wins. Its image request carries only its own look (its species and appearance description), never the conversation.
- **Flagged conversations stay out of young presets, whatever their age.** In a preset of a minor or of unknown age (or a group with one), « Resume a conversation » refuses a conversation flagged at import, marked explicit, or whose words look intimate — with one reason, for a conversation saved in the file, a transcript or a SillyTavern chat alike. A conversation saved before 1.2.3.1, which carries no flag, is not brought to mind there either when its words look intimate; the builder proposes to flag it (« to review », never automatic), and remembers it when you remove a flag on purpose: it proposes it again only if the conversation's text changes. « Integrate as a memory » tells the model the rule in such a preset, and drops a proposal whose words look intimate — with one line saying so. Every one of these checks reads the words with the same keyword pass as the rest of the tools (« they made love » is caught, not only « naked »).
- **Two real persons of the same name are never merged into one.** When two files each hold a full real person of the same name with two different consent records, `cof merge` keeps them as two characters, each with its own consent and proof, and says so — and how to join them by hand: give both the same consent record, then merge again. Before, the merge kept the first file's consent only.
- **What a real person excluded is never used.** A consent record can list scopes the person excluded; no tool read that list. Now a scope listed there is never honoured, even if it is also granted, and the builder and `cof validate` point out the contradiction.
- **« Original » with a work named is « not original »** in every command that writes a file (`cof pack`, `cof merge`, `cof extract`, `cof import`, `cof draft build`, `cof rights person`, `cof age`, `cof memory add`, `cof psyche add`), as the builder already does, with one line saying so.
- **The AI check never sends a minor's nude or intimate pictures.** It does not start while the usual Checks report an error; the nude or intimate pictures of a preset that is not « Adult » are never sent; those of an adult preset only if you tick the box of the window before sending. A finding of severity « illegal » written in a file by someone else (a reviewer, a platform, another tool) still refuses the build: only your own check asks for your commitment, and a confirmation holds for the pictures you saw — a new picture is asked again.
- `cof import --adult` with a single character and no avatar now records your declaration (« adult, no specific age »); it was lost.
- **1.2.3.2 follows every rule of 1.2.3.1.** A character's own content flags no longer say « nudity » or « sexual » when it has no adult preset (none of that content is written for it). The import page flags a conversation whose words look sexual, as `cof import` does, and does not write it while the preset is not « Adult », saying so under « This preset is… ». In a minor's or unknown-age preset, « Integrate as a memory » does not keep a conversation whose words look intimate.

## The builder

- **« Check: Heuristic | By AI »** in the Checks, with a « ? » that says what is sent. Nothing leaves before a window that says how many presets and pictures will be sent and that it uses your key's credits (« Don't ask me again during this session »). One request per preset, a progress line, a way to stop; a provider's error is said and never loses the usual results.
- The AI check reads a preset's age exactly as the tools read the file (« Minor », a photo's default age, a real person: no adult age is sent unless you declared it).
- **The AI reads the age alerts of the texts.** When the usual check says « declared age 34, but the text suggests a minor (« 16-year-old ») », the AI says whether the passage is about the character or someone else (« probably a false alert, it is about her daughter ») — the line stays, at the same level.
- **Fewer false age alerts**: « fifty-eight-year-old », « untersucht an Bord », a name in katakana such as « フロリモン » or « カロリー », « Beatriz, 3,2 kilos » or « 7 h 10 » no longer read as a child; every true detection is kept.
- **A real person's voice**: when you add the voice of a character declared a real person, a line next to it says when the consent lacks « voice synthesis ».
- The settings and the guide call the AI check by the same name as the Checks.

## The player

- **The memories a message names come to mind.** « Tell me a childhood memory » now brings back the memories of her childhood, even when the word is written nowhere in them; a period of life (childhood, teenage years, « when you were twenty »…), a person, a place or a tag of the file is understood in the six languages. « What she has in mind » says why a memory came. The published selection rule does not change.
- An adult preset says that the character's intimate pictures exist (the player never shows them).
- « Illustrate » sends the conversation's context in whole sentences, without the role-play asterisks (for a preset with a declared age).
- The builder's « Défaut » preset reads in your language; a long summary ends at a word with « … »; the footer links back to the home page.

## The command line, the explorer and the import page

- `cof pack` keeps the order of your languages (the first is the default), leaves the folder's manifest untouched when it refuses to pack, and the compression check no longer refuses small repetitive files while every command that unpacks now refuses an archive that would expand beyond reason, before writing anything; `cof extract` names the source file's licence mark; `cof validate` warns on a file that is neither an asset nor a sub-file.
- The explorer shows the content flags in words, a decimal age in your language's way (« 34,5 »), a conversation's actions in italic, and refuses an archive that would expand beyond reason (the same rules as `cof validate`, at most 256 MiB in memory).
- **The import page says « Adult | Minor », as the builder.** The box « Adult, no specific age » is replaced by the builder's two positions and rules: « Adult » by default, recalled in the builder's window « Build the .cof? » before the file is written; no default when the card suggests a minor; an age you type decides (« 17,9 » reads 17.9), and the builder's last check runs on the file before it is written. It also warns, as `cof import --age` does, when an adult age is given to a card whose text suggests a minor (never blocking).
- **Small fixes passed from 1.2.3.1.** « Export the .cof » of one preset of a two-character file keeps the other character's identity record (its name, « fictional » and rights, none of its content) when a kept memory names it, so the exported file is valid. The explorer shows the age the other tools read and badges for the psyche nodes the preset applies; a card export's refusal names the first error; the import page's tab title follows its language; on a copy of the site opened from the disk, the links between the pages open the pages.

## Known issues

- Everything listed under « Known issues » in the [1.2.3.1 notes](release-notes-1.2.3.1.md) still applies, except `cof merge` of two real persons of the same name, corrected (see « The hard rules, in plain words »).

## How to get it

- **The pages**, nothing to install: the [player](https://yannsouetre.github.io/cof/player/), the [builder](https://yannsouetre.github.io/cof/builder/), the [explorer](https://yannsouetre.github.io/cof/viewer/) and the [import page](https://yannsouetre.github.io/cof/import/).
- **The command line**: `pip install --upgrade cof-cli` (version 1.2.3.2).
- Files written with 1.2.3 or 1.2.3.1 open unchanged; nothing to convert.

Full history: `CHANGELOG.md`. Feedback: GitHub issues.
