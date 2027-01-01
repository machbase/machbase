---
type: dbms
title: "Convert a local CSV to Parquet"
weight: 260
toc: true
description: "Use PUT, READ, COPY TO FILE and GET to convert a file without a table."
nextstep: stage/transfer-errors
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-path "Conversion" "PC · sensor.csv" "PUT · source.csv" "DFQ → DFE" "GET · result.parquet" >}}

Place the [CSV](/assets/dbms/stage/transfer/sensor.csv) and [script](/assets/dbms/stage/transfer/03-convert.msql) in one folder. Use new names for source.csv and result.parquet on the stage and result.parquet on the PC.

```bash
machsql -s 127.0.0.1 -P 5656 -u USER1 -f 03-convert.msql
```

The following steps explain the same script. Skip manual execution if you already ran it.

## 1. machsql · PUT {#upload}

```text
PUT ./sensor.csv @~/source.csv;
```

## 2. DFQ → DFE {#convert}

[Download SQL only](/assets/dbms/cookbook/stage-transfer.sql) · Read temperatures as DOUBLE, write a new Parquet file and query it.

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

COPY performs the conversion. PUT and GET preserve the bytes. Open result.parquet on the PC and check both rows. [Clean up](/dbms/stage/transfer/#cleanup)
