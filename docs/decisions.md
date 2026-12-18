# Decisions

Short notes on choices that are not obvious. Newest last.

## 1. Trail filter instead of a bearing check (18 Dec 2026)
A phone decides it is behind a hazard by following the braking vehicle's own breadcrumb trail, not by checking the straight-line bearing to the hazard.
After a hairpin bend on a ghat road the car behind can face any compass direction, so a bearing check misses it.
The trail check also compares direction of travel per segment, which rejects the opposite carriageway and the loop of road above or below a hairpin even when GPS puts them within 30 m.

## 2. AppSync with a custom subscription instead of model subscriptions (18 Dec 2026)
Guests must not write hazards straight into a table: every report goes through the report-hazard Lambda, which validates, merges and stores it.
A custom `onHazard` subscription tied to that mutation, with a server-side `in` filter on geohash5, delivers each hazard only to phones in the nine nearby cells.

## 3. Shared core code for phone and server (18 Dec 2026)
Thresholds, validation and the merge rule live once in `web/src/core/`. The Lambda imports them directly, so the phone and the server can never disagree about what counts as a valid or duplicate hazard.

## 4. Local hazard bus for the replay demo (18 Dec 2026)
The two-tab and split-screen demos use a BroadcastChannel bus behind the same interface as AppSync.
The demo and the tests run with no AWS account, and switching to AWS changes one adapter, not the core.
The drive screen shows which transport is in use.

## 5. Provisioned 5/5 capacity on the Hazards table (18 Dec 2026)
On-demand capacity is not part of DynamoDB's always-free allowance; 5 read and 5 write units are, and are far more than a demo needs.

## 6. Fog simulator for calibrating the haze score (18 Dec 2026)
We may not film in fog before the deadline, and never while driving. A physics-based simulator (Koschmieder's law, headlight-lit fog) gives frames at a known visibility, so the haze thresholds can be calibrated and tested now. Real clips will recalibrate them.

## 7. One-sided band changes (18 Dec 2026)
Worse fog changes the advice at once; clearer fog must hold for 5 s. A wrong "slow down" costs seconds, a wrong "speed up" can cost a crash (FogLine rule 4).
