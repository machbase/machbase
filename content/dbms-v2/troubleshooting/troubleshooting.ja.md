---
type: dbms-v2
title: "エラー番号とログから原因を探す"
weight: 10
toc: true
description: "複数の記録を時刻で照合し、サーバー停止、権限エラー、クエリの遅延を切り分けます。"
original: /ja/dbms/troubleshooting/troubleshooting/
---

{{< dbms_since >}}

たとえば 10 時にダッシュボードが止まったら、まず同時刻の収集プログラムと他のユーザーの状態を調べます。収集は続いていても、全員に `DBS storage` を含む `ERR-03038` が返る場合は [Express のストレージログ](/ja/dbms-v2/troubleshooting/express-3038/)を確認してください。ログイン自体ができなければ、[接続診断](/ja/dbms-v2/troubleshooting/server-connection/)から始めます。

{{< v2-path "障害範囲の確認" "最後の成功" "最初の失敗" "同時刻のログ" "対処と再検証" >}}

## SQL 実行の診断 {#diagnose-sql-execution}

{{< dbms_since "v9.0.0" >}}

| 症状 | 確認事項 |
|---|---|
| 2850 | [1 要求 1 文](/ja/dbms-v2/sql/syntax/#one-statement)に分割。複数の文の一部だけが実行されたと仮定しない |
| 2851 | 型を推論できない NULL にはバインド型または `CAST` で対象型を指定 |
| 2857–2859 | セーブポイント、開いているカーソル、APPEND の状態を確認。未確定の変更を処理してから DDL を実行 |
| 3044 | 地域名を確認。以前の設定を維持 |
| ROLLBACK 後も行が残る | DDL の先行コミットを確認 |
| 日付が 1 日ずれる | Z、明示的な時差、セッションのタイムゾーンを確認 |

[エラー位置の確認](/ja/dbms-v2/reference/error-codes/#sqlstate) · [コミット結果の確認](/ja/dbms-v2/tables/transaction/transaction/#ddl90) · [タイムゾーンの選択](/ja/dbms-v2/reference/configuration/configuration-timezone/)

### 日時とページングのエラー {#date-and-paging-errors}

| エラー | 対処 |
|---|---|
| 2135 | 数値列を値と比較して条件を作成 |
| 2229 | 精度 0～9 を確認し期間は日付に加えて比較 |
| 300, 2040 | 24 時、時差付き TIME、DATETIME の範囲を確認 |
| 2852, 2853 | FETCH 件数、OFFSET の範囲、引数順を確認。先頭は OFFSET 0 |
| 2854–2856 | 分の範囲、重複単位、秒の小数部 9 桁、分母を確認 |

## 5 段階のトラブルシューティング {#five-troubleshooting-steps}

1. 失敗時刻、実行コマンド、エラーメッセージ全文、`ERR-` コードを記録します。
2. `machadmin -e` と接続試験で、サーバー・ネットワーク・認証のどの段階で失敗したかを区別します。
3. 同時刻のサーバーログとセッション・文の状態を確認します。
4. 一度に 1 つの原因だけを修正し、同じ入力で再検証します。
5. 原因、対策、検証結果、再発防止策を記録します。

<a id="symptom"></a>

## 症状の確認 {#identify-symptoms}

| 症状 | 最初に確認 |
|---|---|
| サーバーが応答しない | `machadmin -e`、プロセス・ポート、サーバーログ |
| 接続拒否 | サーバー状態、待ち受けアドレス、ファイアウォール、ポート |
| 認証失敗 | ユーザー、認証方式、有効期限、AUTH KEY 状態 |
| SQL 失敗 | SQL 全文、対象データベース・オブジェクト、正確なコード |
| 遅いクエリ | 実行計画、時間範囲、スキャン行数、同時負荷 |
| ロード停止 | 成功・失敗行数、bad/log ファイル、最後の成功位置 |

診断前にサーバーを再起動したり設定を変えたりすると、最初の原因を示す証拠が失われる場合があります。

<a id="diagnosis-commands"></a>

## 診断コマンド {#diagnostic-commands}

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

サーバーが稼働し SQL 接続が可能なときは、以下の文を 1 つずつ実行します。照会が遮断されている場合はアカウントの切り替えを繰り返さず、サーバーログと要求時刻を確認します。

```sql
SELECT * FROM V$VERSION;
SELECT ID, USER_NAME, CLOSED FROM V$SESSION ORDER BY ID;
SELECT ID, SESS_ID, STATE, QUERY FROM V$STMT ORDER BY ID;
SELECT * FROM V$STORAGE_USAGE;
SELECT NAME, VALUE FROM V$PROPERTY ORDER BY NAME;
```

`V$SESSION.ID` と `V$STMT.SESS_ID` でどの接続がどの文を実行したか確認します。終了した文がビューに見当たらなければ、当時クライアントに残ったエラーとサーバーログを照合します。本番環境の結果には SQL 本文、ユーザー名、パスなどが含まれる場合があるので、共有前に機密情報を隠します。

<a id="log-logs"></a>

## ログの確認 {#inspect-logs}

既定のサーバーログは `$MACHBASE_HOME/trc/machbase.trc` です。実際のパスとローテーション設定は、 `V$PROPERTY` とインストール設定で確認します。

```bash
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
rg -n 'ERR-|ERROR|WARN' "$MACHBASE_HOME/trc/machbase.trc"
```

2 番目のコマンドは ripgrep（`rg`）がインストールされた環境で実行します。ログがローテーション済みなら、障害時刻と重なる以前のファイルも確認します。サーバーとクライアントの時刻は同じタイムゾーンに合わせて比較してください。

ログレベルやファイル数を変える前に、現在の `TRACE_LOG_LEVEL`、`TRACE_LOGFILE_SIZE`、 `TRACE_LOGFILE_COUNT`、`TRACE_LOGFILE_PATH` を確認します。障害時の過剰な詳細ログはディスクと性能に影響します。

<a id="cause-lookup-error-codes"></a>

## エラーコードによる原因特定 {#diagnose-by-error-code}

正確なコードを記録し、[エラーコードリファレンス](/ja/dbms-v2/reference/error-codes/)で現行の定義を確認してください。一覧にない場合は、全文、サーバービルド、再現 SQL、ログ時刻をまとめて収集します。

## 復旧の判断と引き継ぎ {#verify-recovery-and-hand-over-the-incident}

失敗した処理が同じユーザーと同じ時間範囲で成功するか確認します。書き込みでは反映済みの行を照合し、欠落分だけを再処理します。復旧時刻、正常と判断した数値、未確認の項目を分けて記録してください。

| 引き継ぎ項目 | 記録例 |
|---|---|
| 範囲 | 設備 7 の日次集計だけが失敗。リアルタイム収集は継続 |
| 比較結果 | 同じタグ、タイムゾーン、検索期間で元データと集計の件数を比較 |
| 対処と確認 | 変更した 1 項目、復旧の確認時刻、同じ症状の再発の有無 |

[詳細な診断資料の一覧](/ja/dbms-v2/operations/admin/diagnosis-observability/#failure)
