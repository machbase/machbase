---
title: "실시간 데이터 저장과 SQL 조회"
linkTitle: "저장과 SQL"
weight: 50
toc: true
---

종목, 서버, 차량처럼 시간에 따라 값이 바뀌는 대상을 식별자로 구분하세요. 각 실습에는 테이블을 만드는 SQL과 결과를 검산하는 쿼리가 있습니다.

{{< sector-links "load" >}}

## 따라 하기 · 펌프 진동 {#pump}

[첫 대시보드](/kr/neo/getting-started/first-dashboard/)의 고정값을 내장 DBMS에 저장합니다.
태그 `PUMP_07`은 측정 대상, `TIME`은 측정 시각, `VALUE`는 진동 속도(mm/s)입니다.

## 입력 방법 하나만 선택하기 {#setup}

- **HTTP로 이미 입력했다면** 아래 확인 쿼리로 바로 이동하세요.
- **처음이라면** [pump.sql](/assets/industrial/pump.sql)을 내려받아 [SQL 에디터](/kr/neo/getting-started/sql-editor/)에 엽니다.
  빈 실습 DB에서 전체를 선택해 한 번만 실행합니다. 이 파일은 테이블을 만들고 8건을 입력합니다.
- **독립 DBMS를 쓴다면** [같은 데이터를 사용하는 SQL 실습](/kr/dbms/getting-started/pump/)을 따르세요.
  별도 서버에서 입력한 행이 Neo 서버로 자동 전송되지는 않습니다.

`EDGE_PUMP`가 이미 있으면 사용 중인 테이블을 지우거나 준비 SQL을 다시 실행하지 마세요.
[테이블 구조](/assets/industrial/pump-create.sql)와 태그를 확인하고 같은 이름의 다른 테이블이라면 실습 DB를 바꾸세요.

## 결과 확인 {#check}

```sql
SELECT COUNT(*) AS N, MIN(VALUE) AS LOW_V, MAX(VALUE) AS PEAK,
       AVG(VALUE) AS MEAN_V
FROM EDGE_PUMP WHERE NAME = 'PUMP_07';
```

```sql
SELECT TIME, VALUE FROM EDGE_PUMP
WHERE NAME = 'PUMP_07' ORDER BY TIME;
```

`N=8`, `LOW_V=2.1`, `PEAK=7.8`, `MEAN_V=3.25`입니다. 두 번째 쿼리의 네 번째 행이 최고점입니다.
`PUMP_08`을 추가했더라도 필터가 있으므로 결과는 같습니다. 16건이 보인다면 파일을 두 번 보냈는지 확인하세요.

## 다음 작업 {#next}

- [SQL 에디터의 Named Args](/kr/neo/getting-started/sql-editor/#named-args)로 태그를 바꿔 조회합니다.
- [Tag Analyzer](/kr/neo/analysis/)에서 범위를 좁히고 [Dashboard](/kr/neo/visualization/)에서 패널을 만듭니다.
- 문법과 함수는 [DBMS SQL 레퍼런스](/kr/dbms/sql/), 테이블 설계는 [TAG 가이드](/kr/dbms/tables/tag/)에 있습니다.
