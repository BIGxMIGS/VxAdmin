# BM Console 0.2.3 · First run on Windows

**Already on 0.2.0 or 0.2.1?** Repair the updater once before using Settings. [Download the repair ZIP](https://github.com/BIGxMIGS/bm_console/releases/download/v0.2.2/bm_console-updater-repair.zip). Back up your installation, stop VI:MP and close the panel. Extract **Repair BM Console.bat** and **Updater.fix** beside **Start BM Console.bat**. Double-click **Repair BM Console.bat**. It backs up and replaces only Maintenance.cs. Reopen the manager with `"Start BM Console.bat" panel` in Command Prompt, or use the usual BAT and stop the game from the panel. Open **Settings → Check now → Update console**. After installation, close the manager and double-click the usual BAT. Fresh installs skip this repair.

## 1. Start the panel and VI:MP

1. Stop VI:MP and back up the server folder. Use Windows PowerShell 5.1 and .NET Framework 4.8. New installs need no Node.js.
2. Download **[bm_console.zip](https://github.com/BIGxMIGS/bm_console/releases/latest/download/bm_console.zip)** under Releases → Assets. Choose **Extract All**. Put both items beside `vimp-server.exe`. Keep the files inside **BM Console Files** together.

```text
VI-MP server folder
├── vimp-server.exe
├── Start BM Console.bat
├── BM Console Files
└── server
    ├── server.cfg
    └── resources
```

3. Double-click **Start BM Console.bat**. This starts **both** the admin panel and the game server. Leave the window open. Use this same BAT on future starts. Leave the original VI:MP launcher closed to avoid starting a second server.
4. At **Who needs to open the web panel?**, press **Enter** for local access. Choose **2** for direct staff HTTPS to set up the certificate and Windows Firewall automatically (section 4). You can switch later. The choice is saved, so routine restarts skip the question.
5. The browser opens automatically unless a locally generated certificate needs to be trusted first. For HTTPS, use the exact staff address printed in the window. For local access, type `/panel` in the BM Console window or open [http://127.0.0.1:40120](http://127.0.0.1:40120) **on that machine**. On a VPS, use Remote Desktop for setup.
6. Explorer highlights **BM Console Files\private\first-login.txt**. Open it and save the unique username and password before signing in. The file disappears after the first owner login. Nobody needs to join the game to create it. Never share the owner login, `private` folder or `bridge.json`.
7. Check that the panel shows **Online** and lists **bm_console** as started under **Resources**. Use the panel's **Restart server** button to restart VI:MP while keeping the web panel open.

## 2. Give the first admin F11 access

**What happens automatically?** On a clean first run, the installer backs up `server\server.cfg` under `BM Console Files\private`, installs the resource, generates the bridge pairing and appends missing entries from `permissions.cfg`. These include the resource's command permissions, BM Console permissions for `group.admin` and `ensure bm_console`. It never picks a player as admin. Later starts can repair a missing startup entry but do not reapply the full ACE list.

**Find your ACE ID before you have permissions.** Join the game normally. While connected, sign in to the **web panel as owner**, open **Players**, find your own player and click **Copy ACE ID**. The bridge reads your license from VI:MP even if it isn't in server.cfg. **Copy license** gives `license:…`, while **Copy ACE ID** includes the full `identifier.license:…` prefix. If the license is unavailable, check the bridge, reconnect and refresh Players. Never use a temporary player number or guess an ID.

Choose **one** way to grant access.

- **BM Console only** — In the owner's web panel, choose **Staff → + Group**, enable **Open staff menu** and only the tools needed, then save. Choose **Assign player**, select the connected player and group, and confirm. Press **F11** and then **Tab** for the full panel. An assigned group replaces that player's BM Console ACE grants until removed. Other scripts' ACE rights stay unchanged.
- **Server-wide ACE admin** — For a trusted administrator, edit `server\server.cfg` directly on the host. Use the example below. Replace the entire middle field with the result of **Copy ACE ID**. If you use the example already in the file, remove the leading `#`. Add the line only once. Save and use **Restart server** when players can disconnect. Rejoin and press **F11**. Other scripts may also grant powerful rights to `group.admin`.

```cfg
add_principal identifier.license:YOUR_LICENSE_HERE group.admin
```

## 3. Give someone a web login

1. Sign in as owner. Open **Staff → Web logins → Grant access**.
2. Enter a username and select a role. **Viewer** can see status and players. **Moderator** can also message, warn, kick and announce. **Operator** can also manage bans, resources, power, schedules, logs and audit.
3. Click **Create login**. Use **Copy login** and send it privately. The generated password appears only once. Share the exact staff URL, never your owner credentials.
4. Use **Change role** or **Revoke** in Staff to change access. Both sign the person out. F11 permissions remain separate.

Only the server owner can grant web access. The local account command remains available for recovery. Stop the panel, open Command Prompt beside the BAT and run `"Start BM Console.bat" account`. Reusing a username resets that account.

## 4. Which address should staff use?

- **Option 1 · Only this computer.** Open http://127.0.0.1:40120 on the host. Remote staff cannot use this address directly.
- **Option 2 · Staff logins.** Enter the server address once. No staff IPs are required. For a VPS, use its public IPv4 address or DNS name. For the same Wi-Fi or LAN, use the server’s LAN IPv4 address. A LAN address works only on that network or a connected VPN. This option allows any source through the Windows rule, even if you enter a LAN address. Do not forward the port if you want LAN access only.
- **Option 3 · Restricted access.** Like option 2, but only the staff IPs you list and the host can connect.

**Changing an existing setup** — Stop the game and the panel. Open the folder containing the BAT, type `cmd` in File Explorer’s address bar and press Enter. Run `"Start BM Console.bat" setup`. Choose **2**, enter the server address without https:// or a port, check the staff URL, confirm with **Y** and approve the Windows prompt. Start the BAT normally.

BM Console configures HTTPS and the Windows Firewall rule for TCP 40120. Anyone able to reach an unrestricted panel can see the sign-in page. A login is required for management. The private game bridge on 40121 stays local. Provider firewalls, routers and DNS are separate. If connecting from the internet, the public hostname or IPv4 address must reach this server on TCP 40120.

**If a certificate was generated**, send only **BM Console Files\Staff HTTPS.cer** to staff over a private channel. Each person, including the host user, must verify its SHA-256 fingerprint against the value in the server window using a separate trusted channel. In PowerShell run `Get-FileHash -LiteralPath '.\Staff HTTPS.cer' -Algorithm SHA256` from the file's folder. Only if it matches, double-click the .cer, select **Install Certificate → Current User → Place all certificates in the following store → Trusted Root Certification Authorities**, and finish. This changes trust for that Windows user. Follow your organisation's policy. Never bypass a warning or install a mismatched certificate. For managed devices, prefer an existing trusted certificate or option A.

Once the certificate is trusted, type `/panel` in the server window. Use **Staff → Copy staff URL**. Staff can connect from a browser without joining VI:MP. Server and resource updates run on the host shown under **Settings → Server folders**.

Rerun setup if the address changes or within 30 days of certificate expiry. Verify any replacement certificate. Choose **1** to return to localhost and approve removal of the Windows rule. Remove provider or router rules separately.

**Already on 0.1.x?** Back up, stop the game and use **Settings → Update console**. Restart the previous manager once and use the generated BAT going forward. Keep the previous runtime available until each existing account has signed in once. Older automated launchers may still use it to start PowerShell.
