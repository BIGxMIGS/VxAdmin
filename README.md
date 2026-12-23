# BM Console 0.2.2 · First run on Windows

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

## 3. Give staff their own web logins

Web accounts and in-game groups are separate. Staff can use the web panel without joining the game. Never share the owner's password.

1. Use **Stop server**, wait for **Offline**, then close the BM Console window. Account and setup commands need the manager stopped.
2. In File Explorer, open the folder containing the BAT, type `cmd` in the address bar and press Enter. In Command Prompt run the following command once per staff member.

```bat
"Start BM Console.bat" account
```

3. Enter a unique username and one role from the table. Reusing a name replaces that account's password and role. Save the generated password immediately. It is shown once. Send each person their own login privately.

| Role | Web access |
| --- | --- |
| `viewer` | View status and players |
| `moderator` | Viewer plus messages, warnings, kicks and announcements |
| `operator` | Moderator plus bans, resources, power, schedules, logs and audit |
| `owner` | Full access including console commands, player licenses, staff groups, server.cfg and updates |

4. Choose a connection method below, then double-click **Start BM Console.bat** again. To revoke a web login later, stop the manager and run `"Start BM Console.bat" remove`. Keep at least one owner.

## 4. Connect from another computer

`127.0.0.1` always means the computer opening the browser. **Option 2 sets up HTTPS and a Windows Firewall rule for the staff IPs you approve.** It cannot change your VPS firewall, router or DNS. The private bridge stays on 127.0.0.1. Never open port 40121.

### Option A · Keep the panel private

For staff who already have authorized SSH access to the Windows server, leave the default settings. Start BM Console. On their own computer, each staff member runs the following command with their SSH username and host, keeps the terminal open, then visits [http://127.0.0.1:40120](http://127.0.0.1:40120) and signs in with their **BM Console** account. No inbound firewall rule for 40120 is needed.

```text
ssh -N -L 127.0.0.1:40120:127.0.0.1:40120 username@your-server
```

### Option B · Direct staff HTTPS

1. Choose **2** on first launch. Already installed? Stop the game and the manager, open Command Prompt beside the BAT and run `"Start BM Console.bat" setup`. Choose **2**.
2. Enter the server IPv4 address or DNS name staff can reach, without a port. Enter their public IPv4 addresses separated by commas, including yours if remote. On a VPN use the server and staff VPN addresses. Use individual IPs, never a wildcard.
3. Check the displayed URL and IPs, type **Y** and approve the Windows administrator prompt. BM Console reuses a matching trusted Windows Personal certificate or generates a one-year certificate for this host. It creates or updates the inbound TCP 40120 rule for the approved addresses and restricts the panel to those addresses and the host. Use the same Windows account on future starts.
4. **If a certificate was generated**, send only **BM Console Files\Staff HTTPS.cer** to staff over a private channel. Each person, including the host user, must verify its SHA-256 fingerprint against the value in the server window using a separate trusted channel. In PowerShell run `Get-FileHash -LiteralPath '.\Staff HTTPS.cer' -Algorithm SHA256` from the file's folder. Only if it matches, double-click the .cer, select **Install Certificate → Current User → Place all certificates in the following store → Trusted Root Certification Authorities**, and finish. This changes trust for that Windows user. Follow your organisation's policy. Never bypass a warning or install a mismatched certificate. For managed devices, prefer an existing trusted certificate or option A.
5. Create separate accounts (section 3). On a VPS allow the same staff IPs and port in any provider firewall. If behind a router, forward TCP 40120 to the host only if necessary. Check existing broader rules. A public address may require local DNS or NAT loopback for access from the same network.
6. Start the BAT. Type `/panel` after verifying trust. Share the exact **Settings → Web access → Copy staff URL**, e.g. https://admin.example.com:40120. Test from an approved computer. Never send the owner login or private folder.

**Changes** — Rerun setup and choose **2** to update the whole IP list or hostname. For a generated certificate, repeat within 30 days of expiry and redistribute the verified replacement. Remove old trust entries. Choose **1** to return to localhost and approve removal of the app's own Windows rule. If Windows declines the change, review **BM Console staff HTTPS (TCP 40120)** in Windows Firewall. Remove any provider or router rules separately.

**Already on 0.1.x?** Back up, stop the game and use **Settings → Update console**. Restart the previous manager once and use the generated BAT going forward. Keep the previous runtime available until each existing account has signed in once. Older automated launchers may still use it to start PowerShell.
