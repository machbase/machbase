---
type: dbms
title: SQL 構文を探す
weight: 10
toc: true
description: SQL リクエストの実行単位と構文を確認し、データ型やテーブルごとの制約と照合します。
aliases:
  - /dbms/reference/sql/syntax/
  - /dbms-9.0/reference/sql/syntax/
---

{{< dbms_since >}}

**SQL 構文**は、文で使えるキーワードと引数、その順序を定めます。構文図は分岐で経路を選び、省略できる部分は必要なときだけ記述します。構文が正しくてもテーブルの種類や実行者の権限で制限されることがあります。

## どの文を使うか {#which-statement-do-you-need}

| 操作 | よく使う構文 |
|---|---|
| オブジェクトの作成・変更 | [CREATE TABLE](/ja/dbms/sql/syntax/ddl-syntax/#rail-create-table) · [INDEX](/ja/dbms/sql/syntax/index-syntax/) · [VIEW](/ja/dbms/sql/syntax/view-syntax/) |
| ファイルの場所を共有 | [STAGE](/ja/dbms/sql/syntax/stage-syntax/)・[READ](/ja/dbms/sql/syntax/read-syntax/)・[COPY](/ja/dbms/sql/syntax/copy-syntax/) |
| 行の挿入・更新・削除 | [DML](/ja/dbms/sql/syntax/dml-syntax/) · [VALIDATE](/ja/dbms/sql/syntax/validate/) · [COPY](/ja/dbms/sql/syntax/copy-syntax/) |
| 検索と集計 | [SELECT](/ja/dbms/sql/syntax/select-syntax/) · [WITH](/ja/dbms/sql/syntax/cte-syntax/) · [OVER](/ja/dbms/sql/syntax/window-function-over-syntax/) |
| 時系列処理 | [JOIN](/ja/dbms/sql/syntax/time-series-join-syntax/) · [SAMPLE BY](/ja/dbms/sql/syntax/sample-fill-syntax/) · [LATEST ON](/ja/dbms/sql/syntax/latest-on-syntax/) |
| データベース管理 | [バックアップと復元](/ja/dbms/sql/syntax/backup-restore-mount-syntax/)・[セッションとシステムの設定](/ja/dbms/sql/syntax/system-session-alter-syntax/) |

[構文図を探す](/ja/dbms/sql/grammar/)・[データ型](/ja/dbms/sql/types/)・[関数リファレンス](/ja/dbms/sql/functions/)

## SQL の実行単位 {#one-statement}

{{< dbms_version_status "changed" "v9.0.0" >}}

直接実行とプリペアドステートメントのどちらでも 1 回の要求に 1 文ずつ送信します。2 文目がある場合は最初の文も実行せず、`ERR-02850`（`42601`）を返します。文字列やコメント内のセミコロン、空の区切りは文として数えません。

[文字列リテラル](/ja/dbms/sql/syntax/string-literals/) · [INTERVAL](/ja/dbms/sql/syntax/interval/) ·
[バージョン別の変更](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

### セミコロンと一括処理 {#semicolons-and-batches}

8.x で最後の文だけが実行された要求も、9.0 では要求全体が拒否されます。2 つの INSERT を一度に送るとエラー 2850 になり、保存される行はありません。同じ接続から 1 文ずつ再送できます。

以下はそれぞれ 1 つの要求です。末尾の区切りは省略できます。引用符で囲んだ識別子やコメントにもセミコロンが入ることがあるため、セミコロンだけで単純に分割しないでください。

```sql
SELECT 1;; -- trailing
SELECT 'a;b' AS "x;y";
SELECT E'a\n;b' /* ; */;
```

複数の値にはプリペアドステートメントと配列バインドを使います。異なる変更文は JDBC の addBatch() で 1 文ずつ登録し、executeBatch() を呼び出します。

## サポートする SQL 構文の一覧 {#supported-sql-statements}

| 構文 | 分類 | 説明 |
|------|------|------|
| [CREATE TABLE](/ja/dbms/sql/syntax/ddl-syntax/#create-table) | DDL | LOG/TAG/LOOKUP/VOLATILE/TRANSACTION テーブルの作成 |
| [STAGE](/ja/dbms/sql/syntax/stage-syntax/) | DDL・権限 | 場所の共有とファイル・ディレクトリ操作 |
| [DROP TABLE](/ja/dbms/sql/syntax/ddl-syntax/#drop-table) | DDL | テーブルの削除 |
| [ALTER TABLE](/ja/dbms/sql/syntax/ddl-syntax/#alter-table) | DDL | テーブルスキーマの変更（列の追加・削除・変更・名前変更） |
| [TRUNCATE TABLE](/ja/dbms/sql/syntax/ddl-syntax/#truncate-table) | DDL | テーブルの全データを削除 |
| [CREATE INDEX](/ja/dbms/sql/syntax/index-syntax/#create-index) | DDL | 条件付き作成とテーブルタイプ別のインデックス対応 |
| [DROP INDEX](/ja/dbms/sql/syntax/index-syntax/#drop-index) | DDL | インデックスの削除 |
| [CREATE ROLLUP](/ja/dbms/sql/syntax/rollup-syntax/#create-rollup) | DDL | TAG テーブルの ROLLUP 定義を作成 |
| [DROP ROLLUP / ALTER ROLLUP](/ja/dbms/sql/syntax/rollup-syntax/#drop-rollup) | DDL | ROLLUP の削除と制御 |
| [CREATE RETENTION](/ja/dbms/sql/syntax/retention-syntax/#create-retention) | DDL | データ保持ポリシーの作成 |
| [CREATE VIEW / DROP VIEW](/ja/dbms/sql/syntax/view-syntax/) | DDL | 保存ビューの作成と削除 |
| [CREATE TABLESPACE](/ja/dbms/sql/syntax/ddl-syntax/#create-tablespace) | DDL | テーブルスペースの作成 |
| [INSERT INTO](/ja/dbms/sql/syntax/dml-syntax/#insert-into) | DML | 単一行・複数行のデータ挿入 |
| [INSERT SELECT](/ja/dbms/sql/syntax/dml-syntax/#insert-select) | DML | クエリ結果を別のテーブルへ挿入 |
| [UPDATE](/ja/dbms/sql/syntax/dml-syntax/#update) | DML | TRANSACTION/LOOKUP/VOLATILE の行更新と、条件を制限した TAG データの補正 |
| [DELETE](/ja/dbms/sql/syntax/dml-syntax/#delete) | DML | テーブルデータの削除 |
| [LOAD DATA INFILE](/ja/dbms/sql/syntax/load-data-infile-syntax/) | DML | CSV ファイルから直接データを取り込み |
| [SELECT](/ja/dbms/sql/syntax/select-syntax/) | SELECT | データ検索（JOIN、GROUP BY、ORDER BY、LIMIT を含む） |
| [SAVEPOINT / ROLLBACK TO / RELEASE](/ja/dbms/tables/transaction/transaction/#transaction-savepoints) | トランザクション | Standard で保存点を作成、部分ロールバック、解放 |
| [WITH / CTE](/ja/dbms/sql/syntax/cte-syntax/) | SELECT | Standard Edition の非再帰 CTE と再帰 CTE |
| [集合演算子](/ja/dbms/sql/syntax/set-operator-syntax/) | SELECT | `UNION`、`UNION ALL`、`INTERSECT`、`EXCEPT` による結果集合の結合 |
| [SELECT ヒント](/ja/dbms/sql/syntax/select-hint-syntax/) | SELECT | `/*+ ... */` ブロックで指定するオプティマイザーとサンプリングのヒント |
| [Named Bind Parameter](/ja/dbms/sql/syntax/named-bind-parameter-syntax/) | SQL 共通 | `:name` 形式の値パラメーター |
| [CAST](/ja/dbms/sql/functions/functions-full/#cast) | SQL 式 | 値を指定したデータ型へ明示的に変換 |
| [COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from) | DML | ファイルをテーブルにロード |
| [VALIDATE](/ja/dbms/sql/syntax/validate/) | DML | ロード前のデータ検証 |
| [COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/) | DFE | COPY でクエリ結果を出力 |
| [SAVE DATA INTO](/ja/dbms/sql/syntax/save-data-into-syntax/) | SELECT | クエリ結果を CSV ファイルに保存 |
| [BACKUP](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#backup) | 運用 | データベースまたはテーブルのバックアップ |
| [RESTORE](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#restore) | 運用 | 論理データベースのリストアと、`machadmin -r` によるオフライン復旧 |
| [MOUNT / UMOUNT DATABASE](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database) | 運用 | バックアップデータベースのマウント・アンマウント |
| [CREATE USER / DROP USER / ALTER USER](/ja/dbms/sql/syntax/user-auth-syntax/#create-drop-alter-user) | ユーザー | ユーザーの作成・削除・パスワード変更 |
| [GRANT / REVOKE](/ja/dbms/sql/syntax/user-auth-syntax/#grant-revoke) | ユーザー | 権限の付与と取り消し |
| [AUTH KEY 管理](/ja/dbms/sql/syntax/user-auth-syntax/#auth-key) | ユーザー | 公開鍵ベースの認証キーの登録・管理 |
| [ALTER SYSTEM](/ja/dbms/sql/syntax/system-session-alter-syntax/#alter-system) | システム | セッション制御、PVO Cache の flush、ライセンス導入など |
| [ALTER SESSION](/ja/dbms/sql/syntax/system-session-alter-syntax/#alter-session) | セッション | セッション別のパラメーター設定 |
| [時系列 JOIN](/ja/dbms/sql/syntax/time-series-join-syntax/) | 分析 | ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, SPLICE |
| [LATEST ON](/ja/dbms/sql/syntax/latest-on-syntax/) | 分析 | グループごとの最新の観測 |
| [SAMPLE BY / FILL](/ja/dbms/sql/syntax/sample-fill-syntax/) | 分析 | 時間バケットの集計と欠測の処理 |
| [SUBSAMPLE](/ja/dbms/sql/syntax/subsample-syntax/) | 分析 | 元の観測の選択 |
| [SOURCE / PROVENANCE](/ja/dbms/sql/syntax/source-provenance-syntax/) | 分析 | 元の ID、clock、結果の根拠 |
| [PIVOT](/ja/dbms/sql/syntax/pivot-syntax/) | 分析 | 行を列へ変換するピボットクエリ |
| [ROWS フレーム](/ja/dbms/sql/syntax/window-function-over-syntax/#rows-bnf) | 分析 | 移動と累積の集計、フレーム境界の完全な BNF |
| [WINDOW FUNCTION (OVER)](/ja/dbms/sql/syntax/window-function-over-syntax/) | 分析 | ウィンドウ関数と OVER 句 |
| [SERIES BY](/ja/dbms/sql/syntax/series-syntax/) | 分析 | 連続して条件を満たすレコードのグループ化 |
| [SEARCH / ESEARCH / REGEXP](/ja/dbms/sql/syntax/search-esearch-regexp-syntax/) | 検索 | キーワードインデックスによるテキスト検索 |
| [ROLLUP REBUILD](/ja/dbms/sql/syntax/rollup-rebuild-syntax/) | 運用 | ROLLUP 結果の再計算 |
| [DATABASE](/ja/dbms/sql/syntax/database-syntax/) | DDL/セッション | 論理データベースの作成・選択・削除と状態確認 |
| [AUTO_INCREMENT](/ja/dbms/sql/syntax/auto-increment-syntax/) | DDL | 64 ビット PRIMARY KEY の自動値生成 |
| [EXEC プロシージャ / SHOW ROLLUPGAP](/ja/dbms/sql/syntax/execute-procedure-syntax/) | 制御 | テーブルのフラッシュ・再読み込み と ROLLUP の制御・状態確認 |

## BNF 表記規則 {#bnf-conventions}

このリファレンスで使用する BNF（Backus-Naur Form）表記は、次の規則に従います。

| 表記 | 意味 |
|------|------|
| `'keyword'` | SQL 予約語（大文字・小文字は区別しない） |
| `name` | ユーザー定義名 |
| `( A \| B )` | A または B のどちらか |
| `[ ... ]` | 任意の要素（省略可能） |
| `( ... )*` | 0 回以上の繰り返し |
| `( ... )+` | 1 回以上の繰り返し |
| `( ... )?` | 0 回または 1 回 |


## AI ベクトル検索 {#ai-vector-search}

{{< dbms_since "v9.0.0" >}}

- [VECTOR 型](/ja/dbms/sql/types/vector/)
- [ベクトル、テキスト、Hybrid 検索](/ja/dbms/sql/syntax/search-syntax/)
- [再帰 CTE](/ja/dbms/sql/syntax/cte-syntax/#recursive-cte)

## STAGE でファイルを共有・管理する {#stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[STAGE の構文と構文図](/ja/dbms/sql/syntax/stage-syntax/)・[共有ファイルを開く](/ja/dbms/stage/#shared)・[一覧と複数ファイル](/ja/dbms/stage/listing/) · [ALTER STAGE … FILE / DIRECTORY](/ja/dbms/sql/syntax/stage-syntax/#file-actions)

## DFQ によるファイルの直接照会 {#direct-file-query-with-dfq}

{{< dbms_since "v9.0.0" >}}

- [READ と SQL 入力、READ_INFER](/ja/dbms/sql/syntax/read-syntax/)
- [フォーマットごとのオプションと実行例](/ja/dbms/files/read/formats/)

## DFE · COPY {#dfe--copy}

{{< dbms_since "v9.0.0" >}}

[COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/) · [DFE](/ja/dbms/files/export/)

## STREAM SQL {#stream-sql}

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 Standard Edition では `STREAM_CREATE` で INSERT … SELECT の処理を登録し、`STREAM_START`、`STREAM_STOP`、`STREAM_EXECUTE`、`STREAM_DROP` で制御していました。アプリへ移行する前にクエリと実行間隔を記録してください。

[STREAM SQL](/ja/dbms-8.5/advanced-features/create-delete/)・[8.5 からの移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## 9.0 Standard · BACKUP {#unified-backup}

[BACKUP TABLE](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup-table) · [SHOW BACKUP](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#show-backup) · [VERIFY / DROP / RECLAIM](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#manage-backup) · [MOUNT TABLE](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#mount-table) · [BACKUP POLICY](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#policy)

[最初の実習](/ja/dbms/backup/first/) · [対象の選択](/ja/dbms/backup/scope/) · [自動実行](/ja/dbms/backup/policy/)
