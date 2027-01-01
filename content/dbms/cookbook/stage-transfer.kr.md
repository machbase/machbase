---
type: dbms
title: "내 PC의 CSV를 Parquet로 변환하기"
weight: 260
toc: true
description: "PUT, READ, COPY TO FILE, GET을 조합해 테이블 없이 파일을 변환합니다."
nextstep: stage/transfer-errors
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-path "파일 변환" "PC · sensor.csv" "PUT · source.csv" "DFQ → DFE" "GET · result.parquet" >}}

[실습 CSV](/assets/dbms/stage/transfer/sensor.csv)와 [전체 명령](/assets/dbms/stage/transfer/03-convert.msql)을 같은 폴더에 저장하세요. 개인 공간의 source.csv와 result.parquet, PC의 result.parquet는 새 이름이어야 합니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u USER1 -f 03-convert.msql
```

아래는 같은 작업을 직접 진행하는 방법입니다. 위 파일을 실행했다면 다시 실행하지 마세요.

## 1. machsql · PUT {#upload}

```text
PUT ./sensor.csv @~/source.csv;
```

## 2. DFQ → DFE {#convert}

[변환 SQL만 다운로드](/assets/dbms/cookbook/stage-transfer.sql) · READ로 온도를 DOUBLE로 읽고 새 Parquet 파일을 만든 뒤 다시 조회합니다.

```sql
COPY (
    SELECT DEVICE, TEMP_C
    FROM READ('@~/source.csv', 'header=true', 'type.TEMP_C=DOUBLE')
    ORDER BY DEVICE
) TO FILE '@~/result.parquet' FORMAT PARQUET;

SELECT DEVICE, TEMP_C FROM READ('@~/result.parquet') ORDER BY DEVICE;
```

| DEVICE | TEMP_C |
|---|---:|
| pump01 | 21.5 |
| pump02 | 23.0 |

## 3. machsql · GET {#download}

```text
GET @~/result.parquet ./result.parquet;
```

변환은 COPY가 수행합니다. PUT과 GET은 원본 바이트를 보존합니다. PC에서 `result.parquet`를 열어 위 두 행을 확인하세요. [전송 결과 확인과 정리](/kr/dbms/stage/transfer/#cleanup)
