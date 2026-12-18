---
type: dbms-v2
toc: true
title: エラー診断と安全な再試行
weight: 70
description: まず処理状態を確認し、保存済みの行を除いてから再処理します。
---

{{< dbms_since "v9.0.0" >}} Standard

## 実行結果を確認する {#check-the-execution-result}

`VALIDATE` または `ON ERROR IGNORE` の直後に、同じ物理接続で以下を照会します。通常の取込後や準備段階での失敗後には、前回の診断情報が残っている場合があります。

```sql
SELECT execution_id, operation, target_table, status, apply_status,
       read_rejected, target_rejected, inserted_rows
FROM V$INSERT_RESULT;
```

| APPLY_STATUS と必要に応じて STATUS | 次の操作 |
|---|---|
| NOT_APPLIED + VALID | 書き込み前の検査のみ成功。対象と件数が正しければ実際に取り込む |
| NOT_APPLIED + INVALID | 拒否理由を調べ、元データを修正し、同じ条件で再検証 |
| PENDING_COMMIT | 同じ接続で正常行をコミットするかロールバックするか判断 |
| COMMITTED または APPLIED | 保存済みのキーを除き、拒否行だけを用意 |
| ROLLED_BACK | 取り消された範囲とデータを確認して再実行 |
| PARTIAL または UNKNOWN | まず格納先のキー、件数、時刻範囲を確認。ファイル全体の再入力は保留 |

3 つの診断ビューの[列と保持上限](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors)を確認し、[エラー行の特定](/ja/dbms-v2/files/read/troubleshooting/#load-errors)で原因を調べます。

## 再処理ファイルを作る {#build-a-retry-file}

1. 読み取りに失敗したファイルと、該当レコードの開始行を確認します。
2. 入力内の重複と格納先の既存キーとの競合を区別します。残す行は業務規則に従って決めます。
3. 修正した行だけを別ファイルに保存して検査します。ほかのセッションが同じキーを追加していたら、再度照合します。
4. 取込後、元データ全体から想定されるキー数と測定件数を確認します。

コネクションプールを使う場合は、[診断結果とプレビュー情報](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#insert-preview)を保存して初期化した後に接続を返却します。[5 件の再処理実習](/ja/dbms-v2/ingestion/validate-load/)を試してください。
