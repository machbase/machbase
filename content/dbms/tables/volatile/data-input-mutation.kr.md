---
type: dbms
title: VOLATILE 중복 키 갱신과 행 삭제
weight: 40
toc: true
description: 새 상태를 등록하거나 기존 행을 갱신하고 SET 생략과 지정, 기본 키 조건의 UPDATE·DELETE를 비교합니다.
nextstep: tables/volatile/query-analysis
aliases:
  - /dbms/volatile-table-usage/data-input-mutation/
  - /dbms/volatile-table-usage/on-duplicate-key-update/
  - /dbms-9.0/volatile-table-usage/data-input-mutation/
  - /dbms-9.0/volatile-table-usage/on-duplicate-key-update/
---

{{< dbms_since >}}

장치 1번의 방향을 `west`에서 `south`로 바꾸고 참조 횟수만 따로 갱신합니다.
같은 키에 다시 입력할 때 `SET`을 생략하면 행 전체가 입력값으로 바뀝니다.
[자동 번호를 지정한 VOLATILE](/kr/dbms/tables/volatile/create-alter-drop/)에서는 이 중복 키 구문을 사용할 수 없습니다.

| 작업 | 사용할 방법 |
|---|---|
| 새 장치도 등록하고 기존 장치도 변경 | [ON DUPLICATE KEY UPDATE](#on-duplicate-key-update) |
| 기존 장치의 횟수를 1로 지정 | [키를 지정한 UPDATE](#volatile-primary-key-update) |
| 사용이 끝난 장치 하나만 제거 | [키를 지정한 DELETE](#original-85-deleting-data) |

<a id="original-85-insert-update"></a>
<a id="on-duplicate-key-update"></a>

## 데이터 입력과 갱신

다음 예제는 마지막 정리 구문까지 순서대로 실행할 수 있습니다. 최신 상태처럼 같은 키의 값을
계속 바꿔야 한다면 `PRIMARY KEY`를 정의하고 `ON DUPLICATE KEY UPDATE`를 사용합니다.

```sql
CREATE VOLATILE TABLE ch10_mutation (
    id         INTEGER PRIMARY KEY,
    direction  VARCHAR(10),
    refcnt     INTEGER
);

INSERT INTO ch10_mutation VALUES (1, 'west', 0);
INSERT INTO ch10_mutation VALUES (2, 'east', 0);

INSERT INTO ch10_mutation VALUES (1, 'south', 0)
ON DUPLICATE KEY UPDATE;

INSERT INTO ch10_mutation VALUES (1, 'south', 0)
ON DUPLICATE KEY UPDATE SET refcnt = 1;

SELECT * FROM ch10_mutation ORDER BY id;
```

| ID | 처음 등록한 방향·횟수 | `SET` 없이 갱신 | `SET refcnt = 1`로 갱신 |
|---|---|---|---|
| 1 | west, 0 | south, 0 | south, 1 |
| 2 | east, 0 | east, 0 | east, 0 |

중복 키가 없으면 새 행이 입력됩니다. 중복 키가 있으면 `SET` 절이 없는 구문은 입력값으로
행 전체를 갱신하고, `SET` 절이 있는 구문은 지정한 컬럼만 갱신합니다. `PRIMARY KEY` 자체는
갱신 대상으로 지정할 수 없습니다.

대량 수집은 [SDK별 예제](/kr/dbms/connect/)에서 초기화, 값 바인딩과 오류 처리 방법을 확인하세요.

<a id="volatile-primary-key-update"></a>

## 조건부 갱신

이미 있는 행의 일부 컬럼만 바꿀 때는 `UPDATE`를 사용합니다. `INSERT ... ON DUPLICATE KEY
UPDATE`가 "없으면 넣고 있으면 바꾼다"인 것과 달리, `UPDATE`는 대상 행이 있을 때만 값을
바꿉니다.

VOLATILE 테이블의 `UPDATE`에는 `WHERE`가 필요하며, 조건은 삭제와 마찬가지로
`PRIMARY KEY = 값` 형태만 지원합니다. 다른 컬럼 조건이나 복합 조건은 사용할 수 없습니다.
`WHERE`를 생략한 전체 갱신도 지원하지 않습니다.

### 기존 행의 값을 더하려 할 때

다음은 오류를 확인하기 위한 선택 실습입니다. Machbase 9.0에서 이 VOLATILE 테이블의
`UPDATE`로 `refcnt = refcnt + 1`을 실행하면 `ERR-02055`가 발생하고 2번의 횟수는 0입니다.
정상적으로 값을 설정하려면 이 문장을 건너뛰고 아래처럼 새 값을 직접 지정하세요.

```sql
UPDATE ch10_mutation SET refcnt = refcnt + 1 WHERE id = 2;
```

### 변경할 값을 직접 지정하기

```sql
UPDATE ch10_mutation SET refcnt = 1 WHERE id = 2;
SELECT * FROM ch10_mutation ORDER BY id;
```

| ID | 방향 | 참조 횟수 |
|---|---|---:|
| 1 | south | 1 |
| 2 | east | 1 |

2번의 횟수를 1로 지정하는 예입니다. 같은 명령을 다시 실행해도 2로 증가하지 않습니다.
여러 연결에서 동시에 값을 누적해야 한다면 [TRANSACTION 테이블의 조건부 변경](/kr/dbms/tables/transaction/data-input-mutation/)과
[잠금 대기](/kr/dbms/tables/transaction/locking-conflict-timeout/)를 함께 검토하세요.

`SET` 절에는 `PRIMARY KEY` 컬럼을 지정할 수 없습니다. 키를 바꿔야 하면 기존 행을 삭제하고
새 키로 다시 입력합니다.

<a id="original-85-deleting-data"></a>

## 데이터 삭제

조건부 삭제는 `PRIMARY KEY = 값` 형태만 지원합니다. 다른 컬럼 조건이나 복합 조건은 사용할 수
없습니다.

```sql
DELETE FROM ch10_mutation WHERE id = 2;
SELECT * FROM ch10_mutation ORDER BY id;
DROP TABLE ch10_mutation;
```

마지막 조회에는 `1, south, 1`만 남습니다. 그 다음 `DROP`이 실습 테이블을 정리합니다.

테이블 정의를 유지한 채 모든 행을 비우려면 `DELETE FROM 테이블명`처럼 WHERE를 생략합니다.
스키마까지 초기화해야 하면 DROP 후 다시 생성합니다. 서버를 재시작하면 데이터만 사라지고
테이블 정의는 남으므로, 재생성이 아니라 재적재 스크립트를 별도로 관리합니다.
