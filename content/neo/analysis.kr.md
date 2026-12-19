---
title: "시간 구간과 신호 분석"
linkTitle: "데이터 분석"
weight: 60
toc: true
---

분봉의 시가와 종가, 장애 직전의 부하, 전력 기록의 누락은 시간 기준이 서로 다릅니다. 분석할 질문을 먼저 고르고 필요한 시간 간격을 정하세요.

{{< sector-links "analyze" >}}

## 따라 하기 · 펌프 진동 {#pump}

**언제 커졌는지**는 1초마다 기록한 진동 속도로, **어떤 주파수 성분이 있는지**는 더 촘촘하게 측정한 원파형으로 확인합니다.

## Tag Analyzer에서 범위 좁히기 {#interval}

1. [저장 실습](/kr/neo/storage/)을 마치고 새 탭에서 **Tag Analyzer → New Chart → Line**을 선택합니다.
2. 실습 DB와 소유자, `EDGE_PUMP`를 고릅니다. Time은 `TIME`, Value는 `VALUE`, Tag는 `PUMP_07`입니다.
3. [시간 설정 예시](/kr/neo/getting-started/first-dashboard/#build)대로 8초를 표시합니다.
   **Stat Query**로 2초부터 4초까지 세 점을 포함하도록 드래그합니다.
4. 2.3, 7.8, 4.1의 평균은 약 4.73입니다. 선택한 세 점과 전체 8점의 평균 3.25를 구분하세요.

[차트 겹쳐보기](/kr/neo/tag-analyzer/)로 다른 센서와 비교할 때에는 단위와 시간축을 먼저 확인하세요.
첫 번째로 선택한 차트의 범위가 겹친 차트에 적용됩니다.

## FFT로 원파형 확인 {#spectrum}

앞의 1초 간격 8점으로 16 Hz와 32 Hz를 구별할 수 없습니다. 이 단계에서는 **별도의 합성 파형**을 사용합니다.
[pump-spectrum.tql](/assets/industrial/pump-spectrum.tql)을 TQL 탭에서 실행하세요.

```js
FAKE(oscillator(freq(16, 1.0), freq(32, 0.5), range('now', '2s', '5ms')))
MAPKEY('PUMP_07')
GROUPBYKEY()
FFT(minHz(1), maxHz(50))
CHART_LINE(size("640px", "320px"), xAxis(0, "Hz"), yAxis(1, "Amplitude"))
```

![합성 파형의 16 Hz 및 32 Hz 부근에 나타난 두 봉우리](/images/neo/pump-spectrum.png)

5 ms 간격은 초당 200개입니다. 2초 동안 만든 400개 표본을 한 그룹으로 묶어 FFT를 적용합니다.
가로축 16 Hz와 32 Hz 부근에서 두 봉우리가 보이며 첫 번째가 더 높습니다.
실제 진동 진단에는 센서의 표본 주기와 회전수, 정상 시점의 기준 파형이 필요합니다.

[주파수 분석 상세](/kr/neo/tql/fft/) · [필터 설정](/kr/neo/tql/filters/) · [베어링 사례](/kr/neo/showcases/bearing_vib/)
