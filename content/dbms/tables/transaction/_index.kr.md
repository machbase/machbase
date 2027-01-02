---
type: dbms
title: TRANSACTION 테이블
weight: 40
toc: true
description: Standard Edition에서 업무 키, 상태 변경, 트랜잭션, 충돌 재시도와 복구를 실습합니다.
nextstep: tables/transaction/overview-use-criteria
aliases:
  - /dbms/rdb-table-usage/
  - /dbms-9.0/rdb-table-usage/
---

{{< dbms_since "v8.7.0" >}}

**TRANSACTION 테이블**은 서로 관련된 여러 변경을 하나의 작업 단위로 처리해야 할 때 사용합니다. 트랜잭션
안에서 실행한 변경은 `COMMIT`으로 함께 확정하거나, 확정하기 전에 `ROLLBACK`으로 취소할 수 있습니다.

정비에 부품 3개를 사용합니다. 재고만 줄고 작업 기록이 빠지면 수량을 맞출 수 없습니다.
**Standard Edition**에서 재고와 작업 기록을 TRANSACTION 테이블에 두고 같은 연결로 두 변경을
확인한 뒤 함께 확정하거나 취소할 수 있습니다.

{{< dbms-path "재고 변경을 실습하는 순서" "[재고 3개 차감](/kr/dbms/tables/transaction/overview-use-criteria/)" "[변경 건수 확인](/kr/dbms/tables/transaction/data-input-mutation/)" "[확정 또는 취소](/kr/dbms/tables/transaction/transaction/)" "[두 연결에서 확인](/kr/dbms/tables/transaction/locking-conflict-timeout/)" >}}

{{< callout type="warning" >}}
Machbase 9.0에서는 대상 DDL을 실행하기 전에 앞선 변경을 커밋합니다.
`TRUNCATE TABLE` 뒤에 `ROLLBACK`해도 행이 복원되지 않습니다.
[취소할 수 있는 작업](/kr/dbms/tables/transaction/transaction/#ddl90)을 확인하고 업무 변경과 스키마 변경을 분리하세요.
{{< /callout >}}

<a id="필요한-작업부터-찾아보세요"></a>
<a id="이-장의-구성"></a>

## 설계와 운영에 필요한 작업

{{< dbms-cards >}}
tables/transaction/table-structure-schema|업무상 중복 방지|장비 자동 번호, 외부 코드, 기본 키와 UNIQUE
tables/transaction/insert-on-duplicate-key-update|중복 키 갱신|최신 상태를 저장할 때와 카운터를 올릴 때의 재전송 차이
tables/transaction/join-relational-query|조인한 행 수 확인|주문, 상품, 결제, 경보와 측정값의 관계
tables/transaction/backup-restore-mount|백업 값 확인|운영 데이터와 마운트된 백업을 구별하고 복원 결과 점검
{{< /dbms-cards >}}

| 하려는 일 | 실습 |
|---|---|
| 이미 데이터가 있는 테이블 변경 | [키·컬럼 추가와 삭제](/kr/dbms/tables/transaction/create-alter-drop/), [자동 번호](/kr/dbms/sql/syntax/auto-increment-syntax/) |
| 상태나 기간으로 주문 목록 조회 | [필터·정렬·집계와 JSON](/kr/dbms/tables/transaction/query-analysis/) |
| 중복 제약과 검색 인덱스 구분 | [PRIMARY KEY, UNIQUE, 복합 인덱스](/kr/dbms/tables/transaction/index-performance/) |
| 지난달에 취소된 주문만 정리 | [삭제 범위와 배치 재개](/kr/dbms/tables/transaction/operations-lifecycle/) |
| 잠금·제약 오류 후 재실행 여부 결정 | [증상별 오류 진단](/kr/dbms/tables/transaction/constraints-errors-troubleshooting/) |
| 에지 서버의 메모리 사용량 조정 | [TRANSACTION 공유 버퍼 설정](/kr/dbms/reference/configuration/configuration/#tx-table-buffer-size)과 유휴 읽기 세션 풀의 차이 |

<a id="실습-환경과-실행-단위를-먼저-맞춥니다"></a>

## 실습 환경과 실행 단위

SQL 실습은 DBMS 9.0 Standard Edition의 검증 환경을 기준으로 합니다.
주제별로 별도의 실습 객체를 만듭니다. 테이블과 인덱스 생성 권한이 필요하며, 백업 실습에는 별도의 권한과 서버 경로가
필요합니다.

BEGIN부터 COMMIT과 ROLLBACK까지는 같은 연결에서 실행하세요.
두 세션 실습은 지정한 A와 B 순서를 지켜야 합니다. 의도적으로 실패하는 SQL은 정상 흐름과
분리해 두었습니다. 실습을 다시 실행하기 전에는 정리 SQL까지 끝냈는지 확인하세요.

TAG·LOG 입력과 TRANSACTION 테이블 변경을 하나의 트랜잭션에 묶을 수는 없습니다.
[조회와 쓰기 범위](/kr/dbms/tables/transaction/transaction/#다른-테이블-조회와-쓰기의-경계가-다릅니다)를 먼저 확인하세요.
