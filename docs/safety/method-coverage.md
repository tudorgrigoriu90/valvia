# Reference measurement navigation

## Audit scope

This snapshot counts current parameter occurrences in the Reference value tables, threshold lists and embedded checklist criteria returned by `measurementLinks().occurrences`. It includes repeated labels, different age groups and source editions. It excludes historical values, narrative mentions, general glossary terms, individual device catalogue records and unrelated pages. Article-level suggestions are counted separately from row shortcuts.

The release contains 164 approved TTE articles. The Reference topics retain their own review status. A method link describes the acquisition in that context. It confers no additional approval on the threshold, the topic or a new editorial association.

| Occurrences in the current Reference inventory | Count |
| --- | ---: |
| Rows with one illustrated method | 499 |
| Rows with two explicit methods | 6 |
| Rows needing a different context, age, recording or technique | 62 |
| Rows without an illustrated TTE method in this release | 2 |
| Protocol targets | 2 |
| TEE rows | 25 |
| CT, CMR or mixed CT/CMR rows | 31 |
| Checklist values without an individual measurement label | 9 |
| Total | 636 |

The 627 standalone labels include 571 Echo rows after excluding TEE. Of those, 505 offer a direct guide. The six pairs are PISA and volume-balance alternatives for specific regurgitant volume rows. Together the 511 destinations cover 126 Atlas articles. The other 38 articles can still appear in search, topic suggestions or related methods.

Before this change the release link list and its modality and population guards exposed 209 links on 203 distinct rows. There are 305 newly served rows. Three old shortcuts are deliberately omitted because the cited measurement and the illustration differ.

| Reference occurrence | Reason for omission |
| --- | --- |
| Prosthetic tricuspid regurgitant volume | The row discusses PISA thresholds. V24 shows a volumetric method. |
| Residual mitral regurgitant volume after TEER | The row specifies 3D LV volumes. V27 illustrates biplane volumes. |
| Neonatal right-to-left share of ductal flow | C07 illustrates shunt direction without a numerical share. |

## How to change an association

1. Run `npx tsx pipeline/measurements/audit-navigation.ts` from the repository root. Inspect `.valvia-reports/method-coverage.csv` for clinical review and `.valvia-reports/method-coverage.json` for row IDs, method IDs and figure selections. Unresolved new Echo rows appear under `review`. Both files remain outside the public site.
2. Check the original topic, block, rendered row anchor, source edition, population, actual acquisition and footnotes. Select a matching article in `site/lib/method-bindings.json`. Use a gap reason when an illustration would imply an unsupported acquisition. Reserve multiple destinations for genuine alternatives in that row. The first is the default.
3. Check `targetFor(code, parameter, topic)` in `site/lib/method-targets.ts`. The selection should show the correct measurement layer, signal or specialised control, plus the corresponding instructions. If two rows in one block reuse a parameter with different acquisition qualifiers, protect that distinction in `site/lib/method-coverage.ts`.
4. Add a regression test for new distinctions and run `npx vitest run site/lib/method-coverage.test.ts site/lib/method-targets.test.ts`. Run the usual production build. It checks every standalone row in the generated HTML, both primary and alternative URLs, the method target on each destination article and the exact return link. For an existing build run `npx tsx pipeline/measurements/audit-navigation.ts --site` with the same `VALVIA_BASE` used for that build.
5. Check the illustrated journey with a clinician. Compare the selected figure, acquisition tips, caveats, alternate methods and return position on desktop and a phone. Source checks verify associations and rendered state. They cannot establish clinical equivalence.

The previous three-method pilot audit remains available for its separate private profiles. The current public inventory is the `method-coverage` report. The build rejects unassigned supported-scope occurrences, stale keys and incompatible public methods. The approved release directory remains unchanged.
