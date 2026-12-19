---
title: "Locate a vibration spike before maintenance"
linkTitle: "Pump vibration"
weight: 10
toc: true
---

A shift log reports only the mean of 3.25 mm/s. Provide the maintenance team with the time of the peak and its neighbors.
Load [the sample data](/neo/storage/) and open SQL.

## Run the example {#run}

[pump-peak.sql](/assets/industrial/pump-peak.sql)

```sql
SELECT TO_TIMESTAMP(TIME) AS TS_NS, VALUE
FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
ORDER BY VALUE DESC, TIME LIMIT 1;
```

## Interpret the result {#result}

`1767225603000000000` is 2026-01-01 00:00:03 UTC. The peak is 7.8 mm/s.
Ties go to the earliest timestamp.

{{< pump-signal >}}

[Filter the two readings](/neo/processing/) at or above 4. In [Tag Analyzer](/neo/analysis/), include one second on either side.
The sequence 2.3 → 7.8 → 4.1 rises by 5.5 and falls by 3.7. A peak alone cannot diagnose a fault.
Continue to the [bearing example](/neo/showcases/bearing_vib/) and [SQL interval analysis](/dbms/getting-started/pump/).
