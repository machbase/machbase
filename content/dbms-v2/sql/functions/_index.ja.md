---
type: dbms-v2
title: 関数を探す
weight: 30
toc: true
original: /ja/dbms/reference/sql/functions/
description: 名前や計算したい内容から関数を探し、短い SQL を実行して入力型と結果型を比べます。
---

{{< dbms_since >}}

一覧で関数名を選ぶと、入力例、SQL、結果の型を確認できます。最初の例の**9.0 Standard**は実行環境を表します。各機能の初出バージョンや変更履歴は構文説明のバージョン表示を確認してください。[共通サンプルデータ](/ja/dbms-v2/sql/functions/sample-data/)を一度用意して、集約関数とウィンドウ関数の違いを比べましょう。

{{< v2-finder >}}

## 名前から探す {#by-name}

### JSON {#json}

[JSON_REMOVE](/ja/dbms-v2/sql/functions/json-remove/) · [JSON_SET](/ja/dbms-v2/sql/functions/json-set/) · [JSON_SET_JSON](/ja/dbms-v2/sql/functions/json-set-json/)

### 日付と時刻 {#dates-and-times}

[ADD_TIME](/ja/dbms-v2/sql/functions/add-time/) · [DATE_BIN](/ja/dbms-v2/sql/functions/date-bin/) · [DATE_TRUNC](/ja/dbms-v2/sql/functions/date-trunc/) · [DAY](/ja/dbms-v2/sql/functions/day/) · [DAYOFWEEK](/ja/dbms-v2/sql/functions/dayofweek/) · [FROM_TIMESTAMP](/ja/dbms-v2/sql/functions/from-timestamp/) · [FROM_UNIXTIME](/ja/dbms-v2/sql/functions/from-unixtime/) · [MONTH](/ja/dbms-v2/sql/functions/month/) · [NOW](/ja/dbms-v2/sql/functions/now/) · [SYSDATE](/ja/dbms-v2/sql/functions/sysdate/) · [TO_DATE](/ja/dbms-v2/sql/functions/to-date/) · [TO_DATE_SAFE](/ja/dbms-v2/sql/functions/to-date-safe/) · [TO_TIMESTAMP](/ja/dbms-v2/sql/functions/to-timestamp/) · [UNIX_TIMESTAMP](/ja/dbms-v2/sql/functions/unix-timestamp/) · [YEAR](/ja/dbms-v2/sql/functions/year/)

### 文字列 {#strings}

[INSTR](/ja/dbms-v2/sql/functions/instr/) · [LENGTH](/ja/dbms-v2/sql/functions/length/) · [LOWER](/ja/dbms-v2/sql/functions/lower/) · [LPAD](/ja/dbms-v2/sql/functions/lpad/) · [LTRIM](/ja/dbms-v2/sql/functions/ltrim/) · [RPAD](/ja/dbms-v2/sql/functions/rpad/) · [RTRIM](/ja/dbms-v2/sql/functions/rtrim/) · [SUBSTR](/ja/dbms-v2/sql/functions/substr/) · [SUBSTRING_INDEX](/ja/dbms-v2/sql/functions/substring-index/) · [UPPER](/ja/dbms-v2/sql/functions/upper/)

### 配列 {#arrays}

[ARRAY_AT](/ja/dbms-v2/sql/functions/array-at/) · [ARRAY_LENGTH](/ja/dbms-v2/sql/functions/array-length/) · [ARRAY_SLICE](/ja/dbms-v2/sql/functions/array-slice/) · [ARRAY_SPARSE](/ja/dbms-v2/sql/functions/array-sparse/) · [ARRAY_VALID_MASK](/ja/dbms-v2/sql/functions/array-valid-mask/)

### 変換 {#conversion}

[BLOB_TO_TEXT](/ja/dbms-v2/sql/functions/blob-to-text/) · [CAST](/ja/dbms-v2/sql/functions/cast/) · [EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/ja/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LE_LONG](/ja/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/ja/dbms-v2/sql/functions/extract-le-ulong/) · [EXTRACT_LONG](/ja/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/ja/dbms-v2/sql/functions/extract-ulong/) · [TEXT_TO_BLOB](/ja/dbms-v2/sql/functions/text-to-blob/) · [TO_CHAR](/ja/dbms-v2/sql/functions/to-char/) · [TO_HEX](/ja/dbms-v2/sql/functions/to-hex/) · [TO_INET_STR](/ja/dbms-v2/sql/functions/to-inet-str/) · [TO_IPV4](/ja/dbms-v2/sql/functions/to-ipv4/) · [TO_IPV4_SAFE](/ja/dbms-v2/sql/functions/to-ipv4-safe/) · [TO_IPV6](/ja/dbms-v2/sql/functions/to-ipv6/) · [TO_IPV6_SAFE](/ja/dbms-v2/sql/functions/to-ipv6-safe/) · [TO_NUMBER](/ja/dbms-v2/sql/functions/to-number/) · [TO_NUMBER_SAFE](/ja/dbms-v2/sql/functions/to-number-safe/)

### セッション {#sessions}

[CURRENT_USER](/ja/dbms-v2/sql/functions/current-user/) · [CURRENT_USER_ID](/ja/dbms-v2/sql/functions/current-user-id/) · [NEXTVAL](/ja/dbms-v2/sql/functions/nextval/) · [SESSION_USER](/ja/dbms-v2/sql/functions/session-user/) · [SESSION_USER_ID](/ja/dbms-v2/sql/functions/session-user-id/)

### 数学 {#math}

[ABS](/ja/dbms-v2/sql/functions/abs/) · [BITAND](/ja/dbms-v2/sql/functions/bitand/) · [BITOR](/ja/dbms-v2/sql/functions/bitor/) · [CEIL](/ja/dbms-v2/sql/functions/ceil/) · [COS](/ja/dbms-v2/sql/functions/cos/) · [EXP](/ja/dbms-v2/sql/functions/exp/) · [FLOOR](/ja/dbms-v2/sql/functions/floor/) · [LN](/ja/dbms-v2/sql/functions/ln/) · [LOG](/ja/dbms-v2/sql/functions/log/) · [MOD](/ja/dbms-v2/sql/functions/mod/) · [PI](/ja/dbms-v2/sql/functions/pi/) · [POW](/ja/dbms-v2/sql/functions/pow/) · [POWER](/ja/dbms-v2/sql/functions/power/) · [RAND](/ja/dbms-v2/sql/functions/rand/) · [ROUND](/ja/dbms-v2/sql/functions/round/) · [SIN](/ja/dbms-v2/sql/functions/sin/) · [SQRT](/ja/dbms-v2/sql/functions/sqrt/) · [TAN](/ja/dbms-v2/sql/functions/tan/) · [TRUNC](/ja/dbms-v2/sql/functions/trunc/)

### 順位と連続区間 {#ranking-and-series}

[DENSE_RANK](/ja/dbms-v2/sql/functions/dense-rank/) · [FIRST_VALUE](/ja/dbms-v2/sql/functions/first-value/) · [LAG](/ja/dbms-v2/sql/functions/lag/) · [LAST_VALUE](/ja/dbms-v2/sql/functions/last-value/) · [LEAD](/ja/dbms-v2/sql/functions/lead/) · [NTILE](/ja/dbms-v2/sql/functions/ntile/) · [RANK](/ja/dbms-v2/sql/functions/rank/) · [ROWNUM](/ja/dbms-v2/sql/functions/rownum/) · [ROW_NUMBER](/ja/dbms-v2/sql/functions/row-number/) · [SERIESNUM](/ja/dbms-v2/sql/functions/seriesnum/)

### 正規表現 {#regular-expressions}

[REGEXP_INSTR](/ja/dbms-v2/sql/functions/regexp-instr/) · [REGEXP_LIKE](/ja/dbms-v2/sql/functions/regexp-like/) · [REGEXP_REPLACE](/ja/dbms-v2/sql/functions/regexp-replace/) · [REGEXP_SUBSTR](/ja/dbms-v2/sql/functions/regexp-substr/)

### 条件と NULL {#conditions-and-null}

[DECODE](/ja/dbms-v2/sql/functions/decode/) · [GREATEST](/ja/dbms-v2/sql/functions/greatest/) · [ISINF](/ja/dbms-v2/sql/functions/isinf/) · [ISNAN](/ja/dbms-v2/sql/functions/isnan/) · [LEAST](/ja/dbms-v2/sql/functions/least/) · [NVL](/ja/dbms-v2/sql/functions/nvl/)

### 集約関数 {#aggregate-functions}

[APPROX_MEDIAN](/ja/dbms-v2/sql/functions/approx-median/) · [APPROX_P05](/ja/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/ja/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/ja/dbms-v2/sql/functions/approx-p90/) · [APPROX_P95](/ja/dbms-v2/sql/functions/approx-p95/) · [APPROX_PERCENTILE](/ja/dbms-v2/sql/functions/approx-percentile/) · [AREA](/ja/dbms-v2/sql/functions/area/) · [ARG_MAX](/ja/dbms-v2/sql/functions/arg-max/) · [ARG_MIN](/ja/dbms-v2/sql/functions/arg-min/) · [AVG](/ja/dbms-v2/sql/functions/avg/) · [COUNT](/ja/dbms-v2/sql/functions/count/) · [CUME_DIST](/ja/dbms-v2/sql/functions/cume-dist/) · [FIRST](/ja/dbms-v2/sql/functions/first/) · [FIRST_NOT_NULL](/ja/dbms-v2/sql/functions/first-not-null/) · [GROUP_CONCAT](/ja/dbms-v2/sql/functions/group-concat/) · [KSUM](/ja/dbms-v2/sql/functions/ksum/) · [LAST](/ja/dbms-v2/sql/functions/last/) · [LAST_NOT_NULL](/ja/dbms-v2/sql/functions/last-not-null/) · [MAX](/ja/dbms-v2/sql/functions/max/) · [MEDIAN](/ja/dbms-v2/sql/functions/median/) · [MIN](/ja/dbms-v2/sql/functions/min/) · [MODE](/ja/dbms-v2/sql/functions/mode/) · [NSUM](/ja/dbms-v2/sql/functions/nsum/) · [P05](/ja/dbms-v2/sql/functions/p05/) · [P10](/ja/dbms-v2/sql/functions/p10/) · [P90](/ja/dbms-v2/sql/functions/p90/) · [P95](/ja/dbms-v2/sql/functions/p95/) · [PERCENTILE_CONT](/ja/dbms-v2/sql/functions/percentile-cont/) · [PERCENTILE_DISC](/ja/dbms-v2/sql/functions/percentile-disc/) · [QUANTILE](/ja/dbms-v2/sql/functions/quantile/) · [SLOPE](/ja/dbms-v2/sql/functions/slope/) · [STDDEV](/ja/dbms-v2/sql/functions/stddev/) · [STDDEV_POP](/ja/dbms-v2/sql/functions/stddev-pop/) · [SUM](/ja/dbms-v2/sql/functions/sum/) · [SUMSQ](/ja/dbms-v2/sql/functions/sumsq/) · [TOP_K](/ja/dbms-v2/sql/functions/top-k/) · [TS_CHANGE_COUNT](/ja/dbms-v2/sql/functions/ts-change-count/) · [VARIANCE](/ja/dbms-v2/sql/functions/variance/) · [VAR_POP](/ja/dbms-v2/sql/functions/var-pop/)

## トピック別の構文と使用例 {#syntax-and-examples-by-topic}

| カテゴリー | 説明 |
|----------|------|
| [集約関数](/ja/dbms-v2/sql/functions/aggregation/) | COUNT、SUM、AVG、FIRST_NOT_NULL、LAST_NOT_NULL、ARG_MIN、ARG_MAX、KSUM、NSUM |
| [選択ウィンドウ関数 / SUBSAMPLE](/ja/dbms-v2/sql/functions/subsample/) | LTTB、MINMAX、M4、UNIFORM、CADENCE、SDT の BOOL による選択結果 |
| [ウィンドウ/系列関数](/ja/dbms-v2/sql/functions/series/) | ROWNUM、SERIESNUM、OVER、ROWS、選択ウィンドウ構文 |
| [日付/時刻関数](/ja/dbms-v2/sql/functions/datetime/) | TO_DATE、TO_CHAR、DATE_TRUNC、ADD_TIME などの日付・時刻処理関数 |
| [JSON 関数と JSON ドット表記](/ja/dbms-v2/sql/functions/operators-json/) | JSON データの抽出・操作関数とメンバーアクセス構文 |
| [正規表現関数](/ja/dbms-v2/sql/functions/regex/) | REGEXP_LIKE、REGEXP_SUBSTR などの正規表現による検索・変換関数 |
| [NEXTVAL 関数](/ja/dbms-v2/sql/functions/nextval/) | Lookup テーブルの Sequence 列用の自動増分値生成関数 |
| [ユーザーコンテキスト関数](/ja/dbms-v2/sql/functions/functions-full/#current-session-user) | CURRENT_USER、SESSION_USER、内部ユーザー ID の参照 |
| [完全な関数リファレンス](/ja/dbms-v2/sql/functions/functions-full/) | 既存の関数と CAST を含む完全な関数リファレンス |

## 共通規則 {#common-rules}

- 特に記載がない場合、入力値が `NULL` なら結果も `NULL` です。
- 引数の型が一致しない場合は `ERR-02036` または `ERR-02037` エラーが発生します。

## 文字とバイナリの変換 {#character-and-binary-conversion}

- [CAST](/ja/dbms-v2/sql/functions/functions-full/#cast) で UTF-8 の文字境界、型、長さ、互換性を確認します。
- [BLOB_TO_TEXT](/ja/dbms-v2/sql/functions/functions-full/#blob_to_text) は指定した文字セットのバイト列を TEXT にデコードします。
- [TEXT_TO_BLOB](/ja/dbms-v2/sql/functions/functions-full/#text_to_blob) は UTF-8 文字を指定した文字セットの BLOB にエンコードします。
- [TO_HEX](/ja/dbms-v2/sql/functions/functions-full/#to_hex) は小さな値を 16 進数で表示します。

## 集計と選択ウィンドウの構文 {#aggregate-and-selection-window-syntax}

- [集計 OVER と ROWS の完全な BNF](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)
- [選択集計の型、NULL、同値](/ja/dbms-v2/sql/functions/aggregation/#arg_min)
- [補正した合計 KSUM](/ja/dbms-v2/sql/functions/aggregation/#ksum)と[NSUM](/ja/dbms-v2/sql/functions/aggregation/#nsum)
- [SUBSAMPLE 句と BOOL ウィンドウの形](/ja/dbms-v2/sql/syntax/subsample-syntax/)
