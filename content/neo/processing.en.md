---
title: "Filter data with TQL and JSH"
linkTitle: "Process data"
weight: 40
toc: true
---

Filter trade prices, CPU use or joint angles. Compare TQL on stored readings with JSH on a small array.

{{< sector-links "process" >}}

## Worked example · Pump vibration {#pump}

Select readings **at or above 4 mm/s**. This is a practice threshold. Use the applicable equipment specification at your site.

## Keep the timestamp with TQL {#tql}

Prepare `EDGE_PUMP` using either [ingestion](/neo/ingestion/) or the [setup SQL](/neo/storage/).
Open **TQL** in a new tab and run [pump-events.tql](/assets/industrial/pump-events.tql).

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM EDGE_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME")
FILTER(value(1) >= 4)
CSV()
```

```text
1767225603000000000,7.8
1767225604000000000,4.1
```

`value(0)` is the timestamp in nanoseconds. `value(1)` is vibration velocity.
`FILTER` tests the second column and `CSV()` emits two matching rows.
Change `>= 4` to `>= 5` and only 7.8 remains. The eight stored rows are unchanged.

## Test the rule in JSH {#jsh}

To work offline, download [pump.js](/assets/industrial/pump.js) and run `machbase-neo jsh -C @./pump.js` from its directory.

```js
const values = [2.1, 2.4, 2.3, 7.8, 4.1, 2.5, 2.2, 2.6];
const hits = values.filter(v => v >= 4);
console.println(JSON.stringify({ count: hits.length, peak: Math.max(...hits) }));
```

The output is `{"count":2,"peak":7.8}`. Use the original TQL rows when you need the timestamps.
Use [MAP](/neo/tql/map/) to convert units, [GROUP](/neo/tql/group/) for aggregates and [JSH modules](/neo/jsh/modules/) for external devices.
