---
type: dbms
title: ROLLUP_REBUILD로 과거 집계 정정
weight: 100
toc: true
description: 과거 두 측정값을 고치고 다시 계산되는 버킷의 경계와 일반·Custom 집계의 결과를 대조합니다.
nextstep: tables/rollup/performance-tuning-rollup
aliases:
  - /dbms/tag-rollup-usage/rollup-rebuild/
  - /dbms/tag-rollup-usage/delete-partial-rebuild-rollup/
  - /dbms-9.0/tag-rollup-usage/rollup-rebuild/
  - /dbms-9.0/tag-rollup-usage/delete-partial-rebuild-rollup/
---

{{< dbms_since "v8.5.0" >}}

00시 00분 30초의 200을 20으로, 01분 00초의 300을 30으로 바꿨습니다. `FORCE`로 새 입력을
모두 처리해도 이미 계산한 통계는 그대로일 수 있습니다. **Standard Edition**에서 지원하는 계층은
`ROLLUP_REBUILD`로 영향을 받은 버킷을 삭제하고 원본에서 다시 계산합니다.

{{< callout type="warning" >}}
수정한 행 외에 **같은 버킷의 다른 원본 값도** 필요합니다.
원본 보존 기간이 지나 일부가 삭제됐다면 기존 통계를 재현할 수 없습니다.
상위 집계의 재계산 범위까지 확인한 다음 실행하세요.
{{< /callout >}}

## 지원 대상을 먼저 확인

| 대상 | 현행 경로 |
|---|---|
| WITH ROLLUP으로 만든 완전한 SEC→MIN→HOUR 계층 | 기본 숫자, 확장, 문서 전체 JSON 경로 |
| 원본에 연결된 지원 Custom 트리 | 1 SEC, 1 MIN, 1 HOUR 간격과 재구성 경계에 맞는 SELECT 확인 |
| 임의 이름과 간격의 수동 일반 ROLLUP | 자동 계층과 같은 지원을 가정하지 않음 |
| SEC가 없는 MIN/HOUR만의 자동 계층 | 완전한 기본 계층으로 간주하지 않음 |
| 10 MIN 등 다른 간격의 Custom | 이 프로시저에서 지원하지 않는 간격 |
| Cluster Edition | 미지원 |

Custom의 SELECT가 만드는 버킷과 INTERVAL, 기준 시간대가 재구성 경계와 일치해야 합니다.
지원하지 않는 작업이 트리에 섞였는지 먼저 조사합니다. 함수가 모든 Custom 표현식과 간격을
생성 가능하다는 이유만으로 재구성할 수 있다고 가정하지 마십시오.

## 시간 인수와 버킷 경계

문자열 시각 또는 상수 문자열을 사용하는 TO_DATE를 지정합니다. 일반 DATETIME 식 전체를
평가하는 경로가 아니므로 NOW 산술식이나 바인딩 매개변수로 예제를 작성하지 않습니다.

시작과 종료 시각이 속한 버킷을 모두 포함하고 버킷 전체로 넓힙니다. 1분 단계에서
00:00:30~00:01:00을 지정하면 00:00과 00:01 두 버킷, 즉
[00:00:00, 00:02:00) 범위가 재계산됩니다. 시작=종료도 그 시각의 버킷을 재계산하며
시작이 종료보다 크면 오류입니다. 상위 시간 단계는 더 넓은 버킷으로 확장됩니다.

<figure class="dbms-figure">
<figcaption>종료 시각이 다음 1분 구간의 첫 순간일 때</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="변경 행은 00분 30초의 200과 01분 00초의 300입니다. 1분 집계는 두 버킷 전체를 다시 읽으므로 1과 4도 필요합니다." viewBox="0 0 760 249" xmlns="http://www.w3.org/2000/svg">
<title>종료 시각이 다음 1분 구간의 첫 순간일 때</title>
<rect x="193" y="27" width="371" height="34" rx="8" fill="var(--sand)"/>
<text x="379" y="50">지정한 시각 · 00시 00분 30초부터 01분 00초까지</text>
<rect x="25" y="85" width="348" height="116" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<rect x="383" y="85" width="351" height="116" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="192" y="109" class="flow-label">00분 구간</text>
<text x="557" y="109" class="flow-label">01분 구간</text>
<path d="M285 61 V129 M472 61 V129" fill="none" stroke="var(--c)" stroke-width="2" stroke-dasharray="4 4"/>
<rect x="40" y="130" width="145" height="56" rx="8" fill="var(--mist)"/>
<text x="112.5" y="156">1 유지</text>
<text x="112.5" y="176" class="flow-detail">00:00:00</text>
<rect x="211" y="130" width="147" height="56" rx="8" fill="var(--sand)"/>
<text x="284.5" y="156">200 → 20</text>
<text x="284.5" y="176" class="flow-detail">00:00:30</text>
<rect x="398" y="130" width="147" height="56" rx="8" fill="var(--sand)"/>
<text x="471.5" y="156">300 → 30</text>
<text x="471.5" y="176" class="flow-detail">00:01:00</text>
<rect x="572" y="130" width="147" height="56" rx="8" fill="var(--mist)"/>
<text x="645.5" y="156">4 유지</text>
<text x="645.5" y="176" class="flow-detail">00:01:30</text>
<text x="199" y="227">평균 10.5 = (1 + 20) ÷ 2</text>
<text x="559" y="227">평균 17 = (30 + 4) ÷ 2</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>재구성 인수</strong><br>00시 00분 30초부터 00시 01분 00초까지</div>
<div><strong>00분 전체</strong><br>1은 유지, 200을 20으로 변경. 평균 10.5</div>
<div><strong>01분 전체</strong><br>300을 30으로 변경, 4는 유지. 평균 17</div>
</div>
<p>시작과 종료 시각이 각각 속한 1분 버킷을 모두 다시 만듭니다. 시간 단위 집계도 있다면 해당 시간 전체의 원본이 필요합니다.</p>
</figure>

## 기본 계층과 Custom 정정 실습

### 1. 준비와 최초 집계

```sql
CREATE TAG TABLE ch6_rebuild (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
) WITH ROLLUP (SEC);
CREATE TAG TABLE ch6_rebuild_dst (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, sum_value DOUBLE, cnt LONG
);
CREATE ROLLUP ch6_rebuild_custom INTO (ch6_rebuild_dst)
AS (
    SELECT name, DATE_TRUNC('minute', time) AS time, SUM(value), COUNT(value)
      FROM ch6_rebuild GROUP BY name, time
) INTERVAL 1 MIN;

INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:00:00'), 1);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:00:30'), 200);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:01:00'), 300);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:01:30'), 4);
EXEC TABLE_FLUSH(ch6_rebuild);

SELECT DISTINCT ROLLUP_NAME, INTERVAL_TIME FROM V$ROLLUP
 WHERE ROOT_TABLE = 'CH6_REBUILD' ORDER BY INTERVAL_TIME, ROLLUP_NAME;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_SEC FORCE;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_MIN FORCE;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_HOUR FORCE;
ALTER ROLLUP ch6_rebuild_custom FORCE;
SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

제어 명령의 자동 생성 이름은 위 V$ROLLUP 결과와 일치하는지 확인합니다.
다른 객체의 이름을 추측해 실행하지 않습니다. 최초 분 평균은 100.5와 152입니다.

### 2. 원본 보정과 재구성

```sql
UPDATE ch6_rebuild SET value = 20
 WHERE name = 'S1' AND time = TO_DATE('2026-01-01 00:00:30');
UPDATE ch6_rebuild SET value = 30
 WHERE name = 'S1' AND time = TO_DATE('2026-01-01 00:01:00');
EXEC ROLLUP_REBUILD(ch6_rebuild, 'S1',
    TO_DATE('2026-01-01 00:00:30'),
    TO_DATE('2026-01-01 00:01:00'));
```

<a id="3-원본일반custom-결과-비교"></a>

### 3. 원본, 일반, Custom 결과 비교

```sql
SELECT DATE_TRUNC('minute', time) AS bucket, SUM(value), COUNT(value), AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
SELECT rollup('min', 1, time) AS bucket, SUM(value), COUNT(value), AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
SELECT time, SUM(sum_value), SUM(cnt), SUM(sum_value) / SUM(cnt)
  FROM ch6_rebuild_dst WHERE name = 'S1'
 GROUP BY time ORDER BY time;
```

machsql에서는 아래 명령으로 집계가 따라잡지 못한 범위도 확인할 수 있습니다.
SDK에서는 이 명령을 건너뛰고 [V$ROLLUP](/kr/dbms/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup)을 조회하세요.

```text
SHOW ROLLUPGAP;
```

원본, 일반 ROLLUP, Custom 대상의 결과를 아래와 대조하세요.

| 1분 구간 시작 | 정정 전 평균 | 재계산할 값 | 합계 | 건수 | 정정 후 평균 |
|---|---:|---|---:|---:|---:|
| 00시 00분 | 100.5 | 1과 20 | 21 | 2 | 10.5 |
| 00시 01분 | 152 | 30과 4 | 34 | 2 | 17 |

종료 인수 뒤에 측정한 00시 01분 30초의 4도 같은 버킷에 속하므로 포함됩니다.

## 운영 영향과 실패 복구

대상 작업은 밀린 입력을 처리한 뒤 잠시 멈추고, 원본에서 다시 계산한 후 재개합니다.
재구성하는 동안에는 평소와 같은 수집·조회 응답 시간을 기대하기 어려울 수 있습니다.
사용자 쿼리 및 수집의 허용 지연과 중지 시간을 검증 환경에서 먼저 측정합니다.

여러 단계가 하나의 원자적 트랜잭션으로 취소된다고 가정하지 마십시오. 실패 시 상태 복구는
최선 시도로 수행되므로 실제 데이터와 V$ROLLUP을 확인합니다. 원래 중지 상태를 그대로
복원해 준다는 보장도 없습니다. 재실행 전 지원 대상, 원본 잔존 여부, 재집계 범위를 확인합니다.

존재하지 않는 태그는 유효한 재구성 대상이 준비돼 있어도 아무 값도 바꾸지 않고 끝날 수 있습니다.
성공 응답만으로 의도한 태그를 처리했다고 판단하지 말고 실제 결과를 비교합니다.
원본이 삭제되어 없으면 원래 통계를 복원할 수 없습니다.

## 정리

```sql
DROP ROLLUP ch6_rebuild_custom;
DROP TABLE ch6_rebuild_dst;
DROP TABLE ch6_rebuild CASCADE;
```

Custom 대상은 따로 제거합니다. 일반 정의 자체를 바꿔야 하거나 이 프로시저 범위를 벗어나면
지원되는 새 정의와 데이터 이전 절차를 마련합니다. 내부 저장 테이블을 직접 삭제하지 마세요. 정확한 인수는
[REBUILD 레퍼런스](/kr/dbms/sql/syntax/rollup-rebuild-syntax/)를 참고하십시오.
