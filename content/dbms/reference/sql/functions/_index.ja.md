---
type: docs
title: '19.1.3 関数辞典'
weight: 30
toc: true
aliases:
  - /dbms-8.9/reference/sql/functions/
---

{{< dbms_since >}}

組み込み関数をカテゴリー別に示します。

| カテゴリー | 説明 |
|----------|------|
| [集約関数](aggregation/) | COUNT、SUM、AVG、FIRST_NOT_NULL、LAST_NOT_NULL、ARG_MIN、ARG_MAX、KSUM、NSUM |
| [選択ウィンドウ関数 / SUBSAMPLE](subsample/) | LTTB、MINMAX、M4、UNIFORM、CADENCE、SDT の BOOL による選択結果 |
| [ウィンドウ/系列関数](series/) | ROWNUM、SERIESNUM、OVER、ROWS、選択ウィンドウ構文 |
| [日付/時刻関数](datetime/) | TO_DATE、TO_CHAR、DATE_TRUNC、ADD_TIMEなどの日付・時刻処理関数 |
| [JSON関数とJSONドット表記](operators-json/) | JSONデータの抽出・操作関数とメンバーアクセス構文 |
| [正規表現関数](regex/) | REGEXP_LIKE、REGEXP_SUBSTRなどの正規表現による検索・変換関数 |
| [NEXTVAL関数](nextval/) | LookupテーブルのSequence列用の自動増分値生成関数 |
| [ユーザーコンテキスト関数](functions-full/#current-session-user) | CURRENT_USER、SESSION_USER、内部ユーザーIDの参照 |
| [完全な関数リファレンス](functions-full/) | 既存の関数とCASTを含む完全な関数リファレンス |

## 共通規則

- 特に記載がない場合、入力値が`NULL`なら結果も`NULL`です。
- 引数の型が一致しない場合は`ERR-02036`または`ERR-02037`エラーが発生します。

## 文字とバイナリの変換

- [CAST](./functions-full/#cast): UTF-8の文字境界、型、長さと互換性
- [BLOB_TO_TEXT](./functions-full/#blob_to_text): 指定した文字セットのバイトをTEXTへデコード
- [TEXT_TO_BLOB](./functions-full/#text_to_blob): UTF-8の文字を指定した文字セットのBLOBへエンコード
- [TO_HEX](./functions-full/#to_hex): 小さな値の明示的なHEX表現

## 集計と選択ウィンドウの構文

- [集計OVERとROWSの完全なBNF](../syntax/window-function-over-syntax/#rows-bnf)
- [選択集計の型、NULL、同値](./aggregation/#arg_min)
- [補正した合計KSUM](./aggregation/#ksum)と[NSUM](./aggregation/#nsum)
- [SUBSAMPLE句とBOOLウィンドウの形](../syntax/subsample-syntax/)
