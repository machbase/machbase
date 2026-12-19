---
type: dbms
title: "SAMPLING · 실수 비율로 표본 추출"
weight: 10
toc: true
description: "결과를 전부 전송하지 않고 분포를 살펴볼 때 쓰는 힌트입니다. 반환 건수나 시간 간격을 고정하는 용도와 구분하세요."
aliases:
  - /dbms/reference/sql/syntax/select-hint-syntax/sampling-hint/
  - /dbms-9.0/reference/sql/syntax/select-hint-syntax/sampling-hint/
---

{{< dbms_since >}}

원본에서 약 1%만 조회하려면 `SAMPLING(0.01)`을 사용합니다. 추출률을 100%로 표시할 때는
정수 `1` 대신 실수 표기 `1.0`을 씁니다. 전체 결과가 필요하다면 힌트를 생략해도 됩니다.

## 문법

```text
SELECT /*+ SAMPLING(SamplingRate) */ col1, col2, ...
  FROM table_name
 WHERE ...;
```

| 매개변수 | 설명 |
|----------|------|
| `SamplingRate` | 0보다 크고 1 이하인 실수 비율 |

추출 비율을 백분율로 나타내려면 `SamplingRate`에 100을 곱합니다.

| SamplingRate | 추출 비율 |
|--------------|-----------|
| `1.0` | 100% (전체 데이터) |
| `0.01` | 1% |
| `0.0001` | 0.01% |
| `0.00001` | 0.001% |

## 예시

[시간축 TAG 예시](/kr/dbms/sql/syntax/ddl-syntax/#예시)의 `tag(name, time, value)`에서
`TAG_99` 측정값을 읽습니다. 태그 이름 열이 `t_name`이면 조회 목록과 WHERE의 `name`을 모두 바꾸세요.

```sql
-- 조건에 맞는 행을 최대 100,000행으로 제한한 범위에서 1% 비율로 추출
SELECT /*+ SAMPLING(0.01) */ name, time, value
  FROM tag
 WHERE name = 'TAG_99'
 LIMIT 100000;
```

## 주의사항

- `SamplingRate`는 시간 간격이나 반환 행 수가 아니라 추출 비율입니다.
- 반환 행 수는 실행마다 달라질 수 있으며, 지정 비율에 해당하는 정확한 행 수를 보장하지 않습니다.
- 데이터가 적거나 추출 비율이 낮으면 결과가 0행일 수 있습니다.
- 위 예제처럼 `LIMIT`를 함께 사용하면 `LIMIT`로 제한된 행 범위에서 샘플링합니다.
  예를 들어 `SAMPLING(0.5)`와 `LIMIT 1000`을 함께 지정하면, 조건에 맞는 데이터가 충분한 경우
  최대 1,000행의 범위에서 약 50%를 추출합니다. 샘플링 결과를 1,000행까지 채워 반환하는 의미는 아닙니다.

## 관련 문서

- [SUBSAMPLE](/kr/dbms/sql/syntax/subsample-syntax/) — 목표 행 수나 추출 간격으로 원본 선택
- [SAMPLE BY](/kr/dbms/sql/syntax/sample-fill-syntax/) — 시간 구간별 새 집계 생성
- [SELECT 힌트](/kr/dbms/sql/syntax/select-hint-syntax/) — 전체 힌트 목록
- [ROLLUP 문법](/kr/dbms/sql/syntax/rollup-syntax/) — 정확한 시간 단위 집계
