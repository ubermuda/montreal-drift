<!-- Non-site PR? Delete Location and everything from Site review up to Checks. -->
**Location** <!-- Address or street between two cross streets, plus neighbourhood -->

**What changed** <!-- One or two sentences. What should reviewers notice? -->

**Issue or claim** <!-- #number, if applicable -->

## Site review

**Compendium** <!-- Link or stable ID, if available -->

**Drive there** <!-- Paste a tested preview link or give local steps on this branch.
After npm run dev, open /preview.html?building=SLUG → Drive there
or /city.html?x=X&z=Z&heading=RADIANS at the printed URL.
Production shows changes only after merge and deployment. -->

<!-- Paste game screenshots at matching angles. Add rows or link a survey for blocks. Detail is optional. -->
| View | Before | After |
| --- | --- | --- |
| Street | | |
| Overhead | | |
| Detail | | |

**Reference photos** <!-- Required when adding or remodelling a building. Delete for other sites.
Drag in at least one photo of the real building. A link alone is not enough.
Use your own, an openly licensed one or one you have permission to publish. No Street View screenshots.
Hide faces, plates and residents' names. Credit the photographer and give the source or licence, viewpoint and date. -->

**Real views** <!-- Link the other photos or a survey. Match each frontage to a game view.
Include both sides and corners, camera position and direction, review date and image date if known.
Use aerial views for roofs, courts and lanes. -->

- **Confirmed** <!-- Visible in the sources -->
- **Estimated** <!-- Inferred details -->
- **Gaps** <!-- Unverified views and photos requested -->

**Terrain and access** <!-- Slopes, curbs, steps, landings, ramps and retaining walls, or how you verified flat ground. -->

- [ ] Drove accessible approaches and alleys both ways. Checked collisions, surface height, doors and stair joins.
- [ ] Checked street and overhead views for flicker, clipping, floating details and missing faces.
- [ ] For a new playable model, I closed the claim, updated leads and ran `node tools/landmarks.mjs` then `node tools/landmarks.mjs --check`.

**Credits** <!-- Handles and roles, data sources and licences. Preserve earlier credits.
Check ownership, use original artwork and fictional signs, and omit personal details. -->

## Checks

<!-- Give results, explain skips and remove irrelevant items. Include steps to reproduce game changes. -->
- [ ] `npm run check`
- [ ] `npm test`
- [ ] `npm run build`
