---
type: dbms
title: "時点の削除と領域回収"
weight: 170
toc: true
description: "共有オブジェクトを保持して不要な時点を削除"
nextstep: backup/policy
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-lab "reclaim" "共有オブジェクトと回収の実習" >}}

実習の仮想オブジェクトは同サイズです。参照が 1 つでもあれば全体を保持するため、論理サイズと回収量は異なります。

## 削除前後の比較 {#drop}

> **full 削除後はその時点に復元できません。** 全実習と別コピーの検証後にのみコメントを外します。先にマウントを解除し関連操作の終了を確認します。

[10-cleanup.sql](/assets/dbms/backup/10-cleanup.sql)

```sql
VERIFY BACKUP '/backup/sales/inc1';
-- DROP BACKUP '/backup/sales/full';
SHOW BACKUP '/backup/sales';
VERIFY BACKUP '/backup/sales/inc1';
-- RECLAIM BACKUP '/backup/sales';
```

DROP は 1 時点を指定します。inc1 が使うデータは残り、すぐにパスを再利用できないことがあります。同じグループの後続増分には最初の完全の名前を再利用できません。

## RECLAIM {#reclaim}

削除時は自動整理します。中断・保留時は SYS が**親**で回収します。参照、削除記録、チェックサムの確認で S3 読み取りが発生します。管理情報に問題があれば先に復旧します。
