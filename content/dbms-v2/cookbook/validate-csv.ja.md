---
type: dbms-v2
toc: true
title: CSV で修正が必要な行を見つける
weight: 160
description: センサーファイルの 5 件について、読み取り段階で除かれた件数と格納先テーブルの条件に合わなかった件数を分けて確認します。
nextstep: cookbook/null-count
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

[sensors.csv](/assets/dbms-9.0/dfq/validation/sensors.csv) をサーバーに置き、[検証スクリプト](/assets/dbms-9.0/dfq/validation/validate.sql)のパスを合わせます。空の実習用 DB に `ZZ_SENSOR` を作成して `VALIDATE COPY` まで実行します。**以下の照会も同じ物理接続で実行**してください。`machsql -f` は終了時に接続が閉じるため、対話セッションで 1 文ずつ実行します。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/validate-csv.sql)

```sql
SELECT SELECT_ROWS, READ_REJECTED, TARGET_REJECTED, VALID_ROWS
FROM V$INSERT_RESULT;
SELECT START_LINE, REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

## 結果の解釈 {#reading-the-result}

| ファイルの開始行 | エラー | 次のステップ |
|---:|---|---|
| 3 | VALUE_TOO_LONG | 4 バイトを超えた LABEL を元データと比較 |
| 4 | INVALID_NUMBER | 不正な ID を修正 |
| 5 | DUPLICATE_KEY | 先行する正常行と重複したキーを除外 |

SELECT_ROWS は 4 件です。数値として読めなかった 1 件は格納先の検査に進みません。残り 4 件のうち 2 件は拒否され、2 件が正常です。検証だけではデータは保存されません。

{{< v2-lab "validate" "検証と取込の結果を比較" "" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

正常行を先に取り込んだ場合はファイル全体を再送せず、変更した行だけを準備します。修正した 2 行を再検証し、保存後に ID 1、2、3、4 を確認します。

## 検証後の選択 {#after-validation}

- 実際の取込を確認する場合は `ZZ_SENSOR` を作り直さず、同じ接続で[手順 4 の正常行の取込](/ja/dbms-v2/ingestion/validate-load/#load)に進んでください。修正ファイルもサーバーから読める場所に置きます。
- 検査だけならここで終了します。後片付けは自分が作成した実習テーブルをもう使わない場合だけ実行してください。

```sql
DROP TABLE ZZ_SENSOR;
```
