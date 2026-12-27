---
type: dbms
title: VIEW に検索定義を保存する
weight: 140
toc: true
description: 同じ SELECT を複数の文で再利用し、ビューの所有者と接続ユーザーの違い、元の列が変わったときの対処を確認します。
aliases:
  - /dbms/reference/sql/syntax/view-syntax/
  - /dbms-9.0/reference/sql/syntax/view-syntax/
---

{{< dbms_since "v8.5.0" >}}

複数の画面で同じ列を選択したりセンサーのバイナリデータを同じ方法で解釈したりする場合は、`SELECT` に名前を付けてビューとして保存できます。保存されるのはクエリ定義です。検索のたびにその定義を元データに適用するので、元のデータが変われば結果も変わります。

| 目的 | 選択肢 |
|---|---|
| 1 つの文の中だけで集計結果に名前を付ける | [WITH / CTE](/ja/dbms/sql/syntax/cte-syntax/) |
| 複数のクエリやユーザーで同じ検索定義を共有する | [CREATE VIEW](#create-view) |
| 時間軸 TAG の集計結果をあらかじめ保存する | [ROLLUP](/ja/dbms/sql/syntax/rollup-syntax/) |

## CREATE VIEW {#create-view}

{{< sql_syntax name="view" >}}

```text
CREATE VIEW view_name AS
SELECT ...
FROM ...;
```

```text
CREATE VIEW view_name (col1, col2, ...) AS
SELECT ...
FROM ...;
```

```text
CREATE OR REPLACE VIEW view_name AS
SELECT ...
FROM ...;
```

Standard Edition では、VIEW 定義の `SELECT` の前に非再帰 CTE を宣言できます。

```text
CREATE VIEW view_name AS
WITH cte_name AS (
    SELECT ...
    FROM ...
)
SELECT ...
FROM cte_name;
```

- `CREATE OR REPLACE VIEW` は既存の VIEW 定義を置き換えます。対象が VIEW 以外のオブジェクトならエラーを返します。
- 列リストを明示すると、その名前が VIEW の正式な列名になります。省略すると別名または元の列名を使用します。
- `view_name` には `db.user.view_name` 形式のスキーマ修飾名も使用できます。

### 基本例 {#basic-example}

同名のオブジェクトがない実習用 DB を使います。`customer` の作成直後はまだ行がないため、最後の検索も 0 行です。`id=100` の顧客を追加すると、同じビューから名前と都市を読み取れます。

```sql
CREATE LOOKUP TABLE customer (
    id INTEGER PRIMARY KEY,
    name VARCHAR(20),
    city VARCHAR(20),
    amount INTEGER
);

CREATE VIEW v_customer AS
SELECT id, name, city, amount
FROM customer;

SELECT name, city
FROM v_customer
WHERE id = 100;
```

### 列名を明示 {#explicit-column-names}

元の列名は `id` と `name` ですが、このビューを参照するクエリでは `cust_id` と `cust_name` を使います。

```sql
CREATE VIEW v_customer_short (cust_id, cust_name) AS
SELECT id, name
FROM customer;
```

### 既存 VIEW 定義の置き換え {#replace-a-view-definition}

`v_customer_amount` がなければ作成し、すでにあれば定義全体を置き換えます。事前に[保存済みの定義](#inspect-metadata)とビューを参照するクエリを確認してください。例の `amount` は元の値の 10 倍です。元の顧客テーブルの金額は変わりません。

```sql
CREATE OR REPLACE VIEW v_customer_amount AS
SELECT id, amount * 10 AS amount
FROM customer
WHERE id <= 10;
```

### CTE を含む VIEW {#a-view-containing-a-cte}

{{< dbms_since "v8.7.0" >}}

```sql
CREATE VIEW v_customer_city_summary AS
WITH city_summary AS (
    SELECT city, COUNT(*) AS customer_count, SUM(amount) AS total_amount
    FROM customer
    GROUP BY city
)
SELECT city, customer_count, total_amount
FROM city_summary;
```

VIEW 定義にバインドパラメーター（`?`）は使用できません。実行ごとに変わる条件は VIEW を参照する `SELECT` に記述します。

<a id="view-user-context"></a>

## VIEW のユーザーコンテキスト {#view-user-context-2}

{{< dbms_since "v8.7.0" >}}

Machbase 8.7.0 以降では、VIEW の中で `CURRENT_*` と `SESSION_*` 関数を使ってビュー所有者と接続ユーザーを区別できます。次の例では `VIEW_OWNER` が VIEW を作成し、`VIEW_CALLER` が付与された権限で検索します。

> この実習ではユーザーを作成して接続を切り替えます。前の顧客ビューの実習とは独立しています。
> 例のパスワードを本番で使用しないでください。専用の実習用 DB で名前の重複がないか確認します。
> 各 `CONNECT` には該当する実習用アカウントの接続情報を指定します。アカウントの作成や接続の切り替えに失敗した場合は、
> 中止して現在のユーザーとオブジェクトの所有者を確認してください。

```sql
CONNECT sys/manager;
CREATE USER view_owner IDENTIFIED BY 'VIEW_OWNER';
CREATE USER view_caller IDENTIFIED BY 'VIEW_CALLER';

CONNECT view_owner/VIEW_OWNER;
CREATE LOOKUP TABLE user_context_source (id INTEGER PRIMARY KEY);
INSERT INTO user_context_source VALUES (1);

CREATE VIEW v_user_context AS
SELECT CURRENT_USER() AS current_name,
       SESSION_USER() AS session_name,
       CURRENT_USER_ID() AS current_id,
       SESSION_USER_ID() AS session_id
  FROM user_context_source;

CONNECT sys/manager;
GRANT SELECT ON view_owner.v_user_context TO view_caller;

CONNECT view_caller/VIEW_CALLER;
SELECT current_name,
       session_name,
       CASE WHEN current_id <> session_id THEN 'DIFF' ELSE 'SAME' END AS id_context
  FROM view_owner.v_user_context;
```

```text
CURRENT_NAME  SESSION_NAME  ID_CONTEXT
VIEW_OWNER    VIEW_CALLER   DIFF
```

VIEW 内では `CURRENT_*` はビュー所有者を、`SESSION_*` は現在の接続ユーザーを返します。通常の SQL では両方とも同じユーザーを返します。関数の仕様は[ユーザーコンテキスト関数](/ja/dbms/sql/functions/functions-full/#current-session-user)を参照してください。

以下の後片付けは、今作成した 2 アカウントと 2 オブジェクトにだけ適用します。ビューを先に削除し、その後に元のテーブルを削除します。対象や所有者が異なる場合は中断してください。

```sql
CONNECT view_owner/VIEW_OWNER;
DROP VIEW v_user_context;
DROP TABLE user_context_source;

CONNECT sys/manager;
DROP USER view_caller;
DROP USER view_owner;
```

## DROP VIEW {#drop-view}

次の文のうち 1 つだけを使います。元のテーブルは残ります。

```text
DROP VIEW view_name;
DROP VIEW IF EXISTS view_name;
```

- `DROP VIEW IF EXISTS` は対象がなくてもエラーなしで成功します。
- 別の VIEW が対象 VIEW を参照している場合は削除を拒否します。
- `DROP TABLE view_name` では VIEW を削除できません。

## メタデータの確認 {#inspect-metadata}

machsql で `view_name` を実際のビュー名に置き換えます。`M$SYS_VIEWS` を検索するときは、名前が同じでも先に `USER_NAME` と `DB_NAME` が意図した所有者と DB か確認します。

```sql
SHOW VIEWS;
DESC view_name;

SELECT USER_NAME, DB_NAME, VIEW_NAME, VIEW_SQL
FROM M$SYS_VIEWS
WHERE VIEW_NAME = 'V_CUSTOMER';
```

- `M$SYS_TABLES` では VIEW は `TYPE = 7` で確認できます。

## 対応する VIEW の形式 {#supported-view-forms}

| 形式 | サポート |
|------|-----------|
| 元の列の選択と条件式 | O |
| 計算式、関数、定数、CASE | O |
| JOIN | O |
| サブクエリを含む | O |
| 他のビューを参照するビュー | O |
| GROUP BY, HAVING | O |
| DISTINCT | O |
| UNION ALL | O |

## Tag / BINARY 列の使用例 {#tag-binary-column-example}

現場の装置が送った 1 つの `BINARY` フレームをビット、整数、浮動小数点数として読み取った結果を、それぞれビューの列として提供します。以下は同じ開始位置から異なる方法で読み取る例です。装置のフレーム仕様に合わせて位置、長さ、倍率を調整してください。新規テーブルでは、対象期間に `main` のフレームが入力されている場合に結果が返ります。

```sql
CREATE TAG TABLE dam (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    frame BINARY(16)
);

CREATE VIEW damdata AS
SELECT name,
       time,
       extract_bit(frame, 0)                         AS bit0,
       extract_ulong(frame, 0, 16)                   AS u16,
       extract_float(frame, 0)                       AS f32,
       extract_scaled_double(frame, 0, 12, 0, 0.5, 0.5) AS sd12
FROM dam;

SELECT name, time, bit0, u16, f32, sd12
FROM damdata
WHERE name = 'main'
  AND time >= TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
  AND time <  TO_DATE('2024-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS')
ORDER BY time;
```

## 制約 {#limitations}

- VIEW 定義 SQL（`SELECT` 本文）は最大 256KB をサポートします。
- VIEW はデータを別途保存しないため、性能は元のクエリとオプティマイザーの判断に依存します。
- `DISTINCT` や計算列に対する述語はフルスキャンになる場合があるため、`EXPLAIN` で確認してください。
- 再帰 VIEW（自分自身を参照する VIEW）はサポートしません。

## 関連ドキュメント {#related-documentation}

- [SELECT 構文](/ja/dbms/sql/syntax/select-syntax/) — FROM 句で VIEW を使用
- [WITH / CTE 構文](/ja/dbms/sql/syntax/cte-syntax/) — CTE を含む VIEW 定義

## 元の列の変更 {#source-column-changes}

{{< dbms_since "v9.0.0" >}}

[ERR-02861](/ja/dbms/reference/error-codes/)はビューの列と元の列が一致しなくなった場合に発生します。

1. `M$SYS_VIEWS.VIEW_SQL` から問題のあるクエリの定義を取得します。
2. 元の列名、型、順序を確認し、まずビュー内の `SELECT` だけを修正して実行します。
3. 検索に成功したら `CREATE OR REPLACE VIEW` で定義を置き換えます。
4. 従来の検索用アカウントでもう一度読み取り、アプリが使う列名と型が維持されていることを確認します。

## 入れ子の VIEW を再作成する前の列名確認 {#nested-names}

入れ子の VIEW の列参照や `SELECT *` は、直下の VIEW が公開する列名を引き継ぎます。

```sql
CREATE LOG TABLE CHANNEL_SRC (ID INTEGER, VAL DOUBLE);
CREATE VIEW V_PUBLIC (P, Q) AS SELECT ID, VAL FROM CHANNEL_SRC;
CREATE VIEW V_CHANNEL AS SELECT * FROM V_PUBLIC;
DESC V_CHANNEL;
```

`V_CHANNEL` の列は `P` と `Q` です。以前のビルドで `ID` と `VAL` として保存した名前はアップグレードやバックアップ復元だけでは変わりません。
再作成前に `DESC` で確認し、下位の VIEW から依存 SQL まで順に点検します。明示した列名は位置で対応するため、列数を変えずに元の列を入れ替えるとエラーなしで値が変わる場合があります。
