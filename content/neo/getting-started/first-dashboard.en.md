---
title: "Build your first dashboard"
linkTitle: "First dashboard"
weight: 17
toc: true
---

Choose a dataset to get the sample data and a finished dashboard.
Open `preview.dsh` without a table, then use `dashboard.dsh` after loading the sample.
Each exercise includes its own time range and panel SQL.

{{< sector-cards >}}

## Set up a panel step by step · Pump vibration {#pump}

Plot eight readings at one-second intervals and find the largest vibration velocity and its time.
[Install Neo](/neo/getting-started/installation/), [start the server](/neo/getting-started/start-stop/) and
[sign in](/neo/getting-started/webui/). Both paths use read-only SQL.

[All examples (.zip)](/assets/industrial/field-guide.zip) · [Source CSV](/assets/industrial/pump.csv)

## Open the finished dashboard {#open}

1. Download the [pump dashboard](/assets/industrial/pump-preview.dsh). If the browser displays its contents, save the link as a file.
2. Drop the file onto a new tab in Neo or select **Open a file**. Earlier screens call this **Drop & Open**.
3. Hover over the highest point. It shows **7.800 mm/s three seconds after the start**.

![Eight vibration readings with a peak at 00:00:03 UTC](/images/neo/pump-board.png)

The file uses fixed values in SQL. Refreshing it returns the same readings.
To test actual input, continue to [HTTP and MQTT ingestion](/neo/ingestion/).

## Build it yourself {#build}

1. Open **Dashboard** in a new tab.
2. Select **TIME** at the top, enter the range below and click **Apply**.
3. Select **+** to create a panel and choose **Line**. In **Series**, select the pencil icon **Switch to typing**.
4. Paste the entire [preview SQL](/assets/industrial/pump-preview.sql). Set the title to `PUMP_07 · Vibration (mm/s)` and click **Apply**.
5. Click **Save** to add the panel and save the dashboard under a new name. Reopen the saved `.dsh` in **Explorer**.

| Display time zone | From | To |
|---|---|---|
| UTC | 2026-01-01 00:00:00 | 2026-01-01 00:00:08 |
| Korea or Japan (UTC+9) | 2026-01-01 09:00:00 | 2026-01-01 09:00:08 |

![The TIME range in UTC](/images/neo/pump-time.png)

The first column is **milliseconds** since the Unix epoch. The second is vibration velocity.
The last sample is at second 7. The chart extends one second beyond it.

```sql
SELECT * FROM (
SELECT 1767225600000 AS TIME, 2.1 AS VIBRATION
UNION ALL SELECT 1767225601000 AS TIME, 2.4 AS VIBRATION
UNION ALL SELECT 1767225602000 AS TIME, 2.3 AS VIBRATION
UNION ALL SELECT 1767225603000 AS TIME, 7.8 AS VIBRATION
UNION ALL SELECT 1767225604000 AS TIME, 4.1 AS VIBRATION
UNION ALL SELECT 1767225605000 AS TIME, 2.5 AS VIBRATION
UNION ALL SELECT 1767225606000 AS TIME, 2.2 AS VIBRATION
UNION ALL SELECT 1767225607000 AS TIME, 2.6 AS VIBRATION
) ORDER BY 1;
```

![Line panel preview after Apply](/images/neo/pump-panel.png)

## Check your readings {#verify}

Select second 3 below and compare the measurement with the four-second mean. Averaging can hide a spike.

{{< pump-signal >}}

- **No points?** Replace the default `now-1h` with the fixed range above and check your time zone.
- **Wrong dates?** The panel needs milliseconds. Check that you did not use nanoseconds from the DBMS.
- **Ready to use stored data?** [Create a TAG table](/neo/storage/) and [configure the series](/neo/visualization/).
