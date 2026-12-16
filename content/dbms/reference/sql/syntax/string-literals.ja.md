---
type: docs
title: '文字列リテラルとエスケープ'
weight: 450
toc: true
---

{{< dbms_since "v9.0.0" >}}

パスや正規表現のバックスラッシュを保持するには現在の接続で次の設定を使います。新しい接続の既定値は `OFF` です。

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT LENGTH('a\nb') AS ordinary_len, LENGTH(E'a\nb') AS escape_len;
SELECT 'C:\temp\new' AS file_path, 'it''s' AS quoted_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```

最初の結果は 4 と 3 です。引用符の直前に `E` を付けると設定にかかわらずエスケープを解釈します。

| SQL | OFF | ON |
|---|---|---|
| `'a\nb'` | 改行 | 4文字 |
| `'trail\'` | 構文エラー | `trail\` |
| `'it''s'` | `it's` | `it's` |
| `E'a\nb'` | 改行 | 改行 |

READ のファイル名でも単一引用符は2個重ねます。`''` と `E''` はどちらも NULL です。バインド値はリテラルとして解析されないため元の値を渡します。

## 設定の適用時点

ON と OFF は大文字小文字を区別せず、1 と 0 も使えます。変更後に準備する SQL に適用され、準備済みの文と作成済みビューの定数は維持されます。

| E'…' | 意味 |
|---|---|
| `\b`, `\f`, `\n`, `\r`, `\t` | 後退、改ページ、改行、復帰、タブ |
| `\\`, `\'`, `\"`, `\/` | 各1文字 |
| `\q`, `\x41` | バックスラッシュも含めて保持 |

末尾のバックスラッシュによりスクリプト側で引用符の解釈が異なる場合があります。各行を SDK から別々に送ります。結果は `trail\`、1、`\q` です。

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT 'trail\' AS path_end, LENGTH(E'\\') AS slash_len, E'\q' AS literal_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```
