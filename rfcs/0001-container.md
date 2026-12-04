# RFC 0001 — ZIP container, `mimetype` sentinel, root manifest

> French version: [0001-container.fr.md](0001-container.fr.md).

- Status: comment period closed on 23 October 2026
- Author: Yann Souetre
- Date: 2026-10-09

## Motivation
An AI character is today scattered across PNGs (cards), WAVs, VRMs, LoRAs and notes; no open format brings them together with the rights and the consent (see `docs/state-of-the-art.md`).

## Proposal
See `spec/SPEC.md` § 1 and § 2: a ZIP archive; a first entry `mimetype`, stored without compression, holding `application/vnd.cof.character+zip`; a second entry `manifest.json`, validated by `spec/schemas/manifest.schema.json`; ASCII paths without `..`; binaries stored without compression; no encryption; no executable code; identity (`id` ULID, `name`, `age`, `morphology`) and `rights.permissions` required, everything else optional.

## Impact
A new format; compatibility exports to PNG `ccv3`, `.charx`, `SOUL.md`, `.vrm`.

## Alternatives considered
PNG with chunks (legacy, +33 % for base64, 2^31 limit); GLB (minimal binary, but designed for 3D); Matroska (holds anything, but without LLM or web tooling); OCI (kept as a second means of distribution, not as a file).

## Open questions
The final name of the extension (`.cof` chosen, see § 0 of the specification); optional 64-byte alignment; zip-bomb limits.
