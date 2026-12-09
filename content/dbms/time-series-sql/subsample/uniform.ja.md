---
type: docs
title: '13.4.4 UNIFORM: 行位置から均等に選ぶ'
weight: 40
toc: true
aliases:
  - /dbms-8.9/time-series-sql/subsample/uniform/
---

{{< dbms_since "v8.9.0" >}}

UNIFORMは値を見ず、**行の順序上の位置**だけで均等に間引きます。
大まかな傾向を確認したい場合や、値にかかわらず一定件数を受け取りたい場合に使います。

値を使わないため、最高点と最低点が外れることもあります。
例1では最高のID 3（V=7）と最低のID 4（V=−1）がどちらも選ばれません。
極値が必要なら[MINMAX](../minmax/)または[M4](../m4/)を使ってください。

行位置で選ぶため、収集間隔が不規則なら結果の時間間隔も均等にはなりません。
時間間隔をそろえるには[SAMPLE BY](../../sample/)で集計します。
引数の形式は `uniform(target)` です。

## 動作

最初と最後の行を必ず含め、その間を等間隔に分けた位置の行を選びます。
入力件数がtarget以下なら、すべての行をそのまま返します（例3）。

## 引数と制約

| 項目 | 内容 |
|---|---|
| target | 2〜2147483647の整数。value引数はありません。 |
| 数える行 | 値によらず行を数え、NULLやNaNの値も候補に含めます。 |
| 保持する列 | 選択した行のDECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

値の大きさを使う[LTTB](../lttb/)、[MINMAX](../minmax/)、[M4](../m4/)は、
NULL時刻とNULL、NaN、Infの値を候補から除外します。

句の順序と引数の制約は、[SUBSAMPLE句とウィンドウ形式のBNF](../../../reference/sql/syntax/subsample-syntax/)を参照してください。
句形式では、指定した時刻列をSELECTに直接含める必要があります（例5）。
以下のTIME_NSは、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号とUNIFORMの選択点](/assets/dbms-8.9/time-series-sql/plots/uniform.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データから均等な位置の4行を選ぶ](#example-1) | 正常系 |
| 2 | [両端を含める](#example-2) | 正常系 |
| 3 | [目標件数以下の入力をすべて保持する](#example-3) | 正常系 |
| 4 | [無効なアルゴリズム引数](#example-4) | エラー確認 |
| 5 | [時刻を出力しない句形式は使えない](#example-5) | エラー確認 |

## 1. 共通データから均等な位置の4行を選ぶ {#example-1}

8行から4行を選ぶと、両端ID 0とID 7に、中間位置のID 2とID 5が加わります。
値を見ないため、最高点ID 3（V=7）と最低点ID 4（V=−1）は外れます。
同じデータの[M4の例1](../m4/#example-1)はID 0、3、4、7です。
結果を比べると、位置で選ぶ場合と形を重視する場合の違いが分かります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/uniform/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/uniform/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(4) ORDER BY TIME;
```

結果は**4行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 2. 両端を含める {#example-2}

target=2では最初と最後の行だけが残ります。
UNIFORMは両端を必ず含めるため、照会区間の開始時刻と終了時刻を確認できます。
ただし、その間の変化はすべて失われます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/uniform/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/uniform/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(2) ORDER BY TIME;
```

結果は**2行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 3. 目標件数以下の入力をすべて保持する {#example-3}

target=12は入力8行より大きく、間引く必要がないため8行すべてが返ります。
行数を減らすには実際の件数より小さいtargetを指定してください。
画面の横幅ピクセル数などの固定値では、データが少ない区間では間引かれません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/uniform/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/uniform/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(12) ORDER BY TIME;
```

結果は**8行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 4. 無効なアルゴリズム引数 {#example-4}

targetは2以上で、両端を保持できない1は拒否されます。
UNIFORM、LTTB、MINMAX、M4のtargetは2以上、CADENCEのstrideは1以上、SDTの許容偏差は有限の0以上です。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/uniform/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/uniform/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(1);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```

## 5. 時刻を出力しない句形式は使えない {#example-5}

TIMESTAMP()で指定した時刻列がSELECTにないためエラーになります。
結果から選択時刻を確認できないためです。例1のようにTIMEをSELECTに含めてください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/uniform/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/uniform/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(4);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
