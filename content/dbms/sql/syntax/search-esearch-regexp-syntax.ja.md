---
type: dbms
title: SEARCH・ESEARCH・LIKE・REGEXP
weight: 50
toc: true
description: ログ内で単語 timeout、単語の一部、原文のパターンを検索し、結果の違いを確認します。
aliases:
  - /dbms/reference/sql/syntax/search-esearch-regexp-syntax/
  - /dbms-9.0/reference/sql/syntax/search-esearch-regexp-syntax/
---

{{< dbms_since >}}

`timeout` だけを検索したいのに `pretimeout` まで見つかる場合は、演算子が何を単位に比較するか確認してください。以下の実習では 1 行目に `ERROR timeout occurred`、2 行目に `pretimeout normal`、3 行目に NULL が入っています。

| 条件 | 比較対象 | 選ばれる番号 |
|---|---|---|
| `SEARCH 'timeout'` | インデックス化された単語全体 | 1 |
| `ESEARCH 'time%'` | インデックス化された単語の先頭 | 1 |
| `ESEARCH '%time%'` | インデックス化された単語の一部 | 1, 2 |
| `LIKE '%TIMEOUT%'` | 原文の文字列の一部 | 1, 2 |
| `REGEXP '^ERROR.*timeout'` | 原文の先頭とそれに続くパターン | 1 |
| `NOT SEARCH 'timeout'` | KEYWORD インデックスで該当する単語が見つからない行 | 2、3。NULL を含む |

Standard Edition の TRANSACTION テーブルで関連度の順に並べるには[TEXT_SEARCH と BM25](/ja/dbms/sql/syntax/search-syntax/)を使用します。

## SEARCH {#search}

```text
column_name SEARCH 'search_term'
column_name NOT SEARCH 'search_term'
```

LOG の VARCHAR・TEXT 列に KEYWORD インデックスが必要です。複数の単語は AND の意味で検索し、語順や隣接性を保証するフレーズ検索ではありません。デフォルトモードでは一般的な ASCII 単語を小文字に正規化し、ハングルなどは 2-gram に分割します。すべての言語の形態素解析や Unicode の大文字小文字処理を保証する機能ではありません。

次の独立した演習用テーブルを、このページ全体で使用します。

```sql
CREATE LOG TABLE ch7_ref_search (
    event_id INTEGER,
    message  VARCHAR(200),
    detail   VARCHAR(200)
);
CREATE INDEX ch7_ref_msg ON ch7_ref_search(message) INDEX_TYPE KEYWORD;
CREATE INDEX ch7_ref_detail ON ch7_ref_search(detail) INDEX_TYPE KEYWORD;
INSERT INTO ch7_ref_search VALUES (1, 'ERROR timeout occurred', 'connection reset');
INSERT INTO ch7_ref_search VALUES (2, 'pretimeout normal', 'port 8080');
INSERT INTO ch7_ref_search VALUES (3, NULL, NULL);
EXEC TABLE_FLUSH(ch7_ref_search);
EXEC INDEX_FLUSH(ch7_ref_search);

SELECT event_id FROM ch7_ref_search WHERE message SEARCH 'timeout' ORDER BY event_id;
SELECT event_id FROM ch7_ref_search
 WHERE message SEARCH 'error' AND detail SEARCH 'reset'
 ORDER BY event_id;
SELECT event_id FROM ch7_ref_search WHERE message NOT SEARCH 'timeout' ORDER BY event_id;
```

最初の 2 つの検索は 1 番、最後の検索は 2 番と 3 番を選びます。上の 9.0 LOG の例で `NOT SEARCH` の結果には**メッセージが NULL の 3 番も含まれます**。メッセージ自体がない行を除外するには `message IS NOT NULL` も指定します。複数の列を検索するには各対象列に必要なインデックスを用意してください。

## ESEARCH {#esearch}

```text
column_name ESEARCH 'pattern%'
column_name ESEARCH '%pattern%'
```

インデックス化された単語にパターンを適用します。`pattern%` は単語の接頭辞、`%pattern%` は単語内の部分パターンです。
`%` が元テキスト全体の単語境界を自由に越えると解釈しないでください。次の例は ASCII キーワードパターンを使用します。

```sql
SELECT event_id FROM ch7_ref_search WHERE message ESEARCH 'time%' ORDER BY event_id;
SELECT event_id FROM ch7_ref_search WHERE message ESEARCH '%time%' ORDER BY event_id;
```

結果はそれぞれ 1 番、1・2 番です。現在の ESEARCH の ASCII パターン比較は大文字小文字を区別しません。元テキストの LIKE を完全に代替する機能ではなく、パターンに一致するトークン数・行数によってコストが変わります。

`NOT ESEARCH` 構文は非対応です。NOT SEARCH・NOT LIKE へ変更すると除外する行も変わる場合があるため、結果と NULL 処理を確認してください。

## LIKE との比較 {#comparison-with-like}

```sql
SELECT event_id FROM ch7_ref_search WHERE message LIKE '%TIMEOUT%' ORDER BY event_id;
SELECT event_id FROM ch7_ref_search WHERE message NOT LIKE '%timeout%' ORDER BY event_id;
```

最初のクエリは 1 番と 2 番、2 番目は 0 件です。NULL の行は NOT LIKE にも含まれません。現在、LIKE の ASCII 比較では大文字と小文字を区別しません。`%` は 0 文字以上、`_` は 1 文字を表します。

LIKE 自体は KEYWORD インデックスを使用しません。ただし、常にテーブルのフルスキャンになるとは限りません。時刻条件や他のインデックス条件によって先に対象行が制限される場合があります。

## REGEXP {#regexp}

```text
column_name REGEXP 'pattern'
column_name NOT REGEXP 'pattern'
```

正規表現パターンに一致する部分を検査します。デフォルトでは大文字小文字を区別します。先頭・末尾を制限するには `^`・`$` を使用してください。

```sql
SELECT event_id FROM ch7_ref_search
 WHERE message REGEXP '^ERROR.*timeout'
 ORDER BY event_id;
SELECT event_id FROM ch7_ref_search
 WHERE message NOT REGEXP 'timeout'
 ORDER BY event_id;
```

最初のクエリは 1 番、2 番目は 0 件です。REGEXP は KEYWORD インデックスを直接使用しません。SEARCH で先に候補を絞る場合は、その条件で必要な結果が漏れないか確認してください。

### 関数形式の REGEXP {#regexp-as-a-function}

REGEXP の結果はスカラー式でも使えます。定数だけを比較するときは `FROM` を省略します。以前の例の `FROM dual` は、1 行だけ入った `dual` テーブルを自分で作成した場合に限り使えます。

```sql
SELECT 'abcde' REGEXP 'a[bcd]{1,10}e';
```

結果は真で、9.0 では論理値 `true` と表示されます。関数形式の `REGEXP_LIKE` には比較オプションも指定できます。現在は関数の入力が VARCHAR、パターンとオプションが定数の VARCHAR である必要があります。TEXT 列を受け取る REGEXP 演算子とは入力型の制約が異なります。

```sql
SELECT event_id,
       REGEXP_LIKE(message, 'error') AS case_sensitive,
       REGEXP_LIKE(message, 'error', 'i') AS case_insensitive
  FROM ch7_ref_search
 WHERE event_id IN (1, 3)
 ORDER BY event_id;
```

1 番の結果は `false` と `true`、3 番は NULL と NULL です。論理値を 0 と 1 で表示するツールでは 1 番の結果が 0 と 1 に見えます。`i` は大文字と小文字を区別せず、`c` は区別します。省略時は区別して比較します。

<a id="choose-predicates-and-clean-up-ref"></a>

## 条件の選択と後片付け {#choose-predicates-and-clean-up}

| 目的 | 選択基準 |
|---|---|
| 単語の存在確認 | SEARCH |
| インデックス化された単語の接頭辞・部分パターン | ESEARCH |
| 元テキストの部分パターン | LIKE |
| 元テキストの形式・位置・複雑なパターン | REGEXP・REGEXP_LIKE |

インデックスの有無と構築完了を別々に確認し、同じデータと時間範囲で比較してください。実習後は、このページで作成したテーブルだけを削除します。

```sql
DROP TABLE ch7_ref_search;
```

## 関連ドキュメント {#related-documentation}

- [テキスト検索の演習](/ja/dbms/tables/log/text-search-keyword-index/) — 複数単語・ハングル・NULL・TEXT の制約
- [INDEX 構文](/ja/dbms/sql/syntax/index-syntax/) — KEYWORD インデックスの作成
