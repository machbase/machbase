---
type: dbms
title: 첫 ROLLUP과 원본 집계 비교
weight: 10
toc: true
description: 온도 관측을 1분씩 묶고 원본 DATE_TRUNC와 ROLLUP에서 15와 30이 나오는지 대조합니다.
nextstep: tables/rollup/target-tag-table-design
aliases:
  - /dbms/tag-rollup-usage/overview-use-criteria/
  - /dbms-9.0/tag-rollup-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

센서 `TEMP_01`의 값이 00시 00분에 두 번, 01분에 한 번 들어옵니다.
첫 1분 평균은 (10 + 20) ÷ 2 = **15**, 다음 1분 평균은 **30**입니다.
같은 시각에 다른 센서가 보낸 100이 섞이지 않도록 이름을 조건에 넣습니다.

[아래 실습](#first-rollup)에서 `DATE_TRUNC`로 원본을 집계하고 `rollup()`으로 저장된 통계를 읽습니다.
ROLLUP에는 미리 선택한 통계만 남습니다. 개별 관측이 필요한 기간에는 원본 TAG를 보존하세요.

<a id="original-85-rollup-tables"></a>
<a id="rollup"></a>

## 사용 기준

| 요구 | 검토할 방식 |
|---|---|
| 한 숫자 컬럼의 반복 구간 통계 | 일반 ROLLUP |
| 특정 품질 조건을 통과한 표본만 집계 | 조건 ROLLUP |
| 구간의 첫 값과 마지막 값 필요 | EXTENSION ROLLUP |
| 여러 집계식을 별도 TAG에 저장 | Custom ROLLUP(Standard Edition 전용) |
| JSON 경로나 문서의 숫자 값 집계 | JSON 경로 또는 문서 전체 ROLLUP |
| 거리축 TAG | [거리별 구간 집계](/kr/dbms/tables/tag/query-analysis/#tag-query-distance) 사용. ROLLUP 미지원 |

일반 숫자 컬럼을 명시해 만드는 ROLLUP에는 SUMMARIZED가 필수가 아닙니다.
WITH ROLLUP 자동 생성과 JSON 문서 전체 집계에는 별도의 SUMMARIZED 조건이 있습니다.
자세한 차이는 [생성 문법](/kr/dbms/tables/rollup/create-delete-rollup/)을 참고하십시오.

<a id="first-rollup"></a>

## 기본 실습

### 1. 생성과 입력

```sql
CREATE TAG TABLE ch6_basic (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_basic_ru ON ch6_basic(value) INTERVAL 1 MIN;
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
```

### 2. 집계 완료 범위 확인

```sql
EXEC TABLE_FLUSH(ch6_basic);
ALTER ROLLUP ch6_basic_ru FORCE;
```

machsql에서는 아래 명령으로 집계가 따라잡지 못한 범위도 확인할 수 있습니다.
SDK에서는 이 명령을 건너뛰고 [V$ROLLUP](/kr/dbms/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup)을 조회하세요.

```text
SHOW ROLLUPGAP;
```

`TABLE_FLUSH`는 저장 버퍼 처리이고 `FORCE`는 해당 ROLLUP의 처리 범위를
따라잡는 작업입니다. 지속 입력 중 미래에 들어올 행까지 완료시킨다는 뜻은 아닙니다.

### 3. 원본과 비교

```sql
SELECT DATE_TRUNC('minute', time) AS bucket,
       COUNT(value), MIN(value), MAX(value), AVG(value)
  FROM ch6_basic
 WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;

SELECT rollup('min', 1, time) AS bucket,
       COUNT(value), MIN(value), MAX(value), AVG(value)
  FROM ch6_basic
 WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

| 버킷 | COUNT(value) | MIN | MAX | AVG |
|---|---:|---:|---:|---:|
| 2026-01-01 00:00:00 | 2 | 10 | 20 | 15 |
| 2026-01-01 00:01:00 | 1 | 30 | 30 | 30 |

두 쿼리는 같은 결과를 반환해야 합니다. ROLLUP을 만들고도 `DATE_TRUNC`를 쓰면 원본 집계를 요청합니다.
저장된 통계를 읽으려면 `rollup()`을 명시하세요.

### 4. 정리

```sql
DROP ROLLUP ch6_basic_ru;
DROP TABLE ch6_basic;
```

## 도입 전 확인

대표 태그 수, 입력량, 조회 빈도와 허용 집계 지연을 정합니다. 필요한 가장 세밀한 구간과
원본 보존 기간을 먼저 결정하고 [계층 설계](/kr/dbms/tables/rollup/target-tag-table-design/)로 이어갑니다.
긴 기간의 성능은 운영과 유사한 데이터로 측정하며 이 작은 표본의 시간으로 추정하지 마십시오.
