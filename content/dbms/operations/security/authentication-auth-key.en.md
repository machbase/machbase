---
type: dbms
title: "Register and rotate AUTH KEY credentials"
weight: 40
toc: true
description: "Register the public key on the server. The client authenticates with the private key. Verify sign-in with the new key before disabling the old one."
aliases:
  - /dbms/security-access-control/authentication-auth-key/
  - /dbms-9.0/security-access-control/authentication-auth-key/
---

{{< dbms_since "v8.5.0" >}} Supported in Cluster Edition.

{{< dbms_since "v8.5.3" >}} Supported in Standard Edition.

| Task | Steps to check |
|---|---|
| Register a key for an existing user | [Prepare key files](#auth-key-file) → [ADD AUTH KEY](#alter-user-add-auth-key) → [Check a new connection](#auth-mode-challenge) |
| Cannot connect with a registered key | [Activation and validity by user](#user-auth-key) → [Authentication mode](#authentication-auth-key-challenge) → [Signature scheme](#auth-sig-scheme) |
| Replace a key before it expires | [Rotate keys](#key-rotation) → [Disable the old key](#enable-disable-auth-key) → [Remove it](#delete-auth-key) |

The client signs a challenge from the server with its private key. Choose `AUTH_MODE=PASSWORD` or `AUTH_MODE=CHALLENGE` for each connection. When rotating keys, distinguish existing sessions in the pool from connections authenticated with the new key.

{{< dbms_since "v8.5.10" >}} In the 8.5 series you can register an X.509 certificate as an AUTH KEY starting with 8.5.10. See [register a certificate](/dbms-8.5/sql-reference/user-manage/).

## Preparation {#preparation}

1. Check the existing application account or prepare to create a user with a public key.
2. Generate a key pair on the client host.
3. Register only the public key on the server.
4. Store the private-key file in the client's secret store.
5. Verify a CHALLENGE connection, then record key expiration and rotation dates.

`APP_USER` and ID 3 are examples. When adding a public key to an existing account, skip user creation. Changing key status and removing keys are separate tasks. Check the user and key ID before either operation.

For supported keys and complete AUTH KEY SQL syntax, see [USER/AUTH Syntax](/dbms/sql/syntax/user-auth-syntax/#auth-key).

<a id="user-auth-key"></a>

## Manage user AUTH KEYs {#manage-user-auth-keys}

Check registration state in `V$USER_AUTH_KEYS`.

```sql
SELECT KEY_ID, USER_NAME, KEY_ALGO, KEY_PARAM,
       ACTIVATED, VALID_AFTER, VALID_BEFORE, COMMENT
  FROM V$USER_AUTH_KEYS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY KEY_ID;
```

Check `ACTIVATED` together with `VALID_AFTER` and `VALID_BEFORE`. An active key can still fail authentication outside its validity period. Keep `PUBKEY` out of routine operations reports because it contains the public key itself.

<a id="create-user-auth-key"></a>
<a id="user-auth-key-create-user-auth-key"></a>

### CREATE USER ... WITH AUTH KEY {#create-user--with-auth-key}

Register the public key when creating the user if needed. Replace the sample password and public key text below. In the PEM text, represent each line break as `\n`.

```sql
CREATE USER app_user IDENTIFIED BY 'App#Strong123'
WITH AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='initial application key'
);
```

A password may remain an emergency recovery path. Use a separate strong password and policy.

<a id="alter-user-add-auth-key"></a>
<a id="user-auth-key-alter-user-add-auth-key"></a>

### ALTER USER ... ADD AUTH KEY {#alter-user--add-auth-key}

Add a new public key to an existing user as follows.

```sql
ALTER USER app_user ADD AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='replacement key'
);
```

After registration, query the new `KEY_ID`, algorithm, active state, and expiration date.

<a id="enable-disable-auth-key"></a>
<a id="user-auth-key-enable-disable-auth-key"></a>

### Enable and disable AUTH KEYs {#enable-and-disable-auth-keys}

```sql
ALTER USER app_user DEACTIVATE AUTH KEY ID 3;
ALTER USER app_user ACTIVATE AUTH KEY ID 3;
```

Disabling a key blocks authentication while preserving its metadata. Before disabling a production key, verify that another authentication path actually works.

<a id="alter-expiration-auth-key"></a>
<a id="user-auth-key-alter-expiration-auth-key"></a>

### Change AUTH KEY expiration {#change-auth-key-expiration}

```sql
ALTER USER app_user
  ALTER AUTH KEY ID 3 VALID_BEFORE='2048-06-30';
```

Before extending expiration, recheck who uses the key and how it is stored. Extending validity does not change the key itself, so manage rotation intervals separately.

<a id="delete-auth-key"></a>
<a id="user-auth-key-delete-auth-key"></a>

### Drop an AUTH KEY {#drop-an-auth-key}

```sql
ALTER USER app_user DROP AUTH KEY ID 3;
```

Deletion cannot be undone. Verify successful access with the new key and disabled status for the old key before deleting it. Dropping a user also removes that user's AUTH KEYs.

## Key rotation {#key-rotation}

{{< dbms-path "Public key rotation" "Register new key" "Test a new connection" "Disable old key" "Verify and retire" >}}

1. Generate a new key pair on the client.
2. Register the new public key with `ADD AUTH KEY`. Record the old key ID and the new key ID.
3. Open a fresh connection in CHALLENGE mode using the new private key. Check the target database and application queries. If this fails, keep the old key in use and review the path, validity period, and signature scheme.
4. Once every active application uses the new key, disable the old one. Verify that new connections succeed with the new key and fail with the previous key.
5. After the observation period, recheck the old key’s ID and remove it.

Keeping the old key during the transition lets you validate rotation without interrupting service.

<a id="authentication-auth-key-challenge"></a>

## AUTH KEY challenge authentication {#auth-key-challenge-authentication}

The client must be able to read the private key file paired with the registered public key. Keep the private key off the server. CHALLENGE authentication fails if the file is missing, the key pair does not match, or the registered key is disabled or expired. There is no automatic fallback to PASSWORD. If needed, open a separate PASSWORD connection explicitly.

<a id="authentication-sys-user"></a>

## SYS AS USER authentication restrictions {#sys-as-user-authentication-restrictions}

To use CHALLENGE authentication as `SYS`, register an AUTH KEY for `SYS`. For application connections, avoid `SYS` and use a dedicated account with minimum privileges and its own key instead. Change `SYS` keys during a maintenance window with another verified administrative access path.

<a id="auth-mode-challenge"></a>

## AUTH_MODE=CHALLENGE {#auth_modechallenge}

In `machsql`, specify both the connection string and private-key option.

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user.key
```

The following example uses JDBC connection properties.

```text
jdbc:machbase://127.0.0.1:5656/machbasedb?AUTH_MODE=CHALLENGE&AUTH_KEY_FILE=/secure/path/app_user.key
```

Keep private keys, passwords, and connection string secrets out of logs and error reports. The key file path points to a file on the client. The database server stores the registered public key.

<a id="auth-key-file"></a>

## AUTH_KEY_FILE {#auth_key_file}

Generate the private key on the client and use only the public key for SQL registration. The following example creates an ECDSA P-256 pair. Choose unused filenames in a directory with restricted access to avoid overwriting existing keys.

```bash
openssl ecparam -name prime256v1 -genkey -noout -out app_user.key
openssl ec -in app_user.key -pubout -out app_user.pub
chmod 600 app_user.key
```

`chmod 600` is an operational recommendation to reduce private-key exposure. Also verify that the actual process account can read the file and access its parent directories. When converting a public key to an inline SQL string, represent line breaks as `\n` as follows.

```bash
awk '{printf "%s\\n", $0}' app_user.pub
```

Validate the private-key formats actually supported, including PKCS#8, with your client and deployed version.

<a id="auth-sig-scheme"></a>

## AUTH_SIG_SCHEME {#auth_sig_scheme}

| Public key | Available signature schemes |
|---|---|
| ECDSA P-256, P-384, P-521 | `ECDSA` |
| RSA 2048, 3072, 4096 | `RSA_PKCS1_V15`, `RSA_PSS` |

You can use the key's default scheme. To explicitly select RSA-PSS, also set the client option.

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user_rsa.key \
  --auth-sig-scheme=RSA_PSS
```

Authentication fails if the registered public-key type does not match the signature scheme.

<a id="support-scope-rsa-ecdsa-rsa-pss"></a>

## RSA / ECDSA / RSA_PSS support {#rsa-ecdsa-rsa-pss-support}

Choose algorithms based on security policy, client support, and compatibility with the key management system. Do not make universal claims about an algorithm's speed or security. Before registration, verify the full generation, connection, rotation, and revocation lifecycle with the actual client.
