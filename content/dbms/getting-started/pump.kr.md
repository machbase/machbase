---
type: dbms
title: "펌프 진동의 변화량과 구간 통계"
weight: 35
toc: true
description: "같은 8건을 저장하고 직전 값, 4초 평균, 최대값을 비교합니다."
---

{{< dbms_since "v9.0.0" >}}

**독립 실행 경로**입니다. [서버 설치](/kr/dbms/operations/install/)를 마치고
[첫 SQL](/kr/dbms/getting-started/quick-start/#connect)과 같은 방법으로 실습 DB에 연결하세요.
Neo는 설치하지 않아도 됩니다. 목표는 1초 간격으로 저장한 진동 속도에서 변화량과 구간 통계를 확인하는 것입니다.

## 1. 측정 한 건의 구조 정하기 {#model}

| 열 | 저장할 내용 | 선택한 이유 |
|---|---|---|
| NAME | `PUMP_07` | 설비를 식별하는 태그 이름을 여러 행에 반복합니다. |
| TIME | `DATETIME BASETIME` | 센서의 측정 시각으로 범위를 좁힙니다. |
| VALUE | `DOUBLE SUMMARIZED` | 진동 속도(mm/s)의 소수점 값을 저장합니다. |

이력은 [TAG](/kr/dbms/tables/tag/), 정지 경보 같은 이벤트는 [LOG](/kr/dbms/tables/log/)에 저장합니다.
[원본 CSV](/assets/industrial/pump.csv)의 시간은 UTC 기준 유닉스 밀리초입니다. 입력 SQL은 1,000,000을 곱한 나노초 정수를
[FROM_TIMESTAMP](/kr/dbms/sql/functions/from-timestamp/)에 전달합니다. 첫 행은 2026-01-01 00:00:00 UTC입니다.

## 2. 입력하고 건수 확인하기 {#load}

[준비 SQL](/assets/industrial/pump.sql) 또는 아래 예제를 빈 실습 DB에서 한 번 실행하세요.
`EDGE_PUMP`가 이미 있으면 먼저 열 구조와 태그를 확인합니다. 같은 서버에서
[Neo 입력 실습](/kr/neo/ingestion/)을 마쳤다면 마지막 조회만 실행하세요.
다른 용도의 테이블이 이미 있다면 독립된 실습 DB로 전환합니다.

```sql
CREATE TAG TABLE EDGE_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225600000000000), 2.1);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225601000000000), 2.4);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225602000000000), 2.3);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225603000000000), 7.8);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225604000000000), 4.1);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225605000000000), 2.5);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225606000000000), 2.2);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225607000000000), 2.6);
EXEC TABLE_FLUSH(EDGE_PUMP);
SELECT COUNT(*) AS N, MIN(VALUE) AS LOW_V, MAX(VALUE) AS PEAK,
       AVG(VALUE) AS MEAN_V
FROM EDGE_PUMP WHERE NAME = 'PUMP_07';
```

`N=8`, `LOW_V=2.1`, `PEAK=7.8`, `MEAN_V=3.25`를 확인하세요.
[TABLE_FLUSH](/kr/dbms/sql/syntax/execute-procedure-syntax/#table_flush)는 이번 실습에서 입력 버퍼를 비우는 용도입니다.
대량 수집은 [Append와 적재 방법](/kr/dbms/ingestion/)을 참고하세요.

## 3. 급등 폭과 4초 집계 비교 {#compare}

[분석 SQL](/assets/industrial/pump-check.sql)에서 하위 쿼리의 [LAG](/kr/dbms/sql/syntax/window-function-over-syntax/)가 직전 값을 구합니다.
바깥 쿼리에서 측정값과의 차이를 계산합니다. 첫 행은 비교 대상이 없어서 `DELTA`가 NULL입니다.

```sql
SELECT TO_TIMESTAMP(TIME) AS TS_NS, VALUE,
       VALUE - PREV AS DELTA
FROM (
    SELECT TIME, VALUE, LAG(VALUE) OVER (ORDER BY TIME) AS PREV
    FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
)
ORDER BY TIME;

SELECT DATE_TRUNC('second', TIME, 4) AS BUCKET,
       COUNT(*) AS N, AVG(VALUE) AS MEAN_V, MAX(VALUE) AS PEAK
FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
GROUP BY BUCKET ORDER BY BUCKET;
```

3초에 2.3에서 7.8로 **5.5 mm/s 상승**하고 4초에 4.1로 떨어집니다.
다음 표의 구간은 시작을 포함하고 끝을 제외합니다.

| 시작부터 경과한 시간 | 건수 | 평균 | 최고값 |
|---|---:|---:|---:|
| 0초 이상 4초 미만 | 4 | 3.65 | 7.8 |
| 4초 이상 8초 미만 | 4 | 2.85 | 4.1 |

{{< pump-signal >}}

## 4. 다음 단계와 정리 {#finish}

피크를 놓치지 않으려면 평균과 최댓값을 함께 조회하세요. 반복 집계는 [ROLLUP](/kr/dbms/tables/rollup/),
운영 중 보존 기간은 [데이터 보존 정책](/kr/dbms/operations/admin/policy-data-retention/)에서 검토합니다.
[백업과 복원](/kr/dbms/operations/admin/backup-restore-mount/) 뒤에는 2단계의 건수와 최댓값을 다시 비교합니다.

[Neo 대시보드](/kr/neo/visualization/)로 이어갈 때는 실습 테이블을 유지하세요.
두 서버가 다르면 Neo의 빈 실습 DB에도 준비 SQL을 한 번 실행합니다.
모든 실습이 끝난 뒤 직접 만든 실습 테이블인지 확인하고 필요할 때만 `DROP TABLE EDGE_PUMP;`로 정리합니다.
