---
type: docs
title: '20.1.1 SQL構文リファレンス'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/
---

{{< dbms_since >}}

SQL構文リファレンスは、MachbaseがサポートするすべてのSQL構文のBNF表記と最小限の例を提供します。

## SQL の実行単位 {#one-statement}

{{< dbms_version_status "changed" "v9.0.0" >}}

直接実行、準備文、Embedded のいずれも1回に1文ずつ送ります。2文目があると最初の文も実行せず
`ERR-02850`（`42601`）を返します。文字列やコメントのセミコロンと空の区切りは文として数えません。

[文字列リテラル](./string-literals/) · [INTERVAL](./interval/) ·
[バージョン別の変更](../../support-scope-constraints/compatibility-version/#upgrade90)

### セミコロンと一括処理

以前は最後の文だけが実行された要求も9.0では全体が拒否されます。INSERT 2文をまとめると2850で0行です。同じ接続で1文ずつ再送できます。

各行が1要求です。末尾の区切りは省略できます。引用した識別子やコメントにもセミコロンが含まれるため単純分割は避けます。

```sql
SELECT 1;; -- trailing
SELECT 'a;b' AS "x;y";
SELECT E'a\n;b' /* ; */;
```

複数の値には準備文と配列バインドを使います。異なる更新文は JDBC の addBatch() に1文ずつ登録し executeBatch() を呼びます。

## サポートするSQL構文の一覧

| 構文 | 分類 | 説明 |
|------|------|------|
| [CREATE TABLE](./ddl-syntax/#create-table) | DDL | LOG/TAG/LOOKUP/VOLATILE/TRANSACTIONテーブルの作成 |
| [DROP TABLE](./ddl-syntax/#drop-table) | DDL | テーブルの削除 |
| [ALTER TABLE](./ddl-syntax/#alter-table) | DDL | テーブルスキーマの変更（列の追加・削除・変更・名前変更） |
| [TRUNCATE TABLE](./ddl-syntax/#truncate-table) | DDL | テーブルの全データを削除 |
| [CREATE INDEX](./index-syntax/#create-index) | DDL | 条件付き作成とテーブルタイプ別のインデックス対応 |
| [DROP INDEX](./index-syntax/#drop-index) | DDL | インデックスの削除 |
| [CREATE ROLLUP](./rollup-syntax/#create-rollup) | DDL | TAGテーブルのROLLUP定義を作成 |
| [DROP ROLLUP / ALTER ROLLUP](./rollup-syntax/#drop-rollup) | DDL | ROLLUPの削除と制御 |
| [CREATE RETENTION](./retention-syntax/#create-retention) | DDL | データ保持ポリシーの作成 |
| [CREATE VIEW / DROP VIEW](./view-syntax/) | DDL | 保存ビューの作成と削除 |
| [CREATE TABLESPACE](./ddl-syntax/#create-tablespace) | DDL | テーブルスペースの作成 |
| [INSERT INTO](./dml-syntax/#insert-into) | DML | 単一行・複数行のデータ挿入 |
| [INSERT SELECT](./dml-syntax/#insert-select) | DML | クエリ結果を別のテーブルへ挿入 |
| [UPDATE](./dml-syntax/#update) | DML | TRANSACTION/LOOKUP/VOLATILEの行更新と、条件を制限したTAGデータの補正 |
| [DELETE](./dml-syntax/#delete) | DML | テーブルデータの削除 |
| [LOAD DATA INFILE](./load-data-infile-syntax/) | DML | CSVファイルから直接データを取り込み |
| [SELECT](./select-syntax/) | SELECT | データ検索（JOIN、GROUP BY、ORDER BY、LIMITを含む） |
| [SAVEPOINT / ROLLBACK TO / RELEASE](../../../rdb-table-usage/transaction/#transaction-savepoints) | トランザクション | Standardで保存点を作成、部分ロールバック、解放 |
| [WITH / CTE](./cte-syntax/) | SELECT | Standard Edition の非再帰 CTE と再帰 CTE |
| [集合演算子](./set-operator-syntax/) | SELECT | `UNION`、`UNION ALL`、`INTERSECT`、`EXCEPT` による結果集合の結合 |
| [SELECT ヒント](./select-hint-syntax/) | SELECT | `/*+ ... */` ブロックで指定するオプティマイザとサンプリングのヒント |
| [Named Bind Parameter](./named-bind-parameter-syntax/) | SQL共通 | `:name`形式の値パラメーター |
| [CAST](../functions/functions-full/#cast) | SQL式 | 値を指定したデータ型へ明示的に変換 |
| [COPY FROM FILE](./copy-syntax/#copy-from) | DML | ファイルをテーブルにロード |
| [VALIDATE](./validate/) | DML | ロード前のデータ検証 |
| [COPY TO FILE](./copy-syntax/) | DFE | COPYでクエリ結果を出力 |
| [SAVE DATA INTO](./save-data-into-syntax/) | SELECT | クエリ結果をCSVファイルに保存 |
| [BACKUP](./backup-restore-mount-syntax/#backup) | 運用 | データベースまたはテーブルのバックアップ |
| [RESTORE](./backup-restore-mount-syntax/#restore) | 運用 | 論理データベースのリストアと、`machadmin -r`によるオフライン復旧 |
| [MOUNT / UMOUNT DATABASE](./backup-restore-mount-syntax/#mount-database) | 運用 | バックアップデータベースのマウント・アンマウント |
| [CREATE USER / DROP USER / ALTER USER](./user-auth-syntax/#create-drop-alter-user) | ユーザー | ユーザーの作成・削除・パスワード変更 |
| [GRANT / REVOKE](./user-auth-syntax/#grant-revoke) | ユーザー | 権限の付与と取り消し |
| [AUTH KEY管理](./user-auth-syntax/#auth-key) | ユーザー | 公開鍵ベースの認証キーの登録・管理 |
| [ALTER SYSTEM](./system-session-alter-syntax/#alter-system) | システム | セッション制御、PVO Cacheのflush、ライセンス導入など |
| [ALTER SESSION](./system-session-alter-syntax/#alter-session) | セッション | セッション別のパラメーター設定 |
| [時系列JOIN](./time-series-join-syntax/) | 分析 | ASOF、LT、NEAREST、INTERPOLATE、WINDOW、HORIZON、SPLICE |
| [LATEST ON](./latest-on-syntax/) | 分析 | グループごとの最新の観測 |
| [SAMPLE BY / FILL](./sample-fill-syntax/) | 分析 | 時間バケットの集計と欠測の処理 |
| [SUBSAMPLE](./subsample-syntax/) | 分析 | 元の観測の選択 |
| [SOURCE / PROVENANCE](./source-provenance-syntax/) | 分析 | 元のID、clock、結果の根拠 |
| [PIVOT](./pivot-syntax/) | 分析 | 行を列へ変換するピボットクエリ |
| [ROWSフレーム](./window-function-over-syntax/#rows-bnf) | 分析 | 移動と累積の集計、フレーム境界の完全なBNF |
| [WINDOW FUNCTION (OVER)](./window-function-over-syntax/) | 分析 | ウィンドウ関数とOVER句 |
| [SERIES BY](./series-syntax/) | 分析 | 連続して条件を満たすレコードのグループ化 |
| [SEARCH / ESEARCH / REGEXP](./search-esearch-regexp-syntax/) | 検索 | キーワードインデックスによるテキスト検索 |
| [ROLLUP REBUILD](./rollup-rebuild-syntax/) | 運用 | ROLLUP結果の再計算 |
| [DATABASE](./database-syntax/) | DDL/セッション | 論理データベースの作成・選択・削除と状態確認 |
| [AUTO_INCREMENT](./auto-increment-syntax/) | DDL | 64ビットPRIMARY KEYの自動値生成 |
| [EXEC procedure / SHOW ROLLUPGAP](./execute-procedure-syntax/) | 制御 | テーブルのflush・refreshとROLLUPの制御・状態確認 |

## BNF表記規則

このリファレンスで使用するBNF（Backus-Naur Form）表記は、次の規則に従います。

| 表記 | 意味 |
|------|------|
| `'keyword'` | SQL予約語（大文字・小文字は区別しない） |
| `name` | ユーザー定義名 |
| `( A \| B )` | AまたはBのどちらか |
| `[ ... ]` | 任意の要素（省略可能） |
| `( ... )*` | 0回以上の繰り返し |
| `( ... )+` | 1回以上の繰り返し |
| `( ... )?` | 0回または1回 |

## AIベクトル検索

{{< dbms_since "v9.0.0" >}}

- [VECTOR型](/dbms/reference/sql/types/vector/)
- [ベクトル、テキスト、Hybrid検索](/dbms/reference/sql/syntax/search-syntax/)
- [再帰CTE](/dbms/reference/sql/syntax/cte-syntax/#recursive-cte)

## DFQによるファイルの直接照会

{{< dbms_since "v9.0.0" >}}

- [READとSQL入力、READ_INFER](./read-syntax/)
- [フォーマットごとのオプションと実行例](/dbms/dfq/formats/)

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

[COPY TO FILE](/ja/dbms/reference/sql/syntax/copy-syntax/) · [DFE](/ja/dbms/dfe/)

## STREAM SQL

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 Standard Editionでは`STREAM_CREATE`でINSERT … SELECT処理を登録し、`STREAM_START`、`STREAM_STOP`、`STREAM_EXECUTE`、`STREAM_DROP`で管理しました。アプリケーションへ移行する前にクエリと実行周期を記録します。

[8.5 STREAM SQL](../../../../dbms-8.5/advanced-features/create-delete/) · [8.5からの移行](../../../reference/support-scope-constraints/compatibility-version/#removed-features-870)
