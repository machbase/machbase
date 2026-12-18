---
type: dbms-v2
title: 文字列リテラルとエスケープ
weight: 450
toc: true
description: ファイルパスや正規表現のバックスラッシュを保持し、改行や一重引用符を意図どおりに入力します。
original: /ja/dbms/reference/sql/syntax/string-literals/
---

{{< dbms_since "v9.0.0" >}}

ファイルパス `C:\temp\new` を入力してタブや改行が入ってしまったら、`STANDARD_CONFORMING_STRINGS` を確認してください。新しい接続では既定値が `OFF` です。現在の接続で `ON` にすると通常の文字列ではバックスラッシュがそのまま残ります。改行などのエスケープが必要な文字列だけに `E` を付けて区別できます。

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT LENGTH('a\nb') AS ordinary_len, LENGTH(E'a\nb') AS escape_len;
SELECT 'C:\temp\new' AS file_path, 'it''s' AS quoted_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```

最初の検索で `ordinary_len` は a、バックスラッシュ、n、b の 4 文字です。`escape_len` は a、改行、b の 3 文字です。開始の一重引用符の直前に `E` を付けると、設定にかかわらずエスケープを解釈します。2 番目の検索ではパスのバックスラッシュが 2 つ残り、`quoted_text` は `it's` と表示されます。

| SQL | OFF | ON |
|---|---|---|
| `'a\nb'` | 改行 | 4 文字 |
| `'trail\'` | 構文エラー | `trail\` |
| `'it''s'` | `it's` | `it's` |
| `E'a\nb'` | 改行 | 改行 |

`READ` のファイル名の中でも一重引用符は 2 つ重ねて書きます。空文字列 `''` と `E''` はどちらも NULL です。バインド値は SQL リテラルとして解釈されないため、元の値をそのまま渡してください。

## 設定の適用時点 {#when-the-setting-takes-effect}

`ON` と `OFF` は大文字と小文字を区別せず、それぞれ 1 と 0 でも指定できます。変更後に準備する SQL に適用されます。準備済みの文や作成済みの VIEW の定数は元の解釈を維持します。既存のプリペアドステートメントで文字列の解釈を変えるには、設定変更後に SQL を準備し直します。接続をプールに返すときは[セッション設定](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#settings90)を元の値に戻します。

| E'…' | 意味 |
|---|---|
| `\b`, `\f`, `\n`, `\r`, `\t` | 後退、改ページ、改行、復帰、タブ |
| `\\`, `\'`, `\"`, `\/` | それぞれ 1 文字 |
| `\q`, `\x41` | バックスラッシュも含めて保持 |

末尾のバックスラッシュによりスクリプト側で引用符の解釈が異なる場合があります。各行を SDK から別々に送ります。結果は `trail\`、1、`\q` です。

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT 'trail\' AS path_end, LENGTH(E'\\') AS slash_len, E'\q' AS literal_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```
