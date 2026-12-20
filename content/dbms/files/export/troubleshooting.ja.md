---
type: dbms
title: ファイル出力エラーの対処と結果の照合
weight: 120
toc: true
description: 既存ファイルとの競合、アップロード応答の消失、配列の長さ超過を切り分けて再試行方法を選びます。
nextstep: files/export/operations
aliases:
  - /dbms/dfe/troubleshooting/
  - /dbms-9.0/dfe/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

出力エラーの直後に同じ SQL を実行すると、すでに完成したファイルと競合したり、既存オブジェクトを置き換えたりする可能性があります。まず**どこまで完了したか**を確認します。

1. 元データを読む SELECT が失敗したら、先に [READ と入力元の権限](/ja/dbms/files/read/troubleshooting/)を確認します。
2. 出力中に失敗したら、保存先と `FORMAT`、`MODE` を確認します。
3. リモートの応答を受け取れなかった場合は[保存が完了したか](#remote-completion)を先に確認します。
4. ファイルが開けても結果が違う場合は、[NULL と型の保持規則](/ja/dbms/files/export/types/)と読み込み設定を照合します。

## 診断別の対処 {#export-diagnostics}

Linux、macOS、Windows の Standard Edition で利用できます。Parquet 出力には Arrow、HDF5 出力には HDF5 ライブラリ、リモート保存には libcurl を含むビルドが必要です。

[COPY の基本構文と書き込みモード](/ja/dbms/files/export/syntax/) · [出力形式別の使い方](/ja/dbms/files/export/formats/) · [権限と運用](/ja/dbms/files/export/operations/)

| 診断 | 対処 |
| --- | --- |
| INVALID_OPTION | 句の順序、モード、型、精度、別名、S3 オプションを確認します。 |
| ACCESS_DENIED | 入出力権限、接続先、認証情報の取得元、ファイル権限を確認します。 |
| DESTINATION_EXISTS | ローカルファイルが存在する場合や最後の条件付き作成で競合した場合は新しい名前を使います。 |
| STAGE · MODE REPLACE | ステージでは上書きできません。[新しい名前と WRITE を確認](/ja/dbms/files/stage/operations/#errors)します。 |
| LIMIT_EXCEEDED | クエリの範囲を絞るか、一時領域の上限と S3 のパート数を確認します。 |
| IO_ERROR | ディスク、エンコーディング、TLS、アップロードの応答を確認します。通常の HTTP 409、REPLACE の 409・412、S3 の途中段階での失敗はアップロードエラーです。 |
| COMPLETION_UNKNOWN | 保存済みの可能性があります。再試行前にオブジェクトの存在、内容、バージョンを確認します。 |

## リモートへの保存結果が不明な場合 {#remote-completion}

`COMPLETION_UNKNOWN` には受信側ですでにファイルを保存した場合も含まれます。

| 確認結果 | 次の対処 |
|---|---|
| 指定したキーまたはファイルがあり、件数と値が一致 | 処理済みバッチとして記録し、同じ要求を繰り返さないでください。 |
| 同名の以前のバッチがある、または内容が異なる | バッチ ID、期間、ストレージのバージョン、元データを照合して置き換えるか判断します。 |
| 最終出力先にファイルが存在しないことを確認 | 失敗原因を修正し、新しい出力先または条件付き作成で再試行します。 |

権限がなくて一覧を取得できない場合、ファイルが存在しないと判断しないでください。[S3 から再読み込み](/ja/dbms/files/export/s3/#write-and-verify) · [HTTPS アップロードの応答](/ja/dbms/files/export/https/)

## よくあるエラーの再現 {#reproduce-common-errors}

[09-errors.sql](/assets/dbms-9.0/dfe/sql/09-errors.sql)

[初めてのファイル保存](/ja/dbms/files/export/getting-started/)と [8 ファイルの作成](/ja/dbms/files/export/formats/)を終えてから、1 文ずつ試します。
既存ファイルとの競合、ローカルのモード指定の構文エラー、NPZ オプションの競合が順に発生します。

```sql
COPY (SELECT 2 AS id) TO FILE '/srv/export/hello.csv' FORMAT CSV;
COPY (SELECT 2 AS id) TO FILE '/srv/export/invalid.csv' FORMAT CSV MODE REPLACE;
SELECT * FROM READ('/srv/export/out.npz', 'format=npz',
                   'arrays_as_columns=true', 'array=id');
```

列名が重複すると INVALID_OPTION が発生します。2 番目の列には別の名前を付けてください。

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```

## 配列の保存と復元のエラー {#array-errors}

[配列実習](/ja/dbms/files/export/#array-lab)でファイルを作成し、[13-array-errors.sql](/assets/dbms-9.0/dfe/sql/13-array-errors.sql) を 1 文ずつ実行します。
COPY の失敗を確認したら実習テーブルを削除します。

```sql
CREATE LOG TABLE DOC_DEC (v DECIMAL(12,4)[3]);
COPY (SELECT v FROM DOC_DEC) TO FILE '/srv/export/reject.h5' FORMAT HDF5;
DROP TABLE DOC_DEC;
```

ここでの `ERR-02849 COPY INVALID_OPTION` は DECIMAL 配列が対象外のためです。精度を保つには各要素をスカラーの DECIMAL 列として出力します。

```sql
SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[2]');
```

```text
ERR-02848: READ LIMIT_EXCEEDED: ARRAY length exceeds 2
```

先頭行の 3 要素は `DOUBLE[2]` の上限を超えます。`DOUBLE[3]` に変更してください。テキスト形式ではフィールド名の大文字・小文字と JSON 配列構文も確認します。

- テキスト出力前に非有限値を確認します。2⁵³ を超える整数は丸めを防ぐため整数として読みます。
- HDF5 マスクや NumPy の長さ、オフセットが破損した場合は元データからファイルを再作成します。補助フィールドの削除や改名は避けてください。
- 大きな配列では[メモリと一時ディスク](/ja/dbms/files/export/operations/)の空きを確認し、範囲を絞って再実行します。
