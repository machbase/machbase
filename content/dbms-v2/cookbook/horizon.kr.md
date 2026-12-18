---
type: dbms-v2
toc: true
title: 경보 전후의 같은 간격에서 상태 비교
weight: 100
description: 이벤트 2를 기준으로 1분 전, 현재, 1분 후에 알 수 있었던 가장 최근 값을 비교합니다.
nextstep: cookbook/downsample
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[시계열 공통 준비 SQL](/assets/dbms-9.0/time-series-sql/setup.sql)을 `TS13_` 테이블이 없는 빈 실습 DB에 한 번 실행합니다.
[입력 데이터 안내](/kr/dbms-v2/query/#실습-준비)에서 관측과 기준 시각을 확인하세요.
아래 예시의 초는 기준 시각으로부터 지난 시간입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/horizon.sql)

```sql
SELECT e.ID, h.offset, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m
ON e.NAME = m.NAME LIST(-1m,0,1m) AS h
WHERE e.ID = 2 ORDER BY h.offset;
```

## 결과 해석

결과의 `h.offset`은 나노초입니다. 예를 들어 60,000,000,000은 1분을 뜻합니다.
아래에서는 분으로 바꿔 표시하고, 21초에 이 값을 더한 조회 시각을 함께 적었습니다.

| 기준 대비 | 조회할 시각 | 선택한 모터 ID | 값 |
|---|---:|---:|---:|
| −1분 | −39초 | NULL | NULL |
| 현재 | 21초 | 107 | 324 |
| +1분 | 81초 | 118 | 2,500 |

이벤트마다 조회 시각을 세 개 만든 뒤 각각 직전 관측을 선택합니다. 81초에는 새 실측이 없으므로 50초의 마지막 값이 이어집니다.

{{< v2-lab "join" "같은 이벤트에서 JOIN 바꿔 보기" "horizon" >}}

## 내 데이터에 적용할 때

조회 오프셋과 실측의 시각 차이를 구분하세요. 응답이 지연된 장비를 정상으로 오인하지 않도록 원본 관측 시각도 표시합니다.

[HORIZON JOIN](/kr/dbms-v2/query/joins/horizon/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [시계열 공통 테이블 정리](/assets/dbms-9.0/time-series-sql/cleanup.sql)
