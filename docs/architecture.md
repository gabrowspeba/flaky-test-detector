# Detection design

```mermaid
flowchart LR
  A[Run manifest] --> B[JUnit parser]
  B --> C[Group observations]
  C --> D[Count outcomes]
  D --> E[Rank candidates]
  E --> F[Terminal or JSON]
```

TypeScript keeps the CLI and Playwright fixtures in one toolchain. A manifest records metadata that JUnit producers may omit. Analysis stays local and requires no database.

## Observation identity

Each report is a separate observation per test. The grouping key includes the nested suite path, class, test name, commit and environment. Each run within a commit and environment has a positive integer attempt number (default 1). For explicit retries reuse the run ID and increment attempt. The detector counts attempts individually. Retries can bias the observed failure rate.

## Decision rule

Failures and errors count as failed attempts. Skips are excluded from the denominator. The failure rate is failures divided by passes plus failures, or null for all skips. A candidate needs at least one pass and one failure. Groups with more observations of the less frequent outcome rank first, with failures as a tie breaker. This heuristic does not estimate statistical confidence.

## Boundaries

The parser handles unprefixed JUnit XML, rejects DTDs, duplicate test identities within a report and known embedded retry elements. It reads one file at a time and retains evidence in memory. Report paths are relative to the manifest. Reusing the same resolved file path is rejected. Copied reports cannot be distinguished from independent runs.

The integration fixture deliberately changes an assertion between runs using an environment variable. This checks ingestion and classification deterministically without depending on timing or a browser.
