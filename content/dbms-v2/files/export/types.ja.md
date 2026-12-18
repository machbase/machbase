---
type: dbms-v2
title: ファイルの型、NULL、配列の保持
weight: 50
toc: true
original: /ja/dbms/dfe/types/
description: データ型に合う形式を選び、欠損値、精度、配列要素の順序、日付の意味が保たれているか確認します。
nextstep: files/export/formats
---

{{< dbms_since "v9.0.0" >}}

出力後は元の行数と列名に加えて次の項目を照合します。テキストと数値が混在するファイルを共有する場合、読み込みツールの自動型変換規則も確認します。

| 保持する情報 | 読み書きするときの基準 |
|---|---|
| SQL NULL と文字列 `NULL` | CSV の引用符と `null_values=NULL` を確認 |
| DECIMAL の精度とスケール | [Parquet](/ja/dbms-v2/files/export/formats/parquet/) を使用 |
| 数値 0 と欠損値 | [スカラーの NULL と NaN](#scalar-null) を比較 |
| 配列全体、空配列、NULL の要素 | [数値配列の例](#numeric-arrays)で構造と長さを確認 |
| 外部ツールで使う各軸の値 | [HDF5 の軸別の列](#hdf5-array)を使用 |
| 秒の小数部と現地の時計の値 | [日付・時刻の保存型](#file90)を確認 |

UTF-8 テキストの改行は LF です。DECIMAL は固定小数点、DATETIME は秒の小数部 9 桁の UTC ISO 時刻、バイナリは小文字の 16 進数で出力します。
不正な UTF-8 や有限でない浮動小数点数は保存前にエラーになります。

## CSV / TSV {#csv--tsv}

次の表は `header=true` と `null_values=NULL` を指定し、`allow_quoted_nulls` はデフォルトのままにした場合です。

| ファイル内のフィールド | 読み込んだ値 |
|---|---|
| `NULL` | SQL NULL |
| `"NULL"` | 長さ 4 の文字列 |
| `""` | 長さ 0 の文字列 |
| `0` | 数値型で読むと 0 |

引用フィールド内の二重引用符は 2 つ重ねます。[空の値を保持する場合と NULL に変換する場合](/ja/dbms-v2/files/read/formats/csv/#empty-load)を比較してください。

## JSON / JSONL {#json--jsonl}

SQL NULL は JSON の null です。DECIMAL、DATETIME、バイナリは JSON 文字列です。キーが各列を識別できるように別名を付けます。

## NPY、NPZ、HDF5 のスカラーの欠損値と精度 {#scalar-null}

[mixed.csv](/ja/dbms-v2/files/export/getting-started/) · v に NULL があるため float64 に昇格します。
nan_as_null=true で NULL を復元します。通常の NaN も欠損扱いになります。NULL を含む文字列には Parquet を使用してください。

| SQL 型 | 保存規則 |
| --- | --- |
| 整数 | NULL がなければビット幅と符号を保持します。NULL があれば有効なすべての値を float64 で正確に表せる必要があります。 |
| FLOAT, DOUBLE | 幅を保持します。NaN と SQL NULL の混在はエラーです。 |
| DATETIME | NumPy → `datetime64[ns]`, NaT / HDF5 → UTC epoch INT64 ns, `units`, `_FillValue` |
| VARCHAR, TEXT, DECIMAL | NumPy は固定幅 Unicode、HDF5 は可変長 UTF-8 です。DECIMAL は固定小数点文字列で、NULL は拒否されます。 |
| BINARY | NumPy は同じ長さ、HDF5 は可変長のバイト配列です。NULL は拒否されます。 |

NULL と同じ列にある場合、`9007199254740993`は正確に変換できず失敗し、`9007199254740994`は成功します。最終行で初めて NULL が現れても先行する値を検査します。
行を除外してよいときだけ WHERE v IS NOT NULL を使用します。

[READ](/ja/dbms-v2/files/read/read-options/) · [出力形式別の使い方](/ja/dbms-v2/files/export/formats/) · [DFQ と DFE によるファイル変換](/ja/dbms-v2/files/export/conversion/)

## 数値配列の保存と復元 {#numeric-arrays}

Machbase 9.0 Standard Edition では、センサー波形のように 1 行に複数の測定値が含まれる数値配列を `COPY` で保存し、`READ` で読み直せます。
配列 1 つを 1 列に格納し、ID などのスカラー値と複数の配列を同じ行に保存できます。

| 要素の種類 | 対応型 |
|---|---|
| 符号付き整数 | SHORT, INTEGER, LONG |
| 符号なし整数 | USHORT, UINTEGER, ULONG |
| 浮動小数点数 | FLOAT, DOUBLE |

`DECIMAL` 配列は保存できません。スカラーの DECIMAL には各形式の規則が適用されます。 [BINARY](#scalar-null) はバイト列を保存します。

**保存するデータの選択**

行ごとに配列を保存するには `SELECT id, a` を使います。各測定値を別々の列に保存するには `SELECT id, a[0], a[1], a[2]` とします。

<figure class="v2-figure">
<figcaption>要素が NULL、空の配列、配列全体が NULL の違い</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="1 行目の 3 要素のうち中央が NULL です。残りの行は空の配列、配列全体が NULL、要素が 2 個の配列です。" viewBox="0 0 760 246" xmlns="http://www.w3.org/2000/svg">
<title>センサー配列の長さと欠損値</title>
<text x="71" y="30" class="flow-label">ID</text>
<text x="201" y="30" class="flow-label">A[0]</text><text x="319" y="30" class="flow-label">A[1]</text><text x="437" y="30" class="flow-label">A[2]</text>
<text x="616" y="30" class="flow-label">ARRAY_LENGTH(A)</text>
<g fill="var(--tint)"><rect x="148" y="46" width="106" height="34" rx="7"/><rect x="384" y="46" width="106" height="34" rx="7"/><rect x="148" y="184" width="106" height="34" rx="7"/><rect x="266" y="184" width="106" height="34" rx="7"/></g>
<rect x="266" y="46" width="106" height="34" rx="7" fill="var(--sand)"/>
<rect x="148" y="92" width="342" height="34" rx="7" fill="var(--wash)" stroke="var(--line)"/>
<rect x="148" y="138" width="342" height="34" rx="7" fill="var(--sand)"/>
<rect x="384" y="184" width="106" height="34" rx="7" fill="var(--wash)" stroke="var(--line)" stroke-dasharray="4 4"/>
<text x="71" y="69">1</text><text x="71" y="115">2</text><text x="71" y="161">3</text><text x="71" y="207">4</text>
<text x="201" y="69">1</text><text x="319" y="69">NULL</text><text x="437" y="69">3</text>
<text x="319" y="115">[] · 要素なし</text><text x="319" y="161">NULL · 配列なし</text>
<text x="201" y="207">1</text><text x="319" y="207">2</text><text x="437" y="207" class="flow-detail">範囲外</text>
<text x="616" y="69">3</text><text x="616" y="115">0</text><text x="616" y="161">NULL</text><text x="616" y="207">2</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>ID 1 · 長さ 3</strong><br>[1, NULL, 3] の NULL も 1 つの位置を占めます。</div>
<div><strong>ID 2 · 長さ 0</strong><br>[] は要素がない配列です。</div>
<div><strong>ID 3 · 長さ NULL</strong><br>配列自体が NULL です。</div>
<div><strong>ID 4 · 長さ 2</strong><br>[1, 2] に 3 番目の位置はありません。</div>
</div>
<p>1 列だけでは配列の状態がわかりません。配列と実際の長さを一緒に読み、NULL の要素と位置自体がない場合を区別します。</p>
</figure>

### センサー配列を HDF5 に保存する {#sensor-example}

`DOUBLE[3]` の 3 は各行に保存できる要素数の上限です。[形式別の配列例](/ja/dbms-v2/files/export/formats/#array-formats)の入力テーブルだけが必要な場合は、次の CREATE 1 文と INSERT 4 文だけを実行してください。`10-array-export.sql` を実行済みの場合、テーブルは削除されてファイルが残っています。`11-array-read.sql` で確認します。

DB サーバーで書き込み可能な `/srv/export` ディレクトリ、新しいファイル名、未使用のテーブル名を用意します。

```sql
CREATE LOG TABLE DOC_SENSOR (id INTEGER, a DOUBLE[3]);
INSERT INTO DOC_SENSOR VALUES (1, [1, NULL, 3]);
INSERT INTO DOC_SENSOR VALUES (2, []);
INSERT INTO DOC_SENSOR VALUES (3, NULL);
INSERT INTO DOC_SENSOR VALUES (4, [1, 2]);

COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.h5' FORMAT HDF5;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

`ARRAY_LENGTH` は配列の実際の位置数を返します。最初の行は NULL 要素も含めて長さ 3 です。空配列の長さは 0、配列自体が NULL なら長さも NULL です。
最後の行には要素を 2 個だけ保存しています。

[他の出力形式](/ja/dbms-v2/files/export/formats/#array-formats)を試す場合はテーブルを残し、終了後に次の文で削除します。

```sql
DROP TABLE DOC_SENSOR;
```

### NPY・NPZ から特定の軸だけを取り出す {#numpy-fields}

第 2 軸の測定値がない理由を調べるには、配列全体と長さを一緒に確認します。[入力・出力・再読み込み・後片付け用 SQL](/assets/dbms-v2/ja/array-fields.sql)で新しい実習テーブル `V2_AXES` と出力パスを確認してください。
この例は上の `DOC_SENSOR` と**入力順序と長さが異なります**。サーバーが読み書きできる実習用ディレクトリで `axes.npy` と `axes.npz` が未使用か確認します。
ファイルの結合も試す場合、`more.npy` と `more.npz` にも新しい名前を使ってください。

```sql
CREATE LOG TABLE V2_AXES (id INTEGER, a DOUBLE[4]);
INSERT INTO V2_AXES VALUES (1, [1, NULL, 3, 4]);
INSERT INTO V2_AXES VALUES (2, NULL);
INSERT INTO V2_AXES VALUES (3, [5]);
INSERT INTO V2_AXES VALUES (4, []);
EXEC TABLE_FLUSH(V2_AXES);

COPY (SELECT id, a FROM V2_AXES ORDER BY id)
TO FILE '/srv/export/axes.npy' FORMAT NPY;
COPY (SELECT id, a FROM V2_AXES ORDER BY id)
TO FILE '/srv/export/axes.npz' FORMAT NPZ;
```

#### 配列と長さをまとめて確認する {#check-arrays-and-their-lengths-together}

```sql
SELECT id, a, ARRAY_LENGTH(a) AS len, a[0], a[1], a[3]
FROM READ('/srv/export/axes.npy', 'format=npy')
ORDER BY id;
```

| ID | A | 長さ | A[0] | A[1] | A[3] |
|---:|---|---:|---:|---:|---:|
| 1 | `[1, NULL, 3, 4]` | 4 | 1 | NULL | 4 |
| 2 | NULL | NULL | NULL | NULL | NULL |
| 3 | `[5]` | 1 | 5 | NULL | NULL |
| 4 | `[]` | 0 | NULL | NULL | NULL |

`A[1]` だけを見ると、4 行とも NULL です。1 行目は**第 2 要素の位置はあるが値が欠損**し、2 行目は配列自体が NULL です。3 行目は実際の長さが 1 なので第 2 要素がありません。
4 行目は長さ 0 の配列です。長さをそろえるためのパディングを測定値 0 と解釈しないでください。

#### 選んだ軸だけを列に取り出す {#return-only-selected-axes-as-columns}

次の NPY 例で `x`、`y`、`w` はそれぞれ要素 0、1、3 を指します。要素 2 は選択しません。

```sql
SELECT id, x, y, w
FROM READ('/srv/export/axes.npy', 'format=npy',
          'project.id=id', 'project.x=a[0]', 'project.y=a[1]', 'project.w=a[3]',
          'type.x=DOUBLE', 'type.y=DOUBLE', 'type.w=DOUBLE')
ORDER BY id;
```

1 行目は `(1, 1, NULL, 4)`、3 行目は `(3, 5, NULL, NULL)` です。指定位置の NULL と長さ不足を区別するには、最初のクエリで配列全体を読み込んでください。

#### NPZ 内の配列を列として結合する {#combine-npz-arrays-as-columns}

```sql
SELECT id, a, ARRAY_LENGTH(a) AS len, a[0], a[1], a[3]
FROM READ('/srv/export/axes.npz', 'format=npz', 'arrays_as_columns=true')
ORDER BY id;

SELECT COUNT(*) AS named_rows
FROM READ('/srv/export/axes.npz', 'format=npz',
          'arrays_as_columns=true', 'filename=true')
WHERE filename IS NOT NULL;
```

最初の結果は上の NPY の表と同じです。最後のクエリの 4 はファイル名のある**行数**です。ファイルは 1 つだけです。

#### 列が 1 つ多い別のファイルを結合する {#numpy-union}

新しい測定値には設備の区画を表す `k` 列を追加しました。NPY 同士、NPZ 同士のように同一形式の 2 ファイルを読みます。デフォルトの `union_by_name=true` を使い、共通の列では型と配列宣言をそろえてください。
両ファイルで `DOUBLE[4]` と宣言していても、実際の配列の長さは行ごとに異なって構いません。

```sql
CREATE LOG TABLE V2_AXES_EXTRA (id INTEGER, k INTEGER, a DOUBLE[4]);
INSERT INTO V2_AXES_EXTRA VALUES (5, 20, [3]);
EXEC TABLE_FLUSH(V2_AXES_EXTRA);

COPY (SELECT id, k, a FROM V2_AXES_EXTRA)
TO FILE '/srv/export/more.npy' FORMAT NPY;
COPY (SELECT id, k, a FROM V2_AXES_EXTRA)
TO FILE '/srv/export/more.npz' FORMAT NPZ;

SELECT id, k, a
FROM READ('/srv/export/axes.npy', '/srv/export/more.npy', 'format=npy')
ORDER BY id;
SELECT id, k, a
FROM READ('/srv/export/axes.npz', '/srv/export/more.npz',
          'format=npz', 'arrays_as_columns=true')
ORDER BY id;
```

| ID | k | a |
|---:|---:|---|
| 1 | NULL | `[1, NULL, 3, 4]` |
| 2 | NULL | NULL |
| 3 | NULL | `[5]` |
| 4 | NULL | `[]` |
| 5 | 20 | `[3]` |

2 つのクエリの結果は同じです。初めの 4 行は元ファイルに `k` 列がないため NULL です。ID 5 の `k` だけが 20 です。`union_by_name=false` にすると、列数や列順の異なる入力が拒否される場合があります。
複数のファイルを照合するときは共通キーと `filename` を一緒に確認します。

#### 後片付け {#clean-up}

実習で作成したテーブルだけを削除します。2 番目のファイルの実習を省いた場合は、最初の削除文も省いてください。再度試すときは出力ファイル名も変えます。

```sql
DROP TABLE V2_AXES_EXTRA;
DROP TABLE V2_AXES;
```

### 配列の要素を HDF5 の別々の列に保存する {#hdf5-array}

3 軸の値を別々に保存するには `A[0]` のように配列名の後に 0 から始まる要素番号を付けます。行を区別できるよう `ID` も保存します。未使用のテーブル名と、サーバーで書き込める新しいパスを指定してください。

```sql
CREATE LOG TABLE DOC_AXES (ID INTEGER, A DOUBLE[3]);
INSERT INTO DOC_AXES VALUES (1, [1,10,100]);
INSERT INTO DOC_AXES VALUES (2, [2,20,200]);
INSERT INTO DOC_AXES VALUES (3, [3,30,300]);

COPY (
    SELECT ID, A[0], A[1], A[2]
    FROM DOC_AXES
)
TO FILE '/tmp/doc_axes.h5' FORMAT HDF5;
```

ファイルには `ID` と 3 つの DOUBLE 列ができます。別名を付けていないので `A[0]` がそのまま列名になります。読み直すときは `"A[0]"` のように列名全体を二重引用符で囲みます。

```sql
SELECT ID, "A[0]", "A[1]", "A[2]"
FROM READ('/tmp/doc_axes.h5', 'format=hdf5', 'group=/')
ORDER BY ID;

DROP TABLE DOC_AXES;
```

| ID | `A[0]` | `A[1]` | `A[2]` |
|---:|---:|---:|---:|
| 1 | 1 | 10 | 100 |
| 2 | 2 | 20 | 200 |
| 3 | 3 | 30 | 300 |

この方法では選んだ要素の値を保持できます。元の配列構造や長さはファイルに残りません。例えば要素が 2 個の行では `A[2]` が NULL になります。長さが行によって違う場合は出力する位置を先に確認してください。

## ファイルでの型の保持 {#file90}

{{< dbms_since "v9.0.0" >}}

| SQL | CSV, TSV, JSON, JSONL | Parquet | NPY, NPZ | HDF5 |
|---|---|---|---|---|
| BOOLEAN | true / false | bool | bool | enum |
| DATE | YYYY-MM-DD | date32 | datetime64[D] | ISO |
| TIME | HH:mm:ss.fffffffff | time64[ns] | timedelta64[ns] | ISO |
| TIMESTAMP WITHOUT TIME ZONE | YYYY-MM-DD HH:mm:ss.fffffffff | ISO + metadata | Unicode | ISO + metadata |

Standard Edition で Parquet に保存して読み戻します。サーバーで書き込み可能な未使用のパスを両方の文に指定します。

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at,
             CAST('2024-02-29 09:30:00' AS TIMESTAMP WITHOUT TIME ZONE) AS booked)
TO FILE '/tmp/doc90_schedule.parquet' FORMAT PARQUET;
SELECT * FROM READ('file:///tmp/doc90_schedule.parquet');
```

結果は `true`、`2024-02-29`、`09:30:00.123456789`、`2024-02-29 09:30:00.000000000` です。
予約日時には時差が付きません。NULL を含む BOOLEAN は NumPy と HDF5 で 0、1、NaN として保存します。
