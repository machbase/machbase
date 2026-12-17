---
type: docs
title: '12.11 トラブルシューティングとサポート範囲'
weight: 110
toc: true
aliases:
  - /dbms-9.0/dfq/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

エラー名、発生段階、ファイル、target、rowを合わせて確認します。無条件にskipしたり、
型をVARCHARに変えたりする前に、元データの意味を確認してください。

| 症状・エラー | 確認と対処 |
|---|---|
| ACCESS_DENIED | 実行ユーザーとcatalogのディレクトリまたはリモートendpoint権限 |
| IO_ERROR | サーバーOS権限、サーバーパス、通常ファイルかどうか |
| UNSUPPORTED_FORMAT | 実際の形式とreader対応。formatを明示して診断 |
| UNSUPPORTED_ENCODING | 元の符号化。UTF-32 BOMなどは非対応のため変換して取り込む |
| INVALID_OPTION | オプション名、大小文字、モード、値、重複 |
| OPTION_CONFLICT | 位置引数/source/sourcesの混在、profile固定設定との重複 |
| UNKNOWN_TARGET | mode=listが返したtarget名をそのまま使ったか |
| ROW_NOT_FOUND | rowの示す親行があるか。WHERE・ソート後の番号ではない |
| SCHEMA_UNAVAILABLE | 空入力、標本不足、対象選択。スキーマを明示するか標本を増やす |
| SCHEMA_CHANGED / SCHEMA_MISMATCH | 構造、複数ファイルの型、対象を確認して再prepare |
| NATIVE_VALUE_UNREPRESENTABLE | NULL予約値、長さ、dtype、NULなどnativeの表現境界 |
| FIELD_NOT_FOUND / MISSING_VALUE | 元のパスと出力別名、欠落フィールド、配列位置 |
| CORRUPT_DATA | framing、圧縮、CRC、構造。破損を正常な空結果と扱わない |
| LIMIT_EXCEEDED | レコード、列、展開・作業予算。チャンク・選択フィールドを利用 |
| SOURCE_CHANGED / MAPPING_CHANGED | 再照会tokenと実際の原本・解釈設定 |
| SNAPSHOT_UNAVAILABLE | サーバー、DB、context、sourceアドレスの寿命と権限 |
| CANCELED | キャンセルまたは切断で中止。部分結果を成功と扱わない |

各コードの意味は[READエラーコード](../../reference/error-codes/#read-error-codes)を参照してください。

## MCAP のメッセージ件数と本文エラー {#mcap-decode-errors}

**件数だけではすべての本文が正常かどうかは判断できません。** [集計の実習](../formats/mcap/#count-messages)の `invalid-length.mcap` は実際には4バイトの配列長を 8 と記録したメッセージを1件含みます。各文を個別に実行してください。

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

既定の照会は CDR 配列の範囲を確認します。`decode=auto` は共通メッセージ行でデコード状態を示し、`decode=none`
は本文を解釈しません。本文が必要な場合は対象フィールドを直接照会し、結果とエラーを確認します。

この違いは本文エラーに関するものです。コンテナ、CRC、メッセージインデックスの破損は元ファイルを確認します。最後に正常な `frame.mcap` を再照会し 201 件を確認します。

[06-errors.sql](/assets/dbms-9.0/dfq/mcap-count/06-errors.sql)

## BINARY の照会と画像ファイルの問題を解決する {#binary-errors}

[バイナリ実習](../#binary-lab)の `06-errors.sql` は1文ずつ実行します。両方とも `ERR-02848` を返します。最初の文は Parquet LIST
全体、次の文は2番目のメッセージの4,000要素が上限16を超えるため失敗します。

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
| `NATIVE_VALUE_UNREPRESENTABLE` | バイトを復元できる子フィールドを選ぶか、型指定を省略します。 |
| `LIMIT_EXCEEDED` | 例では `DOUBLE[4000]` に変更します。BINARY は[サイズとリーダーの上限](../operations/#binary-size)を確認します。 |
| JPEG・PNG が開かない | [SDK](../clients/#save-images) で `data` だけを保存します。CDR ヘッダーや16進文字列が混入していないか確認します。 |
| 添付がない | [カメラトピック](../formats/mcap/#mcap-images)も確認します。 |
| `sensor_msgs/msg/Image` | 生の画素を `width`、`height`、`encoding`、`step` で解釈します。 |
| 動画が再生できない | H.264 メッセージの場合はフレーム順、コーデック、コンテナを確認します。 |
| 一部しか受信できない | SDK の受信長を `LENGTH`、添付の `SIZE` と比較します。CDR 長が不正な場合は元データを確認します。 |

## 一覧の一部のファイルで失敗する場合 {#multi-errors}

`source[2]` は入力一覧の2番目のファイルです。[実習環境](../remote-read/#multi-lab) の `multi-errors.sql` から次の3文を個別に実行します。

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
| `UNSUPPORTED_FORMAT` · `source[2] format parquet is incompatible with csv` | [CSV と Parquet を別々に読み UNION ALL で結合](../remote-read/#https-union)します。 |
| `UNSUPPORTED_FORMAT` · `source[2] format unknown or ambiguous` | 2番目の内容を確認し、全件が同じ形式の場合に限り `format=` を指定します。 |
| `CORRUPT_DATA` | `format=parquet` はファイルを変換しません。破損した2番目のオブジェクトを交換します。 |

`INVALID_OPTION` ではスキームの混在やパスの重複、`OPTION_CONFLICT` では `sources=` の重複を確認します。`SCHEMA_UNAVAILABLE` では[形式別の結合規則](../multiple-files/#format-rules)を確認します。

`ACCESS_DENIED` では[各接続先と認証情報の権限](../operations/#list-privileges)、`IO_ERROR` と HTTP 404 ではファイルの存在を確認します。同じオプションで1件ずつ読み直すと原因を絞り込めます。

## サポート表

| 形式 | 主な対象 | 配列・入れ子 | 主な制約 |
|---|---|---|---|
| CSV/TSV | rows | 文字列セルを自動構造化しない | 符号化、型、レコード予算 |
| JSON/JSONL | rows/document | オブジェクトと配列 | records、物理行、親行の区別 |
| Parquet | rows | STRUCT/LIST/MAP | 複数ファイルは同じ宣言スキーマ |
| NPY/NPZ | rows / 配列 | dtypeとshape | 第1軸の行、NPZ memberの選択 |
| MCAP | messages/topics/schemas/attachments/metadata | 対応するpayload解釈 | 全メッセージcodec・センサー型への対応ではない |
| HDF5 | dataset/group | dtype、shape、compound | 外部リンク、VDS、pluginは対象外 |
| LeRobot | steps/episodes/tasks/media | 配列とメディア参照 | v2.1/v3.0のroot 1つ、メディアデコードは対象外 |

DFQはStandard Editionの機能です。Clusterの分散ファイル読み取りには対応しません。
利用する配布版のHELP、inspect、capability、形式別の説明でreaderとオプションを確認します。
Arrowライブラリが含まれていても、独立したArrowファイルreaderが提供されるわけではありません。
YAML、ROS bag、Zarrなどの予定・関連形式をサポート一覧に加えないでください。

on_error=skipは、一部readerの完全なレコードのエラー回復だけに使います。
ParquetとLeRobotはskipを許可しません。I/O、リソース、キャンセル、境界を復元できない破損は
クエリを中止します。[形式別のエラー例](../formats/)は正常系ファイルと分けて実行します。

## 実行環境

StandardのLinux x86-64・ARM64、macOS x86-64・ARM64、Windows UCRT64で、必要なreaderを
含むパッケージを使用します。Parquet、LeRobot、HDF5は各readerを有効にした配布が必要です。
Windowsではドライブ付きのサーバー絶対パスを使います。プラットフォーム名だけで、
各形式のcodec、plugin、メディアの対応範囲を拡大解釈しないでください。

LinuxのParquet配布はglibc 2.17以降、HDF5はglibc 2.27以降を対象とします。
macOSの対応readerは11.0以降が対象です。実際のパッケージにreaderが含まれるか確認します。

## リモートREADのエラー対処 {#remote-read-errors}

| 症状 | 確認と対処 |
|---|---|
| INVALID_OPTION・オプション競合 | スキーム、source=、プロトコル別オプション。ftps://でsource.ftp.tls=noneを外す |
| ACCESS_DENIED | 実行ユーザーの実際のスキーム・ホスト・ポート・認証元。S3変換先、VIEW実行者、redirect、REVOKE |
| AWSリージョン・プロファイル・キー不足、.netrc設定エラー | サーバーのファイル・環境変数、キーの組、一時トークン、対象FTPのmachine。異なる認証元のキーを混ぜない |
| HTTP 403・事前署名期限切れ | 権限、署名リージョン、サーバー時刻。期限切れはURLを再発行 |
| HTTP 404 | パス、バケット・キー、percent-encoding、実際のendpoint |
| HTTPS・FTPS証明書エラー | 信頼CA、証明書名、有効期間 |
| SOURCE_CHANGED | 期待SHA-256と原本の一致。新しい原本を読むなら再探索したrevisionで実行 |
| LIMIT_EXCEEDED・IO_ERROR | 全ファイルサイズ、SQL文の上限、DBS_PATHの権限・空き容量。中断や不完全な応答も確認 |

実習で生成する`/tmp/dfq-read-lab/sql/errors.sql`では、存在しないファイル、
不正なTLSオプション・CA、revision不一致、不正なS3オプションを比較します。
先に正常なクエリを確認し、エラーSQLは1文ずつ実行してください。

## DFE · COPY

READは10種類、COPY出力は8種類です。MCAPとLeRobotは入力専用です。

[13.12 トラブルシューティングと制限事項](/ja/dbms/dfe/troubleshooting/)

## 拒否行の修正 {#load-errors}

[12.13](../validate-load/) · [V$INSERT_ERRORS](../../reference/system-catalog/virtual-table-full/#insert-errors)

SOURCE と START_LINE でファイル位置を探します。1 レコードが複数行にまたがる場合があります。結合、整列、集計で原本位置が不明なら SELECT_ROW とキーを確認します。

| REASON | 対処 |
|---|---|
| EMPTY_UNSUPPORTED | 新しい TRANSACTION または欠損値変換 |
| NOT_NULL_VIOLATION | 必須値と NULL 設定を確認 |
| INVALID_NUMBER, OUT_OF_RANGE | 数値形式、範囲、予約値を確認 |
| VALUE_TOO_LONG | UTF-8 バイト数を確認。エラー収集時は切り詰めず拒否 |
| COLUMN_COUNT_MISMATCH | 区切り文字、引用符、欠落列を確認 |
| INVALID_DATETIME, INVALID_IP, INVALID_JSON | 日時、IP、JSON 形式を修正 |
| DUPLICATE_KEY | TARGET は既存キー、INPUT は先に通過したキー |
| TAG_LIMIT_VIOLATION, TAG_NOT_FOUND | 上下限と登録条件を確認 |

```sql
SELECT SELECT_ROW, COLUMN_NAME, DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS
WHERE REASON = 'DUPLICATE_KEY'
ORDER BY ERROR_NO;
```

重複検査では通過したキーをメモリに保持します。`MAX_QPX_MEM` を確認し、分割時はファイル間の重複も調べます。
