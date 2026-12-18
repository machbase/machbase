---
type: dbms-v2
title: "TRANSACTION テーブルの機能対応表"
weight: 30
toc: true
original: /ja/dbms/reference/support-scope-constraints/rdb/
description: "一連の変更をまとめて確定する前に、使用するクライアントでのトランザクションの開始・終了条件を確認します。"
---

{{< dbms_since "v8.7.0" >}}

作業指示の完了と部品在庫の減少を一括で処理するには、両方の対象が **Standard Edition の TRANSACTION テーブル** である必要があります。同じ接続で `BEGIN` したあとに 2 つの処理を行い、両方の結果を確認してから `COMMIT` または `ROLLBACK` を実行します。SQL と対応する JDBC・ODBC ドライバーを使えます。

| 作業 | 表で確認する項目 | 適用した結果 |
|---|---|---|
| 在庫と作業指示の変更をまとめて取り消す | 明示的トランザクション | 同じトランザクションに含まれる 2 テーブルの変更を取り消す |
| 作業指示の修正だけを再試行する | [セーブポイント](/ja/dbms-v2/tables/transaction/transaction/#transaction-savepoints) | 9.0 でセーブポイントより後の変更だけを取り消す |
| 全行を削除したあとで取り消しも可能にする | DELETE と TRUNCATE の違い | 9.0 では明示的トランザクション内で DELETE を使う |
| 作業番号を自動生成する | [AUTO_INCREMENT](/ja/dbms-v2/sql/syntax/auto-increment-syntax/) | 単一の LONG または INT64 主キーを省略して新しい番号を生成 |

8.5 ではテーブルの種類を省略した `CREATE TABLE` は LOG を作成しました。8.7 以降は `CREATE TABLE`、`CREATE TRANSACTION TABLE`、`CREATE TXN TABLE` のいずれも TRANSACTION を作成します。Cluster ではこの 3 形式はすべて拒否されます。LOG が必要な場合は `CREATE LOG TABLE` を明示してください。

## SQL 機能のサポート可否 {#sql-feature-support}

| 機能 | サポート | 備考 |
|------|:---------:|------|
| **基本 DML** | | |
| SELECT | O | |
| INSERT | O | |
| UPDATE | O | |
| DELETE | O | |
| INSERT ... ON DUPLICATE KEY UPDATE | O | PRIMARY KEY または UNIQUE INDEX の競合時に既存行を更新 |
| **トランザクション** | | |
| Transaction (COMMIT/ROLLBACK) | O | 同じ接続で `BEGIN`、`COMMIT`、`ROLLBACK` |
| TRANSACTION TRUNCATE の ROLLBACK | 8.7 O / 9.0 X | {{< dbms_version_status "changed" "v9.0.0" >}} 8.7 — 明示的トランザクション内の全行削除として処理 · [9.0](/ja/dbms-v2/tables/transaction/transaction/#ddl90) |
| SQL セーブポイント | O | {{< dbms_since "v9.0.0" >}} 明示的な BEGIN 内の SAVEPOINT、ROLLBACK TO、RELEASE |
| **クエリ機能** | | |
| Prepared Statement | O | |
| パラメーターバインド | O | |
| JOIN | O | 他のテーブルタイプとの結合が可能 |
| Subquery | O | |
| VIEW | O | |
| **オブジェクト** | | |
| SEQUENCE | X | 独立した `CREATE SEQUENCE` 構文は非対応。LOOKUP の SEQUENCE 列プロパティとは別 |
| PRIMARY KEY / UNIQUE INDEX | O | 単一・複合キーに対応。主キーは最大 16 列 |
| セカンダリ INDEX | O | 単一・複合列の BTREE インデックス |
| JSON path INDEX | O | `json_column->'$.path'` |
| AUTO_INCREMENT | O | `LONG`/`INT64` 列単位の PRIMARY KEY |
| ALTER ADD/DROP COLUMN | O | 列定義に括弧を使用 |
| ALTER RENAME COLUMN / RENAME TO | O | 列名・テーブル名の変更 |
| ALTER MODIFY COLUMN | X | 非対応 |
| Trigger | X | 非対応 |
| Stored Procedure | X | 非対応 |
| Foreign Key | X | 非対応 |

`NEXTVAL` で番号を発行する [SEQUENCE 列](/ja/dbms-v2/tables/lookup/sequence-column/)は、LOOKUP テーブルで `PROPERTY(SEQUENCE=...)` を使って宣言します。TRANSACTION の [AUTO_INCREMENT](/ja/dbms-v2/sql/syntax/auto-increment-syntax/) とは宣言場所と入力方法が異なります。

既存キーがあるときに値を更新するには [INSERT ON DUPLICATE KEY UPDATE](/ja/dbms-v2/tables/transaction/insert-on-duplicate-key-update/) を確認してください。`INSERT` への対応と SDK の Append の可否は[言語別の Append 対応表](/ja/dbms-v2/connect/sdk-support-scope/#append-table-type-matrix)で個別に確認します。

## トランザクションと同時アクセスの境界 {#transaction-and-concurrent-access-boundaries}

{{< dbms_since "v9.0.0" >}}

たとえば作業指示を変更し、列を追加したあとで `ROLLBACK` を呼び出したとします。列を追加する際に先行の変更が先にコミットされると、作業指示の変更は残ります。DDL がエラーになっても、以前の変更がすでに確定している場合があります。[段階別の状態比較](/ja/dbms-v2/architecture/visibility/)と[失敗した時点ごとの確認](/ja/dbms-v2/tables/transaction/transaction/#ddl-outcome)を参照してください。

明示的な `BEGIN` では TRANSACTION データへの最初のアクセス時に `REPEATABLE READ` の読み取り時点を決めます。同一トランザクション内の TRANSACTION テーブルはこの時点を共有し、自分の変更も参照できます。セーブポイントまでロールバックしても読み取り時点は変わりません。

複数の TRANSACTION テーブルの変更は、同じ接続で 1 つのトランザクションとしてコミットまたはロールバックします。コミットの応答を受け取れなかった場合は、新しい接続で業務キーから結果を確認してから再試行してください。

LOG、TAG、LOOKUP、VOLATILE との混在照会は可能です。これらのテーブルへの書き込みは TRANSACTION のトランザクションに含められません。

[セーブポイントとトランザクション](/ja/dbms-v2/tables/transaction/transaction/#transaction-savepoints) · [ロックと再試行](/ja/dbms-v2/tables/transaction/locking-conflict-timeout/)

## 関連文書 {#related-documentation}

- [TRANSACTION テーブルの活用](/ja/dbms-v2/tables/transaction/)
- [TRANSACTION の DDL と DML](/ja/dbms-v2/sql/syntax/)
- [SDK 機能のサポート範囲](/ja/dbms-v2/connect/sdk-support-scope/)
