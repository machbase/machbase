---
type: dbms-v2
toc: true
title: 空の値、重複、遅延データ
weight: 50
description: ファイルの空欄、数値の 0、SQL NULL を区別し、再送された行の判定方法を決めます。
---

{{< dbms_since "v9.0.0" >}} Standard

## 在庫が 0 なのか、未確認なのか {#zero-stock-or-unknown-stock}

在庫を確認した結果が 0 個なら、数量は数値の 0 です。未確認なら NULL です。文字の '0' は長さ 1 の文字列です。以下の 4 行は ID、数量、LABEL の順です。最後の欄が空の行と、引用符で空文字列を示した行を比べてください。両方を空文字列として保持するか欠損値にするかは、データの意味で決めます。

{{< v2-lab "nulls" "2 種類の空欄と数値 0 を含む 4 行" >}}

数量 0 の行も文字 '0' の行も集計に含まれます。[空欄と件数の比較実習](/ja/dbms-v2/cookbook/null-count/)では、ID と LABEL の 2 列だけを持つ別の 3 行の CSV で `COUNT(*)` と `COUNT(label)` を比較します。

 CSV の空文字列を保持できるのは [9.0 で新規作成した TRANSACTION テーブル](/ja/dbms-v2/tables/transaction/table-structure-schema/#empty-values)です。[実習用 CSV と SQL](/ja/dbms-v2/files/read/formats/csv/#empty-load) で空文字列リテラル `''` との違いも確認してください。

## 重複判定に使うキー {#choose-a-key-for-identifying-duplicates}

| 状況 | 確認基準 |
|---|---|
| 機器が同時刻に異なる 2 つの値を測定 | センサー名と時刻に加えて測定の連番があるか確認 |
| 通信復旧後に同じファイルを再送 | 入力バージョンと元の行のキーで前回の取込結果と照合 |
| 既存の作業番号の状態を変更 | トランザクションと[キー競合時の更新規則](/ja/dbms-v2/tables/transaction/insert-on-duplicate-key-update/)を選択 |
| 過去の測定値が遅れて到着 | 機器時刻と受信時刻を区別し、[該当する集計区間を再確認](/ja/dbms-v2/tables/rollup/rollup-rebuild/) |

`ON ERROR IGNORE` は既存の値を変更しません。同じタグ名で複数回測定することは正常な場合があります。テーブルのキーの規則と元データが表すイベントの意味を併せて確認します。
