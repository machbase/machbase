---
type: dbms
title: "스키마 변경 전 점검과 재시도"
weight: 70
toc: true
description: "에지 수집기가 쓰는 테이블에 열을 추가하거나 삭제할 때 확인할 대상, 잠금과 실패 후 재개 순서를 정합니다."
aliases:
  - /dbms/operations-configuration-recovery/checklist-schema-alter/
  - /dbms-9.0/operations-configuration-recovery/checklist-schema-alter/
---

{{< dbms_since >}}

같은 테이블을 읽는 대시보드와 쓰는 수집기에 어떤 영향이 있는지 먼저 확인합니다.
예제의 `target_table`, `sensor_log`, `sensor_tag`는 서로 다른 점검 대상을 가리킵니다.
**작업별 점검표**입니다. 빈 데이터베이스에서 아래 명령을 처음부터 끝까지 이어서 실행하지 마세요.
기존 대상이 없으면 여기에서 변경할 작업도 없습니다.

| 예시 이름 | 실제 환경에서 먼저 확인할 조건 |
|---|---|
| `target_table`, `'TARGET_TABLE'` | 같은 점검 대상을 가리킵니다. SQL의 테이블명과 카탈로그의 이름 조건을 모두 바꿉니다. |
| `sensor_log` | 변경할 LOG 테이블이 존재하고 해당 소유자와 DB가 맞습니다. |
| `new_col`, `old_col` | 추가할 이름이 비어 있고, 삭제하려는 기존 열의 이름은 스키마에 있습니다. 두 작업은 독립적입니다. |
| `sensor_id`, `idx_new`, `idx_old` | 인덱스를 만들 열이 존재합니다. 생성할 인덱스와 삭제할 기존 인덱스의 이름·대상을 각각 확인합니다. |
| `sensor_tag`, `new_policy` | 기존 보존 작업이 있는 테이블과 교체할 정책의 실제 이름입니다. |

`DESC`와 `SHOW INDEX`는 `machsql`에서 실행합니다. 일반 SDK에서는
[테이블·인덱스 메타데이터](/kr/dbms/reference/system-catalog/)를 조회하세요.

{{< dbms-path "변경 작업 순서" "스키마와 데이터 확보" "의존 객체 확인" "변경과 오류 확인" "앱과 DB 대조" >}}

## DDL과 선행 커밋

{{< dbms_version_status "changed" "v9.0.0" >}}

대상 DDL 실행 전에 보류 중인 변경을 `COMMIT` 또는 `ROLLBACK`으로 정리합니다.
저장점, 열린 커서와 APPEND를 확인합니다. 권한 오류나 객체 중복으로 DDL이 실패해도
앞선 변경이 이미 확정됐을 수 있습니다. 재시도 전에 행과 스키마를 각각 조회하세요.

{{< dbms-lab "txn" "DDL 앞뒤의 쓰기와 ROLLBACK 결과 비교" >}}

`INSERT A` 다음에 `CREATE TABLE`을 선택하면 A가 확정됩니다. 마지막 `ROLLBACK`을
선택하면 어느 행이 취소되고 어떤 객체가 남는지 확인할 수 있습니다.

예를 들어 테이블 교체를 위해 DROP, CREATE, INSERT를 실행하다가 CREATE에서 실패하면
이전 DROP이 이미 반영되었을 수 있습니다. 복구할 사본을 확보하고
[커밋 결과](/kr/dbms/tables/transaction/transaction/#ddl90)와 현재 정의를 대조해
누락된 단계만 재개합니다.

## 변경 전 점검

### 1. 테이블 타입 확인

```sql
SELECT NAME AS TABLE_NAME, TYPE AS TABLE_TYPE
  FROM M$SYS_TABLES
 WHERE NAME = 'TARGET_TABLE';
```

결과가 비어 있으면 현재 데이터베이스와 테이블 이름을 고친 다음 다시 조회하세요.
변경 전후 `COUNT(*)`에서 `ERR-02025`가 나면 대상을 찾지 못한 상태입니다.
데이터가 0건인 테이블은 오류 없이 `0` 한 행을 반환합니다.

같은 이름으로 여러 테이블이 보이면 현재 데이터베이스와 소유자를 확인한 뒤 변경 대상을 정합니다.
테이블 타입별 ALTER TABLE 지원 범위가 다릅니다. [테이블 타입별 관리 가능 범위](/kr/dbms/reference/support-scope-constraints/table-types-type/)를 미리 확인하십시오.

### 2. 현재 스키마 확인

```sql
-- 컬럼 정보 확인
DESC target_table;

-- 인덱스 확인
SELECT i.NAME AS INDEX_NAME, i.TYPE AS INDEX_TYPE
  FROM M$SYS_INDEXES i
  JOIN M$SYS_TABLES t
    ON i.DATABASE_ID = t.DATABASE_ID
   AND i.TABLE_ID = t.ID
 WHERE t.NAME = 'TARGET_TABLE';
```

### 3. 데이터 볼륨 확인

```sql
SELECT COUNT(*) FROM target_table;
```

대용량 테이블의 스키마 변경은 시간이 걸릴 수 있습니다. 테스트 환경에서 소요 시간과 잠금
영향을 측정한 뒤 서비스의 유지보수 시간에 실행하십시오.

### 4. Retention Policy 적용 여부

```sql
SELECT * FROM V$RETENTION_JOB WHERE TABLE_NAME = 'TARGET_TABLE';
```

보존 작업이 실행 중이라면 해당 작업이 끝난 뒤 변경합니다. 위 조회로 정책 이름을 확인했다면
[보존 기간과 다음 실행 시각](/kr/dbms/operations/admin/policy-data-retention/#execution-status-check-state-retention)도 기록합니다.

### 5. DDL 충돌 정책 설정

Standard Edition은 서로 다른 객체의 DDL을 동시에 수행할 수 있습니다. 같은 객체나 직접
관련된 객체의 DDL은 충돌하므로 운영 배포 세션에서 허용할 대기 시간을 먼저 설정합니다.

```sql
-- 충돌한 DDL 잠금을 최대 10초 동안 대기
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;

-- 세션별 설정값 확인
SELECT id, user_name, ddl_lock_timeout
  FROM v$session
 WHERE closed = 0
 ORDER BY id;
```

| 동시 실행 대상 | 판단 |
|----------------|------|
| 이름이 서로 다른 독립 테이블 | 병렬 실행 가능 |
| 동일 객체 또는 동일 이름 | 충돌 |
| 테이블 변경 및 삭제 DDL과 해당 테이블의 인덱스 DDL | 충돌 |
| 뷰 DDL과 원본 테이블의 변경 및 삭제 DDL | 충돌 |
| TAG 테이블 변경 및 삭제 DDL과 해당 Rollup 또는 Retention DDL | 충돌 |

Cluster Edition에는 `DDL_LOCK_TIMEOUT`이 없으며 기존 DDL 직렬화 정책을 사용합니다. 자세한
동작은 [DDL 동시성과 잠금](/kr/dbms/sql/syntax/ddl-syntax/#ddl-concurrency)을
참고하십시오.

---

## 컬럼 추가 체크리스트

- [ ] 추가할 컬럼의 데이터 타입이 해당 테이블 타입에서 지원되는가?
- [ ] 기존 행에서 새 열의 값이 어떻게 보일지 확인했는가? DEFAULT가 없는 열과 기본값을 지정한 열을 구분합니다.
- [ ] 위치순 입력, `SELECT *`를 사용하는 앱과 파일 포맷을 확인했는가?
- [ ] 컬럼명 중복 여부 확인

```sql
ALTER TABLE sensor_log ADD COLUMN (new_col DOUBLE);
```

이 예제처럼 NULL을 허용하고 기본값을 생략한 LOG 열은 기존 행에서 NULL로 보입니다.
기본값이 지정된 열은 실제 타입과 기본값에 따라 달라집니다.
[LOG 열 추가](/kr/dbms/tables/log/create-alter-drop/#기존-행에서-새-컬럼-값을-확인합니다)와
[TRANSACTION 기본값](/kr/dbms/tables/transaction/create-alter-drop/)을 비교하세요.

---

## 컬럼 삭제 체크리스트

- [ ] 삭제할 컬럼이 인덱스에 포함되어 있는가? (인덱스 먼저 삭제 필요)
- [ ] 애플리케이션에서 해당 컬럼을 참조하는 쿼리가 있는가?
- [ ] 삭제할 열의 값과 되돌릴 경로를 별도로 확보했는가? 열을 다시 만들어도 기존 값은 돌아오지 않습니다.

```sql
ALTER TABLE sensor_log DROP COLUMN (old_col);
```

---

## 인덱스 변경 체크리스트

- [ ] 인덱스 생성/삭제는 쿼리 성능에 직접 영향
- [ ] 인덱스 생성 작업은 기존 데이터에 대한 인덱싱을 포함하므로, 대용량 테이블에서는 시간이 소요됨
- [ ] 사용하지 않는 인덱스는 INSERT 성능을 저하시키므로 삭제 고려
- [ ] `IF NOT EXISTS` 사용 시 같은 이름의 기존 인덱스 정의를 별도로 확인

```sql
-- 반복 배포에서 조건부 생성
CREATE INDEX IF NOT EXISTS idx_new ON sensor_log (sensor_id);

-- 같은 이름의 기존 인덱스가 있다면 연결된 테이블과 열 확인
SHOW INDEX idx_new;
```

기존 인덱스 삭제는 별도 작업입니다. 위에서 만든 `idx_new`가 있어도 `idx_old`가 있다는 보장은 없습니다.
`SHOW INDEXES;`로 삭제할 인덱스 이름과 대상을 확인하고 대시보드와 배치에 영향이 없을 때만 진행하세요.
`ERR-02059`가 나면 기존 인덱스가 이미 사라졌는지 확인하세요.

```sql
-- 불필요한 인덱스 삭제
DROP INDEX idx_old;
```

`IF NOT EXISTS`는 같은 데이터베이스와 소유자의 인덱스 이름만 확인합니다. 기존 인덱스의 테이블,
컬럼, 타입과 설정 속성이 배포 의도와 일치하는지는
[INDEX 문법](/kr/dbms/sql/syntax/index-syntax/#create-index-if-not-exists)의
규칙에 따라 별도로 검증합니다.

---

## Retention Policy 변경 체크리스트

- [ ] 기존 정책을 해제하기 전에 새 정책 `new_policy`를 준비하고 기존 정책 이름을 기록했는가?
- [ ] 보존 기간 단축으로 다음 회차에서 더 많은 데이터를 지워도 되는가?
- [ ] 정책을 해제한 뒤 새 연결이 실패하면 기존 정책을 다시 연결할 수 있는가?

먼저 현재의 정책과 새 정책을 대조합니다. 아래 이름은 실제 대상과 대소문자까지 일치시킵니다.

```sql
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'SENSOR_TAG';
SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'NEW_POLICY';
```

첫 조회가 비어 있으면 해제할 정책이 없으므로 `DROP RETENTION`을 생략합니다.
두 번째 조회가 비어 있으면 **기존 정책을 해제하지 말고**
[새 정책 준비](/kr/dbms/operations/admin/policy-data-retention/#create-retention-policy)부터 마치세요.

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

기존 연결이 없는 상태를 확인하고 새 정책을 연결합니다.

```sql
ALTER TABLE sensor_tag ADD RETENTION new_policy;
```

`V$RETENTION_JOB`을 다시 조회해 해당 테이블에 `NEW_POLICY`가 연결됐는지 확인합니다.
`ERR-02703`은 테이블에 해제할 작업이 없음, `ERR-02701`은 지정한 정책이 없음을 뜻합니다.
연결에 실패하면 보존 작업이 없는 상태로 방치하지 말고 기존 정책을 다시 연결할지 결정하세요.

---

## DDL 충돌 처리

기본 `DDL_LOCK_TIMEOUT=0`에서는 충돌 시
`ERR-02031: Resource busy (<object>)`가 즉시 반환됩니다.

1. `ERR-02031`만 제한된 횟수와 대기 간격을 두고 재시도합니다.
2. 재시도하기 전에 대상 객체와 의존 객체의 현재 상태를 다시 조회합니다.
3. 대기 후에는 선행 DDL의 결과에 따라 `already exists`나 `table not found`가 반환될 수 있습니다.
4. 문법 오류, 권한 오류, `already exists`, `table not found`는 같은 SQL로 반복 재시도하지 않습니다.
5. `machsql`을 사용하는 자동화는 프로세스 종료 코드뿐 아니라 출력의 `ERR-`도 확인합니다.

DDL 대기 시간이 끝나거나 작업이 취소된 뒤에는 다시 실행할 수 있지만, 선행 작업의 반영 여부를
확인한 다음 재시도해야 합니다.

---

## 변경 후 검증

```sql
-- 스키마 변경 확인
DESC target_table;

-- 데이터 정합성 확인
SELECT COUNT(*) FROM target_table;

-- 인덱스 상태 확인
SELECT i.NAME AS INDEX_NAME, i.TYPE AS INDEX_TYPE
  FROM M$SYS_INDEXES i
  JOIN M$SYS_TABLES t
    ON i.DATABASE_ID = t.DATABASE_ID
   AND i.TABLE_ID = t.ID
 WHERE t.NAME = 'TARGET_TABLE';
```

변경 전 조회와 열 순서, 인덱스 이름과 정의를 대조합니다. 입력이 계속됐다면 건수 차이에
그 사이의 입력·삭제를 반영합니다. 앱에서 기존 행 하나와 변경 후 들어온 행 하나를 함께 읽어
새 열의 기본값과 매핑을 확인합니다. 실패 시 이전 사용자가 읽고 쓰던 범위를 회복한 뒤
후속 작업을 진행하세요.

[데이터 보존 정책](/kr/dbms/operations/admin/policy-data-retention/) · [운영 가이드](/kr/dbms/operations/admin/)
