---
title: "정비 전 펌프 진동이 급등한 시각 찾기"
linkTitle: "펌프 진동"
weight: 10
toc: true
---

교대 기록에 평균 3.25 mm/s만 적혀 있습니다. 가장 높은 값이 발생한 시각과 전후 측정을 정비 담당자에게 전달합니다.
[실습용 데이터](/kr/neo/storage/)를 준비한 뒤 SQL 탭을 여세요.

## 실행하기 {#run}

[pump-peak.sql](/assets/industrial/pump-peak.sql)

```sql
SELECT TO_TIMESTAMP(TIME) AS TS_NS, VALUE
FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
ORDER BY VALUE DESC, TIME LIMIT 1;
```

## 결과 읽기 {#result}

`1767225603000000000`은 UTC 2026-01-01 00:00:03입니다. 최고값은 7.8 mm/s입니다.
최고값이 같을 때는 시각이 이른 행이 먼저 나옵니다.

{{< pump-signal >}}

[필터 실습](/kr/neo/processing/)에서 4 이상인 두 건을 고른 뒤 [Tag Analyzer](/kr/neo/analysis/)에서
앞뒤 1초를 포함해 살펴보세요. 2.3 → 7.8 → 4.1입니다. 직전 값보다 5.5 상승했고 다음 값은 3.7 하락했습니다.
이 수치만으로 고장 원인을 확정할 수 없습니다. [베어링 사례](/kr/neo/showcases/bearing_vib/)와 [SQL 구간 분석](/kr/dbms/getting-started/pump/)을 이어서 확인하세요.
