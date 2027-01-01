---
type: dbms
title: "転送エラーと復旧"
weight: 92
toc: true
description: "転送対応の確認と PUT の完了応答がない場合の照合手順です。"
nextstep: stage/operations
---

{{< dbms_since "v9.0.0" >}} Standard Edition

## PUT 応答が届かない場合 {#unknown}

> **`COMPLETION_UNKNOWN` なら PUT を繰り返さないでください。** 保存後に接続が切れた可能性があります。

1. 再接続し READ 権限のあるアカウントで宛先を確認します。WRITE だけの場合は所有者に確認を依頼します。

```sql
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@~/inbox/'
WHERE RELATIVE_PATH = 'inbox/sensor.csv';
```

2. 存在すれば新しい名前で取得します。サイズが同じでも内容は異なる場合があります。

```text
GET @~/inbox/sensor.csv ./verify-copy.csv;
```

3. PC で `cmp sensor.csv verify-copy.csv` を実行します。一致すれば再送不要です。違う場合は両方を残し新しい宛先を選びます。見えない場合もパスと権限を確認してから再試行します。

## 対応の確認 {#support}

Standard サーバー、クライアントの順に更新し再接続します。CMI 4.0.5 でもログイン時に**転送とキャンセル**の両方への対応が必要です。旧サーバーでは通常の SQL は利用できます。Cluster、Neo HTTP API、旧 .NET 2.1・2.2・3.0 は対象外です。[カタログ移行](/ja/dbms/stage/restore/#format)

| SDK | 未対応時の結果 |
|---|---|
| machsql / C / ODBC | `STAGE_TRANSFER_NOT_SUPPORTED` · C SQLSTATE `HYC00` |
| JDBC | `SQLFeatureNotSupportedException` · `0A000` |
| Python | `NotSupportedError` · `0A000` |
| Node.js | `err.code === 'STAGE_TRANSFER_NOT_SUPPORTED'` |
| .NET | `NotSupportedException` |
| Go | `errors.Is(err, client.ErrStageNotSupported)` |

8.7.4 で JDBC プール返却時に ON 付近の ERR-02010 が出たら、プール初期化の互換修正を含む JAR に更新し物理接続を開き直します。転送にはサーバー更新も必要です。

## 原因別の対処 {#errors}

| 症状 | 対処 |
|---|---|
| 構文エラー | machsql で HELP PUT と HELP GET を確認し、アプリでは SDK API を使います。 |
| STAGE_TRANSFER_BUSY | APPEND や転送を終了するか別の接続を使います。 |
| DESTINATION_EXISTS | PUT の宛先が存在します。ステージ内のファイル名を変更します。 |
| FILE_ALREADY_EXISTS | machsql の GET の宛先が存在します。PC のファイル名を変更します。 |
| FILE_NOT_FOUND | 元ファイルと宛先の親フォルダーを確認します。PUT は親を作成しません。 |
| STAGE_TRANSFER_CANCELLED | キャンセル後、宛先と[予約量](/ja/dbms/stage/usage/#quota)を確認します。 |
| ACCESS_DENIED | 所有者、権限、モード、保存先を確認します。 |
| STAGE_QUOTA | [所有者の使用量と予約量](/ja/dbms/stage/usage/) |

## 中断と一時ファイル {#cancel}

machsql は Ctrl+C、JDBC は `cancelStageTransfer()`、Python DB-API と Node.js は `cancel()`、Go はコンテキストをキャンセルします。渡したストリーム自体の I/O 待ちも解除します。

GET には宛先の一時ファイル作成権限と、SDK によりハードリンク対応が必要です。強制終了後は全転送の停止を確認し該当する一時ファイルだけ削除します。管理領域の未完了ファイルは再起動時に整理されます。S3 では未完了のマルチパートを中止するポリシーを設定します。
