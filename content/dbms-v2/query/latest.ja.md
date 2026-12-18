---
type: dbms-v2
title: LATEST ON · グループごとの最新状態
weight: 20
toc: true
original: /ja/dbms/time-series-sql/latest/
description: 収集周期が異なる複数の機器について、最後に有効な記録があった時刻を状態画面にまとめて表示します。
---

{{< dbms_since "v9.0.0" >}}

設備の最新状態を表示するときは、機器ごとに **最後の測定時刻と測定値** を一緒に確認します。[モーター 2 台の実習](/ja/dbms-v2/cookbook/latest/)では、M1 の最後の値は 20 秒の 36、M2 は 14 秒の 85 です。両方とも 10 秒ごとに測定しますが、M2 の最終記録は M1 より 6 秒前です。全体の最新時刻である 20 秒だけを選ぶと M2 が抜けます。

`LATEST ON TIME PARTITION BY NAME` は `NAME` ごとに `TIME` が最も新しい 1 行を選びます。TAG テーブルの既定の時間軸は BASETIME です。LOG テーブルや派生 SELECT では `TIMESTAMP(時刻列)` で指定します。

| 確認したいこと | 条件の位置 |
|---|---|
| 期間内の最後の測定 | [例 2](#example-2) のように LATEST の前で時刻を絞り込む |
| 基準値を下回った記録のうち最後の 1 件 | [例 5](#example-5) のように LATEST の前で値を絞り込む |
| 最後の測定値が基準値を下回っている機器 | サブクエリで最新行を選んでから、外側の SELECT で値を判定 |

保存された行のないグループは結果に現れません。最後の値が NULL の場合と区別してください。最新時刻の候補が複数ある場合は[同順位の扱い](#example-9)を確認します。

## キーと順序 {#keys-and-ordering}

出力順は外側の ORDER BY で指定します。最新時刻に複数の候補がある場合は論理順序が必要で、既定の重複方針はエラーです。LATEST に指定する列は、指定時間軸と同じでなければなりません。

複合キーの PARTITION BY で VARCHAR が最後にないと、同じグループが最新の 1 行にまとまらないことがあります。この例では **固定長の数値キー K を先頭に、VARCHAR キー REGION を最後に** 置きます。文字列キーを複数組み合わせた場合に同様の動作が得られるとは限りません。

例 1～6 では前述のモーターとは別に、共通実習の `TS13_STATUS` を使用します。時刻は共通の基準時刻からの経過秒数です。

| 機器 | 地域 | 時刻別の値 | 全期間の最新値 | 10 秒未満の最新値 |
|---|---|---|---:|---:|
| alpha | N | 0 秒に 1、10 秒に 5 | 5 | 1 |
| beta | S | 3 秒に 30、12 秒に 42 | 42 | 30 |
| gamma | N | 8 秒に 18 | 18 | 18 |

句の順序と引数の制約は、[LATEST ON の BNF](/ja/dbms-v2/sql/syntax/latest-on-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [機器ごとの最新行を取得する](#example-1) | 正常終了 |
| 2 | [指定範囲内の最新行を取得する](#example-2) | 正常終了 |
| 3 | [対象の機器を限定する](#example-3) | 正常終了 |
| 4 | [WHERE で入力の地域を絞る](#example-4) | 正常終了 |
| 5 | [最新行を選ぶ前に値を絞る](#example-5) | 正常終了 |
| 6 | [入力のない機器を指定する](#example-6) | 正常終了 |
| 7 | [複合パーティションキーでまとめる](#example-7) | 正常終了 |
| 8 | [LATEST の時間軸に DATETIME が必要な理由](#example-8) | エラーの確認 |
| 9 | [最新時刻の重複を検出する](#example-9) | エラーの確認 |

## 1. 機器ごとの最新行を取得する {#example-1}

タグごとに最も遅い時刻の行を選び、合計 3 行になります。alpha は 10 秒の 5、beta は 12 秒の 42、gamma は唯一の観測である 8 秒の 18 です。選択基準は値の大きさではなく**時刻**です。beta の 42 が選ばれたのは最大値だからではありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/01.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は **3 行** です。

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| beta | 42 |
| gamma | 18 |


## 2. 指定範囲内の最新行を取得する {#example-2}

TIME が 10 秒未満という条件で、alpha の 10 秒と beta の 12 秒が入力から外れます。そのため alpha は 0 秒の 1、beta は 3 秒の 30 を最新として返します。LATEST ON は WHERE 通過後の入力を使うため、全体の最新ではなく**範囲内の最新**になります。特定の過去時点で各設備がどの状態だったかを調べる場合に使えます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/02.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE TIME<FROM_TIMESTAMP(1798729210000000000) LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は **3 行** です。

| NAME | VALUE |
| --- | --- |
| alpha | 1 |
| beta | 30 |
| gamma | 18 |


## 3. 対象の機器を限定する {#example-3}

`NAME IN (...)` でタグを限定しても、各タグの最新値は例 1 と同じです。キー条件はグループを絞るだけで選択基準は変えません。ダッシュボードに表示する設備だけを取得するときの形です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/03.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME IN ('alpha','gamma') LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は **2 行** です。

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |


## 4. WHERE で入力の地域を絞る {#example-4}

`REGION='N'` では alpha と gamma が残り、S の beta はグループごと外れます。時刻以外の属性でも入力を絞れます。残ったグループの最新値は変わりません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/04.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE REGION='N' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は **2 行** です。

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |


## 5. 最新行を選ぶ前に値を絞る {#example-5}

`VALUE<10` は最新行の選択後ではなく、**選択前**に適用されます。条件に合うのは alpha の 1 と 5 だけで、その中の最新の 5 を返します。beta（30、42）と gamma（18）は適格な行がなく結果から消えます。タグの直近の観測が条件に合わなければ、条件に合う**古い**観測が最新のように見えることがあります。現在の状態が異常な設備を探す用途には、この形を使わないでください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/05.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE VALUE<10 LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は **1 行** です。

| NAME | VALUE |
| --- | --- |
| alpha | 5 |


## 6. 入力のない機器を指定する {#example-6}

存在しないタグを指定すると 0 行です。LATEST ON は入力のないグループの行を作りません。画面に固定の設備一覧を表示するには、設備一覧のテーブルを左側に置いて LEFT JOIN を使います。[登録済みの設備をすべて残す](/ja/dbms-v2/query/sample/tag-targets/)で未受信の設備を確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/06.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME='missing' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

結果は **0 行** です。

| NAME | VALUE |
| --- | --- |


## 7. 複合パーティションキーでまとめる {#example-7}

`PARTITION BY K,REGION` は 2 列の組み合わせをグループとします。(1,N)、(2,S)、(3,N) の 3 グループからそれぞれ最新の 1 行が返り、計 3 行になります。数値キー K を先に、可変長の文字列キー REGION を最後に置いています。この順序でないと同じグループが 1 行にまとまらない場合があります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/07.json)

```sql
SELECT K,REGION,VALUE FROM TS13_KEYS TIMESTAMP(TIME) LATEST ON TIME PARTITION BY K,REGION ORDER BY K,REGION;
```

結果は **3 行** です。

| K | REGION | VALUE |
| --- | --- | --- |
| 1 | N | 5 |
| 2 | S | 42 |
| 3 | N | 18 |


## 8. LATEST の時間軸に DATETIME が必要な理由 {#example-8}

`LATEST ON ID` の ID は INTEGER で、`TIMESTAMP(TIME)` で指定した時間軸 TIME と異なるため拒否されます。増加する整数でも時刻の代わりには使えません。LATEST に指定する列は、宣言した DATETIME 時間軸と同じにしてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/08.json)

```sql
SELECT ID FROM TS13_TIES TIMESTAMP(TIME) LATEST ON ID PARTITION BY K;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_TYPE).
```


## 9. 最新時刻の重複を検出する {#example-9}

`TS13_TIES` には同じ K の観測が 18 秒に 2 行、22 秒に 1 行あります。以下の `WHERE` は 20 秒未満だけを残すので、18 秒の 2 行が最新時刻の候補です。どちらが最後かを判断できず、任意の 1 行を選ばずにエラーを返します。[ASOF JOIN の TIE の例](/ja/dbms-v2/query/joins/asof/#example-7)のように、NULL を含まない一意な順序キーで FIRST または LAST を指定してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/latest/09.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/latest/09.json)

```sql
SELECT l.ID FROM TS13_TIES l TIMESTAMP(TIME) WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000) LATEST ON TIME PARTITION BY K;
```

この SQL はエラーを確認する例です。次の診断が返ります。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

最新時刻に複数行あれば `TIE LAST BY l.SEQ` など連番で選びます。 [同順位の解消方法](/ja/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>以前の診断 · ERR-02010 / SQLSTATE 42601</summary>

```text
2010 - Syntax error: near token (E_TIE_CONFLICT).
```

[旧サーバーとの互換性](/ja/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>
