---
type: dbms
title: Aggregate time intervals with ROLLUP
weight: 20
toc: true
description: Set the storage interval and execution frequency for a time-based TAG, then check sensor statistics, filters, and rebuilding after corrections.
nextstep: tables/rollup/overview-use-criteria
aliases:
  - /neo/sql/rollup/
  - /dbms/tag-rollup-usage/
  - /dbms-9.0/tag-rollup-usage/
---

{{< dbms_since >}}

A **rollup** precomputes and stores statistics for regular intervals. It reduces the cost of
repeatedly aggregating raw readings, at the cost of storage and work to keep the summaries
current.

For a dashboard that repeatedly requests five-minute averages over the past month, create
a rollup on a time-based TAG table and use `rollup()` to read the precomputed statistics.

{{< dbms-path "Verify your first aggregation" "[Aggregate by minute](/dbms/tables/rollup/overview-use-criteria/)" "[Check progress](/dbms/tables/rollup/ingestion-control-rollup/)" "[Query an interval](/dbms/tables/rollup/query-syntax-rollup/)" "[Compare raw data](/dbms/tables/rollup/performance-tuning-rollup/)" >}}

Keep the raw values separately if you need to revisit the waveform at a failure or correct a particular
measurement. An interval’s average or maximum cannot reconstruct individual readings. For a distance-based
TAG table, [aggregate by distance interval](/dbms/tables/tag/query-analysis/#tag-query-distance).

## Three intervals to distinguish {#three-intervals-to-distinguish}

<figure class="dbms-figure">
<figcaption>10-second checks, 1-minute statistics and a 5-minute mean</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="Wake the job every 10 seconds, store one-minute aggregates, and return one result per five minutes." viewBox="0 0 760 245" xmlns="http://www.w3.org/2000/svg">
<title>10-second checks, 1-minute statistics and a 5-minute mean</title>
<text x="123" y="27" class="flow-label">Five-minute report</text>
<text x="490" y="27" class="flow-label">Temperature readings from 00:00 to 00:05</text>
<path d="M248 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="248" y="225" class="flow-detail">00:00</text>
<rect x="250" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="295" y="119">Min 1</text>
<circle cx="248.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="263.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="279.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="295.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="310.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="326.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M342 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="342" y="225" class="flow-detail">00:01</text>
<rect x="344" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="389" y="119">Min 2</text>
<circle cx="342.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="357.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="373.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="389.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="404.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="420.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M436 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="436" y="225" class="flow-detail">00:02</text>
<rect x="438" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="483" y="119">Min 3</text>
<circle cx="436.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="451.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="467.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="483.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="498.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="514.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M530 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="530" y="225" class="flow-detail">00:03</text>
<rect x="532" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="577" y="119">Min 4</text>
<circle cx="530.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="545.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="561.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="577.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="592.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="608.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M624 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="624" y="225" class="flow-detail">00:04</text>
<rect x="626" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="671" y="119">Min 5</text>
<circle cx="624.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="639.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="655.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="671.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="686.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="702.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M718 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="718" y="225" class="flow-detail">00:05</text>
<text x="123" y="58">Wake-up interval</text>
<text x="123" y="77" class="flow-detail">Wake every 10 seconds</text>
<text x="123" y="108">Storage interval</text>
<text x="123" y="127" class="flow-detail">Aggregate by minute</text>
<text x="123" y="164">Query interval</text>
<text x="123" y="184" class="flow-detail">One result per 5 minutes</text>
<rect x="249" y="146" width="468" height="47" rx="8" fill="var(--tint)"/>
<text x="483" y="175">Use sums and valid counts from all five intervals</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>WAKEUP INTERVAL · 10 seconds</strong><br>Check often for work to process.</div>
<div><strong>INTERVAL · 1 minute</strong><br>Group readings by minute and store statistics.</div>
<div><strong>rollup() · 5 minutes</strong><br>Combine five one-minute sums and valid counts to calculate one mean.</div>
</div>
<p>Ten seconds is the interval between wake-up requests. Aggregation may take longer.</p>
</figure>

| Concept | Meaning | Example |
|---|---|---|
| INTERVAL at creation | Width of stored aggregation buckets | 1 MIN |
| WAKEUP INTERVAL | How often the aggregation job wakes up | 10 SEC |
| Query bucket | Result interval requested by a report | `rollup('min', 5, time)` |

One bucket can contain multiple partial aggregates. A regular ROLLUP query merges the required
statistics automatically. With a Custom target TAG table, you write the final reaggregation query.
Plan source retention separately from ROLLUP retention and rebuilding.

<a id="choose-the-statistics-you-need-ref"></a>

## Choose the statistics you need {#choose-the-statistics-you-need}

{{< dbms-cards >}}
tables/rollup/conditional-rollup|Aggregate valid readings|Compare the overall mean with the mean after excluding bad samples
tables/rollup/extension-rollup|First and last values|Select interval endpoints and break ties between readings at the same time
tables/rollup/json-summarized-rollup|Numeric JSON fields|Check valid counts for a path and for the entire document
tables/rollup/custom-rollup|Store results in another TAG|Compute a weighted mean from sums and counts, then combine OHLCV intervals
{{< /dbms-cards >}}

| Task | What to check |
|---|---|
| Build a hierarchy of seconds, minutes and hours | Choose the source, underlying aggregates, intervals and sizes in [Design the target](/dbms/tables/rollup/target-tag-table-design/) |
| Add to an existing table or create with a new one | Compare `ON`, `FROM` and `WITH ROLLUP` in [Create and drop ROLLUPs](/dbms/tables/rollup/create-delete-rollup/) |
| Collect temperature and pressure together | Check aggregates by name and unit in [Sensor examples](/dbms/tables/rollup/patterns-scenarios/) |
| A new reading has yet to appear | Check `V$ROLLUP`, `GAP` and `FORCE` in [Job status](/dbms/tables/rollup/ingestion-control-rollup/) |
| The average stays the same after a correction to past readings | See [ROLLUP_REBUILD](/dbms/tables/rollup/rollup-rebuild/) for supported targets and the entire interval to recalculate |

## Prepare the exercise {#prepare-the-exercise}

Each page is a standalone exercise with object names starting with `ch6_`. Check for name conflicts
before running it and separate intentional errors from successful statements. Use the specified
fixed ranges when querying samples with fixed timestamps. Remove only the tables and ROLLUPs created
for the exercise.

Custom and REBUILD are Standard Edition only. Creating a ROLLUP or successfully ingesting data does
not mean aggregation has finished. Exercises use a named FORCE call to catch up processing and then
check results.

For restrictions and diagnostics, see [Supported operations](/dbms/reference/support-scope-constraints/rollup/)
and [Troubleshooting](/dbms/troubleshooting/rollup/).
