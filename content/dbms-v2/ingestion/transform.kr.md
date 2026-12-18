---
type: dbms-v2
toc: true
title: INSERT SELECT로 필요한 행만 저장하기
weight: 40
description: 원본 열과 대상 열의 이름이 다르거나 일부 행만 저장해야 한다면 SELECT에서 결과를 먼저 확인합니다.
---

{{< dbms_since "v9.0.0" >}} Standard

## 원본과 대상이 다른 예

[첫 CSV](/kr/dbms-v2/getting-started/first-file/)에서 ID와 측정값 v만 읽고 값이 30 이상인 행을 `V2_ALERT`에 넣습니다.
원본 필드는 `v`이고 대상 열은 `reading`이므로 SELECT의 별칭을 사용합니다.

```sql
CREATE TRANSACTION TABLE V2_ALERT (
    id LONG PRIMARY KEY, reading LONG
);

VALIDATE INSERT INTO V2_ALERT BY NAME
SELECT v AS reading, id
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30;
```

대상 검사에 넘어가는 행은 세 건입니다. 필터에서 빠진 두 행은 대상 오류가 아닙니다.
실제 적재 전 `TARGET_REJECTED`와 `READ_REJECTED`를 확인하세요.

```sql
INSERT INTO V2_ALERT BY NAME
SELECT v AS reading, id
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30;

SELECT COUNT(*), SUM(reading) FROM V2_ALERT;
```

결과는 **3건, 합계 120**입니다. 입력 열 순서는 reading, id이지만 이름이 같아서 대상의 id, reading에 맞게 들어갑니다.
같은 파일을 다시 넣으면 기존 기본 키와 충돌합니다.

## 정리

```sql
DROP TABLE V2_ALERT;
```

[BY NAME 예제](/kr/dbms-v2/sql/syntax/validate/#mapping) · [기본 키 충돌 처리](/kr/dbms-v2/ingestion/retry/)
