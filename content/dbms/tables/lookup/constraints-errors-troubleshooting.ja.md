---
type: dbms
title: LOOKUP の主キー・メモリ・更新エラー
weight: 80
toc: true
description: エラー番号から主キーの未指定・重複宣言、型の制限、共有メモリ不足を切り分け、変更が及ぶ範囲を確認します。
nextstep: tables/lookup/primary-key-policy
aliases:
  - /dbms/lookup-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/lookup-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

まず、テーブル定義が拒否されたのか、入力中に失敗したのか、実行は成功したが想定より多くの行が変更されたのかを切り分けてください。

- `ERR-02322`、`ERR-02171`、`ERR-02176` では[主キーの宣言と変更できる範囲](#error-lookup-primary-key)を確認します。
- `ERR-02173` では[対応する列型](#error-lookup-column-type)を確認します。
- `ERR-01344` の場合は、LOOKUP と VOLATILE が[共有するメモリ上限](#error-lookup-memory-limit)も確認します。
- 複数行が変わった場合は[条件式](#too-many-lookup-predicate-update-delete-row)と実際の対象一覧を照合します。

<a id="limitations-lookup-summary"></a>

## 制約の概要 {#limitation-summary}

| 項目 | 制約 | 代表的なエラー |
|---|---|---|
| PRIMARY KEY | 必須で 1 つだけ指定 | `ERR-02322`, `ERR-02171` |
| PRIMARY KEY 列 | `SET`の対象に指定不可 | `ERR-02176` |
| 列の型 | `TEXT`・`CLOB`・`BLOB`・`BINARY`は使用不可 | `ERR-02173` |
| JSON 列 | 通常の列として使用可能。PRIMARY KEY には使用不可 | — |
| メモリ | VOLATILE と上限を共有 | `ERR-01344` |
| UPDATE | `WHERE` が必須。省略すると実行されない | — |

<a id="error-lookup-primary-key"></a>

## PRIMARY KEY のエラー {#primary-key-errors}

LOOKUP テーブルには PRIMARY KEY が 1 つ必要です。省略や複数の指定はできません。次の 2 文はそれぞれ失敗します。

```sql
-- PRIMARY KEY がないため ERR-02322 で失敗します。
CREATE LOOKUP TABLE ch9_err_nopk (code VARCHAR(16), label VARCHAR(64));

-- PRIMARY KEY を 2 回宣言すると失敗（ERR-02171）
CREATE LOOKUP TABLE ch9_err_twopk (
    code VARCHAR(16) PRIMARY KEY,
    name VARCHAR(32) PRIMARY KEY
);
```

どちらの文もテーブルを作成しないため、削除するオブジェクトはありません。複合キーが必要なら、区切り文字で組み合わせた単一のキー列を用意し、 [PRIMARY KEY ポリシー](/ja/dbms/tables/lookup/primary-key-policy/)の設計基準に従ってください。

PRIMARY KEY 列の値は変更できません。

```sql
CREATE LOOKUP TABLE ch9_err_pk (code VARCHAR(16) PRIMARY KEY, label VARCHAR(64));
INSERT INTO ch9_err_pk VALUES ('KR', '大韓民国');

-- PRIMARY KEY 列を SET の対象にできないため失敗します（ERR-02176）。
UPDATE ch9_err_pk SET code = 'KO' WHERE code = 'KR';
```

キーを変更する場合は、既存行を削除し、新しいキーで再入力します。

<a id="error-lookup-column-type"></a>

## 非対応の列型 {#unsupported-column-types}

`TEXT`、`CLOB`、`BLOB`、`BINARY`は LOOKUP 列に使用できません。長い文字列は`VARCHAR`で宣言し、原文の保持が必要なら LOG テーブルに分離します。

すでに `memo TEXT` で設計していた場合は、その定義で列を追加しないでください。短い備考なら最大長を決めて `memo VARCHAR(256)` と宣言します。
長い保守日誌は LOG に保存し、LOOKUP には文書番号と要約だけを置きます。こうすれば頻繁に参照するマスターデータと増え続ける保守履歴を別々に管理できます。

たとえば国別の備考を LOOKUP に保存する場合は次のように構成します。

```sql
CREATE LOOKUP TABLE ch9_note (
    code VARCHAR(16) PRIMARY KEY,
    memo VARCHAR(256)
);
INSERT INTO ch9_note VALUES ('KR', '国内出荷');
SELECT memo FROM ch9_note WHERE code = 'KR';
```

クエリ結果は `国内出荷` です。

JSON は一般列として使用できます。使用範囲は[JSON 列とクエリ](/ja/dbms/tables/lookup/json-column-query/)を参照してください。

自分で作成した実習用テーブルだけを削除します。前の主キーの実習を省略した場合は、2 番目の文をスキップしてください。

```sql
DROP TABLE ch9_note;
DROP TABLE ch9_err_pk;
```

<a id="error-lookup-memory-limit"></a>

## メモリ上限 {#memory-limit}

LOOKUP はディスクに永続保存されますが、クエリの実行経路はメモリです。サーバー起動時に全行とインデックスをメモリへロードするため、使用量が上限を超えると`ERR-01344`が発生します。

この上限は**VOLATILE テーブルと共有します。** 設定名は`VOLATILE_`で始まりますが、LOOKUP も同じ上限に含まれるため、両タイプを併用する環境では合計で判断する必要があります。

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';

SELECT * FROM V$STORAGE_DC_VOLATILE_TABLE;
```

上限に近づいたら、保持範囲の縮小や未使用のセカンダリインデックスの削除を行います。大規模なマスターデータでは、[インデックスとパフォーマンス](/ja/dbms/tables/lookup/index-performance/)の基準に従って他のテーブルタイプを検討してください。

<a id="too-many-lookup-predicate-update-delete-row"></a>

<a id="when-more-rows-change-than-expected-ref"></a>

## 想定より多くの行が変わった場合 {#when-more-rows-change-than-expected}

`UPDATE` と `DELETE` は条件に一致するすべての行に適用されます。ソウルで稼働待ちの機器だけを変更するには、場所と状態の両方を指定してください。
[対象行数の確認](/ja/dbms/tables/lookup/predicate-update-delete/)で 2 つの条件を比較します。

<a id="error-lookup-json-path-primary-key"></a>

<a id="when-a-json-column-is-declared-as-the-primary-key-ref"></a>

## JSON 列を主キーとして宣言した場合 {#when-a-json-column-is-declared-as-the-primary-key}

`JSON` は通常の列に格納し、主キーは数値列または文字列の列に設定します。[JSON 設定の照会](/ja/dbms/tables/lookup/json-column-query/)で機器 ID と設定のパスを区別します。

<a id="limitations-lookup"></a>

## 制約と注意事項 {#limitations-and-considerations}

- PRIMARY KEY のポリシーは、[PRIMARY KEY ポリシー](/ja/dbms/tables/lookup/primary-key-policy/)を参照してください。
- メモリとインデックスの使用量は[インデックスと性能](/ja/dbms/tables/lookup/index-performance/)で測定します。
- 元の時系列データには TAG、再起動で消えてもよいキャッシュには VOLATILE を選択します。
- 大量入力には [SDK ごとの Append 対応範囲](/ja/dbms/connect/sdk-support-scope/#append-table-type-matrix)を確認してください。
