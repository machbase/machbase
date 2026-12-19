---
type: dbms
title: TAG 값 정정과 원본 보존
weight: 110
toc: true
description: 덮어쓰기와 별도 보정값의 차이를 확인하고 NULL 보정, 집계 재구성, 변경 이력을 관리합니다.
nextstep: tables/rollup/rollup-rebuild
aliases:
  - /dbms/tag-table-usage/tag-data-update-correction/
  - /dbms-9.0/tag-table-usage/tag-data-update-correction/
---

{{< dbms_since "v8.7.0" >}}

온도계에 99.0이 기록됐습니다. 기준계로 다시 확인한 값이 25.0인 경우와
측정 자체가 무효인 경우에는 보고서에 표시할 결과가 다릅니다. 원본을 나중에 확인해야 하는지도 정하세요.

| 목표 | 정정 방법 | 집계에 미치는 영향 |
|---|---|---|
| 잘못된 측정값을 확정값으로 바꿈 | [DATA 직접 변경](#correction-performance-bulk-considerations-tag-data-update) | 기존 ROLLUP은 대상 구간 재구성 |
| 원본 99.0을 보존하고 유효값만 적용 | [보정 플래그와 별도 값](#design-correction-tag) | 조회에서 선택한 유효값을 따로 집계 |
| 측정 무효 처리 | 플래그를 1로 설정하고 보정값은 NULL | 숫자 0과 구별해 건수와 평균 확인 |

아래 `UPDATE` 실습에는 Machbase 9.0 Standard Edition을 사용합니다.

<a id="correction-performance-bulk-considerations-tag-data-update"></a>

## 직접 값 정정

태그명과 BASETIME 조건을 함께 지정합니다. SET 우변은 기존 행 컬럼을 참조할 수 없으므로
`SET value = value + 1` 같은 식 대신 계산한 값이나 바인딩 매개변수를 전달합니다.
이름이 겹치지 않는 다음 테이블을 준비합니다. ROLLUP 정정까지 확인하도록 기본 ROLLUP도
생성합니다.

```sql
CREATE TAG TABLE ch5_correction (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED,
    status INTEGER
) WITH ROLLUP;
INSERT INTO ch5_correction VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 0);
INSERT INTO ch5_correction VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:30:00', 'YYYY-MM-DD HH24:MI:SS'), 99.0, 0);
INSERT INTO ch5_correction VALUES
    ('TEMP-02', TO_DATE('2026-01-01 12:30:00', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 0);
EXEC TABLE_FLUSH(ch5_correction);
```

{{< callout type="warning" >}}
이 실습은 **12시부터 13시 직전까지 두 행 모두** 25.0으로 바꿉니다.
12시 30분에 발생한 오류 한 건만 고칠 때는 같은 조건을 사용하지 마세요.
태그명과 해당 시각을 지정하고 일치하는 행이 한 건인지 먼저 확인합니다.
{{< /callout >}}

### 범위 확인, 수정, 재조회

**1. 수정할 행을 확인합니다.** 이 실습은 `TABLE_FLUSH`로 입력 버퍼를 처리합니다.
운영 중에 행을 쓸 때마다 실행할 필요는 없습니다. 모든 조회의 반영 시점을 보장하지도 않습니다.

```sql
SELECT COUNT(*), MIN(value), MAX(value)
  FROM ch5_correction
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time < TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

| 건수 | 최솟값 | 최댓값 |
|---:|---:|---:|
| 2 | 10.0 | 99.0 |

**위 결과와 일치할 때만 다음 단계로 진행하세요.** 입력 직후 같은 구간을 읽으면
`0, NULL, NULL`이 보일 수 있습니다. 이 상태에서도 뒤의 `UPDATE`가 두 행을 바꿀 수 있습니다.
데이터를 다시 넣거나 수정하지 말고 같은 `SELECT`만 잠시 후 다시 실행하세요.
계속 다르면 [입력 직후의 조회](/kr/dbms/architecture/visibility/)에서 세션과 측정 시각, 범위를 대조합니다.

**2. 확인한 조건 그대로 수정한 뒤 전체 결과를 다시 읽습니다.**

```sql
UPDATE ch5_correction SET value = 25.0, status = 1
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time < TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS');
SELECT name, time, value, status
  FROM ch5_correction ORDER BY name, time;
```

`TEMP-01`의 두 행은 `value=25.0`, `status=1`로 바뀌고 `TEMP-02`는 `20.0`, `0`을 유지합니다.
사전 `COUNT`는 대상을 잠그지
않으므로 동시 입력이 있는 작업은 기준 시각과 범위를 별도로 통제합니다.

### 여러 태그와 오류 처리

태그 선택에는 `=`, `IN`, `LIKE`를 사용할 수 있습니다. 넓은 패턴이나 긴 시간 범위를
수정하기 전에 대상 이름과 건수를 확인하고 작은 범위로 나눕니다. 여러 태그는 순차
처리될 수 있으므로 실패했을 때 문장 전체가 원자적으로 취소됐다고 가정하지 마십시오.
수정된 값과 남은 대상을 다시 조회한 뒤 재시도합니다.

연속된 시간 구간은 `>= 시작 AND < 끝`으로 정의하면 경계 행을 중복 처리하지 않습니다.
하루 전체를 `23:59:59`까지로 지정하면 그 뒤의 소수 초 데이터를 놓칠 수 있습니다.
정확한 허용 조건과 바인딩은 [TAG UPDATE](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)를
참고하십시오.

### ROLLUP 재구성

원본 수정은 이미 계산된 ROLLUP을 자동으로 바꾸지 않습니다. 위 실습의 `WITH ROLLUP` 계층에서 수정 구간을
다음처럼 재구성하고 [ROLLUP 재구성](/kr/dbms/tables/rollup/rollup-rebuild/)의 진행 상태와
조회 검증 절차를 따릅니다.

`ROLLUP_REBUILD`는 종료 시각이 포함된 버킷까지 다시 계산합니다.
위 `UPDATE`에서 13시 정각의 행은 수정 대상이 아니지만 아래 명령은 13시가 속한 구간도 처리할 수 있습니다.
운영에서는 [버킷 경계](/kr/dbms/tables/rollup/rollup-rebuild/#시간-인수와-버킷-경계)와 상위 집계에 필요한 원본이 남았는지 확인하세요.

```sql
EXEC ROLLUP_REBUILD(ch5_correction, 'TEMP-01',
    TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS'));
```

<a id="design-correction-tag"></a>

## 원본 보존과 NULL 보정

원본과 보정값을 별도 컬럼에 저장하면 최초 값을 유지할 수 있습니다. 보정값이 NULL일 수도
있으므로 `corrected_value IS NOT NULL`만으로 보정 여부를 판정하지 않고 플래그를 사용합니다.

```sql
CREATE TAG TABLE ch5_correction_overlay (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    raw_value DOUBLE,
    corrected_value DOUBLE,
    is_corrected SHORT
);
INSERT INTO ch5_correction_overlay VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 99.0, NULL, 0);
UPDATE ch5_correction_overlay
   SET corrected_value = NULL, is_corrected = 1
 WHERE name = 'TEMP-01'
   AND time = TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS');
SELECT name, raw_value, is_corrected,
       CASE WHEN is_corrected = 1 THEN corrected_value ELSE raw_value END AS effective_value
  FROM ch5_correction_overlay;
```

raw_value는 99.0, is_corrected는 1, effective_value는 NULL입니다. 플래그가 0이면
원본을 사용합니다. 이 방식은 조회식으로 값을 선택하며 raw_value는 바꾸지 않습니다.
기본 ROLLUP이 이 CASE 식을 자동 집계하거나 raw_value의 재구성만으로 보정을 반영한다고
가정하지 말고, 유효값을 집계하는 별도 조회와 집계 모델을 정합니다.

| 원본 | 보정 여부 | 보정값 | 보고서에 사용할 값 |
|---|---|---|---|
| 99.0 | 0 | NULL | 99.0, 원본 채택 |
| 99.0 | 1 | NULL | NULL, 측정 무효 |
| 99.0 | 1 | 0.0 | 0.0, 유효한 영점 측정 |
| 99.0 | 1 | 25.0 | 25.0, 확인한 측정값 |

보정값이 NULL이면 무조건 원본을 쓰는 식으로는 두 번째 경우를 구별할 수 없습니다.

## 보정 이력과 검증

여러 번의 변경 사유와 담당자를 남기려면 별도 이력을 기록합니다.

```sql
CREATE LOG TABLE ch5_correction_log (
    sensor_name VARCHAR(64),
    target_time DATETIME,
    old_value DOUBLE,
    new_value DOUBLE,
    reason VARCHAR(256),
    corrected_by VARCHAR(64)
);
```

TAG 수정과 LOG 이력 기록은 하나의 TRANSACTION 트랜잭션으로 묶이지 않습니다.
순서, 부분 실패, 재시도 시 같은 작업을 식별할 번호를 애플리케이션에서 설계합니다.
테이블 생성만으로 감사 이력이 자동 기록되지는 않습니다.

정정 뒤 원본/유효값, 영향 행 수, 구간 통계와 보고서를 확인합니다. 완료 후 이번 실습에서
만든 객체만 정리합니다. 아래 CASCADE는 ch5_correction의 ROLLUP도 함께 삭제합니다.

```sql
DROP TABLE ch5_correction CASCADE;
DROP TABLE ch5_correction_overlay;
DROP TABLE ch5_correction_log;
```
