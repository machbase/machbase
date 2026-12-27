---
type: dbms
title: "EXEC · 입력, 인덱스와 롤업 제어"
weight: 240
toc: true
description: "버퍼를 비울 때, 인덱스를 기다릴 때, 과거 집계를 다시 계산할 때의 명령과 확인 위치를 구분합니다."
aliases:
  - /dbms/reference/sql/syntax/execute-procedure-syntax/
  - /dbms-9.0/reference/sql/syntax/execute-procedure-syntax/
---

{{< dbms_since >}}

수집 직후 기대한 결과가 보이지 않는다면 먼저 대기 중인 작업을 구분하세요.
입력, 인덱스 구축, 롤업의 완료 시점은 서로 다를 수 있습니다.

| 확인할 작업 | 명령 | 완료 후 대조 |
|---|---|---|
| 입력 버퍼를 저장소에 반영 | [TABLE_FLUSH](#table-flush) | 대상 테이블의 행 수와 최근 입력 |
| 인덱스 구축 대기 | [INDEX_FLUSH](#index-flush) | 같은 인덱스 조건의 검색 결과 |
| LOOKUP 갱신 및 TAG 메타데이터 복구 | [TABLE_REFRESH](#table-refresh) | 대표 키의 값과 행 수 |
| 롤업이 최근 입력까지 따라잡도록 대기 | [ROLLUP_FORCE](#rollup-force) | [SHOW ROLLUPGAP](#show-rollupgap)의 단계별 차이 |
| 과거의 잘못된 측정값 정정 | [ROLLUP_REBUILD](#rollup-rebuild) | 수정 구간의 원본과 저장 집계 |

## 공통 EXEC 형식

{{< sql_syntax name="execute" >}}

```text
execute_procedure_stmt ::=
    'EXEC' procedure_name [ '(' argument_list ')' ]
```

프로시저마다 허용하는 인자 수가 다릅니다. 인자가 없으면 괄호도 생략합니다. 이름이 없거나, 인자 수와 타입이 다르거나, 대상 객체가
존재하지 않으면 오류를 반환합니다.

<a id="table-flush"></a>

## TABLE_FLUSH

```text
EXEC TABLE_FLUSH(table_name);
```

| 항목 | 계약 |
|---|---|
| 인자 | 테이블 이름 1개 |
| Edition | Standard, Cluster |
| 동작 | 대기 중인 저장·입력 버퍼를 비움 |
| 반환 | 결과 집합 없이 성공 또는 오류만 반환 |
| 오류 | 대상 테이블 없음, 접근 불가, 버퍼 반영 실패 |

버퍼를 명시적으로 비워야 할 때 사용합니다. 트랜잭션 확정은 `COMMIT`으로 처리하고
다른 세션에서 보이는지는 별도로 확인합니다. 매 행마다 실행하면 저장 작업이 반복됩니다.

<a id="index-flush"></a>

## INDEX_FLUSH

```text
EXEC INDEX_FLUSH(table_name);
EXEC INDEX_FLUSH(table_name, index_name);
```

테이블 이름만 지정하면 모든 인덱스 구축이 끝날 때까지 기다립니다.
인덱스 이름을 추가하면 해당 인덱스만 기다리며 다른 테이블의 인덱스를 지정하면 오류가 발생합니다.
결과 집합은 반환하지 않습니다. TRANSACTION 검색 인덱스에는
[ALTER INDEX ... WAIT](/kr/dbms/sql/syntax/index-syntax/#생성과-완료-확인)를 사용하세요.

<a id="table-refresh"></a>

## TABLE_REFRESH

```text
EXEC TABLE_REFRESH(table_name);
```

| 항목 | 계약 |
|---|---|
| 인자 | LOOKUP 테이블 이름 1개. Standard에서 TAG 복구 시 오류 메시지의 메타 테이블 이름 |
| Edition | Standard, Cluster |
| 동작 | 디스크에 저장된 LOOKUP 내용을 메모리 테이블에 다시 반영 |
| 이름 범위 | 현재 데이터베이스의 테이블, `소유자.테이블` 허용 |
| 권한 | 테이블 소유자 또는 권한을 받은 관리 사용자 |
| 쓰기 제한 | READ ONLY 데이터베이스에서는 실행 불가 |
| 반환 | 결과 집합 없이 성공 또는 오류만 반환 |
| 오류 | 지원하지 않는 테이블, 대상 없음, 쓰기 제한 |

실행 전 진행 중인 LOOKUP 변경과 조회 영향을 확인하고, 완료 후 행 수와 대표 키를 다시 조회합니다.

### 재적재 실패로 차단된 테이블 복구 {#refresh-recovery}

Standard에서 LOOKUP의 컬럼 추가나 TAG 메타데이터 변경, 재적재가 실패하면 테이블 접근이 차단될 수 있습니다. DDL이 일부 반영됐을 수 있으므로 같은 변경을 반복하기 전에 오류 문구를 확인하세요.

| 진단 | 다음 작업 |
|---|---|
| `ERR-02317` + `run EXEC TABLE_REFRESH(...)` | 메모리 부족이나 시간 초과 원인을 해소하고 메시지에 표시된 이름으로 실행 |
| `ERR-02031` | 경합 작업이 끝난 후 재시도 |
| TAG 스키마 복구 중 `ERR-02366` | 인덱스 복구에 재기동 필요. 재기동 후 저장 행과 인덱스 조회 대조 |

예를 들어 `SENSOR`의 오류 메시지에 `_SENSOR_META`가 표시된 경우에만 다음을 실행합니다.

```sql
EXEC TABLE_REFRESH(_SENSOR_META);
```

성공하면 TAG와 메타 테이블의 차단이 함께 풀립니다. `DESC`와 대표 키 조회로 확인하세요. 재적재가 다시 실패하면 차단이 유지됩니다.

<a id="freeze-tag-index"></a>

## FREEZE_TAG_INDEX와 UNFREEZE_TAG_INDEX

```text
EXEC FREEZE_TAG_INDEX(tag_table_name);
EXEC UNFREEZE_TAG_INDEX(tag_table_name);
```

TAG 인덱스의 유지보수 작업을 일시 정지했다가 다시 허용합니다. 각 프로시저는 TAG 테이블 이름
하나만 받고 결과 집합 없이 성공 또는 오류를 반환합니다. 일반 입력 작업에는 필요하지 않습니다.
유지보수 중 오류가 나면 `UNFREEZE_TAG_INDEX`를 실행해 정지가 해제됐는지 확인하세요.

<a id="rollup-start-stop"></a>

## ROLLUP_START와 ROLLUP_STOP

```text
EXEC ROLLUP_START;
EXEC ROLLUP_START(rollup_name);

EXEC ROLLUP_STOP;
EXEC ROLLUP_STOP(rollup_name);
```

네 가지 예 중 하나만 사용합니다. 이름을 지정하면 해당 ROLLUP만, 생략하면 현재 사용자 범위의
ROLLUP을 제어합니다. SYS가 이름을 생략하면 다른 사용자의 작업에도 영향을 줄 수 있으므로
특정 작업만 제어할 때는 실제 이름을 지정하세요.

존재하지 않는 ROLLUP, 이미 시작한 대상의 START, 이미 중지한 대상의 STOP은 오류입니다.
`V$ROLLUP.RUN_STATE`로 변경 결과를 확인합니다.

<a id="rollup-force"></a>

## ROLLUP_FORCE

```text
EXEC ROLLUP_FORCE;
EXEC ROLLUP_FORCE(rollup_name);
```

0인자 형식은 현재 사용자 범위의 기본 SEC→MIN→HOUR 계층을 처리합니다. 이름을 지정하면 해당
ROLLUP의 원본에서 현재 `END_RID`까지 처리할 때까지 기다립니다.
중지된 ROLLUP은 먼저 시작하고 상태를 확인합니다.

완료 뒤 `V$ROLLUP`과 `SHOW ROLLUPGAP`으로 모든 관련 source 단계의 gap을 확인합니다.

<a id="rollup-rebuild"></a>

## ROLLUP_REBUILD

원본 TAG, 태그 이름, 시작 시각, 종료 시각을 받는 Standard 전용 프로시저입니다.
[ROLLUP_REBUILD의 범위 예제](/kr/dbms/sql/syntax/rollup-rebuild-syntax/)에서
시작과 종료가 서로 다른 분에 속할 때 두 구간이 모두 다시 계산되는 이유를 확인하세요.

## SHOW ROLLUPGAP

```sql
SHOW ROLLUPGAP;
```

`SHOW ROLLUPGAP`은 **machsql 전용 명령**입니다. JDBC, ODBC와 SDK의
일반 SQL 실행 API에 같은 문자열을 보내지 마십시오.

Standard 출력에는 source와 ROLLUP table, source END_RID, ROLLUP END_RID, `GAP`, 상태와 wakeup
시간이 포함됩니다. Cluster 출력에는 `HOSTNAME`이 추가되어 노드별 상태를 표시합니다.
`GAP = SRC_END_RID - ROLLUP_END_RID`이며, 계층의 모든 source→ROLLUP 행이 0인지 확인해야
전체 계층이 따라잡았다고 판단할 수 있습니다. 예를 들어 초→분 단계가 0이어도
분→시간 단계가 12라면 시간 단위 집계에 아직 반영되지 않은 입력이 남아 있습니다.
`GAP`이 0이어도 이미 집계한 과거 데이터의 정정까지 반영됐다는 뜻은 아닙니다.

## 관련 문서

- [ROLLUP 운영과 상태](/kr/dbms/tables/rollup/ingestion-control-rollup/)
- [V$ROLLUP 사전](/kr/dbms/reference/system-catalog/vrollup/)
- [machsql 명령](/kr/dbms/reference/command-line-tools/machsql/)
