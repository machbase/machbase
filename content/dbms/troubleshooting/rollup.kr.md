---
type: dbms
title: "ROLLUP 집계 지연과 원본 불일치"
weight: 70
toc: true
description: "원본 입력 지연, 집계 조건 차이, 과거 행 정정을 구분합니다. 원인이 다르면 필요한 작업도 달라집니다."
aliases:
  - /dbms/tag-rollup-usage/constraints-errors-troubleshooting/rollup-troubleshooting/
  - /dbms-9.0/troubleshooting/rollup/
  - /dbms-9.0/tag-rollup-usage/constraints-errors-troubleshooting/rollup-troubleshooting/
---

{{< dbms_since >}}

| 먼저 관찰한 현상 | 확인할 내용 | 다음 단계 |
|---|---|---|
| 방금 입력한 측정이 아직 없음 | 작업이 활성 상태인지, 미처리 범위가 줄어드는지 | [상태 확인](#1-상태와-범위-확인) 후 새 입력 처리 |
| 건수나 평균이 다름 | 조건, 시간 경계와 집계 기준 | [같은 입력과 집계 비교](#2-같은-데이터-집합인지-비교) |
| 과거 데이터 보정 뒤에도 집계값이 같음 | 원본이 남아 있는지와 재구성 지원 범위 | [보정·재구성 판단](#4-과거-보정과-재구성) |

예제의 이름은 진단할 테이블과 작업으로 바꿉니다. 원인이 확인될 때까지 기존 집계를 삭제하거나
다시 만들지 않습니다.

## 1. 상태와 범위 확인

```sql
SELECT ROLLUP_NAME, ROLLUP_TABLE, ROOT_TABLE, EXT_TYPE,
       INTERVAL_TIME, WAKEUP_INTERVAL, ENABLED, RUN_STATE, LAST_ELAPSED_MSEC
  FROM V$ROLLUP ORDER BY ROLLUP_NAME;
SHOW ROLLUPGAP;
```

SHOW ROLLUPGAP은 machsql 명령이며 SDK SQL API에는 보내지 않습니다.
gap은 RID 처리 차이이며 시간 지연이나 원본 보정 완료를 직접 나타내지 않습니다.
여러 계층과 Cluster 노드의 상태, 서버 빌드와 데이터베이스 및 소유자를 함께 기록합니다.

## 2. 같은 데이터 집합인지 비교

| 증상 | 확인 |
|---|---|
| 일부 표본이 없음 | 조건 ROLLUP 후보가 선택됐는지, 원본 필터와 같은지 |
| FIRST/LAST 오류 | 후보가 EXTENSION인지, 복합 키와 방향이 일치하는지 (`ERR-02813`) |
| 월과 일 조회에 후보 없음 | 저장 간격 선택 규칙과 조회 버킷을 혼동했는지 |
| 평균 불일치 | NULL, 유효 건수, 부분 평균 재집계, 태그 단위가 같은지 |
| 원본 정정 후에도 값이 같음 | FORCE로 과거를 되감으려 하지 않았는지, REBUILD 대상인지 |
| JSON 건수 불일치 | 원본 문서, SQL NULL, 경로별 건수, 문서 집계 건수를 구분했는지 |

예를 들어 첫 구간의 관측값이 10과 14이고 다음 구간은 30 한 건이라면 구간별 평균은
12와 30입니다. 이 두 값을 그대로 평균 내면 21이지만 전체 세 관측의 평균은 18입니다.
구간별 합계와 NULL을 제외한 유효 건수로 다시 계산한 뒤 같은 태그의 원본과 비교하세요.

원본은 DATE_TRUNC/DATE_BIN과 GROUP BY로, 저장 집계는 rollup()으로 조회해 비교합니다.
태그, 시각, origin, 종료 경계, 집계 함수를 고정합니다. 적용 가능한 ROLLUP이 없으면
rollup()이 원본 스캔으로 자동 전환된다고 가정하지 마십시오.

복합 FIRST/LAST는 EXTENSION 여부뿐 아니라 키와 방향도 일치해야 합니다.
존재하지만 맞지 않는 ROLLUP_TABLE 대상은 `ERR-02813`
(`Token = ROLLUP ordering mismatch, Unit = 0`), 없는 대상은 `ERR-02025`입니다.
다른 ROLLUP 검증 오류가 먼저 발생할 수도 있습니다.

## 3. 새 입력을 따라잡기

1단계의 `V$ROLLUP`에서 `ROOT_TABLE`이 조사할 테이블인 행을 찾고
해당 작업의 `ENABLED`와 `RUN_STATE`를 확인하세요. 아래 `rollup_name`은
그 행의 **`ROLLUP_NAME` 값**으로 바꿉니다. 원본 테이블명이나 `ROLLUP_TABLE`을 넣지 마세요.
해당 작업이 없으면 이 단계를 건너뛰고 현재 DB·소유자와 집계 생성 여부부터 확인합니다.

```sql
ALTER ROLLUP rollup_name FORCE;
SHOW ROLLUPGAP;
```

`ALTER ROLLUP`에서 `ERR-02654`가 나면 지정한 작업 이름을 찾을 수 없는 상태입니다.
`V$ROLLUP`에서 실제 이름을 확인하세요. 이어지는 `SHOW ROLLUPGAP`은 `machsql`에서만 실행합니다.

WAKEUP은 깨우기만 하고 FORCE는 처리 범위를 따라잡도록 기다립니다.
중지된 작업은 상태를 확인한 뒤 START하고, 여러 계층은 하위부터 처리합니다.
작업이 끝나면 같은 시점까지의 원본 건수와 집계 결과를 다시 비교합니다.
`ALTER SYSTEM FLUSH ROLLUP`은 지원하지 않습니다.

## 4. 과거 보정과 재구성

Standard Edition에서도 모든 생성 구성이 REBUILD 대상인 것은 아닙니다.
완전한 자동 계층인지, Custom 간격과 버킷이 지원되는지, 원본이 남아 있는지 먼저 확인합니다.
시간 인수는 지원되는 상수 문자열/TO_DATE를 쓰며 해당 시각의 버킷 전체가 재계산됩니다.

관련 작업의 중지, 재시작과 부분 실패 가능성을 고려합니다. 성공 및 실패 뒤에도 결과와 실제
활성 상태를 확인합니다. [REBUILD 실습](/kr/dbms/tables/rollup/rollup-rebuild/)과
[인수 계약](/kr/dbms/sql/syntax/rollup-rebuild-syntax/)을 따릅니다.

## 5. 지원 요청 자료

- 서버 빌드, Edition, 클라이언트와 접속 대상
- TAG 스키마, ROLLUP 정의, 조건과 의존 관계
- 상태, gap과 관측 시각
- 비교한 원본/ROLLUP SQL, 시간대, origin과 예상/실제 결과
- 최초 오류와 최근 원본 보정, 삭제, 대량 입력, 설정 변경 이력
