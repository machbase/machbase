---
type: dbms
title: "PC の CSV を Parquet に変換する"
weight: 260
toc: true
description: "PUT、READ、COPY TO FILE、GET を使ってテーブルなしで変換します。"
nextstep: stage/transfer-errors
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-path "変換" "PC · sensor.csv" "PUT · source.csv" "DFQ → DFE" "GET · result.parquet" >}}

[CSV](/assets/dbms/stage/transfer/sensor.csv) と[全コマンド](/assets/dbms/stage/transfer/03-convert.msql)を同じフォルダーに保存します。個人領域の source.csv、result.parquet と PC の result.parquet は未使用の名前にします。

```bash
machsql -s 127.0.0.1 -P 5656 -u USER1 -f 03-convert.msql
```

以下は同じ処理の手順です。スクリプト実行済みなら再実行しません。

## 1. machsql · PUT {#upload}

```text
PUT ./sensor.csv @~/source.csv;
```

## 2. DFQ → DFE {#convert}

[変換 SQL のみ](/assets/dbms/cookbook/stage-transfer.sql) · 温度を DOUBLE で読み、新しい Parquet を作って再照会します。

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

形式変換は COPY が行い、PUT と GET はバイト列を保持します。PC で result.parquet を開いて 2 行を確認します。[片付け](/ja/dbms/stage/transfer/#cleanup)
