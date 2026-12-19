---
type: dbms
title: LOG 생성과 기존 컬럼 변경
weight: 30
toc: true
description: 기존 행에 나타나는 기본값과 NULL, 인덱스 의존성을 확인한 뒤 컬럼 추가와 삭제를 진행합니다.
nextstep: tables/log/data-input-mutation
aliases:
  - /dbms/log-table-usage/create-alter-drop/
  - /dbms-9.0/log-table-usage/create-alter-drop/
---

{{< dbms_since >}}

수집기를 교체하며 로그에 호스트 이름과 입력 출처를 추가합니다.
기존 행에는 어떤 값이 생기는지, 이전 수집기가 보내는 컬럼 순서도 여전히 맞는지 확인하세요.

| 확인 단계 | 아래 예제에서 볼 결과 |
|---|---|
| [컬럼 추가](#alter-log-table) | 기존 행의 `host_name`은 NULL, `source_kind`는 `agent` |
| [NOT NULL 지정](#not-null은-기존-데이터-검사도-포함합니다) | `host_name`에 NULL이 있어 거부 |
| [컬럼 삭제](#alter-log-limitations) | 의존하는 인덱스를 먼저 정리 |
| [전체 데이터 삭제](#delete-log-table-definition) | `TRUNCATE`는 정의를 유지하고 `DROP`은 정의도 삭제 |

<a id="original-85-creating-log-tables"></a>

<a id="log라고-명시해서-만듭니다"></a>

## LOG 테이블 생성

테이블 타입을 생략한 `CREATE TABLE`은 TRANSACTION 테이블을 만듭니다.
이 실습에서는 `CREATE LOG TABLE`을 사용하세요.

```sql
CREATE LOG TABLE ch7_ddl (
    event_id INTEGER,
    category VARCHAR(32),
    severity SHORT,
    message  VARCHAR(128)
);
INSERT INTO ch7_ddl VALUES (1, 'network', 3, 'connection timeout');
```

<a id="create-log-schema-rules"></a>

자동 컬럼 `_arrival_time`은 DDL에 다시 선언하지 않습니다.
실제 발생 시각이 필요하면 별도 DATETIME 컬럼을 두세요.
PRIMARY KEY와 UNIQUE 제약은 LOG에서 지원하지 않습니다.

<a id="alter-log-table"></a>

<a id="기존-행에서-새-컬럼-값을-확인합니다"></a>

## 컬럼 추가와 기본값

```sql
ALTER TABLE ch7_ddl ADD COLUMN (host_name VARCHAR(64));
ALTER TABLE ch7_ddl ADD COLUMN (source_kind VARCHAR(16) DEFAULT 'agent');
ALTER TABLE ch7_ddl ADD COLUMN (channels INT32[3] DEFAULT [1, NULL, 3]);

SELECT event_id, host_name, source_kind, channels
  FROM ch7_ddl
 ORDER BY event_id;
```

기존 1번 행의 `host_name`은 NULL, `source_kind`는 `agent`,
`channels`는 `[1, NULL, 3]`으로 조회됩니다.
DEFAULT가 있는 컬럼과 없는 컬럼의 차이를 여기서 확인하세요.
9.0에서 ARRAY의 선언 길이는 원소 수의 상한입니다. 예를 들어 `INT32[3] DEFAULT [1, NULL]`을
지정하면 기존 행의 기본값은 원소 두 개를 가진 `[1, NULL]`입니다.

이어서 컬럼 이름을 바꾸고 문자열 길이를 늘립니다.

```sql
ALTER TABLE ch7_ddl RENAME COLUMN category TO event_category;
ALTER TABLE ch7_ddl MODIFY COLUMN (message VARCHAR(4096));
ALTER TABLE ch7_ddl MODIFY COLUMN severity SET MINMAX_CACHE_SIZE = 1048576;

SELECT event_id, event_category, severity, message FROM ch7_ddl;
```

기존 행의 값은 유지됩니다. 이름을 바꾼 뒤에는 조회 SQL도 `event_category`를 사용해야
합니다. MINMAX 예제는 숫자 컬럼에 1MiB를 지정한 것으로, 모든 테이블에 적용할 권장값은
아닙니다.

실수하기 쉬운 부분은 타입 변경입니다. VARCHAR 길이 확장은 TEXT를 VARCHAR로 변환하는
명령이 아닙니다. `MINMAX_CACHE_SIZE` 역시 VARCHAR와 TEXT 같은 가변 길이 컬럼에는
설정할 수 없습니다.

<a id="not-null은-기존-데이터-검사도-포함합니다"></a>

## NOT NULL과 기존 데이터

현재 `event_category`에는 값이 있으므로 다음 변경이 가능합니다.

```sql
ALTER TABLE ch7_ddl MODIFY COLUMN event_category NOT NULL;
ALTER TABLE ch7_ddl MODIFY COLUMN event_category NULL;
```

옵션 없는 `NOT NULL`은 기존 행을 검사합니다.
NULL이 있는 `host_name`에는 적용할 수 없습니다. 아래 SQL은 실패를 확인하고 싶을 때만
따로 실행하세요.

```sql
-- 의도적으로 실패: 기존 행의 host_name이 NULL입니다.
ALTER TABLE ch7_ddl MODIFY COLUMN host_name NOT NULL;
```

이 예제에서는 `ERR-01345`가 예상됩니다. 새로 추가한 다섯 번째 컬럼 `host_name`에
기존 1번 행의 값이 없습니다. 이 오류로 해당 행이 삭제되지는 않습니다.

`NOT NULL NOCHECK`는 기존 NULL 검사를 생략합니다.
기존 NULL을 채우거나 과거 데이터까지 조건을 만족한다고 보장하는 옵션은 아닙니다.
이 실습의 정상 흐름에서는 사용하지 않습니다.

<a id="alter-log-limitations"></a>

<a id="컬럼을-지울-때는-인덱스부터-확인합니다"></a>

## 인덱스와 컬럼 삭제

```sql
CREATE INDEX ch7_ddl_host_idx ON ch7_ddl(host_name) INDEX_TYPE LSM;
DROP INDEX ch7_ddl_host_idx;
ALTER TABLE ch7_ddl DROP COLUMN (host_name);
ALTER TABLE ch7_ddl DROP COLUMN (source_kind);
ALTER TABLE ch7_ddl DROP COLUMN (channels);

SELECT event_id, event_category, severity, message FROM ch7_ddl;
```

인덱스가 참조하는 컬럼은 인덱스를 먼저 삭제해야 합니다.
내부 컬럼 `_ARRIVAL_TIME`, `_RID`는 삭제, 이름 변경, 속성 변경 대상이 아니며,
사용자 컬럼은 최소 하나가 남아 있어야 합니다.
VARCHAR 길이는 기존보다 크게만 변경할 수 있고 최대 32,767바이트 범위여야 합니다.

<a id="delete-log-table-definition"></a>

<a id="데이터를-비우는-것과-정의를-없애는-것은-다릅니다"></a>

## 데이터 삭제와 테이블 삭제

주의: 다음 명령은 실습 데이터를 지웁니다.
LOG 데이터는 TRANSACTION 테이블의 `ROLLBACK`으로 되돌릴 수 없습니다.

```sql
TRUNCATE TABLE ch7_ddl;
SELECT COUNT(*) AS remaining_rows FROM ch7_ddl;
DROP TABLE ch7_ddl;
```

TRUNCATE 뒤 건수는 0이고 정의는 남습니다. 마지막 DROP은 정의도 삭제합니다.
일부 오래된 데이터만 정리하려면 [보존형 삭제](/kr/dbms/tables/log/operations-lifecycle/)를 사용하세요.

<a id="create-log-checklist"></a>

<a id="운영-적용은-입력-프로그램과-함께-준비하세요"></a>

## DDL 운영 주의사항

변경 전에는 입력 작업과 DDL 시점을 조정하고, 변경 후에는 SQL, Appender, 파일 매핑의
컬럼 이름, 순서, 타입을 확인합니다. 리소스 사용 중 오류가 나면 반복 실행하기보다
대상 테이블을 사용하는 작업부터 확인하세요.

어느 변경에서 막혔는지 모르겠다면 변경 전 DDL과 실패한 SQL을 함께 준비해 보세요.
그 두 가지가 있으면 원인을 훨씬 빠르게 좁힐 수 있습니다.
