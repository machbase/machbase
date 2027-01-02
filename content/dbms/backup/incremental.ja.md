---
type: dbms
title: "増分バックアップ · AFTER"
weight: 70
toc: true
description: "同じ親の下に変更分を保存して比較します。"
nextstep: backup/range
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[最初の実習](/ja/dbms/backup/first/)の SALES に 1 行追加します。AFTER の基準と新しい時点は**同じ媒体で同じ実体の親直下**の別名にします。

[03-incremental.sql](/assets/dbms/backup/03-incremental.sql)

```sql
USE SALES;
INSERT INTO SENSOR (_ARRIVAL_TIME, DEVICE, TEMP_C)
    VALUES (TO_DATE('2026-01-03 00:00:00'), 'pump03', 24);
EXEC TABLE_FLUSH(SENSOR);
USE MACHBASEDB;
BACKUP DATABASE SALES AFTER '/backup/sales/full' INTO DISK = '/backup/sales/inc1';
VERIFY BACKUP '/backup/sales/inc1';
SHOW BACKUP '/backup/sales/inc1';
MOUNT DATABASE '/backup/sales/inc1' TO SALES_INC;
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES_INC.SYS.SENSOR;
UMOUNT DATABASE SALES_INC;
```

| 時点 | 行数 | 合計 |
|---|---:|---:|
| full | 2 | 42 |
| inc1 | 3 | 66 |

## 次の基準を選ぶ {#base}

- 公開済みの完全または増分が基準です。インスタンス、範囲、対象 ID、追跡世代の一致が必要です。再作成や追跡の中断後は完全から再開します。
- 同じ時点から分岐できます。最初の増分で親に `.machbase/` が作られ、各時点は必要なオブジェクトを直接参照します。[削除](/ja/dbms/backup/cleanup/)と[コピー範囲](/ja/dbms/backup/transfer/)を区別します。
- S3 は基準オブジェクトを検査します。再起動、移動、ETag 変更後は少量の転送でも基準全体の再読み込みが必要な場合があります。
