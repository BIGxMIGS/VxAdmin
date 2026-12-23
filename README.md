# BM Console 0.1.2 · VI:MP

[Download bm_console.zip](https://github.com/BIGxMIGS/bm_console/releases/latest/download/bm_console.zip) from Releases. GitHub’s **Source code** downloads are for developers.

## Start on Windows

1. Stop VI:MP, back up your server and install [Node.js 22 or 24](https://nodejs.org/).
2. Extract the **bm_console** folder beside **vimp-server.exe**. The standard layout uses **server/server.cfg**. Keep the manager outside resources.
3. Open a terminal inside **bm_console** and run **`node start.mjs`**. This starts the panel and game together. Keep it running and use this command instead of starting a second server.
4. Open **[http://127.0.0.1:40120](http://127.0.0.1:40120)** on the server. On a VPS use Remote Desktop or an SSH tunnel.

**Your username and password are in `bm_console\private\first-login.txt` on the server.** Save them before signing in. The file is created at setup and deleted after your first owner login. No player needs to join. Never share the private folder or bridge.json.

The installer backs up server.cfg, adds the resource and ACE entries and generates its own bridge key. Check **Online** and **Bridge connected**. No bridge file needs downloading.

## Staff and settings

- **F11** opens staff tools. **Tab** switches to the full panel. New installs grant group.admin the permissions in runtime/permissions.cfg. Review them before launch.
- In the owner web panel use **Staff** to create a group, enable **Open staff menu**, select permissions and assign an online player. Group permissions replace BM Console ACE grants until unassigned. Enable **Read console** for logs and **Run console commands** for the command field.
- Custom paths or remote HTTPS? Run **`node start.mjs setup`** before first start. To reset an account, stop the manager and run **`node start.mjs account`**.
- Existing installation? Back up, stop the game and use **Settings → Update console**. Restart the manager using your usual launcher. Existing ACE grants stay unchanged. Older layouts use **`node service.mjs --start`**.
