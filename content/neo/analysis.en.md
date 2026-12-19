---
title: "Analyze time intervals and signals"
linkTitle: "Analyze signals"
weight: 60
toc: true
---

A candle, the last load before an error and a missed meter reading each need different time
boundaries. Start with the question and choose the interval to match.

{{< sector-links "analyze" >}}

## Worked example · Pump vibration {#pump}

Use the one-second velocity trend to find **when** vibration increased. Use a more densely sampled waveform to find **which frequencies** it contains.

## Narrow the interval in Tag Analyzer {#interval}

1. Complete [Storage and SQL](/neo/storage/). Open **Tag Analyzer → New Chart → Line**.
2. Choose the exercise database, owner and `EDGE_PUMP`. Set Time to `TIME`, Value to `VALUE` and Tag to `PUMP_07`.
3. Display the [eight-second range](/neo/getting-started/first-dashboard/#build). Use **Stat Query** to drag across the three points at seconds 2, 3 and 4.
4. The mean of 2.3, 7.8 and 4.1 is about 4.73. The mean of all eight points is 3.25.

When using [Overlap Chart](/neo/tag-analyzer/), check units and time axes. The first selected chart sets the time range.

## Inspect a waveform with FFT {#spectrum}

The eight one-second readings cannot resolve 16 Hz or 32 Hz. Use a **separate synthetic waveform**.
Run [pump-spectrum.tql](/assets/industrial/pump-spectrum.tql) in a TQL tab.

```js
FAKE(oscillator(freq(16, 1.0), freq(32, 0.5), range('now', '2s', '5ms')))
MAPKEY('PUMP_07')
GROUPBYKEY()
FFT(minHz(1), maxHz(50))
CHART_LINE(size("640px", "320px"), xAxis(0, "Hz"), yAxis(1, "Amplitude"))
```

![Two peaks near 16 and 32 Hz in the synthetic waveform](/images/neo/pump-spectrum.png)

A 5 ms interval gives 200 samples per second. Group the 400 samples from two seconds and apply FFT.
Look for peaks near 16 and 32 Hz. The first peak is higher.
To assess a real machine, check its sampling interval, rotational speed and a healthy baseline waveform.

[FFT details](/neo/tql/fft/) · [Filters](/neo/tql/filters/) · [Bearing example](/neo/showcases/bearing_vib/)
