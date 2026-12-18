---
type: dbms-v2
toc: true
title: Express の警告と SELECT 制限を区別する
weight: 240
description: 現場 PC の DB 使用量が 64 GiB を超えました。ユーザーが引き続き照会できるか確認します。
nextstep: cookbook/check-restore
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

[標準の Express](/ja/dbms-v2/operations/license/) に接続し、照会できる間に状態を確認します。例を再現するために本番サーバーの容量を埋めず、下のシミュレーターで境界を確認してください。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/storage-limit.sql)

```sql
SELECT TYPE, VIOLATE_STATUS, VIOLATE_MSG FROM V$LICENSE_INFO;
```

## 結果の解釈 {#reading-the-result}

たとえば `TYPE` が `EXPRESS`、`VIOLATE_STATUS` が 0 でも、`VIOLATE_MSG` に `Valid : DBS storage (65.10/64.00 GiB), limit 80.00 GiB` と表示されていれば、基準容量 64 GiB を超えて 65.10 GiB を使用中です。まだ照会できますが、空き容量の確保が必要です。

以下は使用量別の判定基準です。64 GiB から 80 GiB までは両端を含めて Neo の警告対象です。

| 標準 Express の例 | 警告と判定 | 新規 SELECT |
|---|---|---|
| 49 GiB | MM-WARN | 許可 |
| 65 GiB | MM-WARN、Neo 警告対象 | 許可 |
| ちょうど 80 GiB | MM-WARN、Neo 警告対象 | 許可 |
| 80 GiB ＋ 1 バイト | SELECT=blocked | SYS も含めて制限 |

照会が制限されると `V$LICENSE_INFO` も読めません。エラー 3038 が発生したらサーバーログで直近の成功した確認記録を調べます。

{{< v2-lab "license" "容量の境界で制限条件を確認する" "" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

上限以下に戻ったことを次の測定で確認できれば、既存の接続でも照会を再開できます。測定に失敗すると直前の判定が続きます。OS から DBS 内のファイルを直接削除しないでください。

[ログの確認と安全な容量確保](/ja/dbms-v2/troubleshooting/express-3038/)
