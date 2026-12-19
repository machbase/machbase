---
title: "1분 평균 전력을 전력량으로 바꾸기"
linkTitle: "전력과 사용량"
weight: 20
toc: true
---

전력계가 연속된 세 구간의 1분 평균 전력을 3, 6, 9 kW로 보냈습니다. 시각은 각 구간의 시작입니다.
한 구간은 1/60시간이므로 각 값을 60으로 나눈 뒤 더합니다. 새 **TQL** 탭을 엽니다.

## 실행하기 {#run}

[power.tql](/assets/industrial/power.tql)

```js
FAKE(csv('00:00,3\n00:01,6\n00:02,9'))
MAPVALUE(1, parseFloat(value(1)) / 60)
GROUP(sum(value(1)))
CSV()
```

## 결과 읽기 {#result}

각 구간은 0.05, 0.10, 0.15 kWh이며 합계는 **0.30 kWh**입니다. 가운데 행을 빼면 출력은 0.20입니다.
누락된 1분은 사용량 0으로 단정할 수 없으므로 보고서에 누락을 표시하세요.
간격이 다르면 각 행에 실제 구간 길이를 적용합니다. [DBMS 전력량 계산](/kr/dbms/cookbook/energy-total/)과 [전력 피크](/kr/dbms/cookbook/power-peak/)도 확인하세요.
