---
type: dbms
title: SELECT 힌트
weight: 40
toc: true
description: "SELECT 바로 뒤에 힌트를 넣어 인덱스 선택, 병렬 처리, 샘플링과 파일 스키마 추론 범위를 조정합니다."
aliases:
  - /dbms/reference/sql/syntax/select-hint-syntax/
  - /dbms/reference/sql/hint-dictionary-select/
  - /dbms-9.0/reference/sql/syntax/select-hint-syntax/
  - /dbms-9.0/reference/sql/hint-dictionary-select/
---

{{< dbms_since >}}

**SELECT 힌트**는 조회를 실행할 방법에 관해 SQL에 덧붙이는 지시입니다. 예를 들어 좁은 구간을 조회하는
쿼리에서 특정 인덱스를 사용하도록 지정한 뒤, 서버가 선택한 기본 계획과 읽은 행 수와 실행 시간을 비교할 수 있습니다.

먼저 힌트가 없는 SQL과 결과를 기록합니다. 특정 접근 경로가 필요한 이유를 확인한 뒤
같은 조건에서 힌트를 넣은 실행 계획과 대조하세요. 구문이 성공해도 의도한 인덱스가
사용됐는지는 [실행 계획](/kr/dbms/operations/tuning/performance-query-tuning/#explain-사용)에서 확인합니다.

## 힌트 문법

{{< sql_syntax name="hint-index" >}}

{{< sql_syntax name="hint-sampling" >}}

```text
SELECT /*+ hint_clause */ ...
SELECT /*+ hint1 hint2 */ ...
```

힌트는 `SELECT` 키워드 바로 뒤의 `/*+ ... */` 블록에 작성합니다.

## 주요 힌트 목록

### 실행 계획 제어 힌트

| 힌트 | 문법 | 설명 |
|------|------|------|
| `PARALLEL` | `/*+ PARALLEL(table, n) */` | 병렬 처리 계수 지정 |
| `NOPARALLEL` | `/*+ NOPARALLEL(table) */` | 병렬 처리 비활성화 |
| `FULL` | `/*+ FULL(table) */` | 인덱스 스캔 대신 풀 스캔 강제 |
| `INDEX` | `/*+ INDEX(table, index) */` | 지정한 테이블과 인덱스의 접근 경로를 요청 |
| `NO_INDEX` | `/*+ NO_INDEX(table, index) */` | 특정 인덱스 사용 안 함 |
| `ROLLUP_TABLE` | `/*+ ROLLUP_TABLE(rollup_table) */` | 특정 ROLLUP 테이블 강제 선택 |
| `RID_RANGE` | `/*+ RID_RANGE(table, start, end) */` | RID 범위 지정 |
| `SCAN_FORWARD` | `/*+ SCAN_FORWARD(table) */` | 오래된 레코드부터 스캔 (LOG 테이블) |
| `SCAN_BACKWARD` | `/*+ SCAN_BACKWARD(table) */` | 최신 레코드부터 스캔 (LOG 테이블) |

복합 FIRST/LAST는 EXTENSION 여부뿐 아니라 키와 방향도 일치해야 합니다.
존재하지만 맞지 않는 ROLLUP_TABLE 대상은 `ERR-02813`
(`Token = ROLLUP ordering mismatch, Unit = 0`), 없는 대상은 `ERR-02025`입니다.
다른 ROLLUP 검증 오류가 먼저 발생할 수도 있습니다.

### 데이터 처리 힌트

| 힌트 | 문법 | 설명 |
|------|------|------|
| `SAMPLING` | `/*+ SAMPLING(0.01) */` | 조건에 맞는 입력에서 비율에 따라 표본 추출 |

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 SELECT의 한 열을 [READ의 입력](/kr/dbms/sql/syntax/read-syntax/#sql-결과-입력과-read_infer)으로 사용할 때는
`/*+ READ_INFER(src, FULL) */` 또는 `/*+ READ_INFER(src, SAMPLE, 32, 20480) */`처럼
외부 READ의 별칭과 추론 범위를 지정합니다. 파일의 실제 데이터 행 수를 줄이는 SAMPLING과 구분합니다.

인라인 뷰의 별칭에 붙인 `INDEX`와 `NO_INDEX`는 무시됩니다. 원본 테이블을 읽는 SELECT 안에서 지정하세요. LOG·KV에서 해당 인덱스를 사용할 조건이 없으면 전체 스캔합니다. `EXPLAIN`으로 확인하세요.

## 예시

각 예제에는 서로 다른 입력이 필요합니다.

| 힌트 | 준비할 것 |
|---|---|
| `PARALLEL`, `NO_INDEX` | `sensor_log`의 측정 이름 `sensor`, 시각 `ts`, 측정값 `value`와 `idx_ts` 인덱스 |
| `ROLLUP_TABLE` | `tag.value`를 집계하는 분 단위 롤업. `V$ROLLUP`에서 실제 이름 확인 |
| `SAMPLING` | 이름 열이 `name`인 TAG 테이블. 기존 열이 `t_name`이면 조회 목록과 WHERE 양쪽을 함께 변경 |

병렬 처리 수, 시간 조건과 롤업 이름은 환경에 맞게 바꿉니다. 원본만 있고 저장한 집계가 없는 경우
[ROLLUP 생성과 선택 예제](/kr/dbms/tables/rollup/query-syntax-rollup/)부터 확인하세요.

```sql
-- 병렬 처리 8개 스레드
SELECT /*+ PARALLEL(sensor_log, 8) */ sensor, AVG(value)
  FROM sensor_log
 WHERE ts BETWEEN TO_DATE('2024-01-01', 'YYYY-MM-DD')
               AND TO_DATE('2024-01-31', 'YYYY-MM-DD')
 GROUP BY sensor;

-- 특정 인덱스 미사용
SELECT /*+ NO_INDEX(sensor_log, idx_ts) */ *
  FROM sensor_log
 WHERE ts > TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- ROLLUP 테이블 강제 선택. 등록된 집계 이름으로 바꾸어 사용
SELECT /*+ ROLLUP_TABLE(_rollup_tag_value_min) */
       name, rollup('min', 5, time) AS t, AVG(value)
  FROM tag
 WHERE name = 'TEMP-01'
 GROUP BY name, t;

-- 조건에 맞는 행을 최대 100,000행으로 제한한 범위에서 1% 비율로 추출
SELECT /*+ SAMPLING(0.01) */ name, time, value
  FROM tag
 WHERE name = 'TAG_99'
 LIMIT 100000;
```

## 하위 항목

- [SAMPLING hint](/kr/dbms/sql/syntax/select-hint-syntax/sampling-hint/) — 비율 기반 샘플링 힌트 상세

## 관련 문서

- [쿼리 성능 튜닝](/kr/dbms/operations/tuning/performance-query-tuning/) — 실행 계획과 힌트 적용 기준
