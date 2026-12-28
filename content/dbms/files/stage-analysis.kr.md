---
type: dbms
title: "STAGE에서 센서 보고서 만들기"
weight: 30
toc: true
description: "CSV 3행을 읽어 센서별 평균을 Parquet로 저장하고 다시 읽어 검산합니다."
nextstep: query
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[08장 백업 실습 1–3단계](/kr/dbms/stage/backup/#prepare)를 마친 B로 실행합니다. DATA에 READ, REPORTS에 WRITE와 검산용 READ가 필요합니다.

## 입력 파일 확인 {#inspect}

```sql
SHOW STAGES;
SELECT RELATIVE_PATH FROM '@SYS.DATA/2026/';
```

폴더 경로는 목록을 반환합니다. `sensor.csv`까지 지정하면 파일 안의 행을 읽습니다. 첫 행은 열 이름으로 쓰고 VALUE는 실수로 읽습니다.

## 조회 → 집계 → 반출 → 검산 {#report}

[08-analyze.sql](/assets/dbms/stage/08-analyze.sql)

```sql
SELECT NAME, VALUE
FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true', 'type.VALUE=DOUBLE')
ORDER BY NAME, VALUE;

COPY (
    SELECT NAME, AVG(VALUE) AS AVG_VALUE
    FROM READ('@SYS.DATA/2026/sensor.csv',
              'header=true', 'type.VALUE=DOUBLE')
    GROUP BY NAME
) TO FILE '@SYS.REPORTS/avg.parquet' FORMAT PARQUET;

SELECT * FROM READ('@SYS.REPORTS/avg.parquet') ORDER BY NAME;
```

| NAME | 입력값 | AVG_VALUE |
|---|---|---:|
| M1 | (21.5 + 22.5) / 2 | 22.0 |
| M2 | 25.0 | 25.0 |

첫 조회는 3행, 마지막 조회는 2행입니다. 이미 `avg.parquet`가 있다면 출력 경로와 마지막 조회 경로를 모두 `avg-02.parquet`로 바꾸세요.

[작업 폴더 정리](/kr/dbms/stage/backup/#cleanup) · [다른 형식으로 변환](/kr/dbms/files/export/conversion/)
