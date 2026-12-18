---
type: dbms-v2
title: "Install Standard Edition"
description: "Choose the Linux package, Docker, or Windows, start a new instance, and verify it with SQL."
nextstep: operations/install/validation-checklist
weight: 20
toc: true
original: /dbms/installation-deployment-upgrade/standard-edition/
---

{{< dbms_since >}}

Standard Edition processes SQL and stores data on a single server. These steps are for a **new installation**. Choose where to start based on whether you are installing the server or connecting to an existing database.

- If the server is already running, go to [connect and run your first SQL](/dbms-v2/getting-started/quick-start/#connect).
- To move an existing installation to a new version, first check the [upgrade path](/dbms-v2/operations/install/upgrade/).
- For a new installation, prepare a dedicated home and data path. Follow just one of the procedures below.

{{< v2-path "New installation" "Check the package" "Set the home and configuration" "Create the database" "Start the server" "Query test data" >}}

## Installation paths {#installation-paths}

Installation and startup procedures vary by package. Choose the procedure for the distribution you received.

| OS | Method | Link |
|----|-----------|------|
| Linux | Tarball (.tgz) | [Tarball Installation](/dbms-v2/operations/install/standard-edition/#linux-tarball) |
| Linux | Docker container | [Docker Installation](/dbms-v2/operations/install/standard-edition/#linux-docker) |
| Windows | ZIP or installer | [Windows Package Installation](/dbms-v2/operations/install/standard-edition/#windows-package) |

First complete [Linux Preparation](/dbms-v2/operations/install/standard-edition/#linux-preparation-environment-linux) or [Windows Preparation](/dbms-v2/operations/install/standard-edition/#windows-preparation-environment-windows).

---

<a id="linux"></a>

## Linux installation {#linux-installation}

There are two ways to install Standard Edition on Linux.

| Method | Suitable situations |
|------|------------|
| [Tarball Installation](/dbms-v2/operations/install/standard-edition/#linux-tarball) | Server deployments where you manage installation and data directories |
| [Docker Installation](/dbms-v2/operations/install/standard-edition/#linux-docker) | Development and testing when quick startup matters |

Complete [Pre-Installation Preparation](/dbms-v2/operations/install/pre-install-preparation/) before tarball installation. For Docker, prepare Docker Engine and the necessary volume and port permissions.

---

<a id="linux-preparation-environment-linux"></a>

### Linux preparation {#linux-preparation}

File descriptor limits, clock synchronization, port reservation, and firewall configuration are shared preparation tasks. Configure them for the server account and operating environment using [Pre-Installation Preparation](/dbms-v2/operations/install/pre-install-preparation/).

---

<a id="linux-tarball"></a>

### Tarball installation {#tarball-installation}

Extract the `.tgz` archive under the home directory of the OS account that runs the server. The example uses an 8.7.0 filename. **For the 9.0 exercise, use the actual 9.0 package filename**. Check the OS and CPU in the [package name guide](/dbms-v2/operations/install/pre-install-preparation/#package).

#### 1. Create an OS user {#1-create-an-os-user}

If there is no OS account for running the server, create one with administrator privileges. Otherwise, skip this step.

```bash
sudo useradd -m -d /home/machbase machbase
sudo passwd machbase
```

Now log in as the server account `machbase`. Run steps 2–6 in the same terminal.

#### 2. Download and extract the package {#2-download-and-extract-the-package}

The example assumes that the package is under `/home/machbase/packages/`. Substitute the actual package name and extract it into a new installation directory without an existing instance. For an existing installation, follow [Upgrade](/dbms-v2/operations/install/upgrade/).

```bash
machbase_package=/home/machbase/packages/machbase-SDK-8.7.0.official-LINUX-X86-64-release.tgz
test -r "$machbase_package" &&
mkdir /home/machbase/machbase_home &&
tar zxf "$machbase_package" -C /home/machbase/machbase_home &&
cd /home/machbase/machbase_home
```

Stop if a command above fails. If `test -r` fails, check the download path and permissions. If `mkdir` fails, check for an existing installation and verify the new home location. Once extraction succeeds, the following commands should show `bin` and `conf` directly under the installation home.

```bash
ls -l
# bin/  conf/  dbs/  doc/  include/  lib/  trc/  ...
```

#### 3. Set environment variables {#3-set-environment-variables}

Set the installation home, executable search path, and library path in your current Bash shell.

```bash
export MACHBASE_HOME=/home/machbase/machbase_home
export PATH="$MACHBASE_HOME/bin:$PATH"
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
```

To keep these settings in new shells, add the three lines above to `~/.bashrc` once and reload it.

```bash
source ~/.bashrc
```

#### 4. Check the installation home and create the database {#4-check-the-installation-home-and-create-the-database}

First check the executable and configuration paths.

```bash
printf 'MACHBASE_HOME=%s\nMACHBASE_PORT_NO=%s\n' "$MACHBASE_HOME" "$MACHBASE_PORT_NO"
command -v machadmin
command -v machsql
machbased -v
grep -E '^[[:space:]]*(PORT_NO|DBS_PATH)[[:space:]]*=' "$MACHBASE_HOME/conf/machbase.conf"
```

| Installation | Value in this example | If you see a different value |
|---|---|---|
| Executable | Under `/home/machbase/machbase_home/bin/` | Check whether `PATH` gives precedence to another version |
| Configuration file | `$MACHBASE_HOME/conf/machbase.conf` | If the file is missing, see the [Standard sample configuration](/dbms-v2/operations/install/pre-install-preparation/#configuration-file) |
| Data path | `?/dbs` refers to `$MACHBASE_HOME/dbs` | Confirm that the specified path contains no existing database files |
| SQL port | `5656` | Check for a valid `MACHBASE_PORT_NO` environment value and any port conflicts |

For a separate license, [prepare the file](/dbms-v2/operations/install/pre-install-preparation/#license) before startup. Standard Edition 9.0 starts under the default Express license if `conf/license.dat` is absent.

`machadmin -c` creates the physical database files for a new instance. SQL [CREATE DATABASE](/dbms-v2/sql/syntax/database-syntax/) adds a logical database. Run the physical creation command **only once for a new instance**. If the database already exists, check the home and data path again without deleting or recreating anything.

```bash
machadmin -c
# Database created successfully.
```

#### Check configuration and licensing before startup {#check-configuration-and-licensing-before-startup}

The success message above confirms database creation. Record `PORT_NO` and the actual `DBS_PATH`. If using a separate license, install it with `machadmin -t` or copy the file, then check the type with `machadmin -f`. Start the server next so clients can connect.

#### 5. Start the server {#5-start-the-server}

```bash
machadmin -u
# Machbase server started successfully.
```

After startup, check the server status from the selected home.

```bash
machadmin -e
```

Continue when the running server’s PID appears. If startup fails, check the first error in `$MACHBASE_HOME/trc/machbase.trc` and see [server diagnostics](/dbms-v2/troubleshooting/server-connection/).

#### 6. Test the connection {#6-test-the-connection}

Connect with `machsql`. For a fresh local test installation, press Enter to accept the default address and user name, then enter the password. The initial administrator is `SYS` and the initial password is `MANAGER`. For a different port or remote host, specify the [connection options](/dbms-v2/getting-started/command-cheatsheet/).

```bash
machsql
# Machbase server address (Default:127.0.0.1) :
# Machbase user ID  (Default:SYS)
# Machbase User Password :
# MACHBASE_CONNECT_MODE=INET, PORT=5656 EDITION=STANDARD
# Mach>
```

At the `Mach>` prompt, check the server build and edition first. The edition should be `STANDARD`.

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

**To test writes**, run `SHOW TABLES;` and confirm that `install_check` does not exist. If the name is taken, substitute a new one in every command in the following three steps. Stop before inserting or dropping anything if creation fails.

```sql
CREATE LOG TABLE install_check (id INTEGER, val DOUBLE);
```

```sql
INSERT INTO install_check (id, val) VALUES (1, 3.14);
SELECT id, val FROM install_check;
```

| id | val |
|---:|---:|
| 1 | 3.14 |

Verify one row, then drop **only the test table you created**.

```sql
DROP TABLE install_check;
```

End the SQL session with `EXIT;` and proceed to [installation verification](/dbms-v2/operations/install/validation-checklist/) or the [10-minute SQL exercise](/dbms-v2/getting-started/quick-start/). Leave the server running if you are continuing.

#### Stop the server {#stop-the-server}

Only if you need downtime for checks or configuration changes, run the following command in the **server terminal**.

```bash
machadmin -s
# Machbase server shut down successfully.
```

#### Change the port {#change-the-port}

This example uses port 7878 instead of the default 5656. Edit `PORT_NO` in `conf/machbase.conf` or set the environment variable. A valid value in the environment takes precedence.

```bash
export MACHBASE_PORT_NO=7878
```

Apply the setting while the server is stopped, then start it again. The environment variable affects only the current shell. If the server runs as a service, set the same variable in the service environment. Specify the new port when connecting, as in `machsql -s 127.0.0.1 -P 7878 -u SYS`.

---

<a id="linux-docker"></a>

### Docker installation {#docker-installation}

Before creating a container, check the host path, the path inside the database container, and how the ports map to each other.

{{< v2-path "SQL connection through Docker" "machsql on the host" "Host port 5656" "Container port 5656" "DBMS" >}}

Docker packages the server and its execution environment in a container. Even for development and testing, prepare Docker Engine, storage volumes, ports, and file descriptor limits on the host.

The deployment example uses `machbase/machbase`. If you build your own image, replace it with the local image name, such as `machbase:latest`.

#### Check the image {#check-the-image}

```bash
docker pull machbase/machbase
docker image ls machbase/machbase
```

#### Create the container {#create-the-container}

Use an empty directory dedicated to practice for `/data/machbase` on the host. First confirm that the image uses the `MACHBASE_HOME` and data paths shown below. If old data is present, do not attach that directory until you have checked the version and backup. This example binds to a host address that accepts only local connections.

```bash
docker create \
  --name machbase \
  --ulimit nofile=65535 \
  -p 127.0.0.1:5656:5656 \
  -v /data/machbase:/home/machbase/machbase/dbs \
  machbase/machbase
```

| Option | Description |
|------|------|
| `-p 127.0.0.1:5656:5656` | Map host address and port 5656 to container port 5656. If host port 5656 is taken, change only the host-side port, as in `127.0.0.1:7878:5656`. |
| `--ulimit nofile=65535` | File descriptor limit available to the server inside the container |
| `-v /data/machbase:...` | Volume mount that keeps the data directory on the host |

Data stored only in a container's writable layer is removed with the container. Confirm that the actual data path is mounted on the volume, and also keep backups against volume deletion or disk failure.

`docker create` does not start the server yet. The container’s service account must have write access to `/data/machbase`. For existing database files, verify the version and instance. Check the actual image version and `MACHBASE_HOME` path. Pin a tested image tag or digest for production. For a public image without an explicit tag, check `V$VERSION` after installation to identify its version.

If you use a separate license, copy the prepared file before starting the container.

```bash
docker cp /path/to/license.dat machbase:/home/machbase/machbase/conf/license.dat
```

Start the container when the setup is complete.

```bash
docker start machbase
```

#### Check container state {#check-container-state}

```bash
docker ps
docker logs machbase
```

#### Test the connection {#test-the-connection}

Check the running state in `docker ps` and startup messages in `docker logs`, then use either connection method below.

##### machsql inside the container {#machsql-inside-the-container}

```bash
docker exec -it machbase machsql
# Mach>
```

##### From the host {#from-the-host}

If `machsql` is installed on the host, specify the host port. If you changed the host port to 7878, use `-P 7878`.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

After entering the password, wait for `Mach>`. Run `SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;` to confirm the build and edition, then go to the [verification checklist](/dbms-v2/operations/install/validation-checklist/).

#### Stop and restart the container {#stop-and-restart-the-container}

```bash
docker stop machbase
docker start machbase
```

#### License installation {#license-installation}

To renew a license while the container is running, copy in the replacement file and run the license installation command. The container configuration and license are separate from the data volume. Keep the originals so you can reapply them if you recreate the container.

```bash
docker cp /path/to/license.dat machbase:/tmp/license.dat
docker exec machbase machadmin -t /tmp/license.dat
docker exec machbase machadmin -f
```

---

<a id="windows"></a>

## Windows installation {#windows-installation}

### Before you start {#before-you-start}

- **Supported operating systems**. Check the release information for the supplied Windows package to see which Windows versions it supports.
- **Architecture**. Match the package bit width to the operating system architecture.

Complete [Windows Preparation](/dbms-v2/operations/install/standard-edition/#windows-preparation-environment-windows) first.

### Method {#method}

| File received | Procedure | Installation home |
|---|---|---|
| ZIP | [Extract and initialize](#initialize-a-zip-installation) | Extraction directory containing `bin` and `conf` |
| Installer executable | [Installation wizard](#windows-package) | `machbase_home` under the selected directory |

Use only one method. Package names in the examples below are for 8.7.0. For the 9.0 exercise, substitute your 9.0 filenames.

---

<a id="windows-preparation-environment-windows"></a>

### Windows preparation {#windows-preparation}

Check firewall configuration before installation.

#### Open the SQL port in the firewall {#open-the-sql-port-in-the-firewall}

Check inbound rules only for connections from another computer. Skip this step for local practice.

| Port | Protocol | Purpose |
|------|---------|------|
| 5656 | TCP | SQL client connections |

##### Configure through the UI {#configure-through-the-ui}

1. Open **Control Panel → Windows Defender Firewall → Advanced settings**.

2. In the left pane, select **Inbound Rules**. In the right pane, click **New Rule**.

3. For the rule type, choose **Port** and click **Next**.

4. Choose **TCP**, enter `5656` in **Specific local ports**, then **Next**.

5. Choose **Allow the connection**, then **Next**.

6. Select only the network profiles that should allow connections (**Domain**, **Private** or **Public**) and click **Next**.

7. Name the rule, for example `Machbase`, and select **Finish**.

Restrict the rule's remote-address scope to the actual clients. If remote access is unnecessary, you do not need an inbound allow rule.

##### Configure the firewall in PowerShell as an administrator {#configure-the-firewall-in-powershell-as-an-administrator}

In PowerShell, replace the example remote address with the actual client address. The following example applies to the private network profile.

```powershell
New-NetFirewallRule -DisplayName "Machbase SQL" -Direction Inbound -Protocol TCP -LocalPort 5656 -RemoteAddress 192.168.1.25 -Profile Private -Action Allow
```

#### Visual C++ Redistributable {#visual-c-redistributable}

The runtime requires Visual C++ Redistributable. The installer may handle this dependency. If it is missing, obtain the appropriate runtime from Microsoft's official site.

---

<a id="windows-package"></a>

### Windows package installation {#windows-package-installation}

Windows is available as a ZIP package or installer. The ZIP package contains `bin\`, `conf\`, `dbs\` and `trc\` at its root. The installer creates `machbase_home\` below the installation directory and sets up environment variables and shortcuts.

#### Installation procedure {#installation-procedure}

If you received a **ZIP**, extract it from a Windows command prompt. Start in the distribution file’s directory and verify that `C:\machbase` is a new, empty installation path.

```cmd
mkdir C:\machbase
tar -xf machbase-SDK-8.7.0.official-WINDOWS-X86-64-release.zip -C C:\machbase
```

Continue to ZIP initialization below.

If you received an **installer executable**, choose **Next** in the wizard and set the installation directory. The default path follows the pattern `C:\machbase-<short_version>\`. After installation, choose **Next** and **Close**. If the wizard created the database, go to [start and stop the server](#start-and-stop-the-server).

#### Initialize a ZIP installation {#initialize-a-zip-installation}

If you extracted the ZIP, use Command Prompt to set that directory as the installation home. This example assumes a new installation at `C:\machbase`. Check the actual configuration file and license first. Run `-c` only on a new instance without existing database files.

```cmd
set "MACHBASE_HOME=C:\machbase"
set "PATH=%MACHBASE_HOME%\bin;%PATH%"
where machadmin.exe
machbased.exe -v
```

Check that you are running the command under the correct installation home. Create the database once, only if the specified `DBS_PATH` contains no existing database.

```cmd
machadmin.exe -c
```

On success, verify the license and start the server. The status check should display the server PID.

```cmd
machadmin.exe -f
machadmin.exe -u
machadmin.exe -e
```

These `set` commands affect the current window. Use the same installation home and executable path in later windows or services. If an installer already created the database, do not repeat the ZIP creation command.

#### Start and stop the server {#start-and-stop-the-server}

If you used the installer, it creates shortcuts on the desktop and in the Start menu.

- **start Machbase** runs `machadmin.exe -u` to start the server.
- **stop Machbase** runs `machadmin.exe -s` to stop the server.
- **machsql** opens the SQL console.

#### Connect from the command line {#connect-from-the-command-line}

Run `machsql` at the command prompt to connect. The installer adds `<installation path>\machbase_home\bin` to the system `PATH`. For ZIP installations, add the extracted directory’s `bin\` to `PATH` or run the executable by its full path.

```cmd
machsql -s 127.0.0.1 -P 5656 -u SYS
```

For a new practice installation the administrator is `SYS` and the password is `MANAGER`. At `Mach>`, run `SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;` to check the version and edition, then proceed to [your first insert](/dbms-v2/getting-started/quick-start/#store-and-read-one-event).

#### Installation layout {#installation-layout}

A ZIP places `bin\`, `conf\`, `dbs\`, and `trc\` directly below the extraction directory. An installer places the same layout under `machbase_home\`. See [Package Layout](/dbms-v2/operations/install/pre-install-preparation/#package).
