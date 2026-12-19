---
type: dbms
title: VOLATILE の主キーと REDBLACK インデックス
weight: 60
toc: true
description: 機器 ID と機器名による検索を比較し、メモリを使ってでも追加するべきセカンダリインデックスを選びます。
nextstep: tables/volatile/operations-lifecycle
aliases:
  - /dbms/volatile-table-usage/index-performance/
  - /dbms/volatile-table-usage/red-black-index/
  - /dbms-9.0/volatile-table-usage/index-performance/
  - /dbms-9.0/volatile-table-usage/red-black-index/
---

{{< dbms_since >}}

機器 ID が 1 の行と、名前が `west device` の行を探します。ID は主キーインデックスで照会できます。名前でよく検索するなら、名前列に `REDBLACK` インデックスを追加できます。

通常の列にインデックスを追加しても [UPDATE と条件付き DELETE](/ja/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update) は主キーの等価条件だけを受け付けます。照会条件と変更条件を区別してください。

<a id="original-85-volatile-indexes"></a>
<a id="index-strategy-red-black"></a>

## サポートするインデックス {#supported-indexes}

`PRIMARY KEY`を宣言すると、キー検索用のインデックスが作成されます。一般列には`REDBLACK`インデックスを追加できます。 `BITMAP`と`KEYWORD`インデックスは、VOLATILE テーブルではサポートしていません。

次の例は、作成からクリーンアップまで順に実行できます。

```sql
CREATE VOLATILE TABLE ch10_index (
    id       INTEGER PRIMARY KEY,
    name     VARCHAR(20),
    status   VARCHAR(16)
);

CREATE INDEX ch10_index_name_idx
ON ch10_index(name) INDEX_TYPE REDBLACK;

INSERT INTO ch10_index VALUES (1, 'west device', 'ACTIVE');
INSERT INTO ch10_index VALUES (2, 'east device', 'INACTIVE');

SELECT id, name
FROM ch10_index
WHERE name = 'west device';

DROP INDEX ch10_index_name_idx;
DROP TABLE ch10_index;
```

結果は ID 1、名前 `west device` の 1 行です。複数の機器にこの名前が登録されていれば、通常のインデックスで同名のほかの機器も見つかります。1 行だけを識別するには主キーを使ってください。

## 設計基準 {#design-criteria}

- キーによる単一行の検索と更新には`PRIMARY KEY`を使用します。
- 一般列の等価・範囲条件を繰り返し使用する場合だけ、セカンダリインデックスを追加します。
- データだけでなくインデックスもメモリを使用するため、不要なインデックスは削除します。
- 実際のクエリ条件と行数を基準に、作成前後の応答時間とメモリを比較します。

構文の詳細は[インデックス構文](/ja/dbms/sql/syntax/index-syntax/)を参照してください。
