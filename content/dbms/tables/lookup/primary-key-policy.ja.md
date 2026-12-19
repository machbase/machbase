---
type: dbms
title: LOOKUP の単一列主キーと組み合わせキーの設計
weight: 100
toc: true
description: 製品と地域を 1 つのキーにまとめ、変わりやすいコードに代えて固定 ID を使う基準とキーの属性を確認します。
nextstep: tables/lookup/create-alter-drop
aliases:
  - /dbms/lookup-table-usage/primary-key-policy/
  - /dbms-9.0/lookup-table-usage/primary-key-policy/
---

{{< dbms_since >}}

製品価格は国によって異なります。製品番号だけでは米国と韓国の価格を区別できません。LOOKUP の主キーは 1 列なので、例では `PROD-01:KR` と `PROD-01:US` に分けます。

各値に区切り文字が含まれる可能性があると、単純な連結では異なる組み合わせが同じ文字列になることがあります。使用できる文字と区切りの規則を決めるか、別の固定 ID を使ってください。
製品番号と地域を個別の列に置くと、毎回連結文字列を分解せずに検索できます。

SDK から結果列がキーかどうかを確認するには [PRIMARY KEY のメタデータ](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-primary-key-metadata)を参照してください。

<a id="design-primary-key"></a>

## PRIMARY KEY の設計 {#primary-key-design}

LOOKUP テーブルには `PRIMARY KEY` が必須です。主キーで行を一意に識別し、重複入力を制御します。UPDATE と DELETE の `WHERE` 句には一般的な条件式を使えますが、主キー列自体は UPDATE できません。

### 基本構文 {#basic-syntax}

```text
CREATE LOOKUP TABLE table_name (
    pk_col   type    PRIMARY KEY,
    col2     type,
    ...
);
```

### 単一列の PRIMARY KEY {#single-column-primary-key}

```sql
CREATE LOOKUP TABLE ch9_pk_country_code (
    code     VARCHAR(4)  PRIMARY KEY,
    name     VARCHAR(64),
    region   VARCHAR(32)
);
```

### 複合キーが必要な場合 {#when-a-composite-key-is-needed}

```sql
CREATE LOOKUP TABLE ch9_pk_price (
    price_key  VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(32),
    region     VARCHAR(16),
    price      DOUBLE
);

-- 挿入
INSERT INTO ch9_pk_price VALUES ('PROD-01:KR', 'PROD-01', 'KR', 99.0);
INSERT INTO ch9_pk_price VALUES ('PROD-01:US', 'PROD-01', 'US', 79.0);

-- 連結したキーによる UPDATE
UPDATE ch9_pk_price SET price = 89.0
WHERE price_key = 'PROD-01:KR';
```

同じ製品でもキーが異なるため、`PROD-01:KR` の価格だけが 99.0 から 89.0 に変わります。`PROD-01:US` は 79.0 のままです。

LOOKUP テーブルで PRIMARY KEY に指定できる列は 1 つだけです。複数の列の組み合わせが業務キーなら、連結した文字列または代理キーを別の PRIMARY KEY 列に格納します。

### PRIMARY KEY の型の選択 {#choose-the-primary-key-type}

| 型 | 利点 | 欠点 |
|------|------|------|
| `VARCHAR(n)` | 可読性が高く、意味のあるキー | 文字列の比較コスト |
| `INTEGER` / `LONG` | 比較が高速で保存効率がよい | 意味を持たず、別のマッピングが必要 |

### 注意事項 {#considerations}

- PRIMARY KEY 値は重複できません。
- PRIMARY KEY 値は変更できません（変更時は DELETE + INSERT）。
- PRIMARY KEY 列にはインデックスが自動作成されます。
- PRIMARY KEY 列は 1 つだけ指定します。

<a id="policy-lookup-primary-key"></a>

## PRIMARY KEY ポリシー {#primary-key-policy}

PRIMARY KEY 設計で考慮するポリシーと推奨方法を説明します。

### 自然キーと代理キー {#natural-and-surrogate-keys}

#### 自然キー（Natural Key） {#natural-key}

業務上の意味を持つ値を、そのまま PRIMARY KEY に使用します。

```sql
-- 標準化した自然キーとしての国コード
CREATE LOOKUP TABLE ch9_pk_country (
    iso_code VARCHAR(4) PRIMARY KEY,  -- ISO 3166-1 alpha-2
    name     VARCHAR(64)
);
```

自然キーの**利点**は意味を把握しやすく、追加の照会が不要なことです。**欠点**はキーの変更時に参照整合性を保つ必要があることです。

#### 代理キー（Surrogate Key） {#surrogate-key}

SEQUENCE 列や UUID など、業務上の意味を持たない値を PRIMARY KEY に使用します。

```sql
-- 設備マスターの代理キー
CREATE LOOKUP TABLE ch9_pk_equip (
    equip_id  LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    code      VARCHAR(32),          -- 業務キー
    name      VARCHAR(128)
);
CREATE INDEX ch9_pk_equip_idx ON ch9_pk_equip(code);
```

代理キーの**利点**は値が変わらず効率的に結合できることです。**欠点**はコードと ID の対応付けが必要になることです。

### PRIMARY KEY 不変の原則 {#primary-key-immutability}

PRIMARY KEY 値は UPDATE できません。変更が必要なら DELETE + INSERT を使用します。

```sql
-- PK の変更は不可。DELETE と INSERT を使用
-- UPDATE で PK は変更できない

-- 次の順序で実行
DELETE FROM ch9_pk_country WHERE iso_code = 'OLD';
INSERT INTO ch9_pk_country VALUES ('NEW', '新しい国名');
```

LOOKUP テーブルの DML は文ごとに実行されます。TRANSACTION テーブルでの `BEGIN` と `COMMIT` で囲むトランザクションに LOOKUP の DML は含められません。

2 文の間に照会されたり挿入が失敗したりする場合に備えてください。既存の値を保管し、参照元のキーを切り替える順序を決めてから変更します。変更全体の原子性が必要なら TRANSACTION テーブルを検討します。

このページの実習テーブルは、次のように削除します。

```sql
DROP INDEX ch9_pk_equip_idx;
DROP TABLE ch9_pk_equip;
DROP TABLE ch9_pk_country;
DROP TABLE ch9_pk_price;
DROP TABLE ch9_pk_country_code;
```

## キー属性の確認 {#check-key-attributes}

{{< dbms_since "v9.0.0" >}}

主キー列は IS_PRIMARY_KEY、主キーを構成するインデックスは RDB_KIND で確認します。セカンダリインデックスの名前だけで種類を判断しないでください。

[カタログ照会](/ja/dbms/reference/system-catalog/meta/#keys90)
