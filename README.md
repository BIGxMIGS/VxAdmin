## VxAdmin for VI:MP

[Download VxAdmin.zip for Windows](https://github.com/BIGxMIGS/VxAdmin/releases/latest/download/VxAdmin.zip)

Open **Resources → Find New Resources** to browse VI:MP and approved GitHub releases. Owners can import a ZIP or GitHub release. Only install trusted code. [Library guide](https://github.com/BIGxMIGS/VxAdmin/blob/main/RESOURCE_LIBRARY.md)

### Admin jail

Open **Moderation → Admin jail** as owner. Add a safe location using XYZ coordinates, radius in metres and an exit point. Use **View player → Admin jail** or type **/adminjail ID minutes reason** in game to use the first location. Sentences use real time, continue offline and require the VxAdmin bridge for enforcement. Grant jail, release and location editing separately.

**Server.cfg → Categories → New in recent releases** compares official examples for your build and the two releases before it. The comparison uses your installed build, including a beta, and the two preceding stable releases. Labels show the first appearance in these examples.

### Verify and repair

In the web panel, open **Settings → VI:MP server → Verify server files**. In the manager, use **VI:MP Server Config** on the selected server. Verification checks the exact installed Windows release and does not stop the game. **Repair server files** restores missing files. Use **Update now** for a newer build.

- Review changes first. **Keep** is the default for local edits. Select **Replace** only for files you want restored. A modified core file can block an upgrade. Automated updates wait for review if there are conflicts.
- Updates preserve server.cfg, private data, protected paths and files outside the package. Extra files are never cleaned up. Close other editors and back up first.
- Applying changes can disconnect players. Replaced files are backed up under **server-updates/backup-…**. Failed writes trigger rollback. Check the log and backup before restarting after a failure. Game client files are separate.

### Updates

Choose Stable or Beta separately for each Windows VI:MP server in **Settings** or **VI:MP Server Config**. Switching channels checks for a newer version and never downgrades. Automatic installation is off by default. Instant game updates can disconnect players. For a scheduled change choose **On next server restart**.

VxAdmin updates are shared across the installation, including enabled resources. Stop all managed games before installing a panel update and reopen the BAT afterwards.

### Server access in v0.3.9

- **1** opens VxAdmin directly. **2** opens the server manager. **3** lets you choose either layout for an existing server.
- On a standalone install, the owner can select **Settings → Enable Server Manager**. Back up first. You can cancel before restarting. Type **/exit** and reopen **Start VxAdmin.bat** to switch.
- The manager owner can manage every server. Use **Manage → Staff** for each server and give staff that server’s **Staff URL**. After switching, share the new link. Logins, permissions and sessions are separate per server.
- To update from v0.3.9, stop the games, use **Settings → Software updates** or the VxAdmin card on **Servers**, then reopen the BAT.

### Updating from v0.3.3

Back up your installation and stop all managed games. In **Settings**, select **Check now** under Software updates, then **Update VxAdmin**. For multiple servers, use **Servers → VxAdmin updates → Check for updates → Install update**. Type **/exit** and reopen **Start VxAdmin.bat** after installation.

From v0.3.5 onward, use **Settings → Software updates** or the **VxAdmin** card on **Servers**. The updater checks direct startup commands in each managed server’s **server.cfg**. Use **ensure VxAdmin** to enable the resource. The last matching start, ensure, restart or stop command takes precedence. Settings loaded through other CFG files are not scanned.

### Upgrading from v0.3.2

**Use the ZIP once, especially for multiple servers.** The old multi-server updater expects a package that has been retired.

1. Stop every managed game. Type **/exit** in the launcher and wait for it to close.
2. Back up your entire installation, including any game folders stored elsewhere.
3. Download [VxAdmin.zip](https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.3.9/VxAdmin.zip) under **Assets** and extract it to a temporary folder.
4. Open the extracted **VxAdmin** folder. Copy its **contents** into your current installation beside **Start VxAdmin.bat**. Merge folders and replace matching files. Do not create a second VxAdmin folder inside the first.
5. Keep **VxAdmin Files/private**, including its **versions** cache. Also keep the **servers** and **VI-MP** folders. Leave the old game resources in place for migration.
6. Run **Start VxAdmin.bat** from the original location. If it asks for first-time setup, close it and check the folder and private files. In multi-server mode, start each game from **Servers** after migration.

Check the panel and the VxAdmin resource both show **0.3.9**. If migration reports local edits, save a copy of those edits before restoring the original v0.3.2 files. Keep your backup until you have verified each server.

### New installation

1. Extract **VxAdmin.zip** directly into Documents.
2. Open **VxAdmin → Start VxAdmin.bat** and pick your language.
3. Choose **1** for a new server, **2** for multiple servers or **3** to use an existing Windows VI:MP server.
4. Follow the prompts, save your owner login and keep the launcher open. Use the same BAT every time.

### What’s included

- Closing the launcher releases its panel and bridge sockets. Use **/exit** for a planned shutdown.
- Automatic VI:MP setup with public listing options and Windows Firewall prompts.
- Server console, player management, moderation, reports, staff roles and resource updates.
- Personal staff language settings and setup guides in nine languages.
- HTTPS fingerprint checks with **/verify** in the launcher. Read the included guide before accepting a certificate warning.

### Already have a VI:MP server?

Stop it first. In a fresh VxAdmin folder, choose **3** and paste the folder containing `vimp-server.exe` or its `server\resources` folder. Check the paths before confirming. VxAdmin backs up `server.cfg` in `VxAdmin Files\private` and appends its bridge settings. It keeps your game port, resources and listing. Only the panel requests a firewall rule for HTTPS on TCP 40120.

Use **Start VxAdmin.bat** from now on. Custom arguments from other launchers are not imported. Assign staff access through the panel.

### Updating VxAdmin

Stop the game first. For multiple servers, stop every managed game and use **Servers → VxAdmin**. For a single or existing server, use **Settings → Update VxAdmin**. Reopen **Start VxAdmin.bat** when prompted.

One download updates the launcher, setup, web panel and in-game resource on every enabled managed server. Your game builds, other resources, server settings, accounts and data stay in place.

Use **VxAdmin.zip** under Assets. GitHub’s source archives are for developers.
