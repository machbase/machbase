---
type: dbms
title: "STAGE ファイルとストリームの転送"
weight: 35
toc: true
description: "Native SDK の API と実行環境を選び、ファイルとメモリーの往復を確認します。"
nextstep: connect/cli-odbc
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`execute("PUT ...")` を SQL として送ると構文エラーです。[machsql](/ja/dbms/stage/transfer/) または次の SDK の転送 API を使います。

| SDK | ファイル | ストリーム・チャンク |
|---|---|---|
| [C SQLCLI / ODBC](/ja/dbms/connect/cli-odbc/#stage-transfer) | SQLStagePutFile / SQLStageGetFile | Open → Data → Close |
| [JDBC](/ja/dbms/connect/jdbc/#stage-transfer) | putFile / getFile | putStream / getStream |
| [Python DB-API](/ja/dbms/connect/python/#stage-transfer) | put_file / get_file | put_stream / get_stream |
| [Python machbase](/ja/dbms/connect/python/#stage-transfer) | putFile / getFile | putStream / getStream |
| [Node.js / TypeScript](/ja/dbms/connect/node-js-typescript/#stage-transfer) | putFile / getFile | putStream / getStream |
| [.NET / Universal](/ja/dbms/connect/net-connector/#stage-transfer) | PutFile / GetFile | PutStream / GetStream |
| [Go](/ja/dbms/connect/go/#stage-transfer) | client.PutFile / GetFile | client.PutStream / GetStream |

## 両方の転送を確認する {#run}

[stage-transfer-examples.zip](/assets/dbms/stage/transfer/stage-transfer-examples.zip) · [sensor.csv](/assets/dbms/stage/transfer/sensor.csv)

1. 空のフォルダーに展開し sensor.csv の場所で実行します。SDK は別途[対応ビルド](/ja/dbms/stage/transfer-errors/#support)を用意します。
2. [接続設定](/ja/dbms/connect/#sdk)に合わせ環境変数を指定します。表から言語を選び、リンク先の手順で実行します。

```bash
export MACH_HOST=127.0.0.1 MACH_PORT=5656 MACH_USER=USER1
read -rs -p "Password " MACHBASE_PASSWORD
export MACHBASE_PASSWORD
```

3. CSV と NUL を含む 7 バイトを往復し **OK 38 7** を確認します。言語別の名前を使います。再実行時は既存ファイルを残し新しい名前を指定します。

短い例では接続済みで input と output は呼び出し元のバイナリストリームです。配布プログラムと名前が同じため片方だけ実行します。[接続の管理](/ja/dbms/stage/sdk/#connection) · [中断と復旧](/ja/dbms/stage/transfer-errors/)

## 実行前の確認 {#setup}

- C と Java は SDK ルートを MACHBASE_HOME に指定します。C 用の接続文字列はコマンド内だけで設定します。`MACHBASE_CONNECTION_STRING` をエクスポートすると後の machsql 接続にも影響します。
- Python は machbaseAPI、Node.js は @machbase/ts-client の転送対応版を使います。TypeScript には typescript と @types/node も必要です。.NET 8 の UniMachNetConnector DLL は元の名前を保ちます。Go では [neo-client/v2](https://github.com/machbase/neo-client) を用意します。
- 終了後は `unset MACHBASE_PASSWORD` を実行します。個人領域に残る CSV とバイナリの[一覧](/ja/dbms/stage/listing/)を確認し、今回のコピーだけ削除します。
