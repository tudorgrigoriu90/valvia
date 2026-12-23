# Content policy

> **Purpose:** what Valvia may publish from society documents and how (TS-07.2.2).
> **Audience:** Claude Code sessions, engineer, SME. **Last updated:** 2026-12-23
> **Related:** [`CLAUDE.md`](../../CLAUDE.md) §12, [content guide](../content-guide.md), [copyright assessment](copyright-assessment.md), [hazard log](hazard-log.md).

## Rules

1. **Sources.** Only ESC (including EACVI) and ASE documents, plus paediatric z-score datasets that one of them cites
   (registered with `citedBy`). No manufacturer charts, textbooks, other societies or individual studies as guideline sources. Product-owner exception (2026-12-22): independently source-verified primary prosthetic studies and manufacturer IFUs may supplement only the separately labelled prosthetic catalogue with individual review status (reconfirmed in SME issue #13 on 2026-12-23). Reviewed observations require an explicit SME review date; amended observations return to draft. They are study observations, not society-endorsed reference limits or patient calculations. Each requires explicit source type, link, limitations, and exact model/cohort/visit. Ambiguous statistics and unverified or mixed-device results stay outside the size lookup.
   Joint documents count when ESC/EACVI or ASE is an issuing society.
2. **Facts, not expression.** Valvia publishes the **numbers** a document gives (cut-offs, ranges, grades) with their
   units, populations and conditions. It does not reproduce a document's text, tables or figures as such.
3. **Own-format tables.** Values are stored one by one in YAML and rendered by Valvia's own table, list and checklist
   components. Never copy a table's layout, colour coding, captions or footnote wording.
4. **No copied figures.** Never copy, screenshot or trace a figure, diagram or image. **Algorithms** are the exception
   to "link only" (decision PO-11): their decision logic is redrawn as a Valvia flowchart (`algorithm-reference` block
   with a `flowchart`), in Valvia's own layout and styling, with the box texts written from the figure (exact where
   clinical meaning requires it: thresholds, criteria, recommendation classes). Every flowchart cites the figure, says
   it is redrawn and links to the original. Other figures (images, illustrations, diagrams that are not decision logic)
   stay linked only.
5. **Notes in our own words.** Notes and caveats are short paraphrases (a sentence or two) that point to the page; never
   paragraphs copied from the source. Short labels that must stay exact for clinical meaning (e.g. a grade name or
   "Not recommended after edge-to-edge repair") may be quoted.
6. **Always cite and link.** Every value cites a registered source and a locator (table, figure, section or page); every
   source has a DOI link (or original-source URL when no DOI exists); source chips show the full citation.
7. **No calculation.** Scores and z-scores are shown as their published definition only; Valvia computes nothing for a
   patient.
8. **Gaps stay visible.** When a document cannot be obtained or does not publish a value, the topic stays empty or shows
   "no society-endorsed value"; nothing is filled from memory or from other sources.
9. **Bulk tables need clearance.** Large reference tables reproduced nearly in full (e.g. prosthetic valve values by model
   and size from guideline appendices) are entered only after the copyright assessment clears them
   ([copyright assessment](copyright-assessment.md)).

## Review

Content PRs (after the initial seed) follow the [PR template](../../.github/pull_request_template.md); the SME checks the
values against the PDF, and reviewers check rules 2–6 in the diff.
