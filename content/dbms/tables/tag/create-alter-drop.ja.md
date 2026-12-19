---
type: dbms
title: TAG テーブルの作成・変更・削除
weight: 30
toc: true
description: 時間軸と距離軸の基本 DDL を比較し、METADATA の変更と ROLLUP の依存関係を確認します。
nextstep: tables/tag/data-input-mutation
aliases:
  - /dbms/tag-table-usage/create-alter-drop/
  - /dbms-9.0/tag-table-usage/create-alter-drop/
---

{{< dbms_since >}}

最初の 2 列は**対象名と測定軸**です。名前の直後に測定値を置くとその位置が軸として解釈され、作成に失敗します。温度履歴には `BASETIME`、配管検査には `BASEDISTANCE` を置き、値は 3 列目から定義してください。

| 実習対象 | 作成直後の確認事項 |
|---|---|
| `ch5_tag_ddl` | 時刻ごとの `value`、センサーごとの `location`、代表値の統計に使う `SUMMARIZED` |
| `ch5_distance_ddl` | 小数の距離 `distance` と測定値 `value`。時間ベースの ROLLUP は使用不可 |

<a id="original-85-creating-tag-tables"></a>

## TAG テーブルの作成 {#create-a-tag-table}

TAG テーブルの先頭 2 列には決まった役割があります。名前の列と軸の列は省略できず、順序を変えたり別の位置に指定したりすると作成に失敗します。

| 列の位置 | 用途と特性 |
| --- | --- |
| 1 番目 | タグ名です。`VARCHAR` 列に `PRIMARY KEY` を指定し、ほかの型は使えません。センサー、設備、検査回など繰り返し観測する対象を識別します。同じタグ名で複数の DATA 行を入力できるため、リレーショナルテーブルの行ごとの一意キーとは役割が異なります。 |
| 2 番目 | 観測値を時刻、距離、位置の順に並べて照会するための軸です。時間軸では `DATETIME BASETIME`、距離軸では `DOUBLE`、`LONG`、`ULONG` のいずれかに `BASEDISTANCE` を指定します。1 つの TAG テーブルで定義できるのは時間軸か距離軸のどちらか 1 つです。 |
| 3 番目以降 | 温度、圧力、状態、品質コードなど観測ごとに変わる DATA 列です。数値型、`VARCHAR`、`DATETIME`、JSON、数値 ARRAY、BINARY を使えます。DATA 列からタグを代表する値を 1 つ選んで `SUMMARIZED` を指定すると、タグごとの値の統計や自動 ROLLUP の基準にできます。指定は任意で、3 番目の列だけに指定できます。 |

ARRAY は名前列、軸列、`SUMMARIZED`列には使用できず、それ以外の DATA 列で使用します。LOG テーブルとは異なり、TAG テーブルの DATA 列では`TEXT`、`CLOB`、`BLOB`を使用できないため、長い文字列は`VARCHAR`、バイナリデータは`BINARY`で保存します。
型の表記と値の範囲は[データ型リファレンス](/ja/dbms/sql/types/)を参照してください。

タグごとに 1 回だけ格納する属性は、上記の列とは別に `METADATA` 句で宣言します。以下の時間軸の例では `location` が該当します。

次の 2 テーブルはこのページの独立した実習用です。同名のオブジェクトが存在しないことを確認して順に実行します。データの意味に合わせて時間軸または距離軸を選びます。距離軸の TAG では ROLLUP を使えません。

### 時間軸の TAG {#time-based-tag}

```sql
CREATE TAG TABLE ch5_tag_ddl (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
) METADATA (
    location VARCHAR(64)
);
```

`SUMMARIZED` を指定すると 2 つの効果があります。まず、タグごとの STAT ビューに `MIN_VALUE` や `MAX_VALUE` など、この列を基にした値の統計が蓄積されます。`SUMMARIZED` 列がなければ STAT に残るのは行数と軸の範囲だけで、値の統計は保存されません。
もう 1 つは、`WITH ROLLUP` による自動作成と JSON 文書全体の ROLLUP がこの列を対象にすることです。

通常の数値 ROLLUP は `CREATE ROLLUP ... ON table(column)` で列を直接指定するため、`SUMMARIZED` がなくても作成できます。
値の統計が不要で ROLLUP も個別に作成する予定なら省略できます。指定できる型は対応する数値型と JSON です。ROLLUP の作成条件は [ROLLUP 対象テーブルの設計](/ja/dbms/tables/rollup/target-tag-table-design/)を参照してください。

場所や単位のようにタグごとに 1 回保存する属性は `METADATA`、測定ごとに変わる値は通常のデータ列に定義します。

### 距離軸の TAG {#distance-based-tag}

```sql
CREATE TAG TABLE ch5_distance_ddl (
    name     VARCHAR(32) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE
);
```

小数の距離値には`DOUBLE`、整数の軸には値の範囲に応じて`LONG`または`ULONG`を使用します。

## TAG テーブルの変更 {#alter-a-tag-table}

この節の METADATA ADD/DROP 実習は Standard Edition を前提とします。TAG データ列の任意の変更には制限があります。
スキーマを拡張する場合は、まず新しいテーブルへの移行を検討してください。メタデータ列はサポートされる構文で追加・削除できます。

```sql
ALTER TABLE ch5_tag_ddl
    METADATA ADD COLUMN (team VARCHAR(32));

ALTER TABLE ch5_tag_ddl METADATA
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE ch5_tag_ddl
    METADATA DROP COLUMN (team);

ALTER TABLE ch5_tag_ddl METADATA
    DROP COLUMN (limits);
```

Standard Edition では TAG METADATA に数値 ARRAY 列を追加できます。既存のタグには指定した既定値 `[0.0000, NULL]` が設定されます。
変更後の DATA 入力で自動登録されたタグにはこの既定値が再適用されず、配列全体が NULL になります。[2 つのタグの比較](/ja/dbms/tables/tag/tag-metadata/#meta-array-default)で、1 要素だけが NULL の配列との違いを確認できます。

TAG DATA の通常の ARRAY 列は`CREATE TABLE`で宣言できますが、ALTER では追加できません。TAG METADATA ARRAY にはインデックスが自動作成されず、明示的なインデックスもサポートされません。
詳細は[TAG メタデータ](/ja/dbms/tables/tag/tag-metadata/)と [数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

データのある運用テーブルでは、変更前に依存クエリ、SDK の列順序、再入力経路を確認します。ALTER 後は`DESC ch5_tag_ddl;`と METADATA の検索で変更結果を確認します。

## TAG テーブルの削除 {#drop-a-tag-table}

`DROP TABLE`は生データとメタデータをまとめて削除します。ROLLUP などの依存オブジェクトがある場合は、先に依存関係に従って削除する必要があります。
TAG の`DROP TABLE ... CASCADE`は関連する ROLLUP も削除できるため、単純な後片付けの標準コマンドにはしません。Custom ROLLUP の対象テーブルについては、別途依存関係の制約も確認します。

```sql
DROP TABLE ch5_distance_ddl;
DROP TABLE ch5_tag_ddl;
```

正確な属性、許容範囲、DDL は [DDL 構文リファレンス](/ja/dbms/sql/syntax/ddl-syntax/)を参照してください。

### 関連する実習 {#related-exercises}

- [TAG テーブル構造とスキーマ](/ja/dbms/tables/tag/table-structure-schema/)
- [TAG データの入力と変更](/ja/dbms/tables/tag/data-input-mutation/)
- [TAG メタデータ](/ja/dbms/tables/tag/tag-metadata/)
