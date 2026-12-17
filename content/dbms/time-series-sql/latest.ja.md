---
type: docs
title: '14.2 LATEST ON: タグごとの最新値を取得する'
weight: 20
toc: true
aliases:
  - /dbms-9.0/time-series-sql/latest/
---

{{< dbms_since "v9.0.0" >}}

「現在、各設備はどの状態か」を取得し、ダッシュボードの初期表示などに使います。
通常のSQLではグループごとのMAX(TIME)を求めて元の入力と再結合しますが、
LATEST ONなら1回でタグやグループごとの最新の観測を1行返します。
`LATEST ON TIME PARTITION BY NAME` のTIMEは比較するDATETIME列、PARTITION BYはグループキーです。
TAGは既定の時間軸を使えます。それ以外の入力はTIMESTAMPで指定します。

最新行はWHEREを通過した入力から選びます。
時間範囲を絞ると全データではなく範囲内の最新行になり、値の条件も先に適用されます。
最新の観測が値の条件を満たさない場合は、条件を満たす古い観測が選ばれることがあります。
入力がないグループの行は自動生成しません。

## キーと順序

出力順は外側のORDER BYで指定します。最新時刻に複数の候補がある場合は論理順序が必要で、
既定の重複方針はエラーです。LATESTに指定する列は、指定時間軸と同じでなければなりません。

複合PARTITION BYでVARCHARを最後以外の位置に置くと、同じグループが最新1行にまとまらない場合があります。
例では**固定長の数値キーK、最後にVARCHARのREGION**という順序を使います。
複数の文字列キーを組み合わせる構成に、この例の動作を一般化しないでください。

TS13_STATUSではalphaが0秒と10秒に1と5、betaが3秒と12秒に30と42、gammaが8秒に18を観測しています。
REGIONはalphaとgammaがN、betaがSです。

句の順序と引数の制約は、[LATEST ONのBNF](../../reference/sql/syntax/latest-on-syntax/)を参照してください。

[共通の準備と後片付け](../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [すべての装置の最新行を取得する](#example-1) | 正常系 |
| 2 | [指定範囲内の最新行を取得する](#example-2) | 正常系 |
| 3 | [特定の装置集合を取得する](#example-3) | 正常系 |
| 4 | [WHEREで入力の地域を絞る](#example-4) | 正常系 |
| 5 | [最新選択の前に値を絞る](#example-5) | 正常系 |
| 6 | [入力がない装置を指定する](#example-6) | 正常系 |
| 7 | [複合パーティションキーを指定する](#example-7) | 正常系 |
| 8 | [DATETIMEでないLATEST軸は使えない](#example-8) | エラー確認 |
| 9 | [最新時刻の重複は既定でエラーになる](#example-9) | エラー確認 |

## 1. すべての装置の最新行を取得する {#example-1}

タグごとに最も遅い時刻の行を選び、合計3行になります。
alphaは10秒の5、betaは12秒の42、gammaは唯一の観測である8秒の18です。
選択基準は値の大きさではなく**時刻**です。betaの42が選ばれたのは最大値だからではありません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/01.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は**3行**です。

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| beta | 42 |
| gamma | 18 |

## 2. 指定範囲内の最新行を取得する {#example-2}

TIMEが10秒未満という条件で、alphaの10秒とbetaの12秒が入力から外れます。
そのためalphaは0秒の1、betaは3秒の30を最新として返します。
LATEST ONはWHERE通過後の入力を使うため、全体の最新ではなく**範囲内の最新**になります。
特定の過去時点で各設備がどの状態だったかを調べる場合に使えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/02.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE TIME<FROM_TIMESTAMP(1798729210000000000) LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は**3行**です。

| NAME | VALUE |
| --- | --- |
| alpha | 1 |
| beta | 30 |
| gamma | 18 |

## 3. 特定の装置集合を取得する {#example-3}

`NAME IN (...)` でタグを限定しても、各タグの最新値は例1と同じです。
キー条件はグループを絞るだけで選択基準は変えません。
ダッシュボードに表示する設備だけを取得するときの形です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/03.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME IN ('alpha','gamma') LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は**2行**です。

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |

## 4. WHEREで入力の地域を絞る {#example-4}

`REGION='N'` ではalphaとgammaが残り、Sのbetaはグループごと外れます。
時刻以外の属性でも入力を絞れます。残ったグループの最新値は変わりません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/04.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE REGION='N' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は**2行**です。

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |

## 5. 最新選択の前に値を絞る {#example-5}

`VALUE<10` は最新行の選択後ではなく、**選択前**に適用されます。
条件に合うのはalphaの1と5だけで、その中の最新の5を返します。
beta（30、42）とgamma（18）は適格な行がなく結果から消えます。
タグの直近の観測が条件に合わなければ、条件に合う**古い**観測が最新のように見えることがあります。
現在の状態が異常な設備を探す用途には、この形を使わないでください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/05.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE VALUE<10 LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は**1行**です。

| NAME | VALUE |
| --- | --- |
| alpha | 5 |

## 6. 入力がない装置を指定する {#example-6}

存在しないタグを指定すると0行です。
LATEST ONは入力がないグループの行を作りません。
設備一覧を固定して表示するには、その一覧のテーブルを左側にしてJOINしてください。
0行の結果と、値がNULLの行は異なります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/06.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME='missing' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は**0行**です。

| NAME | VALUE |
| --- | --- |

## 7. 複合パーティションキーを指定する {#example-7}

`PARTITION BY K,REGION` は2列の組み合わせをグループにします。
(1,N)、(2,S)、(3,N)の3グループから最新行を選び、3行になります。
数値キーKを先に、可変長文字列REGIONを最後に置いています。
この順序でないと、同じグループが1行にまとまらない場合があります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/07.json)

```sql
SELECT K,REGION,VALUE FROM TS13_KEYS TIMESTAMP(TIME) LATEST ON TIME PARTITION BY K,REGION ORDER BY K,REGION;
```

結果は**3行**です。

| K | REGION | VALUE |
| --- | --- | --- |
| 1 | N | 5 |
| 2 | S | 42 |
| 3 | N | 18 |

## 8. DATETIMEでないLATEST軸は使えない {#example-8}

`LATEST ON ID` のIDはINTEGERで、`TIMESTAMP(TIME)` で指定した時間軸TIMEと異なるため拒否されます。
増加する整数でも時刻の代わりには使えません。
LATESTに指定する列は、宣言したDATETIME時間軸と同じにしてください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/08.json)

```sql
SELECT ID FROM TS13_TIES TIMESTAMP(TIME) LATEST ON ID PARTITION BY K;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_TYPE).
```

## 9. 最新時刻の重複は既定でエラーになる {#example-9}

TS13_TIESには、同じKの18秒の行が2つあります。
最新候補が複数あり最後を判断できない場合、任意に選ばずエラーを返します。
[ASOF JOINのTIE例](../joins/asof/#example-7)のように、NULLでなく一意な順序キーを指定し、FIRSTまたはLASTで解決します。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/latest/09.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/latest/09.json)

```sql
SELECT l.ID FROM TS13_TIES l TIMESTAMP(TIME) WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000) LATEST ON TIME PARTITION BY K;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

最新時刻に複数行あれば `TIE LAST BY l.SEQ` など連番で選びます。 [同順位の解消方法](../../troubleshooting/tie-conflict/#resolve)

<details>
<summary>旧診断 · ERR-02010 / SQLSTATE 42601</summary>

```text
2010 - Syntax error: near token (E_TIE_CONFLICT).
```

[旧サーバーとの互換性](../../troubleshooting/tie-conflict/#compatibility)

</details>
