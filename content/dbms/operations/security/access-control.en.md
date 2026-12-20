---
type: dbms
title: "Remote access and listener addresses"
weight: 50
toc: true
description: "Check incoming client connections and the server’s outgoing requests to read external files separately."
aliases:
  - /dbms/security-access-control/access-control/
  - /dbms-9.0/security-access-control/access-control/
---

{{< dbms_since >}}

| Connection direction | Example | Settings to check |
|---|---|---|
| Client → database server | On-site dashboard and collector connections | `BIND_IP_ADDRESS`, `GRANT_REMOTE_ACCESS`, and permitted networks |
| Database server → external file | Query remote Parquet files | [READ ON ENDPOINT](/dbms/operations/security/privileges/#dfq-file-reads) |
| DB user → stage | Read or create files at a shared location | [READ · WRITE ON STAGE](/dbms/files/stage/privileges/) |
| Database server → output storage | Send results over HTTPS | [COPY ON ENDPOINT](/dbms/operations/security/privileges/#grant-copy--revoke-copy) |

Check the current values through an administrative connection that can reach the server.

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS');
```

Listener settings take effect at server startup. Do not assume a running listener automatically rebinds. Change `machbase.conf`, then follow the approved restart procedure.

<a id="remote-access-configuration"></a>

## Configure remote access {#configure-remote-access}

`GRANT_REMOTE_ACCESS` controls whether remote clients can connect. When the Machbase server connects to an external file, the [DFQ ENDPOINT privileges](/dbms/operations/security/privileges/#dfq-file-reads) apply.

The two lines below illustrate different configurations. Set **only one value** for your deployment.

```ini
# Allow remote access
GRANT_REMOTE_ACCESS = 1

# Block remote access
GRANT_REMOTE_ACCESS = 0
```

Check the following before changing the value.

1. Connection origins for application, monitoring, and backup clients.
2. How to retain local administrative access.
3. The procedure for testing remote and emergency access after restart.

Configure a firewall allowlist alongside `GRANT_REMOTE_ACCESS=1` so enabling remote access does not admit every remote address.

<a id="network-exposure-bind-ip-address"></a>

## BIND_IP_ADDRESS and network exposure {#bind-ip-address-and-network-exposure}

`BIND_IP_ADDRESS` is the local IPv4 address on which the server accepts connections. Enter an address on the server itself. Choose one of the three examples that matches the installation host. For local access only, you can restrict listening to loopback.

```ini
# All IPv4 interfaces
BIND_IP_ADDRESS = 0.0.0.0

# Local IPv4 interface
BIND_IP_ADDRESS = 127.0.0.1

# Specified internal IPv4 interface
BIND_IP_ADDRESS = 10.0.0.5
```

An address that does not exist on the server can prevent startup. Check current interface addresses before changing the setting. After restart, use OS tools to verify the actual listening address and port.

If you need `0.0.0.0`, restrict source addresses and ports in the firewall or security group. Apply your OS and network access policies.

## Verify the change {#verify-the-change}

1. After restart, check that the listener is active on the expected server interface and port.
2. Sign in from an authorized application using a new connection and check that it can query the required tables.
3. In an isolated test environment, verify that paths excluded by the access policy are blocked.
4. If the problem persists, see [distinguish server, connection, and authentication errors](/dbms/troubleshooting/server-connection/).
