---
type: dbms
title: LOOKUP の JSON 設定の取得と条件付き更新
weight: 120
toc: true
description: センサーの単位、アラームレベル、しきい値を取り出して数値として比較し、独立した列に分ける基準を確認します。
nextstep: tables/lookup/predicate-update-delete
aliases:
  - /dbms/lookup-table-usage/json-column-query/
  - /dbms-9.0/lookup-table-usage/json-column-query/
---

{{< dbms_since >}}

機器ごとに設定項目が異なる場合、共通のセンサー ID や場所は通常の列に、詳細設定は JSON に格納できます。`TEMP-01` の設定文書から次の 3 つの値を読み出してください。

| 必要な値 | パス | 比較方法 |
|---|---|---|
| 単位 | `$.unit` | 文字列 `celsius` と一致 |
| アラームレベル | `$.level` | 整数で 3 以上 |
| 上限 | `$.threshold.high` | 浮動小数点数で 80.0 超 |

主キーは独立した列にします。[パスごとに数値を抽出](#design-column-lookup-json)できますが、よく検索するパスにインデックスが必要なら[通常の列に分けて保存](#lookup-json-design-criteria)します。

<a id="condition-query-lookup-json"></a>

## LOOKUP の JSON 条件検索 {#query-json-in-lookup-with-predicates}

LOOKUP テーブルは、`JSON`列を一般列としてサポートします。JSON 列は、可変的な属性値を参照データと一緒に保存する場合に使用できます。

```sql
CREATE LOOKUP TABLE ch9_json (
    sensor_id VARCHAR(80) PRIMARY KEY,
    location  VARCHAR(200),
    config    JSON
);

INSERT INTO ch9_json VALUES (
    'TEMP-01',
    'factory1',
    '{"unit":"celsius","level":3,"threshold":{"high":90.0}}'
);

SELECT sensor_id, config
FROM ch9_json
WHERE config->'$.unit' = 'celsius';
```

<a id="design-column-lookup-json"></a>

## 型別の JSON 条件 {#type-specific-json-predicates}

数値を数値として比較する場合は、型別の JSON 抽出関数を使用します。

```sql
SELECT sensor_id
FROM ch9_json
WHERE JSON_EXTRACT_INTEGER(config, '$.level') >= 3
  AND JSON_EXTRACT_DOUBLE(config, '$.threshold.high') > 80.0;
```

JSON 構造自体も確認できます。

```sql
SELECT sensor_id
FROM ch9_json
WHERE JSON_IS_VALID(config) = 1
  AND JSON_TYPEOF(config, '$.threshold') = 'Object';
```

上の 3 条件はどれも `TEMP-01` の 1 行を返します。温度単位が `celsius`、アラームレベルが 3、上限がオブジェクト `threshold` 内の数値 90.0 だからです。

<a id="lookup-json-serialized-string"></a>

## PRIMARY KEY の制約 {#primary-key-restriction}

LOOKUP テーブルは JSON 列を保存できますが、JSON 列を`PRIMARY KEY`には使用できません。行識別子には、`INTEGER`、`LONG`、`VARCHAR`などの安定した一般型を使用します。

次はエラーを確認する文です。`ERR-02252` が発生したら主キーに指定した列の型を確認します。正常な実習を続けるにはこの文をスキップし、以下の `ch9_json_ok` の定義を使います。

```sql
-- JSON 列を PRIMARY KEY にできないため失敗します。
CREATE LOOKUP TABLE ch9_json_bad (
    config JSON PRIMARY KEY,
    note   VARCHAR(80)
);
```

```sql
-- 独立した識別子を PRIMARY KEY にします。
CREATE LOOKUP TABLE ch9_json_ok (
    sensor_id VARCHAR(80) PRIMARY KEY,
    config    JSON,
    note      VARCHAR(80)
);
```

<a id="lookup-json-design-criteria"></a>

## 設計基準 {#design-criteria}

| 状況 | 推奨方法 |
|------|----------|
| 結合・検索で頻繁に使用する値 | 別の列 |
| 機器ごとに異なる可変属性 | JSON 列 |
| 数値条件検索 | 一般の数値列に分離 |
| primary key | 安定した識別子の列を使う |
| 高頻度のパス検索 | 別の列に抽出 |

JSON パスごとの専用インデックスはサポートしていません。高頻度の検索条件は別の列に分離し、その列にインデックスを適用する設計を先に検討してください。

```sql
CREATE LOOKUP TABLE ch9_json_fast (
    sensor_id VARCHAR(80) PRIMARY KEY,
    unit      VARCHAR(16),
    level     INTEGER,
    config    JSON
);

CREATE INDEX ch9_json_unit_idx ON ch9_json_fast(unit);
```

<a id="lookup-json-update-delete"></a>

<a id="update-and-delete-predicates-ref"></a>

## UPDATE・DELETE の条件 {#update-and-delete-predicates}

```sql
UPDATE ch9_json
SET location = 'factory2'
WHERE config->'$.unit' = 'celsius';

DELETE FROM ch9_json
WHERE JSON_EXTRACT_INTEGER(config, '$.level') < 2;
```

この例では、単位が `celsius` の `TEMP-01` の場所が `factory2` に変わります。アラームレベルは 3 なので、2 未満の行だけを削除する最後の処理の対象からは外れます。
運用データでは[同じ条件で先に対象を確認](/ja/dbms/tables/lookup/predicate-update-delete/)してください。

<a id="lookup-json-limitations"></a>

このページの実習オブジェクトは、次のように削除します。 `ch9_json_bad`は作成に失敗する例なので、削除対象ではありません。

```sql
DROP TABLE ch9_json_fast;
DROP TABLE ch9_json_ok;
DROP TABLE ch9_json;
```

## 注意事項 {#considerations}

- LOOKUP テーブルは、JSON 列を一般列としてサポートします。
- JSON 列は PRIMARY KEY には使用できません。
- JSON パスごとの専用インデックスはサポートしていません。
- 頻繁に検索する値は、LOOKUP の一般列に分離します。
- JSON パスインデックスが必要なら、TRANSACTION または TAG テーブルを検討します。
