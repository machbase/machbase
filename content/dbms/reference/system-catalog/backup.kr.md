---
type: dbms
title: "V$BACKUP_* · 백업 상태와 정책"
weight: 51
toc: true
description: "여섯 운영 뷰의 열과 타입, 조회 예제입니다."
nextstep: backup/monitor
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS 전용입니다. `_BYTES`의 단위는 바이트입니다. [용량 산정과 조회 실습](/kr/dbms/backup/monitor/)

## V$BACKUP_JOBS {#jobs}

```sql
SELECT URI, STATE, FILE_COUNT, LOGICAL_BYTES, UPLOADED_BYTES
    FROM V$BACKUP_JOBS;
```

| 열 | 타입 | 의미 |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | 백업 시점 ID |
| `STORAGE` | VARCHAR | 저장 매체 |
| `SOURCE_NAME` | VARCHAR | 원본 이름, 전체는 ALL |
| `TABLE_NAME` | VARCHAR | 테이블 이름 |
| `OWNER_NAME` | VARCHAR | 테이블 소유자 |
| `DATABASE_NAME` | VARCHAR | DB 이름 |
| `SCOPE_TYPE` | VARCHAR | 인스턴스·DB·테이블 범위 |
| `BACKUP_TYPE` | VARCHAR | 전체·증분·기간 |
| `URI` | VARCHAR | 저장 경로 |
| `STATE` | VARCHAR | 현재 상태 |
| `START_TIME` | DATETIME | 시작 시각 |
| `ELAPSED_MS` | DOUBLE | 경과 시간(ms) |
| `PARALLELISM` | INTEGER | 병렬 처리 설정 |
| `FILE_COUNT` | LONG | 논리 파일 수 |
| `OBJECT_COUNT` | LONG | 저장 객체 수 |
| `LOGICAL_BYTES` | LONG | 논리 크기 |
| `USER_READ_BYTES` | LONG | 사용자 데이터 읽기 |
| `TX_ROWS_READ` | LONG | TRANSACTION 읽은 행 수 |
| `LOOKUP_ROWS_READ` | LONG | LOOKUP 읽은 행 수 |
| `USER_UPLOADED_BYTES` | LONG | 사용자 데이터 전송 |
| `META_READ_BYTES` | LONG | 메타데이터 읽기 |
| `UPLOADED_BYTES` | LONG | 전체 전송량 |
| `REUSED_BYTES` | LONG | 재사용한 데이터 |
| `LAST_ERROR` | VARCHAR | 마지막 오류 |


## V$BACKUP_HISTORY {#history}

```sql
SELECT URI, BACKUP_TYPE, STATE, START_TIME, ELAPSED_MS, LAST_ERROR
    FROM V$BACKUP_HISTORY ORDER BY START_TIME DESC;
```

| 열 | 타입 | 의미 |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | 백업 시점 ID |
| `STORAGE` | VARCHAR | 저장 매체 |
| `SOURCE_NAME` | VARCHAR | 원본 이름, 전체는 ALL |
| `TABLE_NAME` | VARCHAR | 테이블 이름 |
| `OWNER_NAME` | VARCHAR | 테이블 소유자 |
| `POLICY_NAME` | VARCHAR | 정책 이름 |
| `DATABASE_NAME` | VARCHAR | DB 이름 |
| `DATABASE_ID` | LONG | DB 식별자 |
| `SCOPE_TYPE` | VARCHAR | 인스턴스·DB·테이블 범위 |
| `BACKUP_TYPE` | VARCHAR | 전체·증분·기간 |
| `URI` | VARCHAR | 저장 경로 |
| `STATE` | VARCHAR | 현재 상태 |
| `START_TIME` | DATETIME | 시작 시각 |
| `END_TIME` | DATETIME | 원래 백업 종료 시각 |
| `ELAPSED_MS` | DOUBLE | 경과 시간(ms) |
| `PARALLELISM` | INTEGER | 병렬 처리 설정 |
| `COMPRESSION` | VARCHAR | 압축 방식 |
| `FILE_COUNT` | LONG | 논리 파일 수 |
| `OBJECT_COUNT` | LONG | 저장 객체 수 |
| `LOGICAL_BYTES` | LONG | 논리 크기 |
| `USER_READ_BYTES` | LONG | 사용자 데이터 읽기 |
| `TX_ROWS_READ` | LONG | TRANSACTION 읽은 행 수 |
| `LOOKUP_ROWS_READ` | LONG | LOOKUP 읽은 행 수 |
| `USER_UPLOADED_BYTES` | LONG | 사용자 데이터 전송 |
| `META_READ_BYTES` | LONG | 메타데이터 읽기 |
| `UPLOADED_BYTES` | LONG | 전체 전송량 |
| `REUSED_BYTES` | LONG | 재사용한 데이터 |
| `COMPRESSION_RATIO` | DOUBLE | 재사용 제외 논리 크기 ÷ 전송량 |
| `CHANGE_BOUNDARY` | LONG | 변경 추적 경계 |
| `FIRST_BACKUP_UUID` | VARCHAR | 최초 전체 백업 ID |
| `SOURCE_UUID` | VARCHAR | 원본 ID |
| `TABLE_ID` | LONG | 테이블 식별자 |
| `RECLAIMED_BYTES` | LONG | 누적 회수량 |
| `LAST_ERROR` | VARCHAR | 마지막 오류 |


## V$BACKUP_STORAGE {#storage}

```sql
SELECT URI, LOGICAL_BYTES, REUSED_BYTES, COMPRESSION_RATIO
    FROM V$BACKUP_STORAGE;
```

| 열 | 타입 | 의미 |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | 백업 시점 ID |
| `STORAGE` | VARCHAR | 저장 매체 |
| `SOURCE_NAME` | VARCHAR | 원본 이름, 전체는 ALL |
| `TABLE_NAME` | VARCHAR | 테이블 이름 |
| `OWNER_NAME` | VARCHAR | 테이블 소유자 |
| `URI` | VARCHAR | 저장 경로 |
| `STATE` | VARCHAR | 현재 상태 |
| `LOGICAL_BYTES` | LONG | 논리 크기 |
| `UPLOADED_BYTES` | LONG | 전체 전송량 |
| `REUSED_BYTES` | LONG | 재사용한 데이터 |
| `COMPRESSION_RATIO` | DOUBLE | 재사용 제외 논리 크기 ÷ 전송량 |
| `FILE_COUNT` | LONG | 논리 파일 수 |
| `OBJECT_COUNT` | LONG | 저장 객체 수 |


## V$BACKUP_CHANGE_TRACKING {#change-tracking}

```sql
SELECT URI, USER_READ_BYTES, USER_UPLOADED_BYTES, META_READ_BYTES,
       TX_ROWS_READ, LOOKUP_ROWS_READ, REUSED_BYTES, REBUILT_BYTES
    FROM V$BACKUP_CHANGE_TRACKING;
```

| 열 | 타입 | 의미 |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | 백업 시점 ID |
| `SOURCE_UUID` | VARCHAR | 원본 ID |
| `STORAGE` | VARCHAR | 저장 매체 |
| `SOURCE_NAME` | VARCHAR | 원본 이름, 전체는 ALL |
| `TABLE_NAME` | VARCHAR | 테이블 이름 |
| `OWNER_NAME` | VARCHAR | 테이블 소유자 |
| `DATABASE_NAME` | VARCHAR | DB 이름 |
| `DATABASE_ID` | LONG | DB 식별자 |
| `STATE` | VARCHAR | 현재 상태 |
| `URI` | VARCHAR | 저장 경로 |
| `CHANGE_BOUNDARY` | LONG | 변경 추적 경계 |
| `USER_READ_BYTES` | LONG | 사용자 데이터 읽기 |
| `TX_ROWS_READ` | LONG | TRANSACTION 읽은 행 수 |
| `LOOKUP_ROWS_READ` | LONG | LOOKUP 읽은 행 수 |
| `USER_UPLOADED_BYTES` | LONG | 사용자 데이터 전송 |
| `META_READ_BYTES` | LONG | 메타데이터 읽기 |
| `REUSED_BYTES` | LONG | 재사용한 데이터 |
| `REBUILT_BYTES` | LONG | 재구성한 데이터 |


## V$BACKUP_RECLAIM {#reclaim}

```sql
SELECT URI, STATE, RECLAIMED_BYTES FROM V$BACKUP_RECLAIM;
```

| 열 | 타입 | 의미 |
|---|---|---|
| `STORAGE` | VARCHAR | 저장 매체 |
| `SOURCE_NAME` | VARCHAR | 원본 이름, 전체는 ALL |
| `TABLE_NAME` | VARCHAR | 테이블 이름 |
| `OWNER_NAME` | VARCHAR | 테이블 소유자 |
| `BACKUP_UUID` | VARCHAR | 백업 시점 ID |
| `URI` | VARCHAR | 저장 경로 |
| `STATE` | VARCHAR | 현재 상태 |
| `END_TIME` | DATETIME | 원래 백업 종료 시각 |
| `RECLAIMED_BYTES` | LONG | 누적 회수량 |
| `LAST_ERROR` | VARCHAR | 마지막 오류 |


## V$BACKUP_POLICIES {#policies}

```sql
SELECT POLICY_NAME, STATE, NEXT_RUN, RUN_COUNT, LAST_ERROR
    FROM V$BACKUP_POLICIES;
```

| 열 | 타입 | 의미 |
|---|---|---|
| `POLICY_NAME` | VARCHAR | 정책 이름 |
| `POLICY_UUID` | VARCHAR | 정책 ID |
| `URI` | VARCHAR | 저장 경로 |
| `FAILURE_COUNT` | LONG | 실패 횟수 |
| `STORAGE` | VARCHAR | 저장 매체 |
| `SOURCE_NAME` | VARCHAR | 원본 이름, 전체는 ALL |
| `TABLE_NAME` | VARCHAR | 테이블 이름 |
| `OWNER_NAME` | VARCHAR | 테이블 소유자 |
| `DATABASE_NAME` | VARCHAR | DB 이름 |
| `SCOPE_TYPE` | VARCHAR | 인스턴스·DB·테이블 범위 |
| `STATE` | VARCHAR | 현재 상태 |
| `RUN_COUNT` | LONG | 성공한 실행 수 |
| `LAST_RUN` | DATETIME | 마지막 실행 시각 |
| `NEXT_RUN` | DATETIME | 다음 예약 시각 |
| `INTERVAL_SEC` | LONG | 실행 간격(초) |
| `DAILY_AT` | VARCHAR | 일별 실행 시각 |
| `CRON_EXPR` | VARCHAR | CRON 표현식 |
| `UTC_OFFSET` | INTEGER | 생성 시 고정한 UTC 오프셋 |
| `FULL_EVERY` | LONG | 전체 백업 주기 |
| `RETAIN_DAYS` | INTEGER | 보존 일수 |
| `KEEP_LAST` | LONG | 최소 보존 시점 수 |
| `PARALLELISM` | INTEGER | 병렬 처리 설정 |
| `COMPRESSION` | VARCHAR | 압축 방식 |
| `LAST_ERROR` | VARCHAR | 마지막 오류 |
