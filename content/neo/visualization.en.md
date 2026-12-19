---
title: "Share a dashboard of stored data"
linkTitle: "Visualize data"
weight: 70
toc: true
---

Match the panel range to the sample time zone. Each pack has a fixed preview and a dashboard that
reads stored data.

{{< sector-links "dashboard" >}}

## Worked example · Pump vibration {#pump}

The [first dashboard](/neo/getting-started/first-dashboard/) uses fixed SQL values. Add a panel that reads the
[stored data](/neo/storage/) and compare the two charts.

## Configure a series on a TAG table {#series}

Open **Dashboard → + → Line** and configure [Series](/neo/dashboard/chart-setting/).

| Field | Setting | Why |
|---|---|---|
| Table / Tag | `EDGE_PUMP` / `PUMP_07` | Isolate one pump. |
| Time field / Value field | `TIME` / `VALUE` | Plot measurement time on the x-axis. |
| Aggregator | `value` | Check the peak in the eight raw readings. |
| Alias | `PUMP_07 (mm/s)` | Identify the equipment and units in the legend. |

Set **TIME** from 2026-01-01 00:00:00 to 00:00:08 UTC (09:00:00 to 09:00:08 in UTC+9).
Click **Apply**, check the peak of 7.8 and select **Save** to add the panel.
Alternatively, select **Switch to typing** and plot the same readings with this SQL.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TIME_MS, VALUE AS VIBRATION
FROM EDGE_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME;
```

## Hand over to the next shift {#handoff}

1. Check whether a [panel setting](/neo/dashboard/panel/) overrides the board's time range.
2. For a past incident, record the absolute times and zone. Use `now` for a live feed and `last` for the last stored reading.
3. Save the dashboard and copy the read-only link from [Share](/neo/dashboard/board/). Recipients must sign in.
4. Use **Show Taganalyzer** on a TAG panel. If video is available, [synchronize playback](/neo/dashboard/video-panel/) with the same interval.
