---
type: dbms
title: "一覧と詳細 · SHOW BACKUP"
weight: 100
toc: true
description: "履歴、一覧、詳細の区別"
nextstep: backup/verify
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS で接続します。パス省略時はサーバー履歴、指定時は保存先を直接読み、別サーバーからのコピーも確認できます。

```sql
SHOW BACKUP;
SHOW BACKUP '/backup/sales';
SHOW BACKUP '/backup/sales/inc1';
SHOW BACKUP POLICIES;
```

| 指定 | 結果 |
|---|---|
| sales | 直下の公開済み時点。未完了・削除済みは除外 |
| sales/inc1 | backup.manifest があれば詳細、破損時はエラー |
| POLICIES | ポリシーと実行状態 |

## 詳細の読み方 {#detail}

- `BACKUP_SCOPE` (INSTANCE / DATABASE / TABLE), `BACKUP_TYPE` (FULL / INCREMENTAL / RANGE), `DATABASE_NAME`, `OWNER_NAME`, `TABLE_NAME`
- `CREATED_TIME`, `FROM_TIME`, `TO_TIME` · 作成日時と期間境界
- `BACKUP_UUID` と `SOURCE_UUID` は時点と原本の ID。`BASE_BACKUP` と `FIRST_BACKUP` は直接の基準と最初の完全時点です。
- `LOGICAL_SIZE`、`WRITTEN_SIZE`、`REUSED_SIZE` · 論理・新規書き込み・再利用バイト
- [MANAGEMENT_STATE · COPY_PATH](/ja/dbms/backup/transfer/)

親から時点に変わると列が異なるため再準備します。一覧表示だけでは整合性は保証されません。
