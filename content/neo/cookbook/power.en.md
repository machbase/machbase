---
title: "Convert one-minute mean power to energy"
linkTitle: "Power and energy"
weight: 20
toc: true
---

A meter sends mean power of 3, 6 and 9 kW for three consecutive minutes. Each timestamp starts a one-minute interval.
Multiply each mean by 1/60 hour and sum the results. Open **TQL**.

## Run the example {#run}

[power.tql](/assets/industrial/power.tql)

```js
FAKE(csv('00:00,3\n00:01,6\n00:02,9'))
MAPVALUE(1, parseFloat(value(1)) / 60)
GROUP(sum(value(1)))
CSV()
```

## Interpret the result {#result}

The intervals contribute 0.05, 0.10 and 0.15 kWh for a total of **0.30 kWh**. Remove the middle row to get 0.20.
Mark the missing minute as unknown. For unequal intervals multiply by their actual durations.
See [energy totals](/dbms/cookbook/energy-total/) and [peak demand](/dbms/cookbook/power-peak/) in the DBMS guide.
