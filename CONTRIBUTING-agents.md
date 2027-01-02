# Contributing with a coding agent

Use this checklist alongside the [contributor guide](CONTRIBUTING.md) and [repository rules](CLAUDE.md). Use the scope and permissions already given. Ask only about unresolved blockers. For local practice, skip claims and publishing.

## 1. Start in a separate worktree

Use Node 24 (minimum 22.12). Start at the clone root. Verify the remote, sync forks first and replace both example names with unused ones. Diagnose failures and retry before continuing dependent steps.

```sh
git remote -v
git worktree list
git fetch origin main
git worktree add -b codex/site-example ../drift-site-example origin/main
cd ../drift-site-example
git status --short --branch
npm ci
```

Work only here. Never edit or commit `public/city/` or rebuild the map. Even dry runs and checks may download ignored outer tiles automatically.

## 2. Locate the work

[Choose a city task](docs/contribute-city.md) for the relevant files, examples and focused tests, from bike paths to sound and menus.

For site work, search the [Compendium](https://montreal-drift.pages.dev/compendium), gallery, issues and PRs by address, alternate names and stable ID. Check nearby entrances and existing models. For a building starter, choose **More filters → Ready to model**, then **Details → Contribute**. Verify the footprint and front against the actual site.

```sh
npm run new -- "3950 Boulevard Saint-Laurent" --dry
```

For an authorized [site claim](CONTRIBUTING.md#find-and-claim-a-place), link the issue to the Compendium entry and submit a claim-only PR. After it merges, repeat step 1 with fresh names for the model.

| Task | Start here |
| --- | --- |
| Building | [Scaffold](CONTRIBUTING.md#a-building) with the contributor’s public handle. Fill in `buildings/<slug>/building.json`, preserve measured fields and use the [drawing tools](docs/drawing.md) in `model.js`. |
| Street or plaza | [Survey the block](CONTRIBUTING.md#a-street-block). Reuse [stairs](docs/stairs.md) and terrain in `src/city/` outside footprints. |
| Business | Follow the [business guide](docs/businesses.md). Reuse branch IDs. Keep sourced names in search and the Compendium. Invent names for signs and use original plain lettering. |
| Compendium | Follow the [schema](docs/landmarks/compendium.md) in `docs/landmarks/components.json`. Preserve IDs, dated sources, confidence and public credits. Keep claims separate from authorship. |
| Gameplay | Follow the [game change checklist](CONTRIBUTING.md#a-game-change). Test default and changed settings in `src/params.js` for tunable features. |

## 3. Verify the site before drawing

- Inspect [real street-level photos](CONTRIBUTING.md#review-every-requested-frontage) of every requested frontage, both sides of a street and corner returns. Check satellite or aerial imagery for roofs, yards, lanes and parking.
- Record links, viewpoints, review dates and available image dates in `building.json` sources or the street survey. Separate observations from estimates. Try alternate views for gaps, then request photos and mark unseen details unverified.
- [Protect privacy](CONTRIBUTING.md#what-we-cant-take). Omit faces, plates and residents’ names. Obtain permission before sharing supplied photos. Never use reference photos as textures.
- For a building, find at least one [photo you can show in the PR](CONTRIBUTING.md#show-the-real-building-in-the-pull-request): the contributor’s own, openly licensed or shared with permission. Street View screenshots don't count. If you find none, ask the user for one.
- Model [all site topography](CONTRIBUTING.md#include-the-topography-of-every-site), including stairs, landings, ramps and retaining walls. Check every approach.

## 4. Test and compare

Read changed model code before running checks or previews. Both execute it. Substitute the actual folder for this example.

```sh
npm run check cathedrale-christ-church
npm run dev
```

Open `/preview.html?building=cathedrale-christ-church` on the printed server. Compare **Before**, overhead and **Street**. Match game screenshots to each reference viewpoint. Use **Drive there** and drive accessible approaches and alleys both ways. Check clipping, floating geometry, flicker and collisions. Show the user a picture before opening a model PR.

For a new playable model, [close the claim and update leads](CONTRIBUTING.md#checks-and-a-pull-request) in the model PR. Run `node tools/landmarks.mjs`, review the generated `docs/landmarks/models.tsv` diff and include it. Verify with `node tools/landmarks.mjs --check`.

Run the full checks from the worktree root in a second terminal. For other tasks, also test the affected behaviour directly.

```sh
npm run check
npm test
npm run build
git status --short
git diff --check
```

## 5. Submit and clean up

Keep each model PR to one building or agreed site with its terrain and inventory updates. Stage only the relevant paths. Review the staged diff for unrelated changes and private data.

```sh
git diff --cached --check
git diff --cached
```

Read and complete the [PR template](.github/pull_request_template.md) for every PR, including when using `gh pr create --body-file`. Edit a copy outside the checkout, omit irrelevant sections and report skipped checks. A PR that adds or remodels a building must display at least one [photo of the real building](CONTRIBUTING.md#show-the-real-building-in-the-pull-request) with its credit. Keep it a draft until it does. For visible changes, attach original before/after screenshots, link real references and provide a tested PR preview link or reproducible local steps. Production cannot show unshipped work.

When authorized, commit, push your branch and target `main`. Integrate concurrent changes in your worktree and retest. Never force-push. Merge only with authorization and green checks. Deployment requires separate authorization.

Stop your server and report the branch, PR, checks and gaps. After merge, inspect your worktree from the original clone.

```sh
git -C ../drift-site-example status --short --ignored
```

Only remove your own clean worktree after preserving any needed evidence, including ignored files.

```sh
git worktree remove ../drift-site-example
```
