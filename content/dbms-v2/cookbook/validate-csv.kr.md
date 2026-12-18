---
type: dbms-v2
toc: true
title: 불량 CSV에서 고칠 줄만 추리기
weight: 160
description: 센서 파일 다섯 행 중 몇 건이 읽기 단계에서 빠졌고 몇 건이 대상 테이블 조건에 맞지 않았는지 나누어 확인합니다.
nextstep: cookbook/null-count
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[sensors.csv](/assets/dbms-9.0/dfq/validation/sensors.csv)를 서버에 둔 뒤 [검증 스크립트](/assets/dbms-9.0/dfq/validation/validate.sql)의 경로를 맞춥니다.
빈 실습 DB에 `ZZ_SENSOR`를 생성하고 `VALIDATE COPY`까지 실행합니다. **아래 조회도 같은 물리 연결에서 실행**합니다.
`machsql -f` 실행이 끝나면 연결이 닫히므로 대화형 세션에서 한 문장씩 실행하세요.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/validate-csv.sql)

```sql
SELECT SELECT_ROWS, READ_REJECTED, TARGET_REJECTED, VALID_ROWS
FROM V$INSERT_RESULT;
SELECT START_LINE, REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

## 결과 해석

| 파일의 시작 줄 | 오류 | 다음 작업 |
|---:|---|---|
| 3 | VALUE_TOO_LONG | 4바이트를 넘는 LABEL을 원본과 대조 |
| 4 | INVALID_NUMBER | 잘못된 ID를 수정 |
| 5 | DUPLICATE_KEY | 앞선 정상 입력과 같은 키를 제외 |

SELECT_ROWS는 4건입니다. 숫자로 읽을 수 없는 1건은 대상 검사로 넘어가지 않습니다.
나머지 4건 중 2건이 거부되어 정상 행은 2건입니다. 검증만으로는 데이터가 저장되지 않습니다.

{{< v2-lab "validate" "검사와 적재 결과 비교" "" >}}

## 내 데이터에 적용할 때

정상분만 먼저 처리했다면 전체 파일을 다시 보내지 말고 변경된 행만 준비하세요. 수정한 두 행을 다시 검사하고 저장한 후 ID 1, 2, 3, 4를 확인합니다.

## 검사 후 선택

- 저장까지 확인하려면 `ZZ_SENSOR`를 다시 만들지 마세요. 같은 연결에서
  [4단계 정상 행만 먼저 적재](/kr/dbms-v2/ingestion/validate-load/#load)로 이어갑니다.
  수정 파일도 서버에서 읽을 수 있는 경로에 준비합니다.
- 검사만 필요하면 여기서 마칩니다. 이 실습에서 직접 만든 테이블을 더 사용하지 않을 때만 정리하세요.

```sql
DROP TABLE ZZ_SENSOR;
```
