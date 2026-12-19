---
type: dbms
title: TRANSACTION 주문 정리와 배치 재개
weight: 70
toc: true
description: 날짜와 상태가 모두 일치하는 행을 확인하고 삭제를 롤백합니다. 작업을 재개할 기준과 백업도 점검합니다.
nextstep: tables/transaction/backup-restore-mount
aliases:
  - /dbms/rdb-table-usage/operations-lifecycle/
  - /dbms-9.0/rdb-table-usage/operations-lifecycle/
---

{{< dbms_since "v8.7.0" >}}

1월 1일 이전에 생성된 취소 주문만 정리합니다. 먼저 세 행 중 어느 행이 삭제돼야 하는지 정한 뒤
[롤백 실습](#operations-rdb-cleanup)에서 결과를 대조하세요.

| 주문 ID | 생성일 | 상태 | 처리 |
|---|---|---|---|
| 1 | 2025년 12월 1일 | 취소 | 삭제 후보 |
| 2 | 2025년 12월 1일 | 처리 대기 | 아직 일이 남아 보존 |
| 3 | 2026년 2월 1일 | 취소 | 날짜 조건 밖이므로 보존 |

삭제 직후에 2행, 롤백 뒤에 원래의 3행이 보여야 합니다. 운영 작업에서는
[백업 확인](#operations-rdb-backup-recovery)과 다시 시작할 기준을 먼저 준비하세요.

<a id="operations-rdb-lifecycle"></a>

<a id="원본과-업무-상태의-보관-목적을-나눕니다"></a>

## 데이터 보관 기준

TAG와 LOG에는 원본 시계열을, TRANSACTION에는 변경 가능한 상태나 요약 결과를 둘 수 있습니다.
두 종류의 보관 기간이 반드시 같을 필요는 없습니다.
TRANSACTION에는 TAG와 LOG의 Retention Policy를 그대로 적용하지 않습니다.
업무 조건에 맞는 DELETE와 외부 작업 스케줄을 설계하세요.

<a id="operations-rdb-transaction"></a>
<a id="operations-rdb-cleanup"></a>

<a id="삭제-전후를-같은-실습에서-확인합니다"></a>

## 삭제와 롤백

```sql
CREATE TRANSACTION TABLE ch8_cleanup (
    id      LONG PRIMARY KEY,
    status  VARCHAR(16),
    created DATETIME
);
INSERT INTO ch8_cleanup VALUES (1, 'CANCELLED', TO_DATE('2025-12-01', 'YYYY-MM-DD'));
INSERT INTO ch8_cleanup VALUES (2, 'PENDING', TO_DATE('2025-12-01', 'YYYY-MM-DD'));
INSERT INTO ch8_cleanup VALUES (3, 'CANCELLED', TO_DATE('2026-02-01', 'YYYY-MM-DD'));

BEGIN;
SELECT COUNT(*) AS delete_candidates FROM ch8_cleanup
 WHERE status = 'CANCELLED' AND created < TO_DATE('2026-01-01', 'YYYY-MM-DD');
DELETE FROM ch8_cleanup
 WHERE status = 'CANCELLED' AND created < TO_DATE('2026-01-01', 'YYYY-MM-DD');
SELECT id, status FROM ch8_cleanup ORDER BY id;
ROLLBACK;

SELECT COUNT(*) AS after_rollback FROM ch8_cleanup;
```

대상은 1건, 삭제 중에는 2와 3번, 롤백 후에는 3건입니다.
확인용 실습에서는 롤백했지만 운영에서 확정할 때는 업무 승인과 결과 확인 후 COMMIT을
선택합니다. 결과 커서는 종료 전에 닫아야 합니다.

실수하기 쉬운 부분은 사전 조회 건수와 실제 영향 행 수를 같은 것으로 보는 것입니다.
동시 변경과 스냅샷 충돌을 고려하고, 실행 시 받은 영향 행 수와 최종 상태까지 기록하세요.
[잠금과 재시도](/kr/dbms/tables/transaction/locking-conflict-timeout/)에서 관련 상황을 확인할 수 있습니다.

<a id="큰-작업은-다시-시작할-기준을-남깁니다"></a>

## 배치 처리와 재개

전체 삭제를 하나의 긴 트랜잭션으로 처리하기보다 날짜 구간이나 고유 키 범위로 나눕니다.
각 구간의 경계, 처리 건수와 커밋 결과를 기록하세요.
중간 장애 뒤 어디부터 다시 처리해야 하는지 알 수 있어야 합니다.

기준 정보 이동을 위해 다른 테이블에 복사한 뒤 원본을 삭제할 때도 주의가 필요합니다.
현재 여러 TRANSACTION 테이블의 장애 시 원자적 커밋을 보장한다고 가정하지 마세요.
[트랜잭션의 보장 범위](/kr/dbms/tables/transaction/transaction/)에 맞춰 복사 결과 확인과 재개 절차를 설계합니다.
외부 API 호출과 긴 파일 작업을 BEGIN 안에서 기다리지 않는 것도 중요합니다.

<a id="operations-rdb-backup-recovery"></a>

<a id="삭제-전에-백업을-실제로-읽어-봅니다"></a>

## 백업 검증

백업 명령의 성공만 확인하지 말고, 마운트한 백업에서 업무 키, 행 수, 합계, 인덱스를 점검하세요.
마운트 조회에는 `마운트명.소유자.테이블명`의 세 부분 이름을 사용합니다.
두 부분 이름을 사용해 운영 데이터와 혼동하지 마세요.

TRANSACTION은 증분 백업에서도 해당 백업 시점의 전체 테이블 저장소 스냅샷이 포함됩니다.
변경한 행 수만큼만 공간이 늘어날 것이라고 계산하지 마세요.
구체적인 실습은 [백업, 복원, 마운트](/kr/dbms/tables/transaction/backup-restore-mount/)에 있습니다.

<a id="operations-rdb-checklist"></a>

<a id="정리-후에도-조회와-공간을-따로-확인합니다"></a>

## 정리 후 운영 점검

공간을 확보하려면 지원되는 데이터 정리와 백업 절차를 사용합니다.

```sql
DROP TABLE ch8_cleanup;
```

정리 작업이 실패하면 추가 삭제부터 시도하지 말고 마지막 성공 구간과 커밋 결과부터
확인하세요. 이런 기록이 있어야 데이터 누락과 중복 처리를 줄일 수 있습니다.
