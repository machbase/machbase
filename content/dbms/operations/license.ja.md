---
type: dbms
toc: true
title: "Express のライセンスとストレージ使用量"
weight: 20
description: "既定の Express ライセンスの基準容量は 64 GiB です。計測した使用量が 80 GiB を超えると、新しい SELECT が遮断されます。"
nextstep: troubleshooting/express-3038
---

> すでにエラー 3038 で検索できない場合は、まず[サーバーログで制限の原因を確認](/ja/dbms/troubleshooting/express-3038/)します。
> このページは 9.0 Standard の Express ポリシーを基にしています。以前の環境では点検間隔、SYS の権限、ログの表記が異なる場合があります。

## 起動時のライセンスの確認 {#which-license-is-active-at-startup}

Standard エンジンは `conf/license.dat` がなければ既定の Express で起動します。既定の Express では `PROCESS_MAX_SIZE` は 4 GiB、`CPU_COUNT` は 1 です。EXPRESS-UP の容量とリソース設定は発行条件によって異なります。`machbase.conf` の値を変えるだけではライセンスの基準容量は増やせません。

既定の Express でも [`TX_TABLE_BUFFER_SIZE`](/ja/dbms/reference/configuration/configuration/#tx-table-buffer-size) で TRANSACTION 共有バッファのサイズ（既定値 128 MiB）を変更できます。
アイドル読み取りセッションプールの上限（`TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE`）は 64 MiB 固定です。

検索できる状態で次の SQL を実行してください。

```sql
SELECT TYPE, VIOLATE_STATUS, VIOLATE_MSG
FROM V$LICENSE_INFO;
```

出力例

```text
EXPRESS   0   Valid : DBS storage (32.00/64.00 GiB), limit 80.00 GiB
```

| 確認する値 | 意味 | 例 |
|---|---|---:|
| 括弧内の最初の値 | 直近の正常な点検時の DBS 使用量 | 32 GiB |
| 括弧内の二つ目の値 | ライセンスの基準容量 | 64 GiB |
| limit | この値を超えると新しい SELECT を制限 | 80 GiB |

## 警告と検索制限の違い {#thresholds}

{{< dbms-lab "license" "使用量ごとに検索の可否を確認" >}}

基準を 64 GiB、使用量を 80 GiB に設定します。境界の確認で **1 バイト追加**してみてください。判定はバイト単位なので、丸めた表示が同じでも結果は変わります。

| 基準容量に対する割合 | 既定の Express | 基準容量 100 GiB の EXPRESS-UP の例 | 正常に点検を終えた直後 |
|---|---|---|---|
| 75% 未満 | 48 GiB 未満 | 75 GiB 未満 | MM-INFO、検索可 |
| 75% 以上 100% 未満 | 48 GiB 以上 64 GiB 未満 | 75 GiB 以上 100 GiB 未満 | 毎回 MM-WARN、検索可 |
| 100% 以上 125% 以下 | 64 GiB 以上 80 GiB 以下 | 100 GiB 以上 125 GiB 以下 | ログ警告と Neo の警告対象、検索可 |
| 125% 超 | 80 GiB 超 | 125 GiB 超 | SYS を含む全ユーザーの新しい SELECT を制限。書き込み可 |

## 使用量の測定方法 {#how-is-usage-calculated}

起動時に一度、その後は約 5 分ごとに `DBS_PATH` のサブディレクトリも含めて通常ファイルの**論理サイズ**を合算します。シンボリックリンクは除外します。1 GiB は 1,073,741,824 バイトです。

テーブル、インデックス、DW ファイル、KV テーブルファイルのみを合算する `V$STORAGE` の検索には、`transaction.store` 配下の別のファイルが含まれない場合があります。OS が示すディスク割り当て量も論理サイズと異なることがあります。監視では直前の判定時刻と `SELECT=allowed` または `SELECT=blocked` をあわせて記録します。

| 状況 | 判定 |
|---|---|
| 10:00 の点検で上限超過 | 新しい SELECT を制限 |
| 10:02 に保持ポリシーで使用量が減少 | 次に点検が成功するまで直前の判定を維持 |
| 10:05 頃に測定失敗 | 最後に成功した判定どおり制限を維持 |
| 後の正常な点検で上限以下と判定 | 同じ接続で検索を再開 |

時刻は説明用です。再ログインや SQL 実行で直ちに再測定されることはありません。容量制限の解除とエディション変更は別々の操作です。ライセンスを交換した場合は[ライセンスの導入と反映](/ja/dbms/operations/admin/server-database/)の手順に従ってください。
