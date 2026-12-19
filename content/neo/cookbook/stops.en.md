---
title: "Identify downtime from state changes"
linkTitle: "Stop history"
weight: 40
toc: true
---

A machine emits an event only when its state changes. Read three events from the same day and time zone in order in **TQL**.

## Run the example {#run}

[stops.tql](/assets/industrial/stops.tql)

```js
FAKE(csv('08:00,RUN\n08:02,STOP\n08:05,RUN'))
FILTER(value(1) == 'STOP')
CSV()
```

## Interpret the result {#result}

`08:02,STOP` marks the start. Remove the `FILTER` line and rerun to find the next RUN at 08:05.
The interval is **three minutes**. Leave the end open if the next RUN is missing.
Inspect the [last reading before the stop](/dbms/cookbook/before-stop/) and [synchronized video](/neo/dashboard/video-panel/).
