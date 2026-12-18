---
type: dbms-v2
title: TEXT_TO_BLOB
weight: 313
toc: true
hiddenNav: true
funcgroup: 変換
description: 指定した文字コードで文字列を変換し、バイト列として保存します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_HEX(TEXT_TO_BLOB('AB', 'UTF-8'));
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `4142`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

VARCHAR、TEXT、CLOB の UTF-8 文字を、指定した文字セットの BLOB にエンコードします。

```sql
TEXT_TO_BLOB(text, charset)
```

| 引数・戻り値 | 仕様 |
|---|---|
| text | VARCHAR、TEXT、CLOB の UTF-8 文字。16 進入力としては解釈しない |
| charset | 必須の文字列引数。UTF-8、CP949、ISO-8859-1、UTF-16LE、UTF-16BE |
| 戻り値の型 | BLOB。実際のエンコード後の出力で最大 64 MiB |

charset 名は大文字と小文字を区別しません。data または charset が NULL なら NULL を返し、長さ 0 の入力は長さ 0 の BLOB のまま保持します。SQL リテラル `''` は従来どおり NULL として解釈します。

### 文字エンコードと 16 進入力の比較 {#character-encoding-versus-hex-input}

```sql
SELECT TO_HEX(TEXT_TO_BLOB('가','UTF-8'));
-- EAB080
SELECT TO_HEX(TEXT_TO_BLOB('가','CP949'));
-- B0A1
SELECT TO_HEX(TEXT_TO_BLOB('A','UTF-16LE'));
-- 4100
SELECT TO_HEX(TEXT_TO_BLOB('A','UTF-16BE'));
-- 0041
SELECT TO_HEX(TEXT_TO_BLOB('4142','UTF-8'));
-- 文字4、1、4、2を表す34313432
SELECT TO_HEX(CAST('4142' AS BLOB));
-- 16進入力41 42を表す4142
```

上の TO_HEX の例は小さな値のバイト列を確認するためのものです。大きな BLOB はクライアントのバイナリ API とストリームで受信してください。VARCHAR の結果を無制限に拡張できるとは限りません。

```sql
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가나다','CP949'),'CP949');
-- 가나다
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('é','ISO-8859-1'),'ISO-8859-1');
-- é
```

### 変換エラーと出力上限 {#conversion-errors-and-the-output-limit}

表現できない文字、不正な UTF-8、U+0000、未対応の文字セットはエラーです。代替文字の挿入や暗黙の切り詰めは行いません。次のエラー確認用 SQL は正常系の例と分けて実行します。

```sql
SELECT TEXT_TO_BLOB('😀','CP949');
-- 変換先の文字セットで表現できないためエラー
SELECT TEXT_TO_BLOB('가','ISO-8859-1');
-- 変換先の文字セットで表現できないためエラー
```

BOM は自動で追加しません。正しい UTF-16 文字に含まれる 00 バイトと NUL 文字は異なります。出力には 64 MiB の上限と実行メモリの予算が適用されます。UTF-16 などに変換した結果が大きくなると、入力が上限以下でも失敗することがあります。対応エディション、空の値、定数結果の長さの規則は[BLOB_TO_TEXT](/ja/dbms-v2/sql/functions/blob-to-text/)と同じです。
