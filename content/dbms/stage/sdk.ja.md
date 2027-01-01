---
type: dbms
title: "アプリからファイルを転送する"
weight: 83
toc: true
description: "ファイル、ストリーム、チャンクの選択と接続再利用のタイミングを確認します。"
nextstep: stage/usage
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[SDK 実行例](/ja/dbms/connect/stage-transfer/) · [machsql 実習](/ja/dbms/stage/transfer/)

| 場面 | API | 理由 |
|---|---|---|
| PC 上の CSV | File | パスを渡せば大きなファイルも一括でメモリーに読み込まずに処理できます。 |
| アプリで生成したバイナリ | Stream | バッファーやパイプから直接転送します。 |
| C でバッファーを制御 | Open → Data → Close | 同じステートメントハンドルでチャンクを処理します。 |

## Python DB-API {#example}

[接続済み](/ja/dbms/connect/python/)の conn と PC 上の [sensor.csv](/assets/dbms/stage/transfer/sensor.csv) を使い、SDK には OS パスを渡します。

```python
from pathlib import Path

sent = conn.put_file("sensor.csv", "@~/app.csv")
received = conn.get_file("@~/app.csv", "app-copy.csv")
assert sent == received
assert Path("sensor.csv").read_bytes() == Path("app-copy.csv").read_bytes()
```

サンプルは両方とも 38 です。空ファイルでは 0 も成功です。大きなファイルの比較もブロック単位で行います。

## 接続とストリームの管理 {#connection}

1. APPEND を閉じ、1 接続につき 1 ファイルを転送します。並列処理では接続を分けます。
2. 転送中は同じ接続で SQL、APPEND、別の転送を実行しません。完了後 SELECT で確認しプールに返します。
3. 渡したストリームは呼び出し側でフラッシュして閉じます。GET 失敗時は一部が出力済みの場合があります。完成したファイルだけを公開するならファイル API を使います。

[キャンセルと復旧](/ja/dbms/stage/transfer-errors/#cancel)
