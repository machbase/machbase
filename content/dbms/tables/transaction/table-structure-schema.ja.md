---
type: dbms
title: TRANSACTION の主キーと業務キーを設計する
weight: 20
toc: true
description: 自動採番と外部の設備コードを併用し、複合主キー、UNIQUE 制約、空の値と NULL の違いを確認します。
nextstep: tables/transaction/create-alter-drop
aliases:
  - /dbms/rdb-table-usage/table-structure-schema/
  - /dbms-9.0/rdb-table-usage/table-structure-schema/
---

{{< dbms_since "v8.7.0" >}}

外部システムがポンプ `ERP-01` を 2 回送信した場合、各行に新しい番号を付けても同じポンプです。`ch8_schema` は内部の行を指す番号と再登録を防ぐ外部コードを別々に持ちます。

| 条件 | 設計 |
|---|---|
| 新しい行ごとに自動採番 | 単一の整数キーで [AUTO_INCREMENT](/ja/dbms/sql/syntax/auto-increment-syntax/) を検討 |
| 外部機器は一度だけ登録 | 外部コードに `NOT NULL` と [UNIQUE インデックス](/ja/dbms/tables/transaction/index-performance/#unique-index-rdb)を適用 |
| 2 工場で同じ番号を使用 | 工場と設備番号の組み合わせをキーに使用 |
| 外部コードが空文字列で届く場合がある | [空の値と SQL NULL](#empty-values) の保存結果を確認して入力規則を決定 |

<a id="rdb-table-design"></a>
<a id="rdb-table-design-design-schema-type-rdb"></a>

<a id="internal-identifiers-and-business-keys-ref"></a>

## 内部識別子と業務キー {#internal-identifiers-and-business-keys}

次の例では、内部番号と外部機器コードを別々に管理します。

```sql
CREATE TRANSACTION TABLE ch8_schema (
    id            LONG PRIMARY KEY AUTO_INCREMENT,
    external_code VARCHAR(64) NOT NULL,
    device_name   VARCHAR(128) NOT NULL,
    price         DECIMAL(18,2),
    state         JSON,
    updated_at    DATETIME
);
CREATE UNIQUE INDEX ch8_schema_code ON ch8_schema(external_code);

INSERT INTO ch8_schema(external_code, device_name, price, state, updated_at)
VALUES ('ERP-01', 'Pump A', 19900.25, '{"status":"NORMAL"}',
        TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));

SELECT external_code, device_name, price, state->'$.status' AS status
  FROM ch8_schema;
```

ERP-01 の 1 行が表示され、価格は 19900.25、状態は NORMAL です。id はサーバーが割り当てます。欠番のない連続番号の発行を業務条件にしないでください。
発行された番号の取得方法は使用中の SDK と [AUTO_INCREMENT](/ja/dbms/sql/syntax/auto-increment-syntax/) を確認してください。

<a id="primary-key-and-unique-ref"></a>

## PRIMARY KEY と UNIQUE {#primary-key-and-unique}

テーブルごとに主キーを 1 つ定義できます。`PRIMARY KEY (B, A)` または `CREATE PRIMARY KEY INDEX` で最大 16 列を指定でき、宣言順が維持されます。
すべてのキー列は非 NULL で、キーの組み合わせは一意である必要があります。列レベルとテーブルレベルの主キー宣言は併用できません。複合主キーでは `AUTO_INCREMENT` を使えません。

UNIQUE INDEX のキーに NULL が含まれる場合、NULL を含むキー同士は重複とは見なされません。コードが必須かつ一意である必要がある場合は、例のように NOT NULL も宣言してください。
空文字列にも注意が必要です。Machbase の空文字列と NULL の扱いも実際の取り込み方法で確認し、必須コードは収集段階で検証してください。

次の SQL は UNIQUE 違反を確認する任意の実習です。通常の入力とは分けて実行してください。

```sql
-- external_code の重複により失敗
INSERT INTO ch8_schema(external_code, device_name)
VALUES ('ERP-01', 'Duplicate Pump');
```

失敗後も ERP-01 は 1 行のままです。重複時に更新する場合は [UPSERT](/ja/dbms/tables/transaction/insert-on-duplicate-key-update/) の個別の規則を使います。

<a id="choose-data-types-ref"></a>

## データ型の選択 {#choose-data-types}

| 値 | 型の選択 | 確認事項 |
|---|---|---|
| 識別子・数量 | SHORT・INTEGER・LONG とサポートされる符号なし型 | 範囲と NULL 予約値 |
| 測定値・近似値 | FLOAT・DOUBLE | 浮動小数点の丸め |
| 金額・正確な小数 | DECIMAL(M,D)と NUMERIC などの別名 | 精度・小数桁数・入力変換 |
| コード・名前 | VARCHAR(n) | 文字数ではなくバイト長 |
| 長い文字列・バイナリ | TEXT/CLOB・BINARY/BLOB | 保存の対応とソート・関数・インデックスの対応を区別 |
| 発生・変更時刻 | DATETIME | 元のタイムゾーンと変換書式 |
| ネットワークアドレス | IPV4・IPV6 | アドレス形式と比較の意味 |
| 追加属性 | JSON | 頻繁に検索するパスと型 |
| 可変長の数値のまとまり | 数値 ARRAY | 要素型、長さ、配列全体の NULL と要素ごとの NULL |

全体の範囲は[データ型リファレンス](/ja/dbms/sql/types/)、金額は[DECIMAL](/ja/dbms/sql/types/decimal-numeric-fixed-point/)を基準に確認してください。
例の DOUBLE を慣習的にすべての金額列に使用しないでください。

<a id="constraints-and-input-validation-ref"></a>

## 制約と入力検証 {#constraints-and-input-validation}

TRANSACTION には少なくとも 1 つのユーザー列が必要です。LOG の自動到着時刻や TAG の METADATA、BASETIME、BASEDISTANCE は使用できません。
外部キーが参照整合性を自動検査すると仮定せず、必要な関係の検証をアプリケーションとデータ点検手順に組み込んでください。

例の UNIQUE INDEX があっても、機器名や価格の業務上の有効性まで検査されるわけではありません。必須値、許可する状態、数量範囲は別途定義する必要があります。

```sql
SELECT COUNT(*) AS device_count FROM ch8_schema;
DROP TABLE ch8_schema;
```

クリーンアップ前の件数は 1 です。スキーマ変更は[作成・変更・削除](/ja/dbms/tables/transaction/create-alter-drop/)、クエリのアクセス経路は [インデックス設計](/ja/dbms/tables/transaction/index-performance/)で引き続き確認してください。

## 状態と予定の列 {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

予約の現地日時には TIMESTAMP WITHOUT TIME ZONE を使い地域名を別列に保存します。実際の処理時点は DATETIME に記録します。

[型の範囲と制約](/ja/dbms/sql/types/)

## 空の値と SQL NULL {#empty-values}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition で新たに作成した TRANSACTION テーブルでは、VARCHAR、TEXT、CLOB、BINARY、BLOB の長さ 0 の値と SQL NULL を区別して保存します。
空の値は NOT NULL を満たし、同じ空キーを繰り返すと UNIQUE 制約に違反する場合があります。

| 入力 | 新規 TRANSACTION | 旧形式 TRANSACTION、LOG、TAG、LOOKUP、VOLATILE |
|---|---|---|
| CSV `a,` / `a,""` | 長さ 0 | 保存不可 |
| SQL `''` / `NULL` | NULL | NULL |

SQL リテラル `''` は引き続き NULL であり、NOT NULL 列には入りません。アップグレード後も既存テーブルと索引の形式は変わりません。 `ERR-02233` の場合は新しいテーブルに原本から再ロードし、件数と長さを照合して切り替えます。
保存済みの NULL をコピーしても元の意味は復元できません。

[CSV](/ja/dbms/files/read/formats/csv/#empty-load) · [VALIDATE](/ja/dbms/sql/syntax/validate/)
