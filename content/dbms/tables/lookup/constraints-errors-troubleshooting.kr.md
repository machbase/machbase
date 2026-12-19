---
type: dbms
title: LOOKUP 기본 키·메모리·변경 오류
weight: 80
toc: true
description: 오류 번호로 기본 키 누락과 중복 선언, 타입 제한, 공유 메모리 부족을 구분하고 넓은 변경 범위를 점검합니다.
nextstep: tables/lookup/primary-key-policy
aliases:
  - /dbms/lookup-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/lookup-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

테이블 정의에서 거부됐는지, 입력 도중 실패했는지, 실행은 됐지만 예상보다 많은 행이 바뀌었는지부터 구분하세요.

- `ERR-02322`, `ERR-02171`, `ERR-02176`은 [기본 키의 선언과 수정 범위](#error-lookup-primary-key)를 확인합니다.
- `ERR-02173`은 [지원하는 컬럼 타입](#error-lookup-column-type)을 확인합니다.
- `ERR-01344`는 LOOKUP과 VOLATILE이 쓰는 [공유 메모리 한도](#error-lookup-memory-limit)를 함께 봅니다.
- 여러 행이 바뀌었다면 [조건식](#too-many-lookup-predicate-update-delete-row)과 실제 대상 목록을 대조합니다.

<a id="limitations-lookup-summary"></a>

## 제약 요약

| 항목 | 제약 | 대표 오류 |
|---|---|---|
| PRIMARY KEY | 필수이며 하나만 지정 | `ERR-02322`, `ERR-02171` |
| PRIMARY KEY 컬럼 | `SET` 대상으로 지정 불가 | `ERR-02176` |
| 컬럼 타입 | `TEXT`, `CLOB`, `BLOB`, `BINARY` 사용 불가 | `ERR-02173` |
| JSON 컬럼 | 일반 컬럼으로는 가능, PRIMARY KEY로는 불가 | — |
| 메모리 | VOLATILE과 하나의 한도를 공유 | `ERR-01344` |
| UPDATE | `WHERE` 필수. 생략 시 실행되지 않음 | — |

<a id="error-lookup-primary-key"></a>

## PRIMARY KEY 오류

LOOKUP은 PRIMARY KEY 없이 만들 수 없고, 두 개 이상 지정할 수도 없습니다.
다음 두 문장은 각각 실패합니다.

```sql
-- 실패: PRIMARY KEY가 없습니다. (ERR-02322)
CREATE LOOKUP TABLE ch9_err_nopk (code VARCHAR(16), label VARCHAR(64));

-- 실패: PRIMARY KEY가 두 개입니다. (ERR-02171)
CREATE LOOKUP TABLE ch9_err_twopk (
    code VARCHAR(16) PRIMARY KEY,
    name VARCHAR(32) PRIMARY KEY
);
```

두 문장 모두 테이블을 만들지 않으므로 정리할 객체가 없습니다.
복합 키가 필요하면 구분자로 조합한 단일 키 컬럼을 두고,
[PRIMARY KEY 정책](/kr/dbms/tables/lookup/primary-key-policy/)의 설계 기준을 따릅니다.

PRIMARY KEY 컬럼은 값을 바꿀 수 없습니다.

```sql
CREATE LOOKUP TABLE ch9_err_pk (code VARCHAR(16) PRIMARY KEY, label VARCHAR(64));
INSERT INTO ch9_err_pk VALUES ('KR', '대한민국');

-- 실패: PRIMARY KEY 컬럼은 SET 대상이 아닙니다. (ERR-02176)
UPDATE ch9_err_pk SET code = 'KO' WHERE code = 'KR';
```

키를 바꿔야 하면 기존 행을 삭제하고 새 키로 다시 입력합니다.

<a id="error-lookup-column-type"></a>

## 지원하지 않는 컬럼 타입

`TEXT`, `CLOB`, `BLOB`, `BINARY`는 LOOKUP 컬럼으로 사용할 수 없습니다.
긴 문자열은 `VARCHAR`로 선언하고, 원문 보관이 필요하면 LOG 테이블에 분리합니다.

기존에 `memo TEXT`로 설계했다면 해당 정의로 컬럼을 추가하지 마세요.
짧은 비고는 최대 길이를 정해 `memo VARCHAR(256)`으로 선언합니다.
긴 정비 일지는 LOG에 저장하고 LOOKUP에는 문서 번호와 요약만 둡니다.
이렇게 하면 자주 조회하는 기준 정보와 계속 쌓이는 정비 이력을 따로 관리할 수 있습니다.

예를 들어 LOOKUP에서 국가별 비고를 보관할 때는 다음과 같이 구성합니다.

```sql
CREATE LOOKUP TABLE ch9_note (
    code VARCHAR(16) PRIMARY KEY,
    memo VARCHAR(256)
);
INSERT INTO ch9_note VALUES ('KR', '국내 출하');
SELECT memo FROM ch9_note WHERE code = 'KR';
```

조회 결과는 `국내 출하`입니다.

JSON은 일반 컬럼으로 사용할 수 있습니다. 사용 범위는
[JSON 컬럼과 조회](/kr/dbms/tables/lookup/json-column-query/)를 참고하십시오.

직접 만든 실습 테이블만 정리합니다. 앞의 기본 키 실습을 생략했다면 두 번째 문장은 건너뜁니다.

```sql
DROP TABLE ch9_note;
DROP TABLE ch9_err_pk;
```

<a id="error-lookup-memory-limit"></a>

## 메모리 한도

LOOKUP은 디스크에 영속 저장되지만 조회 실행 경로는 메모리입니다. 서버가 기동하면 전체 행과
인덱스를 메모리에 올리므로 사용량이 한도를 넘으면 `ERR-01344`가 발생합니다.

이 한도는 **VOLATILE 테이블과 공유합니다.** 설정 이름이 `VOLATILE_`로 시작하지만 LOOKUP도
같은 한도에 포함되므로, 두 타입을 함께 쓰는 환경에서는 합계로 판단해야 합니다.

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';

SELECT * FROM V$STORAGE_DC_VOLATILE_TABLE;
```

한도에 가까워지면 보존 범위를 줄이거나, 사용하지 않는 보조 인덱스를 제거하거나,
대규모 기준 정보는 [인덱스와 성능](/kr/dbms/tables/lookup/index-performance/)의 기준에 따라 다른 테이블 타입을
검토합니다.

<a id="too-many-lookup-predicate-update-delete-row"></a>

<a id="다중-row-변경-범위"></a>

## 예상보다 많은 행이 바뀌었을 때

`UPDATE`와 `DELETE`는 조건에 맞는 행을 모두 변경합니다. 서울에서 가동 대기 중인 장치만
바꾸려면 위치와 상태를 모두 지정하세요. [대상 행 수 확인](/kr/dbms/tables/lookup/predicate-update-delete/)에서 두 조건을 비교합니다.

<a id="error-lookup-json-path-primary-key"></a>

<a id="lookup-json-primary-key-오류"></a>

## JSON을 기본 키로 선언했을 때

`JSON`은 일반 컬럼에 저장하고 기본 키는 숫자나 문자열 컬럼에 두세요.
[JSON 설정 조회](/kr/dbms/tables/lookup/json-column-query/)에서 장비 ID와 설정 경로를 구분합니다.

<a id="limitations-lookup"></a>

## 제약 및 주의사항

- PRIMARY KEY 정책은 [PRIMARY KEY 정책](/kr/dbms/tables/lookup/primary-key-policy/)을 참고하십시오.
- 메모리와 인덱스 사용량은 [인덱스와 성능](/kr/dbms/tables/lookup/index-performance/)에서 측정합니다.
- 시계열 원본은 TAG, 재시작 후 사라져도 되는 캐시는 VOLATILE을 선택합니다.
- 대량 입력은 [SDK별 Append 지원 범위](/kr/dbms/connect/sdk-support-scope/#append-table-type-matrix)를 확인합니다.
