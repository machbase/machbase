---
type: docs
title: '20.6.3 TRANSACTION機能サポート表'
weight: 30
toc: true
aliases:
  - /dbms-9.0/reference/support-scope-constraints/rdb/
---

{{< dbms_since "v8.7.0" >}}

MachbaseのTRANSACTIONテーブルは、トランザクションが必要な一般的なリレーショナルデータを保存します。
Machbase SQLとJDBC/ODBCなどの対応ドライバーでアクセスします。

> **注意**: TRANSACTIONテーブルは**Standard Editionでのみサポート**します。Cluster Editionでは作成・使用できません。

修飾のない`CREATE TABLE`、`CREATE TRANSACTION TABLE`、`CREATE TXN TABLE`はすべてTRANSACTION
テーブルを作成します。このためCluster Editionでは3つの構文がすべて拒否されます。
Cluster EditionでLOGテーブルを作成する場合は`CREATE LOG TABLE`を使用します。

## SQL機能のサポート可否

| 機能 | サポート | 備考 |
|------|:---------:|------|
| **基本DML** | | |
| SELECT | O | |
| INSERT | O | |
| UPDATE | O | |
| DELETE | O | |
| INSERT ... ON DUPLICATE KEY UPDATE | O | PRIMARY KEY・UNIQUE INDEXの競合時に既存行を更新 |
| **トランザクション** | | |
| Transaction (COMMIT/ROLLBACK) | O | 単独の`BEGIN`、`COMMIT`、`ROLLBACK` |
| TRANSACTION TRUNCATEのROLLBACK | 8.7 O / 9.0 X | {{< dbms_version_status "changed" "v9.0.0" >}} 8.7 —  明示的トランザクション内の全行削除として処理 · [9.0](../../../rdb-table-usage/transaction/#ddl90) |
| SQL保存点 | O | 明示的なBEGIN内のSAVEPOINT、ROLLBACK TO、RELEASE |
| **クエリ機能** | | |
| Prepared Statement | O | |
| パラメーターバインド | O | |
| JOIN | O | 他のテーブルタイプとの結合が可能 |
| Subquery | O | |
| VIEW | O | |
| **オブジェクト** | | |
| SEQUENCE | O | `CREATE SEQUENCE` |
| PRIMARY KEY / UNIQUE INDEX | O | 単一・複合キーに対応。主キーは最大16列 |
| セカンダリINDEX | O | 単一・複合列のBTREEインデックス |
| JSON path INDEX | O | `json_column->'$.path'` |
| AUTO_INCREMENT | O | `LONG`/`INT64`列単位のPRIMARY KEY |
| ALTER ADD/DROP COLUMN | O | 列定義に括弧を使用 |
| ALTER RENAME COLUMN / RENAME TO | O | 列名・テーブル名の変更 |
| ALTER MODIFY COLUMN | X | 非対応 |
| Trigger | X | 非対応 |
| Stored Procedure | X | 非対応 |
| Foreign Key | X | 非対応 |

`AUTO_INCREMENT`の使用方法は[AUTO_INCREMENT](/dbms/reference/sql/syntax/auto-increment-syntax/)を、
upsertは[INSERT ON DUPLICATE KEY UPDATE](/dbms/rdb-table-usage/insert-on-duplicate-key-update/)を参照してください。
Appendはクライアント別に経路が異なるため、[SDK Append matrix](/dbms/development-tools-integration/sdk-support-scope/#append-table-type-matrix)を
正式な参照先とします。

## トランザクションと同時アクセスの境界

明示的な `BEGIN` では、最初のデータアクセスで `REPEATABLE READ` のスナップショットが確定します。同じトランザクション内のTRANSACTIONテーブルは読み取り時点を共有し、自身の変更も参照できます。部分ロールバック後も読み取り時点は変わりません。

同じ接続で複数のTRANSACTIONテーブルを変更すると、1つのトランザクションとしてコミットまたはロールバックします。コミット応答を受け取れなかった場合は、新しい接続で業務キーから結果を確認してから再試行してください。

LOG、TAG、LOOKUP、VOLATILEとの混在照会は可能です。これらのテーブルへの書き込みはTRANSACTIONのトランザクションに含められません。

[保存点とトランザクション](../../../rdb-table-usage/transaction/#transaction-savepoints) · [ロックと再試行](../../../rdb-table-usage/locking-conflict-timeout/)

## 関連ドキュメント

- [TRANSACTIONテーブルの利用](../../../rdb-table-usage/)
- [TRANSACTIONのDDLとDML](../../sql/syntax/)
- [SDK機能のサポート範囲](../../../development-tools-integration/sdk-support-scope/)
