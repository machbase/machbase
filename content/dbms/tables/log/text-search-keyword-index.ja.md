---
type: dbms
title: LOG の単語・文字列・正規表現検索
weight: 110
toc: true
description: timeout と pretimeout、韓国語の文字列、エラーコードを使い、SEARCH、ESEARCH、LIKE、REGEXP の一致条件を比較します。
nextstep: tables/log/index-performance
aliases:
  - /dbms/log-table-usage/text-search-keyword-index/
  - /dbms-9.0/log-table-usage/text-search-keyword-index/
---

{{< dbms_since "v8.5.0" >}}

`pretimeout marker` も `timeout` エラーとして分類すべきでしょうか。3 番のメッセージには同じ文字列が含まれていますが、`pretimeout` は独立した別の単語です。
下の 8 件のサンプルで目的に合う検索式を選んでください。

| 得たい結果 | 使用する条件 | イベント ID |
|---|---|---|
| `timeout` という単語 | [SEARCH](#search-not) `'timeout'` | 1, 8 |
| `time` で始まる単語 | [ESEARCH](#esearch) `'time%'` | 1, 8 |
| 元の文字列のどこかに `timeout` を含む | [LIKE](#like-not) `'%TIMEOUT%'` | 1, 3, 8 |
| エラーコードの形式と位置を検査 | [正規表現](#regex)で接頭辞と数字のパターンを指定 | 7 番の原文を確認 |

`SEARCH` と `ESEARCH` には KEYWORD インデックスが必要です。韓国語の単語の一部を探す場合は、[既定のトークン分割](#korean-tokenization-ref)も確認してください。

<a id="text-search"></a>
<a id="original-85-text-search"></a>
<a id="design-text-search"></a>

<a id="prepare-search-data-ref"></a>

## 検索データの準備 {#prepare-search-data}

```sql
CREATE LOG TABLE ch7_search (
    event_id INTEGER,
    message  TEXT
);
CREATE INDEX ch7_search_msg ON ch7_search(message) INDEX_TYPE KEYWORD;

INSERT INTO ch7_search VALUES (1, 'ERROR connection timeout');
INSERT INTO ch7_search VALUES (2, 'connection slowly refused');
INSERT INTO ch7_search VALUES (3, 'pretimeout marker');
INSERT INTO ch7_search VALUES (4, 'normal service');
INSERT INTO ch7_search VALUES (5, NULL);
INSERT INTO ch7_search VALUES (6, '대한민국 연결 오류');
INSERT INTO ch7_search VALUES (7, 'ERR-1001 network');
INSERT INTO ch7_search VALUES (8, 'timeout refused connection');

EXEC TABLE_FLUSH(ch7_search);
EXEC INDEX_FLUSH(ch7_search);
```

サンプルの `event_id` を並べ替えの基準にして結果を比較します。LOG の VARCHAR でも同じ KEYWORD 検索を使えます。

<a id="search-not"></a>
<a id="text-search-search-not"></a>

<a id="search-and-not-search-ref"></a>

## SEARCH と NOT SEARCH {#search-and-not-search}

```sql
SELECT event_id FROM ch7_search WHERE message SEARCH 'timeout' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message SEARCH 'connection refused' ORDER BY event_id;
SELECT event_id FROM ch7_search
 WHERE message SEARCH 'connection' AND message SEARCH 'refused'
 ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message NOT SEARCH 'timeout' ORDER BY event_id;
```

| 条件 | 選択される event_id | 理由 |
|---|---|---|
| SEARCH 'timeout' | 1, 8 | pretimeout は別の単語 |
| SEARCH 'connection refused' | 2, 8 | 両方の単語が存在する |
| SEARCH の 2 条件を AND で結合 | 2, 8 | 同じメッセージ内で 2 単語を確認 |
| NOT SEARCH 'timeout' | 2, 3, 4, 5, 6, 7 | 単語が一致しない行。メッセージが NULL の 5 番も含む |

### 本文のないログも検索に含まれる場合 {#when-the-search-returns-messages-with-no-text}

イベント 5 にはメッセージが保存されていません。この行は `NOT SEARCH` に含まれます。**元のメッセージがある行だけ**を残すには、明示的に NULL を除外します。

```sql
SELECT event_id
FROM ch7_search
WHERE message IS NOT NULL AND message NOT SEARCH 'timeout'
ORDER BY event_id;
```

結果は **2、3、4、6、7 番**です。3 番の `pretimeout` は `timeout` とは別の単語なので引き続き含まれます。

| 除外条件 | `pretimeout marker` がある 3 番 | NULL の 5 番 | 結果件数 |
|---|---|---|---:|
| `NOT SEARCH 'timeout'` | 含む | 含む | 6 |
| `IS NOT NULL` と `NOT SEARCH` を併用 | 含む | 除外 | 5 |
| [NOT LIKE](#like-not) `'%timeout%'` | 除外 | 除外 | 4 |
| [NOT REGEXP](#regex) `'timeout'` | 除外 | 除外 | 4 |

### 複数の単語と大文字・小文字 {#multiple-words-and-case-sensitivity}

複数単語の SEARCH は、語順や隣接性を保証するフレーズ検索ではありません。イベント 2 には間に別の単語があり、イベント 8 は逆順ですが、両方とも選択されます。
他の列にも SEARCH を使用するには、その列にも対応するインデックスが必要です。

デフォルトのトークン化では、通常の ASCII 単語は小文字に正規化されます。例えば、イベント 1 の`ERROR`は`SEARCH 'error'`でも検索されます。
これをすべての Unicode 文字に対する言語別の大文字・小文字処理と解釈しないでください。

<a id="korean-tokenization-ref"></a>

### 韓国語のトークン分割 {#korean-tokenization}

```sql
SELECT event_id FROM ch7_search WHERE message SEARCH '대한' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message SEARCH '연결' ORDER BY event_id;
```

どちらのクエリも 6 番を選択します。既定のモードでは韓国語の `대한민국` を `대한`、`한민`、`민국` のように重なり合う 2-gram として索引付けします。
形態素や文の意味を解析する検索ではありません。空白、句読点、1 文字の語、英字とハングルの混在によってトークン境界が変わることがあるので、実際のサンプルで確認してください。
MODE などのインデックスオプションでもトークンの分割方法が変わる場合があります。

<a id="esearch"></a>
<a id="text-search-esearch"></a>

<a id="esearch-extended-search-ref"></a>

## ESEARCH による拡張検索 {#esearch-extended-search}

```sql
SELECT event_id FROM ch7_search WHERE message ESEARCH 'time%' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message ESEARCH '%time%' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message ESEARCH 'err%' ORDER BY event_id;
```

| パターン | 選択される event_id | 意味 |
|---|---|---|
| time% | 1, 8 | time で始まる単語 |
| %time% | 1, 3, 8 | time を含む単語 |
| err% | 1, 7 | error や err のように err で始まる単語 |

`time%`は単語の途中にある time まで検索するものではありません。また、ESEARCH は原文全体に LIKE を適用することと同じではありません。
空白や句読点をまたぐ原文パターンを、そのまま ESEARCH に移さないでください。複雑な複数条件は、個別の SEARCH・ESEARCH 条件を AND・OR で結合し、意味を明示してください。

現在の比較処理では、ESEARCH は ASCII の大文字と小文字を区別しません。対象キーワードが広く一致するほど検索コストも増えるため、常に LIKE より高速とは限りません。
この例は ASCII キーワードのパターンを対象としています。

`NOT ESEARCH`構文はサポートしていません。`NOT SEARCH`や`NOT LIKE`に変更すると、検索の意味も変わります。除外する行を再定義し、NULL の扱いまで確認してください。

<a id="like-not"></a>
<a id="text-search-like-not"></a>

<a id="like-and-not-like-ref"></a>

## LIKE と NOT LIKE {#like-and-not-like}

```sql
SELECT event_id FROM ch7_search WHERE message LIKE '%TIMEOUT%' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message LIKE 'ERR-____' ORDER BY event_id;
SELECT event_id FROM ch7_search WHERE message NOT LIKE '%timeout%' ORDER BY event_id;
```

最初のクエリは 1、3、8 番、2 番目は 0 件、3 番目は 2、4、6、7 番です。7 番は `ERR-1001` の後に文字列が続くため、メッセージ全体が `ERR-____` のパターンと一致しません。`%` は 0 文字以上、`_` は 1 文字を表します。
リテラルの `%`、`_`、バックスラッシュを探す場合はバックスラッシュによるエスケープ規則も確認します。

LIKE も現在の ASCII 比較では大文字と小文字を区別しません。KEYWORD インデックスは使用しませんが、WHERE の他の条件や時間範囲で検査する行を減らせます。
したがって、LIKE があるという理由だけで常にテーブル全体を読むと説明するのも正確ではありません。

<a id="regex"></a>
<a id="regexp-not"></a>
<a id="regex-regexp-not"></a>

<a id="regexp-and-regexp-like-ref"></a>

## REGEXP と REGEXP_LIKE {#regexp-and-regexp-like}

```sql
SELECT event_id FROM ch7_search
 WHERE message REGEXP '^ERR-[0-9]+'
 ORDER BY event_id;

SELECT event_id FROM ch7_search
 WHERE message NOT REGEXP 'timeout'
 ORDER BY event_id;
```

最初のクエリは 7 番、2 番目は 2、4、6、7 番です。REGEXP は正規表現に一致する部分があるかを調べます。文字列の先頭や末尾を指定するには `^` や `$` を明示してください。

<a id="regexp-like"></a>
<a id="regex-regexp-like"></a>

関数として使用する場合は`REGEXP_LIKE`を使用します。現在、この関数の入力は VARCHAR である必要があり、パターンとオプションも定数 VARCHAR である必要があります。
先ほどの TEXT 列をそのまま渡すと型エラーになるため、別のサンプルを用意します。

```sql
CREATE LOG TABLE ch7_regexp_fn (event_id INTEGER, message VARCHAR(200));
INSERT INTO ch7_regexp_fn VALUES (1, 'ERROR connection timeout');
INSERT INTO ch7_regexp_fn VALUES (5, NULL);

SELECT event_id,
       REGEXP_LIKE(message, 'error') AS case_sensitive,
       REGEXP_LIKE(message, 'error', 'i') AS case_insensitive
  FROM ch7_regexp_fn
 WHERE event_id IN (1, 5)
 ORDER BY event_id;
```

イベント 1 の結果はそれぞれ 0・1、メッセージが NULL のイベント 5 は両方とも NULL です。デフォルトの正規表現比較は大文字と小文字を区別し、`i`オプションは区別しない比較です。
区別する比較を明示するには`c`を使用できます。

正規表現は KEYWORD インデックスで直接処理されません。時間条件や SEARCH で対象を絞れますが、先行条件で必要な行を除外すると、後続の正規表現でその行を取り戻すことはできません。

<a id="text-limitations-and-search-performance-ref"></a>

## TEXT の制約と検索性能 {#text-limitations-and-search-performance}

TEXT は最大 64 MiB の原文を格納でき、Standard Edition では値全体の ORDER BY と GROUP BY に対応します。
長い原文の並べ替えや集計はリソースを使うため、機器、エラーコード、重大度は別の列にも用意します。同じデータでインデックスの有無、構築状態、照会範囲を確認してから性能を比較します。

ウィンドウ内のソートキーには別の制約があります。 [TEXT でパーティションを分ける](/ja/dbms/sql/syntax/window-function-over-syntax/#text-partition)

```sql
DROP TABLE ch7_regexp_fn;
DROP TABLE ch7_search;
```

検索結果が期待と異なる場合は、元のメッセージ 1 件と使用したパターンを照らし合わせてください。単語を探すのか、文字列の一部を探すのかを区別すれば解決できる場合が多くあります。
