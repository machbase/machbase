---
type: dbms
title: アプリからのデータ取り込みとファイル出力
weight: 100
toc: true
description: 測定値がアプリ内、クライアントのファイル、サーバーのファイルのどこにあるかに応じて入力方法を選び、検証結果と保存・出力した行を照合します。
nextstep: connect/data-input-load-export/array-append
aliases:
  - /dbms/development-tools-integration/data-input-load-export/
  - /dbms/application-integration/data-input-load-export/
  - /dbms-9.0/development-tools-integration/data-input-load-export/
  - /dbms-9.0/application-integration/data-input-load-export/
---

**入力**ではアプリやファイルの値をテーブルの行として保存します。**出力**では必要な行を照会し、ほかのプログラムで読めるファイルに書きます。入力後はテーブルの行、出力後はファイルの中身を確認します。

{{< dbms_since >}}

温度記録をファイルから取り込む場合や別のシステムに送る場合は、まず**どのプロセスがファイルを開くか**を確認してください。ノート PC の `machsql` に入力したパスをサーバー側で直接解決できる必要がある場合があります。

{{< dbms-path "入力失敗分を安全に再処理する手順" "元の行数を確認" "検証" "実際に入力" "成功・失敗件数を照合" "不足分だけを再処理" >}}

| 現在のデータの場所 | 最初の作業 |
|---|---|
| センサー収集プログラムのメモリ | [単一の SQL 文](#sql-insert)または[連続 Append](#append) |
| PC 上のファイルを共有・照会 | [PUT → READ](/ja/dbms/stage/transfer/) または [SDK 転送](/ja/dbms/connect/stage-transfer/) |
| アプリの実行ホストまたは担当者の PC 上の CSV | [machloader](#import-machloader)または[CSV 専用ツール](#import-csvimport) |
| DBMS から直接読み取れるファイル | [検証と取り込み](#validate-file)、[LOAD DATA INFILE](#load-data-infile) |
| Machbase 内の検索結果 | [ファイルへ出力](#export) |

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/) · [CSV を送り Parquet を取得](/ja/dbms/cookbook/stage-transfer/)

具体的な引数とオプションは[データ入力](/ja/dbms/ingestion/)と[コマンドラインツール](/ja/dbms/reference/command-line-tools/)を確認してください。

<a id="selection-input-method"></a>

## 入力方式の選択 {#choose-an-input-method}

<a id="selection-input-method-table-types-type"></a>

| 方式 | 適している場合 | 主な確認値 |
|------|-------------|-------------|
| 単一行 INSERT | 少量入力、エラーの即時確認 | 影響行数、生成 ID |
| プリペアドステートメントのバッチ実行 | 同じ SQL の繰り返し実行 | 項目別の結果と失敗位置 |
| Append API | 継続的な TAG・LOG の大量収集 | サーバー処理応答、成功・失敗件数 |
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | データを変更せずにサーバー上のファイルや検索結果を検証 | 検証の戻り値とセッションの診断情報 |
| `COPY ... FROM FILE`, `INSERT ... SELECT` | サーバー上のファイルや検索結果を取り込む | 実際の入力件数と拒否理由 |
| `LOAD DATA INFILE` | サーバーが読み取れるファイルのロード | サーバーファイルの権限、入力件数 |
| `machloader`, `csvimport` | クライアントファイルのロード | ログ・エラー行ファイル、入力・失敗件数 |

<a id="machloader-vs-csvimport-csvexport-tagmetaimport"></a>
<a id="load-data-infile-vs-machloader"></a>

### 経路とツールの比較 {#compare-paths-and-tools}

| 経路・ツール | 実行場所と用途 |
|---|---|
| SDK Append | アプリケーションから継続的に複数の TAG・LOG 行を送信 |
| SQL INSERT | 少量入力と通常の SQL 連携 |
| `LOAD DATA INFILE` | サーバーが読み取れるファイルを SQL でロード |
| `machloader` | クライアントファイルのマッピング・ログ・エラー行ファイルを細かく制御 |
| `csvimport`, `csvexport` | 単純な CSV 入出力のラッパー |
| `tagmetaimport` | 新しいタグのメタデータを一括登録 |

`tagmetaimport` はメタデータを挿入します。測定値は別に TAG テーブルへ入力します。登録済みの名前は重複エラーになるため、既存の属性にはメタデータを更新する SQL を使います。[タグ名の重複の診断](/ja/dbms/reference/command-line-tools/tagmetaimport/#behavior)を確認してください。

<a id="selection-input-method-selection-input-method-guide"></a>

元データを保持する必要がある時系列・イベントは TAG または LOG に入れます。リレーショナルな変更は
TRANSACTION、小さな参照データは LOOKUP、再生成可能なメモリキャッシュは VOLATILE を使用します。テーブル選択後、予想件数、許容遅延、再試行単位、重複ポリシーに基づいて入力方式を決めます。

<a id="sql"></a>
<a id="insert"></a>

## SQL INSERT {#sql-insert}

実習用データベースで新しい LOG テーブルを作成します。同名のテーブルがある場合や作成に失敗した場合は中断します。別の名前を選んだら、以降の SQL も同じ名前に変更してください。

```sql
CREATE LOG TABLE integration_insert_demo (
    event_time DATETIME,
    sensor_id  VARCHAR(32),
    value      DOUBLE
);
```

作成に成功したら、次の入力と検索を実行します。

```sql
INSERT INTO integration_insert_demo
VALUES (TO_DATE('2026-01-01 00:00:00'), 'TEMP-01', 25.3);

SELECT sensor_id, value
FROM integration_insert_demo;
```

1 行に `TEMP-01` と `25.3` が表示されます。確認後は今回自分で作成したテーブルだけを削除してください。

```sql
DROP TABLE integration_insert_demo;
```

アプリケーションではプリペアドステートメントのパラメーターに値をバインドし、返された影響行数を確認します。

<a id="append"></a>
<a id="sql-append"></a>

## Append API {#append-api}

Append では各 SDK の専用 API でテーブルを開き、複数行を送信してからフラッシュして閉じます。列順と型を対象のスキーマに合わせ、通常のクエリとは接続を分けます。送信呼び出しが成功しても全行が保存されたとは限りません。[JDBC](/ja/dbms/connect/jdbc/append-api/)、[Python](/ja/dbms/connect/python/#append)、[Go](/ja/dbms/connect/go/#appender)の例のように、終了時の応答と実際の保存件数を照合してください。

Machbase DBMS 8.7.0 では、Append Open 時に入力する列や `ARRAY` 要素の対象を選択できます。行ごとに異なる ARRAY 位置を入力する場合は SDK のスパース ARRAY オブジェクトを使用します。選択基準、API、検証例は[Sparse ARRAY と選択列 Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

## 取り込み前にサーバー上のファイルを検証する {#validate-file}

{{< dbms_since "v9.0.0" >}}

同じ接続で[検証用ファイルを準備](/ja/dbms/ingestion/validate-load/#prepare)し、[検証とエラー行の確認](/ja/dbms/ingestion/validate-load/#validate)を行ってください。

| 呼び出し | データの変更 | 結果の読み取り |
|---|---|---|
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | なし | 検証結果を 1 行読み取ります。|
| `COPY ... FROM FILE`, `INSERT ... SELECT` | あり | 実行結果を確認します。エラーを収集した場合は同じセッションで診断情報を読み取ります。|
| `COPY ... TO FILE` | ファイル出力 | 完了状態と出力ファイルを確認します。出力した行はファイルから読み取ります。SELECT のような結果セットは返りません。|

5 行のうち 1 行に不正な数値があり、1 行が列の長さを超え、1 行のキーが重複する場合、検証結果は正常 2 件、拒否 3 件、入力 0 件です。正常な 2 行を先に保存するには、[一部だけ取り込む例](/ja/dbms/ingestion/validate-load/#load)のように読み取りエラーと対象行のエラーの扱いを別々に決めます。`on_error=skip` と `ON ERROR IGNORE` は適用段階が異なります。

接続を切り替える前に `V$INSERT_RESULT`、`V$INSERT_ERRORS`、`V$INSERT_ERROR_SUMMARY` を確認してください。次の検証やエラー収集で直前の内容が置き換わる場合があります。[SDK で結果を読み取る方法](/ja/dbms/files/read/clients/#validate-client)を参照してください。

<a id="sql-load-data-infile"></a>

## LOAD DATA INFILE {#load-data-infile}

`LOAD DATA INFILE` はサーバーからアクセスできるファイルを SQL でロードします。ファイルパスはサーバープロセスの視点で解釈されるため、次の点を確認します。

- サーバーホストにファイルが存在するか
- サーバープロセスのアカウントがファイルを読み取れるか
- 区切り文字、引用文字、エンコーディング、日付形式が元データと一致するか
- 失敗行を識別するログ・エラー行ファイルをどこに保存するか

構文とサポートするオプションは
[LOAD DATA INFILE](/ja/dbms/sql/syntax/load-data-infile-syntax/)を参照してください。

<a id="file"></a>
<a id="file-csv"></a>
<a id="file-file-csv"></a>

## CSV ファイルの準備 {#prepare-csv-files}

次のファイルツールは[共通の接続設定](/ja/dbms/connect/#common-connection-information)の 4 つの変数を設定したターミナルで実行します。`SENSOR_LOG` は対象テーブル名です。`/data` はツールを実行するマシンのパスに置き換えてください。`-p` 引数は OS のプロセス一覧に表示されることがあるため、認証情報が漏れない実習環境でだけ使ってください。

先頭行をヘッダーにするか決め、全行で列数と順序を統一します。NULL、空文字列、区切り文字を含む文字列、改行、DATETIME 形式をサンプルファイルで先に検証します。大きなファイルは全体実行前に小さなサンプルでテーブルスキーマと変換規則を確認します。

<a id="import-machloader"></a>
<a id="file-import-machloader"></a>

## machloader でインポート {#import-with-machloader}

次の例はヘッダーのないファイルを読み取ります。既存の対象テーブルと CSV の列順を一致させてください。

```bash
"$MACHBASE_HOME/bin/machloader" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -i -t SENSOR_LOG -d /data/sensor.csv \
  -l /data/sensor.log -b /data/sensor.bad
```

ヘッダーがある場合は `-H`、区切り文字がカンマ以外なら `-D`、日付形式が異なる場合は `-F` を明示します。全オプションは[machloader](/ja/dbms/reference/command-line-tools/machloader/)を参照してください。

<a id="import-csvimport"></a>
<a id="file-import-csvimport"></a>

## csvimport でインポート {#import-with-csvimport}

`csvimport` は machloader でよく使う CSV オプションを簡略化したツールです。以下の例はヘッダー付きのファイルを読み込みます。`-H` は先頭行を読み飛ばします。列名に従って入力順を並べ替える機能はありません。先に読み込んだファイルをもう一度取り込むと行が重複する可能性があります。

```bash
"$MACHBASE_HOME/bin/csvimport" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -t SENSOR_LOG -d /data/sensor.csv -H \
  -l /data/sensor.log -b /data/sensor.bad
```

`-C` の自動作成では、すべての列が意図した業務用の型になるとは限りません。本番ロードはテーブルを明示的に作成し、スキーマを確認してから実行します。

<a id="export"></a>

## エクスポート方式の選択 {#choose-an-export-method}

| 方式 | 適している場合 |
|------|-------------|
| [COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/) (9.0.0) | SELECT 結果を単一のローカルファイル、S3 オブジェクト、または HTTPS アップロード先に保存するときは COPY を使います。|
| `SAVE DATA INTO` | SQL 条件と検索列を選択してサーバーファイルを作成 |
| `machloader -o` | テーブル単位のエクスポートと詳細オプションの使用 |
| `csvexport` | 単純な CSV エクスポート |
| SDK SELECT | アプリケーションで行を変換・送信する必要がある場合 |

<a id="export-ownership"></a>
<a id="export-export-ownership"></a>

## ファイル所有権とパス {#file-ownership-and-paths}

`SAVE DATA INTO` のパスとファイル権限はサーバープロセス基準です。machloader と csvexport の出力ファイルは、ツールを実行した OS ユーザー基準です。相対パスを避け、既存ファイルの上書きポリシーと利用可能なディスク容量を先に確認します。

## DFE · COPY {#dfe--copy}

{{< dbms_since "v9.0.0" >}}

サーバーが SELECT 結果を 1 つのファイルに保存します。READ を使えばファイルを変換でき、テーブルから直接検索することもできます。ローカル出力では毎回新しいサーバー側のパスを指定します。

[DFQ と DFE によるファイル変換](/ja/dbms/files/export/conversion/)・[テーブルの抽出と分析結果の保存](/ja/dbms/files/export/table-export/)・[アプリから COPY を実行する](/ja/dbms/files/export/clients/)

<a id="export-sql-save-data-into"></a>
<a id="export-export-sql-save-data-into"></a>

## SAVE DATA INTO {#save-data-into}

SQL 条件で結果をエクスポートする際に使用します。本番経路で実行する前に、小さな結果と専用の検証パスでファイル作成・エンコーディング・ヘッダーを確認します。全構文は
[SAVE DATA INTO](/ja/dbms/sql/syntax/save-data-into-syntax/)を参照してください。

<a id="export-machloader"></a>
<a id="export-export-machloader"></a>

## machloader でエクスポート {#export-with-machloader}

`-o` は出力方向を指定します。この例と次の `csvexport` の例からどちらかを選んでください。既存ファイルを上書きしないよう新しいパスを指定し、ディレクトリの書き込み権限を確認します。

```bash
"$MACHBASE_HOME/bin/machloader" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -o -t SENSOR_LOG -d /data/sensor-export.csv -H \
  -l /data/sensor-export.log
```

<a id="export-csvexport"></a>
<a id="export-export-csvexport"></a>

## csvexport でエクスポート {#export-with-csvexport}

```bash
"$MACHBASE_HOME/bin/csvexport" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -t SENSOR_LOG -d /data/sensor-export.csv -H \
  -l /data/sensor-export.log
```

どちらの出力例でも `-H` は先頭行に列名を書き出します。ヘッダーを除いたデータ行数と集計件数を比べてください。[CSV の取り込みと出力](/ja/dbms/reference/command-line-tools/csvimport-csvexport/)に実際のファイル例があります。

<a id="error-handling"></a>
<a id="batch"></a>
<a id="error-handling-batch"></a>

## バッチ処理 {#batch-processing}

- バッチサイズは行サイズと遅延要件に基づいて負荷テストします。
- 各バッチの入力元オフセットと対象の成功件数を記録します。
- 部分失敗時は、全体の再実行より失敗行だけを分離して再処理します。
- 同じ行を再送しても安全になるよう、業務キーと重複ポリシーを定義します。

<a id="error-handling-bulk"></a>
<a id="error-handling-error-handling-bulk"></a>

## 大量入力のエラー処理 {#handle-bulk-ingestion-errors}

1. ツールの終了コードと集計件数を確認します。
2. ログでサーバーのエラーコードと最初の失敗原因を確認します。
3. エラー行ファイルの列数、型、NULL、日付形式、エンコーディングを元データと比較します。
4. 修正した小さなファイルで再検証し、失敗行だけを再入力します。
5. 対象テーブルの最終件数、時間範囲、サンプル行を確認します。

認証情報や機密の生データがログ・エラー行ファイルに残る可能性があるため、アクセス権と保持期間を設定します。

## Native 4.0.5 と APPEND {#native-4-0-5-and-append}

{{< dbms_since "v9.0.0" >}}

9.0 のサーバーと SDK は可変長 ARRAY と大きな ARRAY のメタデータを使います。SQLCLI APPEND の mBoolean は 0 または 1、mDateOnly は 2000-01-01 を基準にした日数、mTimeNanos は午前 0 時からのナノ秒数です。

[SDK の対応範囲](/ja/dbms/connect/sdk-support-scope/)

## ISO 日時の入力と範囲検索 {#append90}

{{< dbms_since "v9.0.0" >}}

明示した時差を優先します。終了時刻を含まないため最初の行だけが残り、ナノ秒値は `1714978800123456789` です。

```sql
CREATE LOG TABLE MB90_iso_readings (sensor VARCHAR(20), tm DATETIME, value DOUBLE);
INSERT INTO MB90_iso_readings VALUES ('a', '2024-05-06T07:00:00.123456789Z', 20.5);
INSERT INTO MB90_iso_readings VALUES ('a', '2024-05-06 16:00:01+09:00', 21.0);
SELECT sensor, TO_TIMESTAMP(tm) AS ns, value
  FROM MB90_iso_readings
 WHERE sensor = 'a'
   AND tm >= '2024-05-06T07:00:00Z'
   AND tm <  '2024-05-06T07:00:01Z';
```

Python の開いた接続 `conn` で、同じ形式の値を APPEND に渡せます。

```python
conn.append("MB90_ISO_READINGS", [
    ("b", "2024-05-06T07:00:00.123456789Z", 22.0),
    ("b", "2024-05-06T16:00:01+09:00", 23.0),
])
```

| SDK | DATETIME |
|---|---|
| SQLCLI / ODBC | `SQL_APPEND_DATETIME_STRING`, `mDateStr`, `mFormatStr = "YYYY-MM-DD HH24:MI:SS"` |
| JDBC | APPEND, String |
| Node.js | `appendOpen`, `appendBatch`, `{ name: 'TM', type: 'datetime' }` |
| .NET | `AppendData`, String |

APPEND では先にクライアント側で変換する場合があるため、サーバーと SDK を同時に更新します。旧サーバーには時差を明示し、.NET のミリ秒切り捨てオプションはオフにします。過去の観測時刻は到着順を保持する `_ARRIVAL_TIME` と分け、DATETIME 列に保存します。

今回の日付と時刻の実習で自分が作ったテーブルだけを削除してください。

```sql
DROP TABLE MB90_iso_readings;
```
