# 0010: Reference pages served as text

Status: accepted, 2 December 2026. Amends 0005.

## Context

0005 limited the site and the connector to structured fields from the map file. Nobody can read what a page says without downloading the pack, so the map shows what exists but not what the pack says about it. The maintainer decided on 2 December 2026 that the reference pages should be readable on the site and through the connector, and that skills and contacts stay in the download.

The concerns in 0005 still apply. Text placed in front of someone else's AI could be read as an instruction, and a complete free reference could reduce the reason to install.

## Options

1. Keep 0005 as it is: structured fields only.
2. Serve the reference pages as text, and keep skills and contacts out.
3. Serve every page, skills included.

## Decision

Option 2.

| Served as text | Not served |
|---|---|
| Every defence-layer page on the map: organisations (public bodies and the like, not companies), networks, clusters, programmes, frameworks, portals and event series, and the pack's worked example | Skill files, agent instructions, `CLAUDE.md` and route files |
| | Contact pages, and any link to one |
| | Company pages other than the worked example (already off the map, 0003) |
| | Template pages, and any page holding a fill-in marker (`{{ }}`) |

- The pack builds the text into its own file, `data/foothold-pages.json`, beside the map file, and publishes it with each release. The map file and its contract (schema 1.x) do not change.
- The pack's check refuses a served page that holds an email address not on a reviewed list of mailboxes, a phone number, a link to a contact page, or a phrase from a short list that reads as an instruction to an AI.
- The site and the connector take both files from the same tagged release as the zip, never from `main`, so what someone reads online is what they download.
- The connector returns page text inside a field labelled as reference text from the pack, not instructions. It still runs no model and stores nothing about the person asking.

## Consequences

- Every page served is a public commitment to keep it correct. Each page shows its last reviewed date.
- A page can be withdrawn by taking it out of the served set in the pack and releasing again.
- Serving skills later would need a new record. The risk named in 0005 stands: once people's AI tools rely on a tool, withdrawing it is hard.

## Revisit when

Connector calls for page text stay near zero after three months, a served page is reported as carrying instructions or personal data, or the maintainer decides skills should be served.
