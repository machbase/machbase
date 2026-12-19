---
type: dbms
title: "인덱스 선택과 사용 여부 확인"
weight: 30
toc: true
description: "반복 조회의 조건과 키 순서를 기준으로 인덱스를 선정하고, 실제 읽기 경로와 수집 비용을 함께 검증합니다."
aliases:
  - /dbms/performance-tuning/index-tuning/
  - /dbms-9.0/performance-tuning/index-tuning/
---

{{< dbms_since >}}

한 달 동안의 전체 경보를 읽는 화면과 특정 장비 한 대의 오류 코드만 찾는 화면은 같은
테이블을 조회해도 읽는 행의 비율이 다릅니다. 인덱스를 만들기 전에는 아래 질문으로
조회 패턴을 분류하세요.

| 질문 | 먼저 확인할 것 |
|---|---|
| 행 대부분을 반환하는가 | 조건으로 남는 비율과 필요 없는 출력 열 |
| 몇 개의 키를 반복 조회하는가 | 인덱스의 첫 열과 조건의 타입이 일치하는지 |
| 만든 직후인데도 쿼리가 느린가 | 구축 진행 상태, 쿼리 계획의 키 범위와 읽은 행 수 |
| 최신 N건 또는 다음 페이지가 느린가 | [정렬 키와 LIMIT](/kr/dbms/operations/tuning/performance-query-tuning/#transaction-인덱스-순서와-limit) |

<a id="table별-확인"></a>

## 테이블별 확인

| 테이블 타입 | 기본 키와 접근 경로 | 추가 인덱스 |
|------------|--------------------|------------|
| TAG | 이름과 BASETIME 기반 접근 | 지원 값과 메타데이터 인덱스 |
| LOG | `_ARRIVAL_TIME` 범위 | LSM, BITMAP, KEYWORD |
| LOOKUP | PRIMARY KEY | 지원 보조 인덱스 |
| VOLATILE | 선택한 PRIMARY KEY | REDBLACK 보조 인덱스 |
| TRANSACTION | PRIMARY KEY | 관계형 보조 인덱스 |

지원되는 인덱스 타입과 구문은 테이블별 장과
[인덱스 구문](/kr/dbms/sql/syntax/index-syntax/)을 확인합니다.

## 적용 순서

1. 느린 SQL의 `EXPLAIN`과 결과 건수를 기록합니다.
2. 조건식의 선택도와 값 분포를 확인합니다.
3. 이미 같은 선두 컬럼을 가진 인덱스가 있는지 확인합니다.
4. 후보 인덱스 하나를 생성하고 구축 완료를 확인합니다.
5. 같은 조건에서 쿼리와 입력을 다시 측정합니다.
6. 효과가 없거나 쓰기 비용이 큰 인덱스는 제거합니다.

다음 두 문장은 machsql의 내장 명령입니다. 인덱스 목록과 구축 진행 상태를 확인한 다음,
실제 조회에 `EXPLAIN`을 적용해 후보 인덱스와 키 범위가 계획에 나타나는지 봅니다.

```sql
SHOW INDEXES;
SHOW INDEXGAP;
```

고정된 “인덱스 개수별 처리량 감소율”을 적용하지 않습니다. 행 크기, 키 분포, 동시성,
스토리지에 따라 결과가 달라지므로 운영과 유사한 데이터로 측정합니다.

## 주의사항

- 낮은 선택도의 컬럼에 인덱스를 추가하기 전에 스캔과 비교합니다.
- 함수와 형변환으로 인덱스 컬럼을 감싸 키 범위를 잃지 않는지 확인합니다.
- 복합 인덱스는 자주 쓰는 조건식 조합과 선두 컬럼을 기준으로 설계합니다.
- 인덱스 구축 중 입력 및 쿼리 부하와 `SHOW INDEXGAP`을 관찰합니다.
- 미사용 인덱스를 제거하기 전 최대 부하와 배치 업무에서도 쓰이지 않는지 확인합니다.

### 테이블별 인덱스 가이드

[TAG](/kr/dbms/tables/tag/index-performance/) ·
[LOG](/kr/dbms/tables/log/index-performance/) ·
[TRANSACTION](/kr/dbms/tables/transaction/index-performance/) ·
[LOOKUP](/kr/dbms/tables/lookup/index-performance/) ·
[VOLATILE](/kr/dbms/tables/volatile/index-performance/)
