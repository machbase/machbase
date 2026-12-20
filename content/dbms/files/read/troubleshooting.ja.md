---
type: dbms
title: ファイルのクエリで欠けた行とエラーを調べる
weight: 110
toc: true
description: 読み込みから漏れた行を特定し、形式、型変換、保存先の制約、リモートアクセスの問題を切り分けます。
nextstep: ingestion/validate-load
aliases:
  - /dbms/dfq/troubleshooting/
  - /dbms-9.0/dfq/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

エラーがないのに行数が少ない場合は、**最初に件数が減った段階**を見つけます。ファイルの解析、SQL での絞り込み、テーブルへの書き込みでは、それぞれ除外される行が異なります。

{{< dbms-path "行数を照合する段階" "元レコード" "READ の出力" "SELECT の結果" "実際の保存行" >}}

| 症状 | 最初の確認箇所 |
|---|---|
| CSV の 1 件が見つからない | [読み込み時に除外されたレコード](#csv-rejected-row) |
| 格納に成功したが、一部の行しかテーブルにない | [格納先のエラーと実際の反映状況](#load-errors) |
| メッセージを数えられるが、ペイロードを取得できない | [MCAP のデコード](#mcap-decode-errors) |
| 画像が開かない、または一部しか受信できない | [フィールドとメッセージの違い](#binary-errors) |
| 個別には読み込めるが、リストでは失敗する | [2 番目のファイルの診断](#multi-errors) |
| HTTPS、S3、FTP へのアクセス失敗 | [リモートソースの診断](#remote-read-errors) |
| 形式やプラットフォームが対応対象か分からない | [対応表](#support-matrix)と[実行環境](#execution-environment) |

## CSV 5 件が 4 行になった理由 {#csv-rejected-row}

[センサー入力ファイル](/assets/dbms-9.0/dfq/validation/sensors.csv)をサーバーの `/srv/dfq/sensors.csv` に保存します。
ヘッダーを除いた 5 レコードの ID を整数として読み込みます。元ファイルの 4 行目は `abc,bad` です。

```csv
label,id
ok,1
longer,2
abc,bad
ok,1
z,3
```

<figure class="dbms-figure">
<figcaption>5 件のうち検証を通過したのはなぜ 2 件か</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="元の 5 件のうち読み取りで 1 件、保存先で 2 件が拒否され、2 件が通過します。" viewBox="0 0 760 221" xmlns="http://www.w3.org/2000/svg">
<title>センサー CSV 5 件の 2 段階の検証結果</title>
<g stroke="var(--line)" fill="var(--wash)">
<rect x="18" y="45" width="146" height="63" rx="8"/>
<rect x="275" y="45" width="178" height="63" rx="8"/>
</g>
<rect x="567" y="45" width="174" height="63" rx="8" fill="var(--tint)"/>
<text x="91" y="29" class="flow-label">センサー CSV</text>
<text x="364" y="29" class="flow-label">READ の出力</text>
<text x="654" y="29" class="flow-label">保存先の検査を通過</text>
<text x="91" y="72">元の 5 件</text>
<text x="91" y="93" class="flow-detail">ヘッダーを除く</text>
<text x="364" y="72">読み取り成功 4 件</text>
<text x="364" y="93" class="flow-detail">ID 1, 2, 1, 3</text>
<text x="654" y="72">正常 2 件</text>
<text x="654" y="93" class="flow-detail">ID 1, 3</text>
<g stroke="var(--a)" stroke-width="2" fill="none"><path d="M164 76 H274 m-8 -6 8 6 -8 6 M453 76 H566 m-8 -6 8 6 -8 6"/></g>
<g stroke="var(--c)" stroke-width="2" fill="none"><path d="M219 76 V141 m-6 -8 6 8 6 -8 M510 76 V141 m-6 -8 6 8 6 -8"/></g>
<g fill="var(--sand)"><rect x="97" y="144" width="244" height="61" rx="7"/><rect x="368" y="144" width="284" height="61" rx="7"/></g>
<text x="219" y="168">読み取り拒否 1 件</text>
<text x="219" y="190" class="flow-detail">4 行目 · 数値変換失敗</text>
<text x="510" y="168">保存先で拒否 2 件</text>
<text x="510" y="190" class="flow-detail">3 行目 · 長さ超過、5 行目 · ID 重複</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>元の 5 件</strong><br>ヘッダーを除く</div>
<div><strong>読み取り成功 4 件</strong><br>4 行目の数値変換エラー 1 件を除外</div>
<div><strong>保存先の検査通過 2 件</strong><br>3 行目の長さ超過と 5 行目のキー重複を除外</div>
</div>
<p>保存先の主キーは ID で、LABEL の上限は 4 バイトです。VALIDATE は通過した 2 件も保存しません。</p>
</figure>

### 読み込んだ行数と重複を除いたキーの数を比較する {#compare-rows-read-with-distinct-keys}

```sql
SELECT COUNT(*) AS n, COUNT(DISTINCT id) AS keys_seen
FROM READ('/srv/dfq/sensors.csv','format=csv','header=true',
          'auto_detect=false','type.id=LONG','type.label=VARCHAR',
          'on_error=skip');
```

結果は **4 行、重複を除いた ID は 3 個**です。ID を LONG に解釈できない 1 件が読み込み時に除外され、正常に読み込んだ ID は 1、2、1、3 です。
同じ ID の 2 行も両方返ります。実際のファイルでは `header`、`skip`、`comment` と SQL の `WHERE`、`LIMIT` も確認します。

### 同じ設定で拒否された箇所を調べる {#locate-rejected-records-with-the-same-settings}

```sql
SELECT "ROW", START_LINE, COLUMN_NAME, CODE
FROM READ('/srv/dfq/sensors.csv','format=csv','header=true',
          'auto_detect=false','type.id=LONG','type.label=VARCHAR',
          'mode=inspect','view=rejects')
ORDER BY "ROW";
```

| ROW | START_LINE | COLUMN_NAME | CODE |
|---:|---:|---|---|
| 2 | 4 | id | CORRUPT_DATA |

`ROW` は 0 から始まるデータレコードの通し番号です。テキストエディターでは 1 から始まる `START_LINE` を使い、4 行目の `bad` を確認します。
引用符で囲んだフィールドが複数行にまたがることがあるため、通し番号から物理行番号を推測しないでください。

2 番目のクエリは**元データをもう一度読み込みます**。その間にファイルが変わると結果も変わる場合があります。同じファイルの版と、同じヘッダー、区切り文字、列型の設定を使ってください。
引用符が閉じていないなどレコード境界を判別できない破損は `on_error=skip` でもスキップできません。

### ファイルから読んだ 4 行はすべて保存されるか {#will-all-four-rows-read-from-the-file-be-stored}

格納先が `ID LONG PRIMARY KEY, LABEL VARCHAR(4)` なら、長さ 6 の `longer` と 2 回目の ID 1 も拒否されます。
同じ入力に [VALIDATE COPY](/ja/dbms/ingestion/validate-load/#validate) を適用すると次のように区別できます。

| 確認段階 | 判定 | 拒否の原因 |
|---|---|---|
| `READ` の `view=rejects` | 読み込み失敗 1 件 | 4 行目の `CORRUPT_DATA` |
| `VALIDATE` の読み込み診断 | `READ_REJECTED=1` | 同じ 4 行目の `INVALID_NUMBER` |
| `VALIDATE` の格納先診断 | `TARGET_REJECTED=2` | 長さ超過 1 件、重複キー 1 件 |
| `VALIDATE` の正常行 | `VALID_ROWS=2` | 検査のみなので格納は 0 件 |

最初の 2 行は**同じ 1 件のレコード**に対する別々の診断です。まだテーブルに格納していなければ[正常な行から格納](/ja/dbms/ingestion/validate-load/#load)し、一部が格納済みなら[修正行の再検査](/ja/dbms/ingestion/validate-load/#retry)から始めます。

## エラー名で探す {#read-diagnostics}

診断のファイル、段階、対象（`target`）、行番号を記録します。数値変換の失敗を避けようとすべて VARCHAR で読み込むと、数値を文字列として比較してしまうことがあります。
先に元データで想定している型を確認してください。

| 症状・エラー | 確認と対処 |
|---|---|
| ACCESS_DENIED | 実行ユーザーと、カタログに登録されたディレクトリまたはリモート接続先の権限を確認 |
| STAGE · ACCESS_DENIED / STAGE_CHANGED | [所有者と実効権限](/ja/dbms/files/stage/operations/#errors)を確認します。同名で再登録した場合は SQL を再準備します。 |
| IO_ERROR | サーバー OS 権限、サーバーパス、通常ファイルかどうか |
| UNSUPPORTED_FORMAT | 実際の形式とリーダーの対応状況を確認し、format を明示して診断 |
| UNSUPPORTED_ENCODING | 元のエンコーディングを確認。UTF-32 BOM などは非対応のため変換してからロード |
| INVALID_OPTION | オプション名のつづり、大文字と小文字、指定可能なモード、値、重複を確認 |
| OPTION_CONFLICT | 位置引数と source、sources の混在や、プロファイルで固定された設定との重複を確認 |
| UNKNOWN_TARGET | `mode=list` が返したターゲット名をそのまま使用したか確認 |
| ROW_NOT_FOUND | `row` が指す親行が存在するか確認。WHERE や並べ替えの前の番号を使用 |
| SCHEMA_UNAVAILABLE | 空入力、標本不足、対象選択。スキーマを明示するか標本を増やす |
| SCHEMA_CHANGED / SCHEMA_MISMATCH | 構造と複数ファイルの型、選択対象を確認してから文を再度準備 |
| NATIVE_VALUE_UNREPRESENTABLE | NULL の予約値、長さ、dtype、NUL など native 表現の制限を確認 |
| FIELD_NOT_FOUND / MISSING_VALUE | 元のパス、出力の別名、フィールドの欠落、配列位置を確認 |
| CORRUPT_DATA | 元データのレコード境界、圧縮、CRC、形式の構造を確認。破損を正常な空結果として扱わない |
| LIMIT_EXCEEDED | レコード、列、展開、作業時の上限を確認。チャンクとフィールド選択を利用 |
| SOURCE_CHANGED / MAPPING_CHANGED | 再取得トークンを実際の元データと解釈設定に照らして確認 |
| SNAPSHOT_UNAVAILABLE | サーバー、DB、コンテキスト、ソースアドレスの有効期間と権限を確認 |
| CANCELED | クエリのキャンセルまたは切断により中断。部分結果を成功として扱わない |

各コードの意味は[READ エラーコード](/ja/dbms/reference/error-codes/#read-error-codes)を参照してください。

## MCAP のメッセージ件数と本文エラー {#mcap-decode-errors}

**メッセージ数だけではすべてのペイロードが正常かどうかは判断できません。** [集計実習](/ja/dbms/files/read/formats/mcap/#count-messages)の `invalid-length.mcap` には実際の配列が 4 バイトなのに長さが 8 と記録されたメッセージが 1 件あります。各文は別々に実行します。

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame',
    'decode=auto'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame',
    'decode=none'
);
```

| 設定 | このファイルの結果 |
|---|---|
| 省略 | `CORRUPT_DATA` |
| `decode=auto` | 1 |
| `decode=none` | 1 |

既定の照会は CDR 配列の範囲を確認します。`decode=auto` は共通メッセージ行でデコード状態を示し、`decode=none` は本文を解釈しません。
本文が必要な場合は対象フィールドを直接照会し、結果とエラーを確認します。

この違いは本文エラーに関するものです。コンテナ、CRC、メッセージインデックスの破損は元ファイルを確認します。最後に正常な `frame.mcap` を再照会し 201 件を確認します。

[06-errors.sql](/assets/dbms-9.0/dfq/mcap-count/06-errors.sql)

## BINARY の照会と画像ファイルの問題を解決する {#binary-errors}

[バイナリ実習](/ja/dbms/files/read/#binary-lab)の `06-errors.sql` は 1 文ずつ実行します。どちらも `ERR-02848` を返します。
最初の文は Parquet の LIST 全体を要求します。2 番目の文では、2 件目のメッセージの 4,000 要素が上限 16 を超えます。

```sql
SELECT items
FROM READ(
    '/srv/dfq/binary/samples/sensor.parquet', 'format=parquet',
    'type.items=BINARY'
);

SELECT d
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]'
)
LIMIT 2;
```

| 現象 | 対処 |
|---|---|
| `NATIVE_VALUE_UNREPRESENTABLE` | バイト列を単独で復元できる下位フィールドを選ぶか、型指定を省略します。 |
| `LIMIT_EXCEEDED` | 例では `DOUBLE[4000]` に変更します。BINARY は[サイズとリーダーの上限](/ja/dbms/files/read/operations/#binary-size)を確認します。 |
| JPEG や PNG を開けない | [SDK](/ja/dbms/files/read/clients/#save-images) で `data` のバイト列だけを保存します。CDR ヘッダーや 16 進文字列が含まれていないか確認します。 |
| 添付がない | [カメラトピック](/ja/dbms/files/read/formats/mcap/#mcap-images)も確認します。 |
| `sensor_msgs/msg/Image` | 生の画素です。`width`、`height`、`encoding`、`step` で行とカラーチャネルを解釈します。 |
| 動画が再生できない | H.264 メッセージの場合はフレーム順、コーデック、コンテナを確認します。 |
| 一部しか受信できない | SDK の受信長を `LENGTH`、添付の `SIZE` と比較します。CDR 長が不正な場合は元データを確認します。 |

## 一覧の一部のファイルで失敗する場合 {#multi-errors}

`source[2]` は入力リストの 2 番目のファイルです。[実習環境](/ja/dbms/files/read/remote-read/#multi-lab)の `multi-errors.sql` で以下の 3 文を別々に実行してください。

```sql
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-2.parquet',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-unknown.bin',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-bad.parquet',
    'format=parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);
```

| エラー | 原因と対処 |
|---|---|
| `UNSUPPORTED_FORMAT` · `source[2] format parquet is incompatible with csv` | [CSV と Parquet を別々に読み UNION ALL で結合](/ja/dbms/files/read/remote-read/#https-union)します。 |
| `UNSUPPORTED_FORMAT` · `source[2] format unknown or ambiguous` | 2 番目のオブジェクトの内容を確認します。すべて同じ形式と確認できた場合だけ `format=` を指定します。 |
| `CORRUPT_DATA` | `format=parquet` はファイルを変換しません。破損した 2 番目のオブジェクトを交換します。 |

`INVALID_OPTION` ではスキームの混在やパスの重複、`OPTION_CONFLICT` では `sources=` の重複を確認します。`SCHEMA_UNAVAILABLE` では[形式別の結合規則](/ja/dbms/files/read/multiple-files/#format-rules)を確認します。

`ACCESS_DENIED` なら[各アドレスと認証情報の権限](/ja/dbms/files/read/operations/#list-privileges)を、`IO_ERROR` と HTTP 404 が同時に出たら該当パスにファイルがあるかを確認します。
同じオプションでファイルを 1 つずつ読み直すと、原因を絞り込めます。

## 対応表 {#support-matrix}

| 形式 | 主な対象 | 配列・入れ子 | 主な制約 |
|---|---|---|---|
| CSV/TSV | rows | 文字列セルを自動構造化しない | エンコーディング、型、レコードの上限 |
| JSON/JSONL | rows/document | オブジェクトと配列 | records、物理行、親行の区別 |
| Parquet | rows | STRUCT/LIST/MAP | 複数ファイルは同じ宣言スキーマ |
| NPY/NPZ | rows / 配列 | dtype と shape | 先頭軸の行、NPZ メンバーの選択 |
| MCAP | messages/topics/schemas/attachments/metadata | 対応するペイロードの解析 | すべてのメッセージコーデックやセンサー型に対応するわけではない |
| HDF5 | dataset/group | dtype, shape, compound | 外部リンク、VDS、プラグインは非対応 |
| LeRobot | steps/episodes/tasks/media | 配列とメディア参照 | v2.1/v3.0 のルート 1 つ、メディアのデコードは対象外 |

DFQ は Standard Edition の機能です。Cluster Edition の分散ファイル読み込み機能ではありません。`HELP READ` で構文を確認した後、実際のサーバーの[取得対象と対応操作](/ja/dbms/files/read/inspect/#inspect-by-task)を確認してください。
Arrow ライブラリが含まれていても独立した Arrow ファイルのリーダーが提供されるわけではありません。YAML、ROS bag、Zarr は表の対応形式には含まれません。

on_error=skip は一部のリーダーが完全なレコードのエラーから回復する場合だけに使います。Parquet と LeRobot は skip を許可しません。
I/O、リソース、キャンセルのエラーや境界を復元できない破損があるとクエリは中止されます。

[形式別の詳しい使い方](/ja/dbms/files/read/formats/)のエラー例は、正常な実行ファイルとは分けて実行してください。

## 実行環境 {#execution-environment}

Standard Edition の Linux x86-64 と ARM64、macOS x86-64 と ARM64、Windows UCRT64 では、必要なリーダーを含むパッケージを使います。
Parquet、LeRobot、HDF5 はそれぞれのリーダーが有効なパッケージが必要です。Cluster Edition でも同じファイルや分散実行に対応するとは限りません。
Windows ではドライブ文字付きのサーバー上の絶対パスを使います。各形式のコーデック、プラグイン、メディアの対応範囲はプラットフォーム名だけで判断しないでください。

Linux の Parquet パッケージは glibc 2.17 以降、HDF5 は glibc 2.27 以降を対象とします。macOS の該当リーダーは 11.0 以降が対象です。
実際に導入したパッケージにリーダーが含まれているか確認してください。

## リモート READ のエラー対処 {#remote-read-errors}

| 症状 | 確認と対処 |
|---|---|
| `INVALID_OPTION` またはオプションの競合 | アドレスのスキーム、`source=` の記述、プロトコル別のオプションを確認します。たとえば `ftps://` では `source.ftp.tls=none` を削除します。 |
| `ACCESS_DENIED` | 実行ユーザーの実際のスキーム、ホスト、ポート、認証情報の取得元を確認します。S3 の変換先アドレス、VIEW の実行者、リダイレクト先、直近の REVOKE も確認してください。 |
| AWS リージョン・プロファイル・キー不足、.netrc 設定エラー | サーバーのファイル、環境変数とキーペア、一時トークン、対象 FTP ホストの machine 項目を確認します。異なる取得元のキーを混ぜないでください。 |
| HTTP 403 または署名付き URL の期限切れ | アクセス権、署名リージョン、サーバー時刻を確認し、期限切れなら URL を再発行します。 |
| HTTP 404 | ファイルパス、バケットとオブジェクトキー、パーセントエンコーディング、実際の接続先を確認します。 |
| HTTPS・FTPS 証明書エラー | 信頼済み CA と、サーバー証明書の名前および有効期間を確認します。 |
| `SOURCE_CHANGED` | 期待する SHA-256 とリモートの元データの一致を確認します。新しい元データを読むなら再検出したリビジョンで実行します。 |
| `LIMIT_EXCEEDED` または `IO_ERROR` | 元ファイル全体のサイズ、SQL 文ごとの上限、DBS_PATH の書き込み権限と空き容量を確認します。転送の中断や不完全な応答も点検します。 |

実習サービスが生成する `/tmp/dfq-read-lab/sql/errors.sql` では、存在しないファイル、不正な TLS オプションや CA ファイル、リビジョンの不一致、不正な S3 オプションを比較します。
最初に正常なクエリを確認してから、エラーの SQL を 1 文ずつ実行します。

<a id="dfe--copy"></a>

## 出力ファイルが作れない場合 {#when-the-output-file-cannot-be-created}

READ の入力は 10 形式、COPY の出力は 8 形式です。MCAP と LeRobot は入力専用です。保存時のパスの競合やアップロードの完了を確認するには、[エクスポートのトラブルシューティング](/ja/dbms/files/export/troubleshooting/)を参照してください。

## 拒否行の修正 {#load-errors}

[格納の検証と修正ファイルの再処理](/ja/dbms/ingestion/validate-load/) · [V$INSERT_ERRORS](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors)

`VALIDATE` と `ON ERROR IGNORE` の診断は**同じ物理接続**で確認します。まずセッションの [V$INSERT_RESULT](/ja/dbms/reference/system-catalog/virtual-table-full/#vinsert-result) で実行番号、格納先テーブル、`STATUS` と `APPLY_STATUS` を確認します。
通常の格納の後も以前の検証結果が残ることがあります。中断前に一部の行が格納されていれば、格納先のキーを照合し、残りの行だけを再処理します。

SOURCE と START_LINE でファイルと開始行を特定します。1 レコードが複数行にまたがることがあります。結合、並べ替え、集計の後に元の位置が分からなければ、SELECT_ROW とキーを確認してください。

| REASON | 対処 |
|---|---|
| EMPTY_UNSUPPORTED | 新しい TRANSACTION または欠損値変換 |
| NOT_NULL_VIOLATION | 必須値と NULL 設定を確認 |
| INVALID_NUMBER, OUT_OF_RANGE | 数値形式、範囲、予約値を確認 |
| VALUE_TOO_LONG | UTF-8 のバイト長を確認。エラー収集時は切り詰めずに拒否 |
| COLUMN_COUNT_MISMATCH | 区切り文字、引用符、欠落フィールドを確認 |
| INVALID_DATETIME, INVALID_IP, INVALID_JSON | 日時、IP、JSON 形式を修正 |
| DUPLICATE_KEY | TARGET は既存キー、INPUT は先に受理された入力キー |
| TAG_LIMIT_VIOLATION, TAG_NOT_FOUND | 上下限と登録条件を確認 |

```sql
SELECT SELECT_ROW, COLUMN_NAME, DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS
WHERE REASON = 'DUPLICATE_KEY'
ORDER BY ERROR_NO;
```

重複検査では通過したキーをメモリに保持します。`MAX_QPX_MEM` を確認し、分割時はファイル間の重複も調べます。
