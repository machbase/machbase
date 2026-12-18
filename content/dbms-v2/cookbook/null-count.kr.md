---
type: dbms-v2
toc: true
title: CSV 빈 문자열과 미수집 데이터 구분
weight: 170
description: 파일의 빈칸이 실제 빈 값인지, 센서에서 보내지 않은 결측값인지에 따라 건수가 달라집니다.
nextstep: cookbook/remote-files
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[empty.csv](/assets/dbms-9.0/dfq/validation/empty.csv)를 서버의 `/srv/dfq/`에 둡니다.
두 빈칸의 실제 입력은 `1,`과 `2,""`입니다. 마지막 행의 LABEL은 abc입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/null-count.sql)

```sql
SELECT COUNT(*) AS n, COUNT(label) AS labels
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');
SELECT COUNT(*) AS n, COUNT(label) AS labels
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true',
          'null_values=""', 'allow_quoted_nulls=true');
```

## 결과 해석

| 읽기 정책 | 전체 행 수 | COUNT(label) |
|---|---:|---:|
| 기본 읽기 | 3 | 3 |
| 인용된 빈칸까지 NULL로 처리 | 3 | 1 |

`COUNT(*)`는 항상 세 행을 셉니다. 빈 필드와 인용한 빈 필드가 NULL로 바뀌면 문자열 abc만 열 집계에 남습니다.
아래 모의 표에는 숫자 0과 문자 0을 비교하는 행을 더해 네 건을 표시합니다.

{{< v2-lab "nulls" "숫자 0, 빈 문자열과 NULL 비교" "" >}}

## 내 데이터에 적용할 때

신규 TRANSACTION과 기존 저장 형식의 차이를 먼저 확인하세요. LOG는 빈 값을 그대로 저장할 수 없으므로 업무 규칙에 따라 대체값을 고르거나 해당 행을 교정합니다.

[빈 값을 보존하는 테이블과 변환 방법](/kr/dbms-v2/files/read/formats/csv/#empty-load)
