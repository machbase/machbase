---
type: dbms
title: 기기별 집계와 원본 데이터 반출
weight: 90
toc: true
description: 기기별 평균을 Parquet에 저장하고 원본 3행에 결합해 분석용 CSV를 만듭니다.
nextstep: files/export/conversion
aliases:
  - /dbms/dfe/table-export/
  - /dbms-9.0/dfe/table-export/
---

{{< dbms_since "v9.0.0" >}}

[시작하기](/kr/dbms/files/export/getting-started/) · [05-table-export.sql](/assets/dbms-9.0/dfe/sql/05-table-export.sql)

테이블 생성 권한이 있는 테스트 DB에서 `events.csv`의 세 행을 새 VOLATILE 테이블에 적재합니다. FROM_TIMESTAMP로 epoch 나노초를
DATETIME으로 변환합니다.

`dfe_events`는 VOLATILE입니다. 서버를 재시작했다면 데이터가 남아 있는지 먼저 확인합니다.
아래 SQL과 위 스크립트는 같은 객체와 파일을 만들므로 한쪽만 실행하세요.

{{< dbms-path "측정 파일과 집계 결과 연결" "events.csv" "dfe_events 3행" "summary.parquet 2행" "compared.csv 3행" >}}

```csv
device_id,t_ns,reading
A,1700000000000000000,10
A,1700000001000000000,20
B,1700000002000000000,0
```

```sql
CREATE VOLATILE TABLE dfe_events (
    device_id VARCHAR(20), ts DATETIME, reading DOUBLE
);

INSERT INTO dfe_events
SELECT device_id, FROM_TIMESTAMP(t_ns), reading
FROM READ('/srv/export/events.csv', 'format=csv', 'header=true',
          'type.device_id=VARCHAR', 'type.t_ns=LONG', 'type.reading=DOUBLE');
```

## 기기별 집계 결과 저장하기

```sql
COPY (
    SELECT device_id, COUNT(*) AS samples, MIN(reading) AS min_v,
           MAX(reading) AS max_v, AVG(reading) AS avg_v
    FROM dfe_events GROUP BY device_id ORDER BY device_id
)
TO FILE '/srv/export/summary.parquet'
FORMAT PARQUET;
```

기기별 한 행씩 저장합니다. B의 0도 측정 건수에 포함됩니다.

| device_id | samples | min_v | max_v | avg_v |
|---|---:|---:|---:|---:|
| A | 2 | 10 | 20 | 15 |
| B | 1 | 0 | 0 | 0 |

## 기기와 기간을 지정해 추출하기

```sql
COPY (
    SELECT ts, reading AS temperature FROM dfe_events
    WHERE device_id = 'A' AND ts >= FROM_TIMESTAMP(1700000000000000000)
      AND ts < FROM_TIMESTAMP(1700000002000000000) ORDER BY ts
)
TO FILE '/srv/export/device-a.npy'
FORMAT NPY;
```

`device-a.npy`에는 A의 두 측정값 10과 20이 들어갑니다. 시작을 포함하고 끝을 제외하면 인접 기간이 겹치지 않습니다. TAG 테이블에는 같은 조건에 태그 이름과 기준 시간 컬럼을 사용합니다.

## 측정값과 기기 평균 결합하기

```sql
COPY (
    SELECT e.ts, e.device_id, e.reading, s.avg_v
    FROM dfe_events e JOIN READ('/srv/export/summary.parquet', 'format=parquet') s
    ON e.device_id = s.device_id ORDER BY e.ts
)
TO FILE '/srv/export/compared.csv'
FORMAT CSV;
```

`compared.csv`에는 원래 세 관측이 남습니다. 기기별로 하나씩 연결하므로 A 두 행에는 모두 평균 15가 붙습니다.
조인할 파일에 같은 기기가 두 번 나타나면 측정 행도 늘어날 수 있어 집계 파일의 키를 먼저 확인하세요.

| device_id | reading | avg_v |
|---|---:|---:|
| A | 10 | 15 |
| A | 20 | 15 |
| B | 0 | 0 |

[S3 객체 저장](/kr/dbms/files/export/s3/) · [HTTPS PUT](/kr/dbms/files/export/https/)

## 테이블 전체 내보내기

```sql
COPY (SELECT * FROM dfe_events ORDER BY ts)
TO FILE '/srv/export/all.csv' FORMAT CSV;
```

## 특정 태그를 HDF5로 내보내기

별도의 TAG 테이블을 만듭니다. A에 해당하는 측정값 한 건만 저장됩니다.

```sql
CREATE TAG TABLE dfe_sensor (
    name VARCHAR(40) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO dfe_sensor VALUES ('A', FROM_TIMESTAMP(1700000000000000000), 10);
INSERT INTO dfe_sensor VALUES ('B', FROM_TIMESTAMP(1700000001000000000), 20);
COPY (SELECT name, time, value FROM dfe_sensor WHERE name = 'A' ORDER BY time)
TO FILE '/srv/export/tag-a.h5' FORMAT HDF5;
```

원격 실습까지 `dfe_events`를 유지하세요. 모든 실습 후 직접 만든 테스트 테이블만 `DROP TABLE dfe_sensor`와 `DROP TABLE
dfe_events`로 정리합니다.
