# Flaky Test Detector

A planned Python CLI for finding tests that pass and fail on the same revision under comparable conditions.

**Status** · Design stage. This repository outlines the first release.

## What should trigger an investigation?

A high failure rate alone tells us little about flakiness. Consider these example JUnit results for a single test, grouped by commit and environment.

| Commit | Environment | Outcomes | Interpretation |
| --- | --- | --- | --- |
| a1 | Linux, Python 3.12 | pass, pass | Consistent passes |
| b2 | Linux, Python 3.12 | fail, fail | Consistent failures, investigate a possible regression |
| b2 | Windows, Python 3.12 | pass, fail | Flaky candidate, inspect the two runs |

The report should link each candidate to its source runs. Mixed outcomes can also reflect an unstable dependency or a change in test data. A flag is a starting point for investigation.

## First release

- [ ] Parse JUnit XML from pytest and preserve test identifiers and outcomes.
- [ ] Group observations by test, commit and environment, tracking retries separately.
- [ ] Flag groups with both passes and failures. Exclude skipped tests from the calculation.
- [ ] Print a ranked summary and export JSON for CI.
- [ ] Validate the detector against reproducible fixtures in GitHub Actions.

## First acceptance test

Given the example above, the detector should flag only the Windows group at commit b2, with one pass and one failure. Changing the failed outcome to skipped should remove the flag.
