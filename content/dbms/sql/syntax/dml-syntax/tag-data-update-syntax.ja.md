---
type: dbms
title: TAG の測定値を補正する
weight: 10
toc: true
description: タグ名と時間範囲で元の行を選んで値を補正し、メタデータの変更やロールアップの再集計と区別します。
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/tag-data-update-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/tag-data-update-syntax/
---

{{< dbms_since >}}

TAG テーブルの時系列データは、通常の `UPDATE` 文で変更します。
`UPDATE TAG TABLE` という別のキーワードは使用しません。

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0 から利用できます

Standard Edition でユーザーが作成した TAG テーブルを対象に実行します。まず変更したい値がどの列にあるかを確認してください。

| 変更する値 | 使用する構文 |
|---|---|
| 特定の時刻に誤って測定した温度や状態コード | `UPDATE ... SET ... WHERE` にタグと時刻の条件を指定 |
| センサーの設置場所・担当者 | [UPDATE ... METADATA](#metadata-update)にタグ条件を指定 |
| 集計済みの分・時間単位の値 | 元データを補正してから[ROLLUP_REBUILD](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)を実行 |

<a id="syntax"></a>

## 構文 {#syntax-2}

```text
UPDATE table_name
   SET data_column = expression [, data_column = expression ...]
 WHERE tag_selector
   AND time_condition
   [AND data_predicate ...];
```

`tag_selector` には、`name = ...`、`name IN (...)`、`name LIKE ...` 条件を使用できます。
`time_condition` には、BASETIME 列の等価、`BETWEEN`、両側範囲、片側範囲条件を使用できます。

<a id="examples"></a>

## 使用例 {#examples-2}

`sensor_tag` の名前と時刻の列は `name` と `time` です。`value` と `status` は数値列、`note` と `grade` は文字列の列です。各文を個別に実行します。データの準備が必要な場合は[誤った測定値を探して修正する実習](/ja/dbms/tables/tag/tag-data-update-correction/)から始めてください。

複数のタグの補正中にエラーが発生した場合、一部の対象にはすでに反映されている可能性があります。変更前の値を保存し、同じ条件で変更結果を確認して残りだけを再処理してください。

### 単一タグと時間範囲 {#single-tag-and-time-range}

7 月 1 日の 1 日全体を指定します。開始時刻は含み、翌日午前 0 時は除外します。当日に `TEMP-01` の行が複数あればすべて `value=110`、`status=1` に変更されます。

```sql
UPDATE sensor_tag
   SET value = 110,
       status = 1
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time <  TO_DATE('2026-07-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

### 複数タグ {#multiple-tags}

`BETWEEN` は両端を含みます。次の例では 23 時 59 分 59 秒**ちょうど**までを含みます。その後の 1 秒未満の値も修正する場合は、上の例のように翌日午前 0 時未満と指定してください。

```sql
UPDATE sensor_tag
   SET note = 'corrected'
 WHERE name IN ('TEMP-01', 'TEMP-02')
   AND time BETWEEN TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                AND TO_DATE('2026-07-01 23:59:59', 'YYYY-MM-DD HH24:MI:SS');
```

### LIKE とデータ列の述語 {#like-and-data-column-predicates}

```sql
UPDATE sensor_tag
   SET status = 7
 WHERE name LIKE 'TEMP-%'
   AND time >= TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND value > 100;
```

### CASE 式 {#case-expressions}

既存の行の値を読まない式だけを使えます。以下の定数条件は常に真なので、対象となった全行の `grade` が `HIGH` に変わります。`WHEN value > 100` のような判定は、前の例のように `WHERE` に移して対象を先に絞ります。

```sql
UPDATE sensor_tag
   SET grade = CASE
                 WHEN 1 = 1 THEN 'HIGH'
                 ELSE 'LOW'
               END
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

<a id="tag-data-update-predicate-bind"></a>

### NAME と TIME 条件でのバインドパラメーター {#bind-parameters-in-name-and-time-predicates}

`WHERE` 句でタグ名と BASETIME の条件値に位置パラメーター `?` または名前付きパラメーター `:name` を使えます。1 つの SQL 文の中で両方の形式を混在させないでください。

位置指定マーカーは、SQL の出現順に SET 値、タグ名、基準時刻をバインドします。

```sql
UPDATE sensor_tag
   SET value = ?,
       status = ?,
       note = ?
 WHERE name = ?
   AND time = ?;
```

名前付きマーカーは、SDK の名前指定 API で SQL の出現順に関係なく値を渡せます。

```sql
UPDATE sensor_tag
   SET value = :value,
       status = :status,
       note = :note
 WHERE name = :name
   AND time = :time;
```

同じプリペアドステートメントを再実行すると、新しくバインドした SET、NAME、TIME の値で対象行を選択します。
NAME パラメーターは `VARCHAR`、TIME パラメーターは `DATETIME` の型情報を保持します。条件に一致する行がなければ、エラーなしで影響行数 `0` を返します。

`? = name`、`:name = name`、`? = time`、`:time = time` のように、列が右側にある等価条件もサポートします。ただし、読みやすさのため列を左側に書く形式を推奨します。既存の許可された BASETIME 範囲条件の値の位置にも、マーカーを使用できます。

SDK 別の名前指定 API と位置番号規則は、[Named Bind Parameter](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

<a id="metadata-update"></a>

## タグ属性の変更 {#change-tag-attributes}

TAG のメタデータ列は、TAG データ UPDATE の SET 対象ではありません。メタデータは `UPDATE ... METADATA` 構文で変更します。

```sql
UPDATE sensor_tag METADATA
   SET location = 'zone-2',
       owner = 'ops'
 WHERE name = 'TEMP-01';
```

<a id="restrictions"></a>

## 変更範囲と制限 {#update-scope-and-limitations}

- WHERE 句にはタグの選択条件 1 つと、少なくとも 1 つの BASETIME 条件が必要です。`name =`、`name IN (...)`、`name LIKE ...` と、時刻の等値条件、BETWEEN、上限・下限の片方または両方を指定した時間範囲を組み合わせます。データ列の条件は `AND` で追加できます。
- `OR`、サブクエリ、集約式、タグや時刻の列を関数で囲んだ式は UPDATE の対象条件に使えません。
- `name`（PRIMARY KEY）、`time`（BASETIME）、メタデータ列、隠し列・システム列は、データ UPDATE の SET 対象にできません。
- SET 右辺は、定数、バインド変数、既存行の列を参照しない関数・演算式・`CASE`・NULL だけを使用できます。
  `value = value + 1` のように既存行の列を参照する式は許可されません。
- バインドパラメーターは値だけを置き換え、タグ選択条件、BASETIME 条件、SET 対象列の制約を変更しません。
- UPDATE では保存済みのロールアップ結果は自動補正されません。ロールアップを検索する前に `ROLLUP_REBUILD` で影響を受けた区間を再構築します。

<a id="related"></a>

## 関連ドキュメント {#related-documentation}

- [TAG UPDATE の WHERE・SET の制約](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/)
- [Named Bind Parameter](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)
- [ROLLUP_REBUILD syntax](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)
