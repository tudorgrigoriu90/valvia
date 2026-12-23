# CH-150 — compact Home redesign

Product owner requested the December 23 homepage engineering handoff. Home starts with independent native References and eligible Measurement Atlas disclosures, each with the decorative Nummulites marker. The category grid and method routes derive from the existing navigation and eligibility rules, not from hard-coded counts. The Atlas still contains only exactly authorized yellow-ribbon draft previews or subsequently independently approved methods. All destination pages and illustrations retain their original clinical review status and citations. No clinical data was edited.

## Navigation and device data

Home no longer renders shortcut strips or recent/saved widgets. Saved references move to a noindex, offline-capable `/saved/` utility using the existing local-only ID and anchor store, filter, reorder and confirmation behaviour. Existing detail links go there; the legacy Home `#saved-heading` anchor uses a base-aware navigation replacement. No new account or data store. Recent recording is suspended (historic data is preserved, clearing browser data removes it). Privacy notice reflects these changes.

Only boolean section flags live in `valvia.home.sections.v1`, written on intentional toggles. Temporary fragment or search recovery affects the history entry, not global section preferences. Native disclosures work without script. The header's compact search uses the same transient query worker and index; the panel is bounded, Escape cancels the active generation, and error recovery opens References without changing saved preferences. The footer and existing clinical disclaimers remain.

## Build and verification

Run the standard format, lint, type, content, unit, build, internal links, desktop/mobile browser and Lighthouse gates before release. Verify the three preview warnings in Home, directory, methods and SVGs and the noindex/search boundary. Check the original sitemap remains unchanged and new saved utility is noindex, direct URLs and the offline cache remain usable. Manual physical mobile keyboard and screen-reader testing are still separate human checks.
