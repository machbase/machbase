---
type: dbms-v2
title: SQL リファレンス
weight: 120
toc: true
original: /ja/dbms/reference/sql/
description: キーワードから構文を、計算したい内容から関数を探します。使っているテーブルの対応範囲も確認してください。
---

{{< dbms_since >}} 基本の SQL とバージョンごとの拡張構文を扱います。文を実行する前に、各節で対応バージョンを確認してください。

## クイックリンク {#quick-links}

{{< v2-cards >}}
sql/grammar|SQL 構文図|線に沿って、省略できる句、選択肢、カンマ区切りで繰り返す項目を確認
sql/syntax|SQL 構文|テーブル作成から検索、変更、バックアップまで
sql/functions|関数リファレンス|関数名や計算したい内容で検索し、入力と結果を比較
sql/types|データ型|値域、精度、NULL の意味、テーブルごとの対応状況
reference/error-codes|エラーコード|エラーメッセージと確認手順
reference/sqlstate|SQLSTATE|ドライバーが返した 5 文字の状態コードを照合
{{< /v2-cards >}}

## 作業から選ぶ {#choose-by-task}

| 作業 | 最初に見る構文 | 併せて確認する項目 |
|---|---|---|
| 新しいテーブルの設計 | [CREATE TABLE](/ja/dbms-v2/sql/syntax/ddl-syntax/#rail-create-table) | [テーブルの選択](/ja/dbms-v2/tables/)・[データ型](/ja/dbms-v2/sql/types/) |
| ファイルの検証と取り込み | [VALIDATE](/ja/dbms-v2/sql/syntax/validate/) · [COPY FROM FILE](/ja/dbms-v2/sql/syntax/copy-syntax/#copy-from) | [拒否された行](/ja/dbms-v2/files/read/troubleshooting/#load-errors) |
| センサーの測定間隔をそろえる | [時系列 JOIN](/ja/dbms-v2/sql/syntax/time-series-join-syntax/) | [7 つの方式を比較](/ja/dbms-v2/query/joins/) |
| 階層をたどる | [WITH RECURSIVE](/ja/dbms-v2/sql/syntax/cte-syntax/) | [建物別の使用量](/ja/dbms-v2/cookbook/building/) |
| 分析結果の保存 | [COPY TO FILE](/ja/dbms-v2/sql/syntax/copy-syntax/#copy-to) | [ファイル形式](/ja/dbms-v2/files/export/formats/) |
| 名前と時間範囲で検索 | [SELECT](/ja/dbms-v2/sql/syntax/select-syntax/) | [ヒント](/ja/dbms-v2/sql/syntax/select-hint-syntax/)・[相対時刻](/ja/dbms-v2/sql/relative-time/)・[ROWID](/ja/dbms-v2/sql/rowid/) |
| 読み取り権限の付与 | [GRANT](/ja/dbms-v2/sql/syntax/user-auth-syntax/) | [アクセス制御](/ja/dbms-v2/operations/security/) |
| 変更の確定と取り消し | [トランザクション](/ja/dbms-v2/tables/transaction/transaction/) | [DDL 実行前の暗黙のコミット](/ja/dbms-v2/tables/transaction/transaction/#ddl90) |

## SQL を実行する前に {#before-running-sql}

- **リクエストの単位** {{< dbms_version_status "changed" "v9.0.0" >}} SDK の 1 回の実行要求には SQL 文を 1 つ送ります。スクリプトはツールで 1 文ずつ読み取ってください。
- **結果の連結** 複数の結果セットをつなぐには[UNION ALL](/ja/dbms-v2/sql/syntax/set-operator-syntax/)を使います。再帰定義の中では `UNION` も使えます。
- **連続入力** [Append](/ja/dbms-v2/connect/data-input-load-export/)は SDK の入力 API です。1 行ずつの入力は[INSERT](/ja/dbms-v2/sql/syntax/dml-syntax/)を参照してください。
- **テキスト検索** LOG の[SEARCH・ESEARCH・REGEXP](/ja/dbms-v2/sql/syntax/search-esearch-regexp-syntax/)と TRANSACTION の[ベクトル検索・キーワード検索](/ja/dbms-v2/sql/syntax/search-syntax/)では対象とインデックスが異なります。
- **TAG** まず BASETIME、METADATA、[SERIES BY](/ja/dbms-v2/sql/syntax/series-syntax/)、[ROLLUP](/ja/dbms-v2/sql/syntax/rollup-syntax/)を確認します。
