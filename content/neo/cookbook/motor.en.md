---
title: "Find motor current readings at or above a threshold"
linkTitle: "Motor current"
weight: 30
toc: true
---

Three one-minute samples read 2.1, 4.2 and 4.5 A. Use **TQL** to parse the second field as a number and keep samples at or above the example threshold of 4 A.

## Run the example {#run}

[motor.tql](/assets/industrial/motor.tql)

```js
FAKE(csv('10:00,2.1\n10:01,4.2\n10:02,4.5'))
FILTER(parseFloat(value(1)) >= 4)
CSV()
```

## Interpret the result {#result}

The output contains `10:01,4.2` and `10:02,4.5`. Set the threshold to 4.5 to keep only the last row.
Two samples cannot show that current stayed high between them. Check the sampling interval, then compare the
[change from the preceding reading](/dbms/cookbook/temperature-delta/).
