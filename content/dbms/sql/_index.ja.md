---
type: dbms
title: SQL リファレンス
weight: 120
toc: true
description: キーワードから構文を、計算したい内容から関数を探します。使っているテーブルの対応範囲も確認してください。
aliases:
  - /neo/sql/
  - /dbms/reference/sql/
  - /dbms-9.0/reference/sql/
---

**SQL**（Structured Query Language）は、データの構造を定義し、入力・照会や権限管理を行う言語です。センサーの 1 時間ごとの平均を求めるには、対象テーブル、時間範囲、集計方法を SQL で指定します。サーバーは結果を得るための実行計画を立てます。

| 目的 | 分類 | 主な文 |
|---|---|---|
| テーブルや索引を定義 | データ定義（DDL） | `CREATE`、`ALTER`、`DROP` |
| 行を追加・変更・削除 | データ操作（DML） | `INSERT`、`UPDATE`、`DELETE` |
| 行を抽出・集計 | 照会 | `SELECT` |
| 権限を付与・取消 | データ制御（DCL） | `GRANT`、`REVOKE` |
| 変更を確定・取消 | トランザクション制御（TCL） | `COMMIT`、`ROLLBACK` |

変更できる行やトランザクションの適用範囲はテーブルの種類で変わります。区間ごとの統計には `SAMPLE BY`、センサー別の最新値には `LATEST ON` を使います。

{{< dbms_since >}} 基本の SQL とバージョンごとの拡張構文を扱います。文を実行する前に、各節で対応バージョンを確認してください。

Neo の Web 画面で SQL を実行し、結果をグラフや CSV で確認するには、[Neo SQL エディター](/ja/neo/getting-started/sql-editor/)を参照してください。

単体 DBMS では [machsql で接続](/ja/dbms/getting-started/quick-start/#connect)し、
[ポンプ振動の SQL](/ja/dbms/getting-started/pump/) で実測値と集計値を比較できます。
[TQL 処理](/ja/neo/processing/)と [JSH モジュール](/ja/neo/jsh/modules/)は Neo の活用ガイドを参照します。

分足には ROW_NUMBER、停車時間には LEAD、メーターのリセット検出には LAG を使います。各クエリから必要な構文を確認します。

{{< sector-links "analyze" >}}

## クイックリンク {#quick-links}

{{< dbms-cards >}}
sql/grammar|SQL 構文図|線に沿って、省略できる句、選択肢、カンマ区切りで繰り返す項目を確認
sql/syntax|SQL 構文|テーブル作成から検索、変更、バックアップまで
sql/functions|関数リファレンス|関数名や計算したい内容で検索し、入力と結果を比較
sql/types|データ型|値域、精度、NULL の意味、テーブルごとの対応状況
reference/error-codes|エラーコード|エラーメッセージと確認手順
reference/sqlstate|SQLSTATE|ドライバーが返した 5 文字の状態コードを照合
{{< /dbms-cards >}}

## 作業から選ぶ {#choose-by-task}

| 作業 | 最初に見る構文 | 併せて確認する項目 |
|---|---|---|
| 新しいテーブルの設計 | [CREATE TABLE](/ja/dbms/sql/syntax/ddl-syntax/#rail-create-table) | [テーブルの選択](/ja/dbms/tables/)・[データ型](/ja/dbms/sql/types/) |
| 場所に名前を付けて共有 | [STAGE](/ja/dbms/sql/syntax/stage-syntax/) | [共有の権限](/ja/dbms/stage/privileges/) |
| ファイルの検証と取り込み | [VALIDATE](/ja/dbms/sql/syntax/validate/) · [COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from) | [拒否された行](/ja/dbms/files/read/troubleshooting/#load-errors) |
| センサーの測定間隔をそろえる | [時系列 JOIN](/ja/dbms/sql/syntax/time-series-join-syntax/) | [7 つの方式を比較](/ja/dbms/query/joins/) |
| 階層をたどる | [WITH RECURSIVE](/ja/dbms/sql/syntax/cte-syntax/) | [建物別の使用量](/ja/dbms/cookbook/building/) |
| 分析結果の保存 | [COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-to) | [ファイル形式](/ja/dbms/files/export/formats/) |
| 名前と時間範囲で検索 | [SELECT](/ja/dbms/sql/syntax/select-syntax/) | [ヒント](/ja/dbms/sql/syntax/select-hint-syntax/)・[相対時刻](/ja/dbms/sql/relative-time/)・[ROWID](/ja/dbms/sql/rowid/) |
| 読み取り権限の付与 | [GRANT](/ja/dbms/sql/syntax/user-auth-syntax/) | [アクセス制御](/ja/dbms/operations/security/) |
| 変更の確定と取り消し | [トランザクション](/ja/dbms/tables/transaction/transaction/) | [DDL 実行前の暗黙のコミット](/ja/dbms/tables/transaction/transaction/#ddl90) |

## SQL を実行する前に {#before-running-sql}

PUT・GET は [machsql 組み込みコマンド](/ja/dbms/reference/command-line-tools/machsql/#put) です。アプリでは専用 API を使います。 [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/)

- **リクエストの単位** {{< dbms_version_status "changed" "v9.0.0" >}} SDK の 1 回の実行要求には SQL 文を 1 つ送ります。スクリプトはツールで 1 文ずつ読み取ってください。
- **結果の連結** 複数の結果セットをつなぐには[UNION ALL](/ja/dbms/sql/syntax/set-operator-syntax/)を使います。再帰定義の中では `UNION` も使えます。
- **連続入力** [Append](/ja/dbms/connect/data-input-load-export/)は SDK の入力 API です。1 行ずつの入力は[INSERT](/ja/dbms/sql/syntax/dml-syntax/)を参照してください。
- **テキスト検索** LOG の[SEARCH・ESEARCH・REGEXP](/ja/dbms/sql/syntax/search-esearch-regexp-syntax/)と TRANSACTION の[ベクトル検索・キーワード検索](/ja/dbms/sql/syntax/search-syntax/)では対象とインデックスが異なります。
- **TAG** まず BASETIME、METADATA、[SERIES BY](/ja/dbms/sql/syntax/series-syntax/)、[ROLLUP](/ja/dbms/sql/syntax/rollup-syntax/)を確認します。
