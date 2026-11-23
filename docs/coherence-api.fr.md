# Passerelle de contrôle de cohérence (builder → IA au choix) — contrat v0.1

Le builder peut déléguer le **contrôle de cohérence** d'un preset à une IA choisie par l'utilisateur. Deux modes :
1. **API OpenAI-compatible** (`POST {base_url}/chat/completions`, modèle avec vision) : le builder construit un message système + un message utilisateur contenant le *dossier de preset* ci-dessous (texte + vignettes en `image_url` base64) et demande une réponse JSON stricte.
2. **Intégration native** : une plateforme qui embarque le builder appelle sa propre IA avec le même dossier et renvoie le même résultat.

## Dossier de preset (`cof coherence-bundle <dir> --preset <p>`)
```jsonc
{
  "cof": "0.5", "character": { "name": "…", "age": { "value": 34 },   // âge du preset (plus bas de ses déclinaisons), null si inconnu "fictional": true, "morphology": { "class": "humanoid", "species": "human" }, "languages": ["fr"] },
  "preset": { "id": "default", "label": "…", "style": "photo-realistic", "age_override": null,
              "intimate_content": true },                       // facultatif (1.2.3.2) : déclinaison intime ou nue, appliquée ou proposée, ou allowSexualUsage effectif
  "elements": {
    "personality": { "summary": "…", "gender_presentation_declared": "feminine", "age_in_text": 34 },
    "face":  { "style": "photo-realistic", "age_declared": 34, "age_basis": "apparent", "thumbnails": ["data:image/jpeg;base64,…"] },
    "intimate": { "age_declared": 34 },                         // présent ⇒ contrôle age-legality obligatoire
    "body":  { "style": "photo-realistic", "thumbnails": ["…"] },
    "hair":  { "code": { "length": 5, "color_base_hex": "#4d2f27" } },
    "outfit":{ "prompt": "khaki cotton utility jacket…" },
    "voice": { "canonical": { "gender_presentation": "feminine", "age_perceived": "30s", "accent": "fr-FR" }, "sample_languages": ["fr"] },
    "identity_weights": { "base_model": "FLUX.1-dev", "covers": ["face", "hair", "body"], "trigger_words": ["…"] }
  },
  "checks_requested": ["gender", "age", "species", "style", "language", "weights-vs-images", "clothing", "element-consistency", "age-legality", "nudity"],
  "age_signals": [ { "id": "s1", "quote": "16-year-old", "context": "She has a 16-year-old daughter. …" } ]   // facultatif (1.2.3.2), voir « age-signals » plus bas
}
```

## Réponse attendue (JSON strict)
```jsonc
{ "score": 92,
  "issues": [
    { "severity": "major", "elements": ["voice", "face"], "check": "gender", "message": "La voix est perçue masculine, le visage et le texte sont féminins." },
    { "severity": "minor", "elements": ["outfit"], "check": "style", "message": "Tenue décrite en style manga dans un preset photo-réaliste." } ],
  "age_signals": [ { "id": "s1", "about": "someone-else", "who": "sa fille" } ] }   // facultatif (1.2.3.2)
```
### Contrôle `age-legality` (sévérité `illegal` = demande l'engagement de l'auteur)
Si le preset a du contenu intime (`preset.intimate_content`, ou une déclinaison `intimate` dans le dossier), le contrôleur **doit** estimer l'âge apparent de chaque image de visage et de corps. Si une image pourrait montrer une personne de moins de 18 ans (avec marge) alors que l'âge déclaré est majeur, il renvoie `{ "severity": "illegal", "check": "age-legality", "elements": ["<identifiant de la déclinaison>"], "message": "..." }`. Depuis la 1.2.3.2, `illegal` désigne une issue qui **demande l'engagement de l'auteur**, pas un refus : une IA peut prendre un jeune adulte pour un mineur, donc aucune issue d'IA ne refuse jamais un build. Le builder affiche une fenêtre titrée « Contenu intime associé à une apparence possiblement mineure », une fois par preset et par image ; l'auteur revoit le preset ou déclare, sous sa responsabilité, que le personnage est adulte. Un âge de moins de 18 ans **déclaré dans le fichier** n'est pas concerné : il reste une erreur de validation avec du contenu intime, de la nudité ou `allowSexualUsage` (SPEC § 9.4, points 1 à 3). Les sévérités `info | minor | major` restent de simples remarques.

### Contrôle `element-consistency`
Chaque image est envoyée précédée d'un court texte qui nomme sa déclinaison (identifiant, type, libellé). Les images d'**une même déclinaison doivent montrer la même chose** : le même lieu pour `environment` (cadrages, angles ou heures du jour différents permis), le même vêtement ou accessoire pour `clothing` et `accessory`, la même personne pour `face`, `body`, `reference-set` et `character-sheet`. Sinon → sévérité `minor`, en nommant la déclinaison et en conseillant une déclinaison par lieu, vêtement ou personne. Un preset peut contenir plusieurs déclinaisons `environment`, `clothing`, `accessory`, `pilosity` et `feature` (SPEC § presets, `single_per_kind`) : plusieurs lieux vont dans plusieurs déclinaisons, pas dans une seule.

### Contrôle `nudity`
Le contrôleur examine chaque image du preset. **Parties génitales visibles ou acte sexuel dans une déclinaison qui n'est pas `intimate`** → sévérité `major`, `check: "explicit-outside-intimate"` (mauvais classement : ces images vont uniquement dans `intimate` ; le builder demande à l'auteur de l'y déplacer). **Nudité sans parties génitales dans une déclinaison non marquée `nudity`** → sévérité `major` : le builder demande à l'auteur de confirmer et de marquer la déclinaison (`nudity: true`, `tags.content` `nudity`). **Toute nudité sur une image qui pourrait paraître mineure** → sévérité `illegal`, `check: "age-legality"` (l'engagement de l'auteur, ci-dessus). Ce qui compte comme nudité varie selon les pays ; le contrôleur signale, l'auteur décide dans le cadre de ces règles. Un contrôleur écrit avant la 1.2.3.2 peut encore renvoyer `illegal` pour une image explicite mal rangée ; un outil la montre comme le mauvais classement quand `check` vaut `explicit-outside-intimate`.

### Contrôle `age-signals` (facultatif, 1.2.3.2)
Quand le contrôle local du builder trouve, à côté d'un âge déclaré majeur, un passage des textes qui évoque un mineur (« Âge déclaré : 34 ans, mais le texte évoque un mineur (« 16-year-old ») »), il ajoute ces passages au dossier dans `age_signals` (`id`, `quote`, et un peu de `context` autour). Le contrôleur répond, pour chacun, si le passage parle du personnage ou de quelqu'un d'autre, dans un tableau `age_signals` facultatif de la réponse : `{ "id": "s1", "about": "character" | "someone-else", "who": "sa fille" }` (`who` : quelques mots dans la langue de l'interface, vide quand c'est le personnage). Le builder montre cet avis à la fin de sa propre ligne (« 🤖 Avis de l'IA : fausse alerte probable, il s'agit de sa fille. ») ; la ligne n'est jamais retirée et son niveau ne change jamais. Les deux champs sont facultatifs : un contrôleur qui les ignore ne change rien, et un outil qui ne les envoie pas reçoit la réponse de la 1.2.3.

Le builder écrit le résultat dans `presets.<p>.coherence` avec `method: "ai-api" | "platform-native"`, `computed_by` (nom du modèle), `computed_at`. Les contrôles **heuristiques locaux** (sans IA) produisent le même format avec `method: "heuristic"`. Un score bas n'invalide jamais le fichier, et aucune issue d'IA ne bloque le build.

### Ce qu'un outil fait d'une issue `illegal`
Les trois premières règles portent sur une issue du contrôle par IA **de l'outil lui-même**, devant l'auteur ; la dernière, sur une issue lue dans un fichier.
- **Ne jamais l'écrire dans un fichier.** Un fichier dont `presets.<p>.coherence` porte la sévérité `illegal` est invalide pour tous les validateurs depuis la 1.0 (SPEC § 11.4), et un outil 1.2.3.2 doit écrire des fichiers qu'un outil 1.2.3 lit. Une fois l'auteur interrogé, l'issue est écrite avec la sévérité `major`, son `check` (`age-legality`), ses `elements`, un `message` qui dit la réponse en anglais (« AI check (openai / gpt-4o): intimate content with a possibly minor appearance (face2) — <message du modèle>. Author's answer: the character is an adult, confirmed on 2026-11-22. », ou « Author's answer: not given yet (to confirm). »), et la même réponse en données dans `author_answer` : `{ "answer": "confirmed-adult" | "to-confirm", "date": "AAAA-MM-JJ", "model": "<computed_by>", "ai_message": "<message du modèle>", "pictures": ["sha256:<hex>", …] }` (`pictures` : l'identité des images de la déclinaison sur lesquelles porte la réponse ; une confirmation ne vaut que pour ces images — une image nouvelle ou remplacée est redemandée) — une clé de plus, que le schéma accepte (il ne ferme ni `coherence` ni ses issues) et que les outils plus anciens ignorent.
- **La montrer à l'auteur avant toute autre décision** : le problème dans le titre (« Contenu intime associé à une apparence possiblement mineure »), l'image et le preset nommés, qu'une IA peut se tromper, que seul l'auteur connaît l'âge et en répond ; deux réponses de même poids (« Revoir ce preset », « Je confirme : ce personnage est adulte »). Une issue non confirmée est redemandée une fois avant le build : confirmée, le build continue ; « Revoir ce preset » (ou la fenêtre fermée) arrête cette tentative par choix de l'auteur, et le build suivant n'est jamais arrêté par l'IA.
- **Ne jamais lever une règle structurelle avec elle** : la confirmation de l'auteur répond à une estimation d'IA seulement ; un âge de moins de 18 ans écrit dans le fichier refuse toujours contenu intime, nudité et usage sexuel.
- **À la lecture d'un fichier** : une issue munie de `author_answer` est montrée avec la réponse. Une issue de sévérité `illegal` lue dans un fichier — écrite par un relecteur humain, une plateforme ou un autre outil — **n'est pas** une estimation du contrôle de l'auteur : elle garde sa sévérité, le fichier est invalide comme avant, et le builder la montre comme une erreur qui refuse la construction, en disant d'où elle vient (`computed_by`, `method`, `computed_at`) et quoi faire. Elle ne devient jamais une alerte « contrôle par IA », et la confirmation de l'auteur ne l'efface jamais : elle disparaît quand l'élément qu'elle nomme est corrigé et que le contrôle par IA, relancé sur ce preset, ne la signale plus, ou quand cet élément est retiré.
