---
toc: true
title: ブリッジ
type: docs
weight: 90
---

データの流れを決めます。装置からの受信は [MQTT](/ja/neo/bridges/mqtt/)、基準値の読み取りは [SQLite](/ja/neo/bridges/sqlite/)、両方の組み合わせは[購読の演習](/ja/neo/tutorials/mqtt-bridge-sqlite/)を参照します。

ブリッジは、machbase-neoと外部システムを連携させる機能です。
たとえば、ブリッジを介して他のDBMSでDDL・DML文を実行したり、
外部のMQTTブローカーからメッセージを受信したりできます。

### この章の内容 {#이-장에서-다루는-내용}

{{< children_toc />}}
