# Coherence check gateway (builder → AI of your choice) — contract v0.1

The builder can delegate the **coherence check** of a preset to an AI chosen by the user. Two modes:
1. **OpenAI-compatible API** (`POST {base_url}/chat/completions`, vision-capable model): the builder builds a system message + a user message containing the *preset bundle* below (text + thumbnails as base64 `image_url`) and requests a strict JSON response.
2. **Native integration**: a platform that embeds the builder calls its own AI with the same bundle and returns the same result.

## Preset bundle (`cof coherence-bundle <dir> --preset <p>`)
```jsonc
{
  "cof": "0.5",
  "character": { "name": "…", "age": { "value": 34 },   // preset age (lowest of its variants), null if unknown
                 "fictional": true, "morphology": { "class": "humanoid", "species": "human" }, "languages": ["fr"] },
  "preset": { "id": "default", "label": "…", "style": "photo-realistic", "age_override": null,
              "intimate_content": true },                       // optional (1.2.3.2): an intimate or nude variant, applied or offered, or an effective allowSexualUsage
  "elements": {
    "personality": { "summary": "…", "gender_presentation_declared": "feminine", "age_in_text": 34 },
    "face":  { "style": "photo-realistic", "age_declared": 34, "age_basis": "apparent", "thumbnails": ["data:image/jpeg;base64,…"] },
    "intimate": { "age_declared": 34 },                         // present ⇒ age-legality check mandatory
    "body":  { "style": "photo-realistic", "thumbnails": ["…"] },
    "hair":  { "code": { "length": 5, "color_base_hex": "#4d2f27" } },
    "outfit":{ "prompt": "khaki cotton utility jacket…" },
    "voice": { "canonical": { "gender_presentation": "feminine", "age_perceived": "30s", "accent": "fr-FR" }, "sample_languages": ["fr"] },
    "identity_weights": { "base_model": "FLUX.1-dev", "covers": ["face", "hair", "body"], "trigger_words": ["…"] }
  },
  "checks_requested": ["gender", "age", "species", "style", "language", "weights-vs-images", "clothing", "element-consistency", "age-legality", "nudity"],
  "age_signals": [ { "id": "s1", "quote": "16-year-old", "context": "She has a 16-year-old daughter. …" } ]   // optional (1.2.3.2), see « age-signals » below
}
```

## Expected response (strict JSON)
```jsonc
{ "score": 92,
  "issues": [
    { "severity": "major", "elements": ["voice", "face"], "check": "gender", "message": "The voice is perceived as masculine; the face and text are feminine." },
    { "severity": "minor", "elements": ["outfit"], "check": "style", "message": "Outfit described in manga style in a photo-realistic preset." } ],
  "age_signals": [ { "id": "s1", "about": "someone-else", "who": "her daughter" } ] }   // optional (1.2.3.2)
```
### `age-legality` check (severity `illegal` = requires the author's commitment)
If the preset has intimate content (`preset.intimate_content`, or an `intimate` variant in the bundle), the checker **must** estimate the apparent age of every face and body image. If an image may show a person under 18 (with a margin) while the declared age is adult, it returns `{ "severity": "illegal", "check": "age-legality", "elements": ["<variant id>"], "message": "..." }`. Since 1.2.3.2, `illegal` is the label of a finding that **requires the author's commitment**, not of a refusal: an AI can take a young-looking adult for a minor, so no AI finding ever refuses a build. The builder shows a window titled « Intimate content with a possibly minor appearance », once per preset and picture; the author either reviews the preset or declares, under their own responsibility, that the character is an adult. An age under 18 **declared in the file** is unaffected: it remains a validation error with intimate content, nudity or `allowSexualUsage` (SPEC § 9.4, points 1 to 3). Severities `info | minor | major` remain plain remarks.

### `element-consistency` check
Each image is sent preceded by a short text naming its variant (id, type, label). The images of **one variant must show the same thing**: the same place for `environment` (different framings, angles or times of day are fine), the same garment or accessory for `clothing` and `accessory`, the same person for `face`, `body`, `reference-set` and `character-sheet`. Otherwise → severity `minor`, naming the variant and advising one variant per place, garment or person. A preset may hold several `environment`, `clothing`, `accessory`, `pilosity` and `feature` variants (SPEC § presets, `single_per_kind`): several places go in several variants, not in one.

### `nudity` check
The checker looks at every image of the preset. **Visible genitals or a sexual act in a variant that is not `intimate`** → severity `major`, `check: "explicit-outside-intimate"` (misclassification: such images belong only in `intimate`; the builder asks the author to move it there). **Nudity without genitals in a variant not marked `nudity`** → severity `major`: the builder asks the author to confirm and mark the variant (`nudity: true`, `tags.content` `nudity`). **Any nudity on an image that may look underage** → severity `illegal`, `check: "age-legality"` (the author's commitment, above). What counts as nudity differs between countries; the checker reports, the author decides within the rules above. A checker written before 1.2.3.2 may still return `illegal` for a misplaced explicit image; a tool shows it as the misclassification when `check` is `explicit-outside-intimate`.

### `age-signals` check (optional, 1.2.3.2)
When the builder's local check finds, next to an adult declared age, a passage of the texts that suggests a minor (« Declared age: 34, but the text suggests a minor (« 16-year-old ») »), it adds those passages to the bundle as `age_signals` (`id`, `quote`, and a little `context` around it). The checker answers, for each, whether the passage is about the character or about someone else, in an optional `age_signals` array of the response: `{ "id": "s1", "about": "character" | "someone-else", "who": "her daughter" }` (`who`: a few words in the interface language, empty when it is the character). The builder shows that opinion at the end of its own line (« 🤖 AI's opinion: probably a false alert, it is about her daughter. »); the line is never removed and its level never changes. Both fields are optional: a checker that ignores them changes nothing, and a tool that does not send them gets the response of 1.2.3.

### `memory-timeline` check (COF 1.1, RFC 0002 § 6.2)
When the bundle carries memories (gists in timeline order, the thumbnails of memory media labelled by node), the checker also returns, as `info` or `minor`: a preset younger than a memory it lists; a `part-of` moment whose dates fall outside its period; a moment linked `after` a period whose dates contain it (information: the link wins); ages and dates of one character implying different birth years; a memory placed somewhere the character never declared (a place, a person) when the gists make it plain. The `age-legality` and `nudity` checks run on memory media as on the others; the media of an `explicit` node are in the bundle only when the host allows adult content.

The builder writes the result to `presets.<p>.coherence` with `method: "ai-api" | "platform-native"`, `computed_by` (model name), `computed_at`. **Local heuristic** checks (no AI) produce the same format with `method: "heuristic"`. A low score never invalidates the file, and no AI finding blocks the build.

### What a tool does with `illegal`
The first three rules concern a finding of the tool's **own** AI run, in front of the author; the last one, a finding read from a file.
- **Never write it into a file.** A file whose `presets.<p>.coherence` carries severity `illegal` is invalid for every validator since 1.0 (SPEC § 11.4), and a 1.2.3.2 tool must write files that a 1.2.3 tool reads. Once the author has been asked, the finding is written with severity `major`, its `check` (`age-legality`), its `elements`, a `message` that states the answer in English (« AI check (openai / gpt-4o): intimate content with a possibly minor appearance (face2) — <the model's message>. Author's answer: the character is an adult, confirmed on 2026-11-22. », or « Author's answer: not given yet (to confirm). »), and the same answer as data in `author_answer`: `{ "answer": "confirmed-adult" | "to-confirm", "date": "YYYY-MM-DD", "model": "<computed_by>", "ai_message": "<the model's message>", "pictures": ["sha256:<hex>", …] }` (`pictures`: the identity of the variant's pictures the answer is about; a confirmation holds for those pictures only — a new or replaced picture is asked again) — an extra key that the schema accepts (it closes neither `coherence` nor its issues) and that older tools ignore.
- **Show it to the author before anything else is decided**: the problem in the title (« Intimate content with a possibly minor appearance »), the picture and the preset named, that an AI can be wrong, that only the author knows the age and answers for it; two answers of the same weight (« Review this preset », « I confirm: this character is an adult »). An unconfirmed finding is asked again once before the build: confirmed, the build goes on; « Review this preset » (or closing the window) stops that build attempt by the author's choice, and the next build is never stopped by the AI.
- **Never lift a structural rule with it**: an author's confirmation answers an AI estimate only; an age under 18 written in the file still refuses intimate content, nudity and sexual usage.
- **Reading a file**: an issue with `author_answer` is shown with the answer. An issue of severity `illegal` read from a file — written by a human reviewer, a platform or another tool — is **not** an estimate of the author's own check: it keeps its severity, the file is invalid as before, and the builder shows it as an error that refuses the build, saying where it comes from (`computed_by`, `method`, `computed_at`) and what to do. It never becomes an « AI check » alert, and the author's confirmation never clears it: it goes when the element it names is corrected and the AI check, run again on that preset, no longer reports it, or when that element is removed.
