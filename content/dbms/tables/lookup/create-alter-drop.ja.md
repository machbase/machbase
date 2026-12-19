---
type: dbms
title: LOOKUP の作成とキー設計、列の変更
weight: 30
toc: true
description: 明示的なキー、AUTO_INCREMENT、SEQUENCE を比較し、参照列とインデックスを変更します。
nextstep: tables/lookup/data-input-mutation
aliases:
  - /dbms/lookup-table-usage/create-alter-drop/
  - /dbms-9.0/lookup-table-usage/create-alter-drop/
---

{{< dbms_since >}}

設備番号の発行元を決めてからテーブルを作成します。LOOKUP には主キーが 1 つ必要です。

| 番号の決め方 | 実習 |
|---|---|
| 設備管理システムの既存番号を使用 | [主キーに直接入力](#create-lookup-table) |
| 新しい機器の登録時に DB が主キーを付与 | [AUTO_INCREMENT](#create-lookup-auto-increment) でキーを省略するか NULL を指定 |
| 入力式で次の番号を要求 | [SEQUENCE](#create-lookup-sequence) 列に `NEXTVAL` を使用 |

同じキーの再入力で既存行を更新したい場合は、先に入力方法を確認してください。`AUTO_INCREMENT` を指定した LOOKUP では `ON DUPLICATE KEY UPDATE` を使えません。

<a id="original-85-creating-lookup-tables"></a>

## LOOKUP テーブルの作成と管理 {#create-and-manage-lookup-tables}

まず手動で指定した ID をキーにします。機器名と場所は後で変わる可能性があるので通常の列に格納します。

<a id="create-lookup-table"></a>

## LOOKUP テーブルの作成 {#create-a-lookup-table}

```sql
CREATE LOOKUP TABLE ch9_ddl (id INTEGER PRIMARY KEY, name VARCHAR(20));
```

運用で使用するマスターデータには、意味の明確な列名を定義します。

```sql
CREATE LOOKUP TABLE ch9_ddl_equip (
    equip_id   LONG PRIMARY KEY,
    equip_name VARCHAR(128),
    location   VARCHAR(64),
    status     VARCHAR(16),
    updated_at DATETIME
);
```

`PRIMARY KEY`は行を一意に識別し、UPDATE、DELETE、JOIN の基準になります。複数列の組み合わせが業務キーの場合は、結合した文字列を別のキー列にするか、SEQUENCE による代理キーを使用します。

```sql
CREATE LOOKUP TABLE ch9_ddl_price (
    price_key  VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(32),
    region     VARCHAR(16),
    price      DOUBLE
);
```

<a id="create-lookup-auto-increment"></a>

## AUTO_INCREMENT PRIMARY KEY {#auto_increment-primary-key}

{{< dbms_since "v8.7.0" >}}

サーバーが数値 PRIMARY KEY を生成する場合は、単一の`LONG`または`INT64`列に`AUTO_INCREMENT`を指定します。

```sql
CREATE LOOKUP TABLE ch9_ddl_registry (
    equip_id   LONG PRIMARY KEY AUTO_INCREMENT,
    equip_name VARCHAR(128),
    location   VARCHAR(64)
);

INSERT INTO ch9_ddl_registry(equip_name, location)
VALUES ('compressor-01', 'SEOUL-A');
```

主キー（PK）列を省略するか NULL を指定すると、サーバーが値を生成します。単一の `INSERT ... VALUES` では `0..INT64_MAX` の範囲でキーを直接指定することもできます。
指定値が現在の次の自動値以上なら、次の自動値は `指定値 + 1` に進みます。小さい値を指定しても巻き戻りません。データと次の自動値は通常の再起動後も保持されます。

AUTO_INCREMENT を使用する LOOKUP テーブルでは、`INSERT ... SELECT`と`ON DUPLICATE KEY UPDATE`は使用できません。
SDK で INSERT 結果の ID を取得する方法は、[ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

<a id="create-lookup-sequence"></a>

## SEQUENCE 列の使用 {#use-a-sequence-column}

次の連番を入力時に明示的に取得する場合は `LONG PROPERTY(SEQUENCE=1)` 列を定義して `NEXTVAL()` を呼び出します。

```sql
CREATE LOOKUP TABLE ch9_ddl_alarm (
    seq         LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    sensor_id   VARCHAR(64),
    alarm_type  VARCHAR(32),
    occurred_at DATETIME,
    message     VARCHAR(256)
);

INSERT INTO ch9_ddl_alarm
VALUES (NEXTVAL(seq), 'TEMP-01', 'HIGH', NOW, '温度超過');
```

SEQUENCE 列の詳細なポリシーは、[SEQUENCE 列](/ja/dbms/tables/lookup/sequence-column/)で説明します。 `PROPERTY(SEQUENCE)`と`AUTO_INCREMENT`は別の機能であり、同じ列に併用しません。

<a id="alter-lookup-column"></a>

## 列の追加と削除 {#add-and-drop-columns}

Standard Edition では、LOOKUP テーブルに数値 ARRAY 列を追加・削除できます。

```sql
ALTER TABLE ch9_ddl_equip
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE ch9_ddl_equip
    DROP COLUMN (limits);
```

既存行がある状態で上のように `DEFAULT` を指定すると、既存行にも `[0.0000, NULL]` が設定されます。既定値を指定しなければ配列全体が NULL です。
既定値の要素数は宣言した上限以内に収めてください。配列は主キーやインデックスのキーには使えません。

サポート型と制約は、[数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

<a id="alter-lookup-index"></a>

## インデックスの追加 {#add-indexes}

頻繁に検索する列や JOIN 条件に使用する列には、インデックスを追加します。

```sql
CREATE INDEX ch9_ddl_loc_idx ON ch9_ddl_equip(location);
CREATE INDEX ch9_ddl_status_idx   ON ch9_ddl_equip(status);
```

PRIMARY KEY 列には標準のインデックスが作成されるため、同じ列に別のインデックスを重複作成しません。インデックスが多いと入力と更新のコストが増えるため、検索条件が明確な列だけに追加します。

<a id="delete-lookup-data"></a>

## データ削除とテーブル削除 {#delete-data-and-drop-the-table}

この節では `ch9_ddl_equip` の**定義だけを作成し、設備は登録していません**。下の 2 つの削除はどちらも対象が 0 行で、途中の `COUNT(*)` も 0 です。
廃止した設備 1 件を実際に削除する手順は[条件付き削除の実習](/ja/dbms/tables/lookup/predicate-update-delete/#condition-lookup-delete)で確認できます。

構文は `DELETE` です。1 行だけを削除する場合は主キー（PK）を指定します。

```sql
DELETE FROM ch9_ddl_equip
WHERE equip_id = 1001;
```

一括削除では一般条件式を使用できます。本番データでは、先に同じ条件で対象件数を確認してください。

```sql
SELECT COUNT(*)
FROM ch9_ddl_equip
WHERE status = 'RETIRED';

DELETE FROM ch9_ddl_equip
WHERE status = 'RETIRED';
```

テーブル自体を削除するには、`DROP TABLE`を使用します。

```sql
DROP TABLE ch9_ddl_alarm;
DROP TABLE ch9_ddl_registry;
DROP TABLE ch9_ddl_price;
DROP TABLE ch9_ddl_equip;
DROP TABLE ch9_ddl;
```

`DROP TABLE`はテーブル定義とデータを両方削除します。必要に応じて、削除前にバックアップまたはエクスポートを行ってください。

<a id="create-lookup-limitations"></a>

## 注意事項 {#considerations}

- LOOKUP テーブルには`PRIMARY KEY`が必須です。
- `PRIMARY KEY` 列は 1 つだけ指定します。
- `PRIMARY KEY`値を変更する場合は、既存行を削除してから新しいキーで挿入します。
- マスターデータが大きくなり、検索・更新パターンが複雑になったら、TRANSACTION テーブルを検討します。
