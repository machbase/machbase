---
type: dbms-v2
toc: true
title: 건물 전체 전력량의 중복 집계 방지
weight: 150
description: 두 설비가 계량기 M5를 공유하는 건물의 하루 사용량을 구합니다. 설비를 찾는 작업과 계량기 집계를 한 문장으로 연결합니다.
nextstep: cookbook/validate-csv
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

이미 [건물과 설비 상세 실습](/kr/dbms-v2/tables/tag/patterns-scenarios/#building-sensors)에서 같은 표본을
만들었다면 기존 데이터를 확인하고 준비 SQL은 생략하세요. 처음 실습하는 경우에만
[건물 4의 계층과 측정값 준비](/assets/dbms-v2/cookbook/building-setup.sql)를 실행합니다.
`BIM_NODE`는 TRANSACTION 테이블, `BIM_USAGE`는 TAG 테이블입니다.
`WITH RECURSIVE`부터 마지막 SELECT까지 한 문장으로 실행하세요.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/building.sql)

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT COUNT(*) AS samples, SUM(d.value) AS total_value
FROM BIM_USAGE d
WHERE d.name IN (SELECT sensor FROM tree WHERE sensor IS NOT NULL)
  AND d.time >= TO_DATE('2026-01-01')
  AND d.time < TO_DATE('2026-01-02');
```

## 결과 해석

| 집계 범위 | 측정 건수 | 합계 |
|---|---:|---:|
| **현재 SQL의 결과 한 행** · 고유 계량기 | 2 | 11 |
| 비교값 · 설비별 두 행을 다시 합산했을 때 | 4 | 22 |

M5의 구간 사용량 2와 9를 한 번씩만 더하면 11입니다. 설비 5와 7의 보고서에는 각각 11을 표시해도 되지만,
두 값을 다시 더하면 공유 계량기의 기록이 중복됩니다. 건물 밖의 M9는 포함되지 않습니다.

{{< v2-lab "hierarchy" "공유 계량기 집계 방식 비교" "" >}}

## 내 데이터에 적용할 때

측정값이 없는 M6도 목록에 남기려면 이름을 중복 제거한 후 LEFT JOIN의 ON에 기간 조건을 둡니다. 관측 수는 COUNT(d.name)으로 셉니다.

[경보 이력과 설비 상태까지 결합하기](/kr/dbms-v2/tables/tag/patterns-scenarios/#building-sensors)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [건물 실습 테이블 정리](/assets/dbms-v2/cookbook/building-cleanup.sql)
