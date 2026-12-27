---
type: dbms
title: TAG 삭제·보관·중복 제거
weight: 70
toc: true
description: 관측 행과 태그 등록 정보를 구분해 삭제하고 재전송된 측정값이 남는 조건을 확인합니다.
nextstep: tables/tag/tag-data-update-correction
aliases:
  - /neo/sql/remove-duplicate/
  - /dbms/tag-table-usage/operations-lifecycle/
  - /dbms-9.0/tag-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

오래된 값의 삭제, 같은 패킷 재전송, 잘못된 값 정정은 각각 다른 작업입니다.
먼저 어떤 결과를 남겨야 할지 결정하세요.

| 남길 결과 | 작업 |
|---|---|
| 어제까지의 관측만 삭제하고 등록한 센서는 유지 | 아래 DATA 삭제 범위를 확인한 뒤 정기 작업은 [보관 정책](/kr/dbms/operations/admin/policy-data-retention/)으로 설정 |
| 재전송한 관측에서 첫 번째 값만 유지 | Standard Edition의 [자동 중복 제거](#original-85-duplication-removal)에서 검사 기간 지정 |
| 뒤에 도착한 수정값을 채택 | [데이터 보정](/kr/dbms/tables/tag/tag-data-update-correction/)으로 대상과 적용값 지정 |
| 원본 삭제 후 과거 월별 통계 유지 | 원본과 [ROLLUP](/kr/dbms/tables/rollup/)의 보관 범위를 따로 정하고 재구성 범위 확인 |

<a id="original-85-deleting-data"></a>

## TAG 데이터 삭제

TAG 데이터는 태그 식별자와 축 조건을 사용해 삭제 범위를 제한합니다. 시간축 TAG의 대표적인
선택은 다음과 같습니다.

| 목적 | 조건 |
| --- | --- |
| 한 태그의 전체 데이터 삭제 | 태그 `PRIMARY KEY` 일치 |
| 한 태그의 시간 범위 삭제 | 태그 일치 + BASETIME 범위 |
| 모든 태그의 과거 데이터 삭제 | BASETIME 조건 또는 `BEFORE` |
| 테이블의 전체 데이터 삭제 | 조건 없는 TAG `DELETE` |

다음 예제는 별도 검증 테이블을 만들고 삭제 범위를 확인한 뒤 정리합니다.

```sql
CREATE TAG TABLE ch5_lifecycle (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
);

INSERT INTO ch5_lifecycle VALUES
    ('TAG_0001', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1.0);
INSERT INTO ch5_lifecycle VALUES
    ('TAG_0001', TO_DATE('2026-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 2.0);
INSERT INTO ch5_lifecycle VALUES
    ('TAG_0002', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 3.0);

DELETE FROM ch5_lifecycle
 WHERE name = 'TAG_0001'
   AND time < TO_DATE('2026-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS');

SELECT name, time, value
  FROM ch5_lifecycle
 ORDER BY name, time;

DELETE FROM ch5_lifecycle;
SELECT COUNT(*) FROM ch5_lifecycle;
DROP TABLE ch5_lifecycle;
```

첫 번째 `DELETE`는 이름과 시각을 **모두** 만족하는 한 행만 삭제합니다.

| 태그 | 날짜 | 값 | 첫 삭제 결과 |
|---|---|---|---|
| `TAG_0001` | 1월 1일 | 1.0 | 두 조건에 일치해 삭제 |
| `TAG_0001` | 1월 2일 | 2.0 | `<` 조건의 경계와 같으므로 보존 |
| `TAG_0002` | 1월 1일 | 3.0 | 대상 이름과 달라 보존 |

두 번째 `DELETE`는 조건이 없어 남은 두 행을 모두 삭제하고, `COUNT(*)`는 0이 됩니다.
이 작업으로 METADATA가 함께 삭제되지는 않습니다.
태그 등록 정보까지 제거하려면 [METADATA 삭제](/kr/dbms/tables/tag/tag-metadata/) 조건도 확인합니다.

삭제 조건의 연산자와 Edition별 지원 범위는
[TAG DELETE 구문](/kr/dbms/sql/syntax/dml-syntax/)을
참고하십시오. 수동 삭제를 주기적으로 반복해야 한다면
[Retention Policy](/kr/dbms/operations/admin/policy-data-retention/)를
사용하십시오.

### ROLLUP 데이터 처리

원본을 지워도 이미 계산한 ROLLUP이 함께 바뀌지는 않습니다.
과거 집계를 유지해야 한다면 원본이 사라진 구간을 다시 계산하지 마세요.
반대로 잘못 입력한 행을 제거해 보고서도 고쳐야 한다면 남아 있는 원본 범위와
[재구성이 가능한 계층](/kr/dbms/tables/rollup/rollup-rebuild/)을 확인하세요.
정기 보관 작업에는 ROLLUP 삭제 명령을 반복 실행하는 대신 지원되는 보관 정책을 사용합니다.

- [ROLLUP 부분 삭제와 재구성](/kr/dbms/tables/rollup/rollup-rebuild/)
- [TAG 데이터 정정 후 ROLLUP 재구성](/kr/dbms/tables/tag/tag-data-update-correction/)

### 삭제 중단 후 확인 {#delete-recovery}

취소나 실패는 이미 지운 행의 복원을 의미하지 않습니다. 9.0에서는 실패·취소한 삭제 범위를 재기동 시 다시 적용하지 않습니다.
비정상 종료 후에는 복구가 끝난 뒤 같은 태그의 대상 구간, 경계 직후, 삭제 시작 이후 새로 입력한 행을 각각 확인합니다. [삭제 경계 규칙](/kr/dbms/sql/syntax/dml-syntax/)에 따라 남은 범위만 다시 처리하세요.

<a id="original-85-duplication-removal"></a>

## 자동 중복 제거

`TAG_DUPLICATE_CHECK_DURATION`은 중복 검사 기간을 분 단위로 설정합니다.
Standard Edition에서는 0~43200분을 지정할 수 있으며 0은 비활성화입니다.
Cluster Edition에서는 0만 허용하므로 아래 활성화 실습은 Standard Edition 전용입니다.

서버 시각을 기준으로 검사 기간에 해당하는 데이터에서 태그와 축 값이 같은 행을
중복으로 판정합니다. 데이터 값이 달라도 중복으로 보며, 먼저 입력된 행이 남습니다. 인덱스 처리와 중복 행 정리 과정에서 수행되므로 Append 성공 응답을
“이미 중복 제거된 행 수”로 해석하지 않습니다. 늦게 도착한 데이터가 검사 기간 밖이면
기대한 중복 제거가 되지 않을 수 있으며 업무 키의 유일성 제약을 대신하지 않습니다.

```sql
CREATE TAG TABLE ch5_dedup (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
) TAG_DUPLICATE_CHECK_DURATION = 1440;

INSERT INTO ch5_dedup VALUES ('TAG_0001', NOW, 1.0);
INSERT INTO ch5_dedup SELECT name, time, value FROM ch5_dedup;

EXEC TABLE_FLUSH(ch5_dedup);
EXEC INDEX_FLUSH(ch5_dedup);

SELECT name, time, value
  FROM ch5_dedup
 WHERE name = 'TAG_0001';

ALTER TABLE ch5_dedup SET TAG_DUPLICATE_CHECK_DURATION = 60;
DROP TABLE ch5_dedup;
```

두 번째 입력은 첫 행을 복사하므로 축 시각도 정확히 같습니다. 이 실습은 운영 중 동시
입력이 없는 전제입니다. 저장 버퍼와 인덱스 처리를 기다린 뒤 한 행이 남는지 확인합니다.
일반 수집 루프에서 행마다 두 flush를 호출하는 패턴은 사용하지 않습니다.

전체 속성과 제약은 현재 버전의
[CREATE TAG TABLE 구문](/kr/dbms/sql/syntax/ddl-syntax/)을 기준으로
확인하십시오. 이미 보관 정책으로 삭제된 데이터는 중복 판정 대상에 남아 있지 않습니다.

## 운영 점검 순서

1. 원시 데이터와 ROLLUP의 보관 기간을 각각 정합니다.
2. 늦게 도착하는 데이터의 최대 지연을 측정해 중복 검사 기간을 정합니다.
3. 삭제 및 정정 전에 대상 태그와 시간 범위를 `SELECT`로 확인합니다.
4. 대량 변경 후 ROLLUP과 대표 조회 결과를 검증합니다.
5. 입력량, 디스크 사용량과 Retention 실행 상태를 함께 모니터링합니다.
