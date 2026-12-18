---
type: dbms-v2
toc: true
title: 공통 함수 실습 데이터
weight: 1
description: 측정값 10, 20, 20, 50, NULL로 건수, 합계와 순위가 어떻게 달라지는지 비교합니다.
---

{{< dbms_since "v9.0.0" >}} Standard

## 준비

[준비 SQL](/assets/dbms-v2/functions/setup.sql)을 빈 실습 DB에서 한 번 실행합니다. `V2_FN`이 이미 있다면 원래 테이블을 삭제하지 마세요.
다른 이름을 선택해 예제의 테이블 참조까지 바꿉니다.

```sql
CREATE TRANSACTION TABLE V2_FN (
    id INTEGER PRIMARY KEY, v DOUBLE, label VARCHAR(12)
);
INSERT INTO V2_FN VALUES (1, 10, 'A');
INSERT INTO V2_FN VALUES (2, 20, 'B');
INSERT INTO V2_FN VALUES (3, 20, 'C');
INSERT INTO V2_FN VALUES (4, 50, 'D');
INSERT INTO V2_FN VALUES (5, NULL, 'E');
```

## 예상 결과와 대조

| 알고 싶은 것 | 결과 | 이유 |
|---|---|---|
| [COUNT](/kr/dbms-v2/sql/functions/count/) | 전체 5건, 값 4건 | NULL 측정 1건 |
| [AVG](/kr/dbms-v2/sql/functions/avg/) | 25 | 유효한 네 건의 합계 100을 4로 나눔 |
| [ARG_MAX](/kr/dbms-v2/sql/functions/arg-max/) | ID 4 | 최댓값 50에 해당하는 행 |
| [LAST](/kr/dbms-v2/sql/functions/last/) | NULL | ID 5의 값이 NULL |
| [LAST_NOT_NULL](/kr/dbms-v2/sql/functions/last-not-null/) | 50 | 마지막으로 값이 있는 ID 4 |
| [RANK](/kr/dbms-v2/sql/functions/rank/) | 1, 2, 2, 4, 5 | 같은 값 20의 두 행이 공동 2위 |
| [DENSE_RANK](/kr/dbms-v2/sql/functions/dense-rank/) | 1, 2, 2, 3, 4 | 공동 순위 다음의 번호를 건너뛰지 않음 |

실행 결과의 타입은 입력식과 버전에 따라 달라집니다. 개별 함수의 짧은 예제에는 해당 식으로 얻는 결과 타입을 표시합니다.
근삿값이나 실수의 마지막 자릿수는 출력 정밀도에 따라 다르게 표시될 수 있습니다.

## 정리

예제를 마치고 직접 생성한 `V2_FN`만 [정리 SQL](/assets/dbms-v2/functions/cleanup.sql)로 삭제합니다.
