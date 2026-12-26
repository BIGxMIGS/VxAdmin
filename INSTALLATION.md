# Install VxAdmin on Windows

Download [VxAdmin.zip](https://github.com/BIGxMIGS/VxAdmin/releases/latest/download/VxAdmin.zip) under **Assets**. You need permission to run Windows PowerShell and approve firewall changes. The included guide is [available in nine languages](VxAdmin/README.md).

For an existing server, back up its entire folder and stop its launcher before setup. If it already uses VxAdmin, go to [Updating](#updating).

## First start

1. Extract the ZIP directly into Documents, outside cloud sync. Open `Documents\VxAdmin\Start VxAdmin.bat`
2. Choose your language first, then your server mode.
   - **1** — One server (press Enter). Name it and choose whether to list it publicly. Unlisted servers still accept direct connections.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Multiple servers. After signing in, click **New server**, choose a name and access, then click **Create and start**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Existing server. Stop VI:MP. Installs VxAdmin and requests HTTPS firewall access for the panel only (TCP 40120). Paste the folder containing `vimp-server.exe`, or its `server\resources` folder. VxAdmin backs up `server.cfg` in `VxAdmin Files\private`, adds the bridge and keeps your game port. Use **Start VxAdmin.bat** instead of the old launcher. Custom BAT arguments are not imported.
3. Confirm the server IP or domain staff will use. For a VPS, check the public IP in your hosting dashboard. Type **Y** to install and approve Windows Firewall.
4. Save the owner login from Notepad in a password manager before signing in. If the file doesn’t open, look here
   `VxAdmin Files\private\first-login.txt`
5. Wait for **Online**. In VI:MP, connect to the server IP on port **7788** or the port on its card.

### Starting again
Keep the BAT window open to stay online. After every shutdown, run the same **Start VxAdmin.bat** again. For multiple servers, click **Start** on each one you want online.

## Staff access and HTTPS
Give staff individual accounts. Share the link below or **Staff URL**, never the owner login. `https://IP:40120`

For multiple servers, choose **Server panel → Staff** on the right server and share that server’s **Staff URL**. Link their account to their player and assign a role with menu access to use F11. The manager owner can access every server.

Each staff member can choose their own language in **Settings → Language**.

**HTTPS warning before login**
Only for the expected self-signed certificate at the correct address. Open the browser’s certificate details and copy the certificate’s SHA-256 fingerprint. In the server window type **/verify** followed by a space and the fingerprint. Remote staff should confirm the match with the owner separately. Only if it matches and the sole warning is an unknown issuer, choose **Advanced → Proceed to …** if offered. Otherwise stop. A trusted certificate for the exact address prevents this warning.

**Can’t connect? Check the router or hosting firewall. Keep bridge ports private.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

## Updating

1. Back up VxAdmin, including `VxAdmin Files\private`, and any external game folders. Stop all managed games but leave the launcher open.
2. In **Settings → VxAdmin** or the VxAdmin card in **VxServer Manager**, check for updates, review the release and install it.
3. When prompted, type `/exit` and reopen **Start VxAdmin.bat**. Confirm that the panel and enabled VxAdmin resources show the new version. Start the games you want online.

A VxAdmin update covers the launcher, panel and enabled bridge resources. Each server’s VI:MP game package is updated separately. For v0.3.2, follow the [one-time migration guide](VxAdmin/README.md#upgrading-from-v032) before switching to the panel updater.

## Troubleshooting

- **Panel opens, game is offline.** Check the game port, the path to `vimp-server.exe` and `server\server.cfg`, and whether another launcher is running the same server.
- **Local access works but remote access fails.** Check the hosting firewall or router as well as Windows Firewall. Staff need the advertised HTTPS address. A loopback address only works on the host.
- **GitHub checks paused.** See the quota bar for the next available time. [Resource checks](RESOURCE_LIBRARY.md#checking-installed-scripts) run automatically. Refresh rescans local resources.

## Verify and repair

In the web panel, open **Settings → VI:MP server → Verify server files**. In the manager, use **VI:MP Server Config** on the selected server. Verification checks the exact installed Windows release and does not stop the game. **Repair server files** restores missing files. Use **Update now** for a newer build.

- Review changes first. **Keep** is the default for local edits. Select **Replace** only for files you want restored. A modified core file can block an upgrade. Automated updates wait for review if there are conflicts.
- Updates preserve server.cfg, private data, protected paths and files outside the package. Extra files are never cleaned up. Close other editors and back up first.
- Applying changes can disconnect players. Replaced files are backed up under **server-updates/backup-…**. Failed writes trigger rollback. Check the log and backup before restarting after a failure. Game client files are separate.
