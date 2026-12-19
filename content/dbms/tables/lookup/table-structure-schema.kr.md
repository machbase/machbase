---
type: dbms
title: LOOKUP 기준표의 컬럼과 메모리 설계
weight: 20
toc: true
description: 한 센서의 위치·단위·상태를 배치하고 전체 행과 보조 인덱스가 메모리에 차지할 크기를 점검합니다.
nextstep: tables/lookup/primary-key-policy
aliases:
  - /dbms/lookup-table-usage/table-structure-schema/
  - /dbms-9.0/lookup-table-usage/table-structure-schema/
---

{{< dbms_since >}}

센서 `TEMP-01`의 위치와 단위, 활성 여부를 한 행으로 관리합니다.
기본 키에는 센서 ID를 두고 현장에서 바뀔 수 있는 속성은 일반 컬럼에 둡니다.

| 항목 | 설계할 때 확인할 점 |
|---|---|
| 센서 ID | [기본 키](/kr/dbms/tables/lookup/primary-key-policy/) 한 컬럼으로 식별 가능한지 확인 |
| 위치·단위·상태 | 필터와 조인에 자주 쓰는 값은 [일반 컬럼과 인덱스](/kr/dbms/tables/lookup/index-performance/)로 배치 |
| 장치마다 다른 설정 | [JSON 컬럼](/kr/dbms/tables/lookup/json-column-query/)에 넣되 검색 빈도와 문서 크기 고려 |
| 이력 번호 | 소규모 관리 이력은 [SEQUENCE](/kr/dbms/tables/lookup/sequence-column/), 계속 쌓이는 원본은 [LOG](/kr/dbms/tables/log/) 검토 |

<a id="lookup-table-design"></a>

## LOOKUP 테이블 설계

LOOKUP 테이블은 코드 테이블과 기준 정보를 저장하는 타입입니다. PRIMARY KEY로 각 행을
식별하고 Primary key 또는 일반 조건식의 UPDATE/DELETE를 지원하며 디스크에 영속 저장됩니다.

### 영속 저장과 메모리 조회 구조

LOOKUP 테이블은 영속성과 메모리 조회 성능을 함께 제공하는 2계층 구조입니다.

1. 변경된 행은 재시작 후에도 유지할 수 있도록 영속 저장소에 기록됩니다.
2. 서버가 기동되면 영속 저장소의 LOOKUP 행을 모두 읽어 각 컬럼 값을 포함한 메모리 행으로
   복원합니다.
3. 각 메모리 행은 필수 `PRIMARY KEY`의 Red-Black 인덱스에 등록됩니다.
4. SQL 조회는 복원된 메모리 행과 인덱스를 사용합니다.

개념적으로 한 행은 다음과 같은 key-value 항목으로 볼 수 있습니다.

```
PRIMARY KEY                       나머지 컬럼 값
sensor_id = 'TEMP-01'  ───────►  { site, unit, status, ... }
          key                              value
```

이는 LOOKUP이 SQL 테이블 인터페이스와 일반 조건 조회, JOIN, 보조 인덱스를 지원하면서도
`PRIMARY KEY` 조회에 특히 적합한 이유입니다. 영속 저장소가 있다고 해서 조회 시 필요한 행만
디스크에서 가져오는 구조는 아닙니다. 전체 행과 생성한 Red-Black 보조 인덱스가 메모리를
사용하므로 스키마를 설계할 때 행 수뿐 아니라 가변 길이 컬럼, JSON 값, 보조 인덱스 크기도
함께 고려합니다.

메모리 예산에는 [VOLATILE과 공유하는 한도](/kr/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)를 반영합니다.
스키마를 정한 뒤 [설비·임계값 사례](/kr/dbms/tables/lookup/patterns-scenarios/), [여러 행 변경](/kr/dbms/tables/lookup/predicate-update-delete/),
[백업과 복구](/kr/dbms/tables/lookup/operations-lifecycle/#recovery-support-scope-backup-lookup) 순으로 확인하세요.

## 상태와 일정 컬럼

{{< dbms_since "v9.0.0" >}}

장치 코드별 운영 여부에는 BOOLEAN, 일별 가동 시작에는 TIME을 사용합니다. Cluster에서는 일반 컬럼의 NOT NULL 속성 외에 입력 프로그램에서도 NULL을
검사하세요.

[타입별 범위와 제약](/kr/dbms/sql/types/)
