---
type: dbms
title: "圧縮と並列処理"
weight: 90
toc: true
description: "LZ4 と並列数の選択"
nextstep: backup/show
---

{{< dbms_since "v9.0.0" >}} Standard Edition

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/compressed'
    WITH (COMPRESSION = LZ4, PARALLEL = 8);
SHOW BACKUP '/backup/sales/compressed';
```

DISK と S3 の既定は COMPRESSION = NONE、PARALLEL = 4 です。並列数は 1～32 の整数で、メモリーにより実際の並列度は下がります。

LZ4 は小さくなるブロックだけ圧縮して保存します。増分では新規ブロックだけに適用し、再利用分は変更しません。

同じデータで保存先ごとに設定を 1 つ変更し、[ELAPSED_MS、UPLOADED_BYTES、REUSED_BYTES](/ja/dbms/backup/monitor/) と CPU、通信量、入力遅延を比較します。
