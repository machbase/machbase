---
type: dbms-v2
toc: true
title: SQL 構文図の読み方
weight: 5
description: 矢印に沿って句を選び、実行例と照合してください。図には代表的な経路を示しています。オプションの組み合わせに関する制約は本文で確認します。
---

## 1 つの文をたどる {#follow-one-statement-through-the-diagram}

例えばファイルの取り込み前に保存できるかだけを調べるときは、最初に `VALIDATE` を通ります。実際に取り込むときはその語を飛ばし、`COPY` から始めます。

{{< sql_syntax name="copy-from-file" >}}

1. 開始点から右に進みます。端から次の段に続く線は同じ文の続きです。
2. 緑色の角丸の枠には SQL にそのまま書く語句や記号が入ります。角のある枠にはテーブル名、値、他の句などを指定します。青い枠は関連ページへのリンクです。
3. 分岐では経路を 1 つ選びます。枠を 1 つも通らない迂回路があれば、その部分は省略できます。
4. 戻り線は、カンマで区切って同じ種類の項目をさらに追加できることを示します。
5. **構文をテキストで表示**を選ぶと、元の順序を文字で確認できます。角括弧は省略可能な部分、波括弧は繰り返し、縦線は選択肢を表します。引用符で囲まれた構文記号は実際のトークンです。SQL 文字列には一重引用符を使います。

例えば `BY NAME` を選択したら、明示的な対象列リストは省略します。[列順と名前による対応付け](/ja/dbms-v2/sql/syntax/validate/#mapping)では、同じファイルを異なる方法で検証できます。

## 構文別に探す {#browse-by-statement}

### 検索 {#queries}

[SELECT](/ja/dbms-v2/sql/syntax/select-syntax/#rail-select)・[CASE](/ja/dbms-v2/sql/syntax/select-syntax/#rail-case)・[EXPLAIN](/ja/dbms-v2/operations/tuning/performance-query-tuning/#rail-explain)・[LIMIT](/ja/dbms-v2/sql/syntax/select-syntax/#rail-limit)・[OFFSET / FETCH](/ja/dbms-v2/sql/syntax/select-syntax/#rail-offset)・[WITH / WITH RECURSIVE](/ja/dbms-v2/sql/syntax/cte-syntax/#rail-with)・[CTE 定義](/ja/dbms-v2/sql/syntax/cte-syntax/#rail-cte)・[UNION ALL](/ja/dbms-v2/sql/syntax/set-operator-syntax/#rail-union-all)・[PIVOT](/ja/dbms-v2/sql/syntax/pivot-syntax/#rail-pivot)・[SERIES BY](/ja/dbms-v2/sql/syntax/series-syntax/#rail-series)

### テーブルとインデックス {#tables-and-indexes}

[CREATE TABLE](/ja/dbms-v2/sql/syntax/ddl-syntax/#rail-create-table) · [ALTER TABLE · ADD COLUMN](/ja/dbms-v2/sql/syntax/ddl-syntax/#rail-alter-add) · [ALTER TABLE · DROP COLUMN](/ja/dbms-v2/sql/syntax/ddl-syntax/#rail-alter-drop) · [ALTER TABLE · RENAME](/ja/dbms-v2/sql/syntax/ddl-syntax/#rail-rename) · [DROP TABLE](/ja/dbms-v2/sql/syntax/ddl-syntax/#rail-drop-table) · [TRUNCATE TABLE](/ja/dbms-v2/sql/syntax/ddl-syntax/#rail-truncate) · [CREATE VIEW](/ja/dbms-v2/sql/syntax/view-syntax/#rail-view) · [CREATE INDEX](/ja/dbms-v2/sql/syntax/index-syntax/#rail-create-index) · [DROP INDEX](/ja/dbms-v2/sql/syntax/index-syntax/#rail-drop-index)

### 入力と変更 {#inserts-and-changes}

[INSERT INTO … VALUES](/ja/dbms-v2/sql/syntax/dml-syntax/#rail-insert) · [INSERT SELECT](/ja/dbms-v2/sql/syntax/dml-syntax/#rail-insert-select) · [UPDATE](/ja/dbms-v2/sql/syntax/dml-syntax/#rail-update) · [DELETE](/ja/dbms-v2/sql/syntax/dml-syntax/#rail-delete) · [READ](/ja/dbms-v2/sql/syntax/read-syntax/#rail-read) · [LOAD DATA INFILE](/ja/dbms-v2/sql/syntax/load-data-infile-syntax/#rail-load) · [COPY FROM FILE](/ja/dbms-v2/sql/syntax/copy-syntax/#rail-copy-from-file) · [COPY TO FILE](/ja/dbms-v2/sql/syntax/copy-syntax/#rail-copy-to-file) · [VALIDATE COPY](/ja/dbms-v2/sql/syntax/validate/#rail-validate-copy) · [VALIDATE INSERT](/ja/dbms-v2/sql/syntax/validate/#rail-validate-select)

### 時間軸と結合 {#time-axes-and-joins}

[TIMESTAMP と時間軸](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-timestamp)・[ASOF JOIN](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-asof)・[LT JOIN](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-lt)・[NEAREST JOIN](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-nearest)・[WINDOW JOIN](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-window)・[HORIZON JOIN](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-horizon)・[SPLICE JOIN](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-splice)・[INTERPOLATE JOIN](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-interpolate)・[TIE による同順位の処理](/ja/dbms-v2/sql/syntax/time-series-join-syntax/#rail-tie)・[LATEST ON](/ja/dbms-v2/sql/syntax/latest-on-syntax/#rail-latest)

### 分析と検索 {#analysis-and-search}

[SAMPLE BY](/ja/dbms-v2/sql/syntax/sample-fill-syntax/#rail-sample)・[SUBSAMPLE](/ja/dbms-v2/sql/syntax/subsample-syntax/#rail-subsample)・[OVER](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rail-over)・[ROWS BETWEEN](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rail-rows)・[WITH SOURCE](/ja/dbms-v2/sql/syntax/source-provenance-syntax/#rail-source)・[WITH PROVENANCE](/ja/dbms-v2/sql/syntax/source-provenance-syntax/#rail-provenance)・[検索関数](/ja/dbms-v2/sql/syntax/search-syntax/#rail-search)・[INDEX](/ja/dbms-v2/sql/syntax/select-hint-syntax/#rail-hint-index)・[SAMPLING](/ja/dbms-v2/sql/syntax/select-hint-syntax/#rail-hint-sampling)

### 管理と権限 {#administration-and-privileges}

[トランザクション制御](/ja/dbms-v2/tables/transaction/transaction/#rail-transaction)・[ALTER SESSION SET](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#rail-session)・[ALTER SYSTEM SET](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#rail-system)・[EXEC](/ja/dbms-v2/sql/syntax/execute-procedure-syntax/#rail-execute)・[CREATE USER](/ja/dbms-v2/sql/syntax/user-auth-syntax/#rail-create-user)・[GRANT](/ja/dbms-v2/sql/syntax/user-auth-syntax/#rail-grant)・[REVOKE](/ja/dbms-v2/sql/syntax/user-auth-syntax/#rail-revoke)・[CREATE DATABASE](/ja/dbms-v2/sql/syntax/database-syntax/#rail-database)・[BACKUP DATABASE](/ja/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-backup)・[BACKUP DATABASE AFTER](/ja/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-incremental)・[MOUNT DATABASE](/ja/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-mount)・[UMOUNT DATABASE](/ja/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-umount)・[RESTORE DATABASE](/ja/dbms-v2/sql/syntax/backup-restore-mount-syntax/#rail-restore)・[CREATE ROLLUP](/ja/dbms-v2/sql/syntax/rollup-syntax/#rail-rollup)・[カスタム CREATE ROLLUP](/ja/dbms-v2/sql/syntax/rollup-syntax/#rail-custom-rollup)・[CREATE RETENTION](/ja/dbms-v2/sql/syntax/retention-syntax/#rail-retention)・[TIMESTAMP WITHOUT TIME ZONE](/ja/dbms-v2/sql/types/local-timestamp/#rail-local-time)

## 図に含まれない条件 {#conditions-outside-the-diagram}

対応バージョン、エディション、権限、実際の列型を確認してください。例えば `WITH RECURSIVE` の初期項と再帰項に使えるテーブルの種類は[再帰 CTE](/ja/dbms-v2/sql/syntax/cte-syntax/)に記載されています。`EXPLAIN FULL` は実際に文を実行するため、構文の確認だけには使わないでください。
