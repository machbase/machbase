---
type: dbms
title: "オンライン DB 復元"
weight: 140
toc: true
description: "ユーザー DB の新規作成、所有者の対応付けと置換"
nextstep: backup/offline
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS で[増分時点](/ja/dbms/backup/incremental/)を未使用のユーザー DB に復元します。MACHBASEDB 単独でも復元先はユーザー DB です。TABLE とインスタンスは使えません。

```sql
USE MACHBASEDB;
RESTORE DATABASE SALES_TEST FROM DISK = '/backup/sales/inc1';
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES_TEST.SYS.SENSOR;
```

3 行、合計 66 です。復元先は独立して読み書きできます。アカウントと権限を照合します。

オンライン復元は SYS が実行します。ユーザー DB の DB 権限とオブジェクト権限は復元先に対応付けられます。MACHBASEDB からはオブジェクト権限が維持され、サーバー管理権限は引き継がれません。実際の利用者で確認します。

## オンライン復元の制約 {#limits}

次のいずれかに該当すれば[全体復元](/ja/dbms/backup/offline/)を準備します。

- RETENTION ポリシー付きテーブルまたは LOG の KEYWORD インデックス
- 別 DB を参照するビュー
- AUTO_INCREMENT または LOOKUP の PROPERTY(SEQUENCE=1)。削除済み行の採番再利用を防ぎます。

## 所有者変更と置換 {#replace}

所有者と付与先が必要です。必要ならパス後に `REMAP OWNER APP_USER TO TEST_USER` を繰り返します。権限の競合は拒否されます。[ステージ参照](/ja/dbms/stage/restore/)では登録 ID と世代の一致も必要です。

> **REPLACE は既存のデータと権限を削除します。** 別途バックアップを検証し接続と操作を終了後、別 DB から対象を READ ONLY にします。REPLACE は最後です。

```sql
-- ALTER DATABASE SALES_TEST READ ONLY;
-- RESTORE DATABASE SALES_TEST FROM DISK = '/backup/sales/inc1' REPLACE;
```
