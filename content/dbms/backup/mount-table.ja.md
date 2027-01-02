---
type: dbms
title: "テーブルのマウント"
weight: 130
toc: true
description: "現在の DB で過去のテーブルと比較"
nextstep: backup/online
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[増分実習](/ja/dbms/backup/incremental/)後に SALES で実行します。過去は 2 行、現在は 3 行です。個別 DB と TABLE の両方を使えます。

[05-mount-table.sql](/assets/dbms/backup/05-mount-table.sql)

```sql
USE SALES;
MOUNT TABLE SYS.SENSOR AS SENSOR_OLD IN DATABASE '/backup/sales/full';
SELECT COUNT(*) FROM SENSOR_OLD;
SELECT COUNT(*) FROM SYS.SENSOR;
UMOUNT TABLE SENSOR_OLD IN DATABASE '/backup/sales/full';
USE MACHBASEDB;
```

- SYS.SENSOR はイメージ内のテーブルです。AS 省略時は元の名前です。競合時は別名を指定します。
- **マウントした利用者だけ**がその DB で照会できます。元の SELECT 権限がなくても読めるため保存先とマウント権限を管理します。
- INSERT SELECT で行をコピーします。別名の変更・削除・再保存や永続ビューからの参照は不可です。所有者削除や DB 置換前に同じ DB とパスで解除します。
