# Design notes — after phase 0 (handover)

> French version: [design-notes-phase0.fr.md](design-notes-phase0.fr.md). A historical note: what it calls « still to decide » was decided later, in `spec/SPEC.md`, the RFCs and the CHANGELOG.

Written on 10 October 2026, after v0.5 of the format and step 7 (the sub-file schemas). These notes are for whoever takes over steps 6, 8, 9, 11 and 12: they record the ideas, the known pitfalls and the decisions still to be made, with a recommendation each time. The decisions **already made** are in `spec/SPEC.md`; this document repeats them only when a next step depends on them.

Principles that guided everything so far, to keep as a compass:
1. **Nothing encrypted, nothing hidden**; protections are validation rules and reader contracts, never obscurity.
2. **Age is a property of the representation**, not of the identity; the protection rules apply per preset.
3. **Two preset regimes**: combination (what the preset *is*) and library (what it *can* use).
4. **The format structures what it can check, AI checks the rest** (coherence, age legality); a severity `illegal` blocks, everything else informs.
5. **Compact codes > heavy media > text**, but a code enters the standard only if an open tool can regenerate it and a human can read it (the lesson of the abandoned vector mesh).

---

## Step 6 — Formal vocabularies

### 6.1 `skeletons-1.0.json` (high priority: steps 9 and 11 depend on it)
- One entry per skeleton, conforming to `skeleton.schema.json`: `openpose-body25`, `coco-18`, `coco-wholebody-133`, `mediapipe-pose-33`, `h36m-17` (2D); `VRMC_vrm-1.0` (humanoid bones), `unity-humanoid`, `mixamo`, `ue-mannequin`, `metahuman`, `smplx-1.1`, `anny-104`, `anny-163`, `mhr` (3D).
- **COF canonical skeleton** = the subset common to all: `hips, spine, chest, neck, head, l/r_shoulder, l/r_elbow, l/r_wrist, l/r_hip, l/r_knee, l/r_ankle, l/r_foot` (+ `nose, l/r_eye, l/r_ear` for 2D). Each joint of each skeleton points to a canonical joint or `null`. Do not try to cover fingers and face in the canonical skeleton in v1: they go into the `hands` / `face` of `pose.json`.
- Pitfall: MediaPipe 33 → BODY_25 is not a bijection (`MidHip` and `Neck` are **computed** as midpoints). The vocabulary must carry rules such as `derived: { "from": ["l_hip","r_hip"], "op": "midpoint" }`, otherwise step 9 reinvents the conversion.
- Pitfall: axis conventions (Y-up vs Z-up, forward ±Z) and rest pose (T vs A) are the first cause of « broken » clips between VRM, Mixamo and SMPL-X. They are in the schema; fill them **all**, even when it looks obvious.

### 6.2 `lma-effort-1.0.json`
- The 8 effort actions with their triplet (space, weight, time): float (indirect, light, sustained), punch (direct, strong, sudden), glide (direct, light, sustained), slash (indirect, strong, sudden), dab (direct, light, sudden), wring (indirect, strong, sustained), flick (indirect, light, sudden), press (direct, strong, sustained). The vocabulary serves to **validate** the coherence between `effort.dominant_action` and the 4 axes (a `glide` with `weight: +0.9` is an inconsistency to report as `minor`).
- Provide for each action 2–3 **text renderings** (fr, en) usable as they are in a video prompt or an agent instruction: that is what makes the code useful without a dedicated engine.
- Shape (rising / sinking / spreading / enclosing / advancing / retreating): same structure.

### 6.3 `facs-arkit-1.0.json`
- A table FACS AU ↔ ARKit 52 ↔ Unified Expressions ↔ VRM presets (`happy, angry, sad, relaxed, surprised, aa, ih, ou, ee, oh, blink…`). The visemes are there too (ARKit `jawOpen`… ↔ Oculus 15 ↔ Preston Blair).
- Do not claim an exact correspondence: carry a field `fidelity: exact | approximate | none` per pair. Engines use it to decide whether they remap or ignore.

### 6.4 `hair-1.0.json` and `fdv-1.0.json` (descriptive face)
- HAIR: the schema `hair.schema.json` already fixes the 0–9 scales. The vocabulary adds the **labels** for each step (fr/en), the correspondences to the Andre Walker scale (1a–4c) and to prompt terms (`"curl 7" → "tight curls"`), plus a closed list of hairstyles (`loose, bob, lob, pixie, braids, box-braids, locs, bun, ponytail, undercut, mohawk, afro, twists, cornrows, buzz…`).
- FDV (face descriptive vocabulary): **stay descriptive and prompt-oriented**, not anthropometric. Proposed axes: face shape (oval, round, square, heart, long, diamond), eyes (shape, spacing, eyelids), eyebrows, nose (length, width, bridge), mouth (thickness, width), chin / jaw, cheekbones, marks (freckles, moles, scars, wrinkles by area), glasses excluded (an accessory). Each axis = closed values + a prompt rendering fr/en. The aim is that `face.json` (not yet in a schema) can be **written by hand** and **read again by a human**. Do not bring coordinates back.
- `face.json` to put into a schema right after (it is missing from the list of 11): `fdv` (vocabulary values) + `renderings.prompt` + `age` (already on the variant, do not duplicate).

### 6.5 Writing rule common to the vocabularies
- A JSON file `{"id","version","license":"CC0-1.0","terms":[...]}`, each term with `id` (kebab), `label` `{fr,en}`, `prompt` `{fr,en}` optional, `maps` optional (to other vocabularies, with `fidelity`). A generic `vocabulary.schema.json` would be worth it, to validate them all the same way.
- `vocabularies/README.md` lists them; `docs/tags-rules.md` says which feed `tags.auto`.

---

## Step 8 — `cof voice measure` (acoustic measurements → `voice.vec.json`)

- Recommended stack: **parselmouth** (Praat) for F0, jitter, shimmer, HNR; **librosa** for rate and pauses (energy VAD + threshold); no heavy model in v1. All optional (`pip install cof-cli[voice]`).
- Output `voice.vec.json` (to put in a schema: `voice-vec.schema.json`): `f0 {median_hz, p10, p90, range_semitones}`, `rate {syllables_per_s (approximated by energy peaks), words_per_min if transcribed}`, `pauses {ratio, mean_s}`, `quality {hnr_db, jitter_pct, shimmer_pct}`, `loudness {lufs_integrated}`, `measured_on [asset ids]`, `tool`, `version`. Then a **projection** onto the canonical profile: `pitch.range` (very-low < 100 Hz … very-high > 250 Hz for an adult voice, adjusted by the declared `gender_presentation`, never inferred), `rate` (slow < 3 syl/s … fast > 5.5), `timbre` (breathy when HNR is low, etc.).
- **Coherence rule** to add (CLI + builder, `minor`): the gap between the declared `canonical.pitch.range` and the measured `voice.vec.f0`, and between `age_perceived` and the preset's age.
- Pitfall: synthetic samples (TTS) have abnormally low jitter / shimmer; report `info: "probably a synthetic sample"` rather than conclude.
- `renderings`: a descriptive sentence, an SSML fragment (`<prosody pitch="…" rate="…">`), a Parler-TTS style description. These renderings serve the engines without cloning; they are worth more than the raw figures.

---

## Step 9 — Pose from a photo → `pose.json` + « stick figure » rendering

- MediaPipe Pose 33 (already installed in the Python 3.11 venv `~/.venv-mp`, wheel 0.10.14 with embedded models, because model downloads are blocked) → conversion to `openpose-body25` **through** `skeletons-1.0.json` (step 6.1) → normalised `pose.json` → ControlNet PNG rendering (OpenPose standard colours and widths: 18 colours on the wheel, limbs as 4 px strokes at 512, 4 px points; black background).
- Normalisation: coordinates in the original frame [0,1] + `aspect`; do not crop to the bounding box (the position in the image is lost, and it is useful for recomposing).
- In the builder (JS): no MediaPipe to load (heavy dependencies, CDN) — the builder **consumes** a `pose.json` or lets the CLI produce it. The stick-figure rendering on a canvas is trivial on the builder's side (a few dozen lines): to do, it makes the pose library visible.
- Variant `posture/photo` with `use: pose-only`: the CLI must be able to extract the pose **and** offer to keep only the `pose.json` + rendering (removing the photo): that is the « only the pose matters » use case, and it lightens the file.
- Pitfall: sitting poses or poses partly out of the frame → joints with confidence 0; the rendering must leave out the limbs one of whose joints has c < 0.3, not draw them to (0,0).

---

## Step 11 — Missing examples

- **VRM + clips**: take a CC0 VRM (e.g. the VRM consortium's sample models) + 2 short VRMA clips; it checks the chain `volume3d/mesh` (rig `VRMC_vrm-1.0`) + `motion/clips` + `visemes.json` + `targets_ready` holding `game-3d`. Include an `attitude.json` in `motion` to show the double attachment.
- **Corporate character**: identity `fictional: true`, `tags.ip` franchise = the company, permissions `commercialUsage: corporation`, `allowTraining: none`, `aiDisclosure: true`, `creditNotation: required`, a « customer support » preset (described voice, card personality with `system_prompt`) and a « video » preset (face + character sheet + style `3d-render`). This is the example that speaks to B2B adopters: take care of it.
- **Full consent**: `fictional: false`, identity with `consent` (v0.5 schema: `scope` including `voice-synthesis`, a signed `proof` + sha256), a voice sample with `allowVoiceCloning: true` **and** `scope ∋ voice-synthesis` (a rule to add to the validator: cloning allowed ⇒ the scope must include it), `allowImpersonationOfRealPerson` at `false` by default. Use a synthetic voice and say in the README that the « real person » is fictional for the example.
- **Mixed adult / minor** (new, v0.5): a file with an adult preset (face 34, `intimate` 34, `permissions_override.allowSexualUsage: true`) and a « childhood » preset (face 12, text) with `allowSexualUsage: false` at file level. No real intimate image: a neutral image marked `intimate` is enough for the example, with `tags.content: ["nudity"]`. This is the example that proves rule §9.4.

---

## Step 12 — Freezing the spec for the launch

- Freeze under the number **v0.5** (not v0.3 as written in the initial roadmap: three redesigns have happened since).
- A cross-review to be made by **another** model or another person, with this grid: (1) is every field of the schema mentioned in the spec and the other way round? (2) does every validator rule have a sentence in the spec? (3) does every builder rule have its CLI equivalent (parity of completeness scores)? (4) can a non-technical lawyer read §9.4?
- Known debt to settle before the freeze: `face.json`, `outfit.json`, `voice.vec.json`, `face.mesh` not in a schema; `tags.auto` recomputed by the builder but not by the CLI (`cof validate --recompute` should do it); the CLI does not yet check `allowVoiceCloning ⇒ consent.scope ∋ voice-synthesis`; `cof extract --no-intimate` (an all-audiences copy) promised in §4.5 not implemented; `migrate` v0.4→v0.5 does not handle presets without `identity` in a multi-identity file (it takes the default identity).

---

## Unplanned ideas, to keep at hand

- **`cof lint`** separate from `validate`: conformance (blocking) vs quality (advice: images too small, missing transcript, style not declared). Today everything is in `validate` as warnings; separating them will make the outputs readable in adopters' CI.
- **Signature of the manifest** (RFC 8785 + JWS): planned in §9.3, not implemented; as soon as an adopter redistributes `.cof` files, it will be the first request. Do not do it before the launch, but keep the place.
- **Local age check, without an API**: a small face age-estimation model (ONNX, a few MB) in the CLI would make the `age-legality` check available offline; to evaluate after the launch, with a very cautious threshold (raise `illegal` only below ~14 estimated years, and `major` between 14 and 18).
- **Reporting** (§9.4.5): the only lead that holds legally is a **perceptual hash** of the refused intimate images, sent to a trusted third party chosen by the community; promise nothing before having a partner.
- **« Stream » size profile**: for real-time use, a preset may want a subset of assets loaded first (`priorities.by_target.video-realtime`); an ordered list of « first paint » assets per preset would be a light and useful addition.
- **Scene vocabulary** (context of use: office, outdoors, combat…) on the presets' side: implicitly requested by video uses, outside the scope of v0.5; to discuss at the launch.
