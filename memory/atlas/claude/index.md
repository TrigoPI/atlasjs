# Mémoire de Claude sur AtlasJS

Ce que Claude retient de ce projet, une note par fait. Chargé au démarrage de
chaque session par `.claude/hooks/claude-memory.mjs` — **cette page seule**, pas
les notes, qui sont lues à la demande.

Corrige librement : une note fausse ici vaut une erreur répétée à chaque session.

- [[execution-cadence-preference]] — subagent-driven, one task at a time, user commits each step
- [[verify-against-committed-head]] — user edits at commit time; re-run task tests on the committed state, don't trust the reviewed diff
- [[vite-type-only-imports]] — app/script files must `import type` type-only symbols; tsc passes but Vite runtime breaks (black screen) — browser-verify
- [[run-prettier-before-staging]] — repo HAS a .prettierrc; format touched .ts/.tsx before staging (scoped, never repo-wide). But the vault's *.md are NOT prettier-maintained → edit them semantic-only, do NOT reformat (tables/code churn)
- [[sandbox-browser-verify-gotchas]] — WebGPU pane slow/flaky + HMR serves stale scene; restart dev server, use a window.__scene stash to inspect nodes
- [[occluder-ysort-feature]] — remplacé le 2027-01-01 par `@atlasjs/tiled` : ligne de pieds dans le tileset (forme de collision, `rows_to_foot`, calque `y_sorted`) ; plus de rectangles `occluder_regions` ni de préfixe `occluders_*`
- [[next-feature-collisions]] — collision layer (Phase 1) shipped; Phase 3 world-solidity now done (see below, on a branch)
- [[world-collisions-character-controller]] — Phase-3 solidity via rapier KinematicCharacterController; merge-ready on branch feat/claude/tilemap-collision (not merged); gotchas: kinematic≠blocked, events≠solidity, Collider2D.offset not pivot
- [[prefab-instantiation-feature]] — SHIPPED to dev: definePrefab + EntityBuilder + this.instantiate/destroy; the GameEntity.destroy-only script-leak is now mitigated in-package (ScriptHost marker + onRemove, merged to dev 2026-08-08); real Nexus onEntityDestroyed signal still backlog
- [[audio-system-feature]] — SHIPPED to dev 2026-08-11: @atlasjs/audio backend (AudioEngine/AudioLoader/AudioPlugin) + gameplay integration (AudioSource/AudioSystem/AudioApi); SFX + looping music + volume; injectable SSR-safe engine (node tests, no jsdom); GameplayPlugin hard-requires AUDIO_ENGINE
- [[app-typecheck-command]] — dans bump-royal et tiled-sandbox, `tsc --noEmit` seul ne vérifie RIEN ; utiliser `pnpm --filter <app> typecheck`
- [[weapon-attacks-feature]] — merged in dev; declarative AttackTimeline phases + MeleeHitResolver (2026-08-21); props inject AFTER construction → build lazily; hitstop inert by default
- [[debug-gizmos-feature]] — SHIPPED to dev 2026-08-19: @atlasjs/gizmos immediate-mode collider/pivot gizmos; exposed a latent core ServiceRegistry bug; killed packages/editor
- [[vault-reorganisation]] — docs/ → memory/atlas (2026-08-25) : index générés remplacés par des Bases, mémoire agent dans le dépôt derrière un hook SessionStart
- [[docs-reorganisation]] — shipped 2026-08-19: 85 atomic backlog notes, 3 hooks, /atlas-done; never trust a status line in the vault
- [[trail-renderer-feature]] — merged to dev 2026-08-23; emission-resume must clear the ribbon; 2 reusable browser-verify techniques
- [[player-dash-afterimages-feature]] — MERGÉ dans dev le 2026-08-24 (non poussé) ; vérifier un effet sub-seconde demande un A/B exagéré ; 2 propriétés porteuses de ScriptManager documentées
- [[node-test-directory-arg]] — `node --test <dossier>` ne découvre rien sous Node 26.3 ; il charge le dossier comme un module et échoue sur un `'test failed'` trompeur — passer les fichiers ou un glob quoté
- [[pnpm-test-skips-repo-scripts]] — `pnpm test` (turbo) ne couvre que `apps/*` et `packages/*` : `scripts/` et `.claude/hooks/` doivent être lancés à la main
- [[scoped-time-and-timers-feature]] — livré 2026-08-27 ; un test peut décrire le bon scénario et l'exercer dans le seul ordre où le bug est invisible ; corriger du code peut rendre un test aveugle
- [[inertial-movement-feature]] — bump-royal en dynamique piloté par la vélocité (mergé dans dev le 2026-09-01, non poussé) ; `lockRotations` n'annule pas une angvel existante ; `RigidBody2D.mass` est bien autoritatif à densité 0 ; les deux apps divergent volontairement sur le mouvement
- [[cpu-particles-feature]] — système de particules CPU **mergé dans dev** (`bd0a802`, 2026-09-04, non poussé), vérifié navigateur ; réutilise le sprite batch donc nebula-webgpu intact ; le goulot est packStorageArray, pas la boucle de sim ; un sprite quasi vide en additif ressemble à un pipeline cassé
- [[gameplay-plugin-test-imports]] — un test plugin de gameplay doit importer depuis `../src/`, pas `@atlasjs/gameplay` : le nom du package donne une 2e identité de classe et les systèmes ne voient rien, sans erreur
- [[collision-contact-points-feature]] — le point de contact remonte aux scripts (mergé dans dev le 2026-09-06, non poussé) ; deux conventions de normale (`ContactPoint` : a→b ; `Collision` : other→soi), objet prêté que le `readonly` ne protège pas ; un build tsdown vert ne type-checke aucun corps de fonction ; une spec de conversion d'unités centrée à l'origine ne discrimine rien
- [[bump-royal-online-feature]] — bump-royal en ligne (mergé dans dev le 2026-09-07, non poussé) ; un Engine Atlas tourne headless en Node **sans travail moteur** (stub nebula, pas d'input, pas d'audio, surtout pas de caméra) ; ScriptManager désactive en silence un script dont `onCreate` throw
- [[mutation-test-gameplay-specs]] — trois specs vertes qui n'observaient rien en une seule série : toujours casser le code exprès et coller la sortie d'échec
