---
type: dbms
title: AUTO_INCREMENT · 일련번호 생성
weight: 230
toc: true
description: 생략, NULL, 명시한 번호가 다음 기본 키에 미치는 영향과 서버 재시작 뒤의 차이를 확인합니다.
aliases:
  - /dbms/reference/sql/syntax/auto-increment-syntax/
  - /dbms/rdb-table-usage/auto-increment/
  - /dbms-9.0/reference/sql/syntax/auto-increment-syntax/
  - /dbms-9.0/rdb-table-usage/auto-increment/
---

{{< dbms_since >}}

앱에서 다음 장치 번호를 매번 계산하는 대신 `LONG PRIMARY KEY AUTO_INCREMENT` 열을 만듭니다.
행을 추가할 때 이 열을 생략하면 서버가 64비트 정수 키를 채웁니다.

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0부터 LOOKUP과 VOLATILE에서도 지원

## 지원 범위

| 항목 | 지원 범위 |
|---|---|
| Edition | Standard Edition |
| 테이블 | TRANSACTION, LOOKUP, VOLATILE |
| 컬럼 타입 | `LONG`, `INT64` |
| 키 | 컬럼 단위 단일 `PRIMARY KEY` |

테이블 단위와 복합 PRIMARY KEY에는 사용할 수 없습니다. LOOKUP의 같은 컬럼에
`PROPERTY(SEQUENCE)`를 함께 지정하거나 `NEXTVAL()`을 사용하지 않습니다.

```sql
CREATE TRANSACTION TABLE device_master (
    id          LONG PRIMARY KEY AUTO_INCREMENT,
    device_name VARCHAR(80),
    site_code   VARCHAR(32)
);

CREATE LOOKUP TABLE lookup_order (
    id   INT64 PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);

CREATE VOLATILE TABLE volatile_order (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0에서는 테이블 생성 전 [앞선 DML이 커밋](/kr/dbms/tables/transaction/transaction/#ddl90)됩니다.
8.5 및 8.7 계열에서 TRANSACTION 테이블 DDL은 진행 중인 명시적 트랜잭션이 있으면 거절됩니다.
테이블을 만들기 전에 보류 중인 작업을 `COMMIT` 또는 `ROLLBACK`으로 정리합니다.

## 자동값 생성

자동 생성 컬럼을 생략하거나 `NULL`로 입력하면 서버가 값을 생성합니다.

```sql
INSERT INTO device_master(device_name, site_code)
VALUES ('compressor-01', 'SEOUL-A');

INSERT INTO device_master(id, device_name, site_code)
VALUES (NULL, 'pump-02', 'SEOUL-A');

SELECT id, device_name FROM device_master ORDER BY id;
```

새 `device_master`에 위 두 행만 넣은 결과입니다.

| ID | DEVICE_NAME | 입력 방법 |
|---:|---|---|
| 1 | compressor-01 | 열 생략 |
| 2 | pump-02 | NULL 지정 |

`NULL`이 아닌 값을 직접 지정할 수도 있습니다. 지정한 값이 현재 다음 값 이상이면 다음 자동값은
그보다 큰 값부터 진행하고, 작은 값을 지정해도 순번은 되감기지 않습니다. `0`은 유효합니다.
`INT64_MAX` 뒤에는 더 생성할 값이 없어 자동 INSERT가 실패합니다.

중복 키와 실패한 INSERT 뒤의 번호 재사용 여부에 의존하지 마십시오. 이 값은 행 식별자입니다.
번호가 빠질 수 있으므로 생성된 번호로 건수를 추정하지 마세요.

## 테이블별 차이

| 동작 | TRANSACTION | LOOKUP | VOLATILE |
|---|:---:|:---:|:---:|
| 행과 다음 자동값의 재시작 후 유지 | O | O | X |
| 명시적 transaction | O | X | X |
| `INSERT ... SELECT` 자동값 생성 | O | X | X |
| 단일 INSERT 결과 ROWID | O | O | O |

예를 들어 세 테이블에 자동 번호 1, 2를 받아 두 행씩 넣고 서버를 정상 종료한 뒤 다시 기동하면
아래처럼 달라집니다. 실습을 위해 운영 중인 서버를 재기동할 필요는 없습니다.

| 같은 테이블을 다시 열었을 때 | 조회한 ID | 새 행의 자동 번호 |
|---|---|---:|
| TRANSACTION | 1, 2 | 3 |
| LOOKUP | 1, 2 | 3 |
| VOLATILE | 0행 | 1 |

VOLATILE은 테이블 정의가 남지만 행과 다음 자동 번호가 유지되지 않습니다.
재시작 전후에 같은 번호가 다른 대상을 가리킬 수 있으므로 외부 시스템의 영구 키로 저장하지 마세요.
기동 후 [기준 데이터에서 캐시를 다시 만드는 절차](/kr/dbms/tables/volatile/operations-lifecycle/)를 따릅니다.

TRANSACTION의 데이터 이관에서만
자동 컬럼을 생략한 `INSERT ... SELECT`를 사용할 수 있습니다.
아래 `staging_device`는 `device_name`과 `site_code`를 가진 이관용 원본 테이블입니다.

```sql
INSERT INTO device_master(device_name, site_code)
SELECT device_name, site_code
  FROM staging_device
 ORDER BY device_name;
```

## INSERT 결과 확인

지원 SDK는 성공한 단일 `INSERT ... VALUES`의 실행 결과에서 생성된 식별자를 제공할 수
있습니다. batch, Append, loader, `INSERT ... SELECT`와 UPSERT에서는 단일 값을 반환하지
않습니다. 자세한 조건은 [ROWID](/kr/dbms/sql/rowid/)를, 언어별 API는
[SDK 기능 지원 범위](/kr/dbms/connect/sdk-support-scope/)를 참고하십시오.

## 관련 문서

- [TRANSACTION 테이블 구조](/kr/dbms/tables/transaction/table-structure-schema/)
- [LOOKUP 테이블 구조](/kr/dbms/tables/lookup/table-structure-schema/)
- [VOLATILE 테이블 구조](/kr/dbms/tables/volatile/table-structure-schema/)
- [LOOKUP SEQUENCE](/kr/dbms/tables/lookup/sequence-column/)
