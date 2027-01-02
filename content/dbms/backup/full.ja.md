---
type: dbms
title: "完全バックアップと同時操作"
weight: 60
toc: true
description: "コミット時点と操作の競合"
nextstep: backup/incremental
---

{{< dbms_since "v9.0.0" >}} Standard Edition

AFTER と FROM … TO を両方省略すると選択範囲の全体を新規パスへ保存します。例は SALES のみです。すべての稼働 DB には[インスタンスバックアップ](/ja/dbms/backup/offline/)を使います。

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/baseline';
VERIFY BACKUP '/backup/sales/baseline';
```

| 同時操作 | 動作 |
|---|---|
| 入力、照会、LOOKUP 更新 | 継続できます。 |
| COMMIT / ROLLBACK | スナップショット時点のコミット済み行だけを含みます。後の確定分は次回確認します。 |
| DDL | 無関係なテーブルは操作可能です。元の DROP や TAG・KV 削除が競合したら完了後に再試行します。 |

同じ DB やパスで重複実行する前に[実行中の処理](/ja/dbms/backup/monitor/)を確認します。実習の件数と合計は書き込みを止めて記録します。
