---
type: dbms-v2
title: BLOB_TO_TEXT
weight: 219
toc: true
hiddenNav: true
funcgroup: 変換
description: 保存したバイト列を元の文字セットでデコードし、メッセージを読み取ります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('motor', 'UTF-8'), 'UTF-8');
```

**この入力の結果型**  `TEXT`

**期待される結果**  `motor`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

BLOB または BINARY のバイト列を指定の文字セットでデコードし、UTF-8 の TEXT として返します。

```sql
BLOB_TO_TEXT(data, charset)
```

| 引数・戻り値 | 仕様 |
|---|---|
| data | BLOB または BINARY。16 進文字列に変換する前の元のバイト列 |
| charset | 必須の VARCHAR、TEXT または CLOB 文字列。以下の文字セット名は大文字と小文字を区別しない |
| 戻り値の型 | TEXT。変換後の UTF-8 出力で最大 64 MiB |

| charset | 意味 |
|---|---|
| UTF-8 | UTF-8 |
| CP949 | 韓国語の拡張完成型 |
| ISO-8859-1 | Latin-1 |
| UTF-16LE | リトルエンディアンの UTF-16 |
| UTF-16BE | ビッグエンディアンの UTF-16 |

名前の空白は自動で除去されません。UTF8 や UTF-16 といった別表記からの推測も行いません。UTF-16 のバイト順は文字セット名で決まります。

### デコードと往復変換の例 {#decoding-and-roundtrip-examples}

```sql
SELECT BLOB_TO_TEXT(CAST('EAB080' AS BLOB),'UTF-8');
-- 가
SELECT BLOB_TO_TEXT(CAST('B0A1' AS BLOB),'CP949');
-- 가
SELECT BLOB_TO_TEXT(CAST('E9' AS BLOB),'ISO-8859-1');
-- é
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가😀A','UTF-16LE'),'UTF-16LE');
-- 가😀A
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가😀A','UTF-16BE'),'UTF-16BE');
-- 가😀A
SELECT TO_HEX(BLOB_TO_TEXT(CAST('FFFE4100' AS BLOB),'UTF-16LE'));
-- EFBBBF41 はBOMをU+FEFFとして保持し、その後にUTF-8のAが続く
```

CP949 のバイト列を文字型に CAST して 16 進表記を確認しようとすると、UTF-8 エラーになることがあります。CP949 と分かっている場合は、2 番目の例のように文字セットを明示してデコードしてください。

### エラー、NULL、空の値、BOM {#errors-null-empty-values-and-the-bom}

- data または charset が SQL NULL の場合は NULL を返します。実際の入力が 0 バイトなら、長さ 0 の TEXT を返します。
- 不正なエンコーディング、不完全な文字、未対応の文字セットや引数型はエラーになります。代替文字で置き換えたり、黙って切り詰めて返したりはしません。
- Unicode の U+0000 はエラーです。正しい UTF-16 文字に含まれる 00 バイトとは区別します。
- BOM は自動で取り除かず、入力の BOM を U+FEFF として保持します。
- 正確な出力サイズと実行メモリの上限を確認します。出力が入力より大きくなる場合もあります。

次はエラーを確認するための例です。正常に動作する例とは分けて実行してください。

```sql
SELECT BLOB_TO_TEXT(CAST('FF' AS BLOB),'UTF-8');
-- 無効なUTF-8によるエラー
SELECT BLOB_TO_TEXT(CAST('00' AS BLOB),'UTF-8');
-- U+0000によるエラー
SELECT BLOB_TO_TEXT(CAST('41' AS BLOB),'UTF-16LE');
-- 不完全なUTF-16コード単位によるエラー
SELECT BLOB_TO_TEXT(CAST('41' AS BLOB),'UTF8');
-- 未対応の文字セット名によるエラー
```

### サイズ、メタデータ、対応範囲 {#size-metadata-and-support-scope}

この変換関数の出力上限は TEXT 型の 64 MiB です。CAST で TEXT、CLOB、BLOB、JSON を出力するときの上限 32,767 バイトとは異なります。非定数の結果の宣言長は TEXT の上限です。定数畳み込みの結果では実際の長さまで短くなることがあります。クライアント側の表示サイズと受信バッファーの制限も別途確認してください。

Standard と Cluster で利用できます。Cluster の各ノードにはこの関数に対応した同じバージョンを使用します。長さ 0 の値をバインド・受信するには、サーバーとドライバーの両方がプロトコル 4.0.5 に対応している必要があります。長さ 0 の値を保存できないテーブルや列に INSERT すると、NULL に変換されずエラーになります。

- [TEXT_TO_BLOB](/ja/dbms-v2/sql/functions/text-to-blob/)
- [CAST](/ja/dbms-v2/sql/functions/cast/)
- [空の値と NULL の互換性](/ja/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/#transmitting-genuinely-empty-values)
