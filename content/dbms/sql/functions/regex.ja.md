---
type: dbms
title: 正規表現と部分文字列の抽出
weight: 30
toc: true
description: 装置コードの書式検査、値の抽出、文字の置換を使い分けます。
aliases:
  - /dbms/reference/sql/functions/regex/
  - /dbms-9.0/reference/sql/functions/regex/
---

[REGEXP_LIKE](/ja/dbms/sql/functions/regexp-like/)で `MOTOR-07` が書式に合うか確認します。数字だけを取り出すには[REGEXP_SUBSTR](/ja/dbms/sql/functions/regexp-substr/)で `07` を抽出します。数字の開始位置を求めるには[REGEXP_INSTR](/ja/dbms/sql/functions/regexp-instr/)を使います。

{{< dbms_since >}}

Machbase は PCRE（Perl Compatible Regular Expressions）に基づく正規表現関数を提供します。すべての正規表現関数は `VARCHAR` 型の列でのみ動作します。

[設備・イベントのサンプルを準備](/assets/dbms/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms/sql/functions/sample-data/#sensors)

## クイックリファレンス {#quick-reference}

| 関数 | 構文 | 説明 |
|------|------|------|
| REGEXP_LIKE | `REGEXP_LIKE(src, pat [, flag])` | パターンの一致を確認 |
| REGEXP_INSTR | `REGEXP_INSTR(src, pat [, pos [, occ [, ret [, flag]]]])` | パターンが一致する位置を返す |
| REGEXP_SUBSTR | `REGEXP_SUBSTR(src, pat [, pos [, occ [, flag]]])` | パターンに一致する部分文字列を抽出 |
| REGEXP_REPLACE | `REGEXP_REPLACE(src, pat [, repl [, pos [, occ [, flag]]]])` | パターンに一致する文字列を置換 |

### match_param (共通パラメーター) {#match-param-common-parameter}

| 値 | 説明 |
|----|------|
| `'c'` | 大文字小文字を区別（デフォルト） |
| `'i'` | 大文字小文字を区別しない |

---

## REGEXP_LIKE {#regexp_like}

文字列が正規表現のパターンに一致するかを調べます。`WHERE` 句では一致した行だけが残ります。Machbase 9.0 の結果型は `BOOLEAN` です。次の 3 列は順に `true`、`false`、`NULL` を返します。

```sql
SELECT REGEXP_LIKE('MOTOR-07', '^MOTOR'),
       REGEXP_LIKE('PUMP-07', '^MOTOR'),
       REGEXP_LIKE(CAST(NULL AS VARCHAR(20)), '^MOTOR');
```

```sql
REGEXP_LIKE(source, pattern)
REGEXP_LIKE(source, pattern, match_param)
```

- `source` は検査する `VARCHAR` 列または式です。
- `pattern` には `VARCHAR` 定数の正規表現を指定します。
- `match_param` には、大文字小文字を区別する `'c'`（デフォルト）または区別しない `'i'` を指定します。

```sql
-- 'error'または'warn'を含むメッセージを参照（大文字小文字を区別しない）
SELECT *
  FROM V2F_SENSOR_TEXT
 WHERE REGEXP_LIKE(message, 'error|warn', 'i');

-- 数字で始まるコードを参照
SELECT *
  FROM V2F_EVENT_LOG
 WHERE REGEXP_LIKE(code, '^[0-9]+');

-- 例の書式に合うメールアドレスを検索します。
SELECT name
  FROM V2F_USERS
 WHERE REGEXP_LIKE(email, '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$');
```

---

## REGEXP_INSTR {#regexp_instr}

正規表現に一致する位置を返します。一致する値がなければ `0` を返します。位置は 1 始まりです。

```sql
REGEXP_INSTR(source, pattern)
REGEXP_INSTR(source, pattern, position)
REGEXP_INSTR(source, pattern, position, occurrence)
REGEXP_INSTR(source, pattern, position, occurrence, return_pos)
REGEXP_INSTR(source, pattern, position, occurrence, return_pos, match_param)
```

| パラメーター | 説明 |
|---------|------|
| `source` | 検査する `VARCHAR` |
| `pattern` | 定数の `VARCHAR` 正規表現 |
| `position` | 検索開始位置（1 以上、デフォルト 1） |
| `occurrence` | 何番目の一致を探すか（1 以上、デフォルト 1） |
| `return_pos` | `0` は開始位置、`1` は一致の直後の位置を返します。|
| `match_param` | `'c'` または `'i'` |

```sql
-- 最初の'The'の一致直後の位置を返す（大文字小文字を区別しない）
SELECT REGEXP_INSTR('TechOnTheNet', 'The', 1, 1, 1, 'i');
-- 結果: 10（一致文字列'The'の直後の位置）
```

---

## REGEXP_SUBSTR {#regexp_substr}

正規表現に一致する部分文字列を返します。一致する値がなければ NULL を返します。

```sql
REGEXP_SUBSTR(source, pattern)
REGEXP_SUBSTR(source, pattern, position)
REGEXP_SUBSTR(source, pattern, position, occurrence)
REGEXP_SUBSTR(source, pattern, position, occurrence, match_param)
```

| パラメーター | 説明 |
|---------|------|
| `source` | 検査する `VARCHAR` |
| `pattern` | 定数の `VARCHAR` 正規表現 |
| `position` | 検索開始位置（1 以上、デフォルト 1） |
| `occurrence` | 何番目の一致を探すか（1 以上、デフォルト 1） |
| `match_param` | `'c'` または `'i'` |

```sql
-- 大文字と小文字を区別せずに2番目の母音を抽出
SELECT REGEXP_SUBSTR('TechOnTheNet', 'a|e|i|o|u', 1, 2, 'i');
-- 結果: 'O'

-- IPアドレスから最初のオクテットを抽出
SELECT REGEXP_SUBSTR(ip_str, '[0-9]+', 1, 1) FROM V2F_LOG_TABLE;

-- ログからエラーコードを抽出
SELECT REGEXP_SUBSTR(message, 'ERR-[0-9]+') FROM V2F_EVENT_LOG;
```

---

## REGEXP_REPLACE {#regexp_replace}

正規表現に一致する文字列を指定の文字列に置き換えます。

```sql
REGEXP_REPLACE(source, pattern)
REGEXP_REPLACE(source, pattern, replacement)
REGEXP_REPLACE(source, pattern, replacement, position)
REGEXP_REPLACE(source, pattern, replacement, position, occurrence)
REGEXP_REPLACE(source, pattern, replacement, position, occurrence, match_param)
```

| パラメーター | 説明 |
|---------|------|
| `source` | 対象の `VARCHAR` |
| `pattern` | 定数の `VARCHAR` 正規表現 |
| `replacement` | 置換文字列（省略すると一致文字列を削除） |
| `position` | 検索開始位置（1 以上、デフォルト 1） |
| `occurrence` | `0` はすべての一致を置換します（デフォルト）。正の n は n 番目の一致だけを置換します。|
| `match_param` | `'c'` または `'i'` |

```sql
-- 大文字と小文字を区別せずに2番目の母音を'Z'に置換
SELECT REGEXP_REPLACE('TechOnTheNet', 'a|e|i|o|u', 'Z', 1, 2, 'i');
-- 結果: 'TechZnTheNet'

-- すべての数字を削除
SELECT REGEXP_REPLACE(code, '[0-9]', '') FROM V2F_LOG_TABLE;

-- 連続する空白を1つの空白にまとめる
SELECT REGEXP_REPLACE(message, '\s+', ' ') FROM V2F_EVENT_LOG;
```

---

## PCRE 正規表現の基礎 {#pcre-basics}

| パターン | 説明 | 例 |
|------|------|------|
| `.` | 任意の 1 文字 | `a.c` → abc, aXc |
| `*` | 0 回以上の繰り返し | `ab*c` → ac, abc, abbc |
| `+` | 1 回以上の繰り返し | `ab+c` → abc, abbc |
| `?` | 0 回または 1 回 | `colou?r` → color, colour |
| `^` | 文字列の先頭 | `^error` |
| `$` | 文字列の末尾 | `\.log$` |
| `[abc]` | 文字クラス | `[aeiou]` |
| `[^abc]` | 否定文字クラス | `[^0-9]` |
| `\d` | 数字（`[0-9]`） | `\d+` |
| `\w` | 単語文字 | `\w+` |
| `\s` | 空白文字 | `\s+` |
| `a\|b` | a または b | `error\|warn` |
| `(abc)` | グループ | `(foo)+` |
| `{n,m}` | n~m 回の繰り返し | `\d{3,5}` |

---

## SEARCH / ESEARCH との違い {#comparison-with-search-esearch}

| 機能 | REGEXP_LIKE | SEARCH / ESEARCH |
|------|:-----------:|:----------------:|
| 適用する型 | `VARCHAR` | `TEXT` (全文検索インデックス) |
| 正規表現のサポート | O (PCRE) | X (キーワード検索) |
| インデックスの利用 | X | O |
| 大量のテキスト | 限定的 | 推奨 |

大量のテキストでキーワード検索を行う場合は、`TEXT` 型と `SEARCH` 句が性能面で有利です。正規表現のパターン照合が必要な場合は、`VARCHAR` 列と `REGEXP_LIKE` を使用します。
