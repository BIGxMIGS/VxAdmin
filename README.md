# bm_console 0.1.1 for VI:MP / GTA VI

The **manager** runs on the same computer as VI:MP and keeps the web panel online across game restarts. The **Lua resource** supplies live players, resource controls, moderation, staff UI and announcements. A game restart disconnects players. Web sessions last 24 hours and survive a manager restart.

## First sign-in

**Open `bm_console\private\first-login.txt` on the server.** This file appears after the first successful setup, inside the manager folder beside the server executable. The game resource folder does not contain it.

1. For a standard installation, run `node service.mjs --start` inside the manager folder. For custom paths or HTTPS, run `node setup.mjs` first.
2. Open `private\first-login.txt` as the Windows account that ran setup. It contains your panel URL, username and unique password. Save both credentials in a password manager before signing in.
3. Open the URL from the file. The default is **http://127.0.0.1:40120/** on the server. Your first successful owner login deletes the file. The password remains valid.

There is no shared default login. Never upload the private folder or distribute a configured copy. If the file is already gone and you lost the password, see **Lost password** below.

## Quick start for a fresh Windows installation

1. Stop the game, back up the server and install Node.js 22 or 24. No npm install or separate database is required. Use a dedicated Windows user with only the access needed to run your server. Restrict the installation directories to that user and trusted administrators.
2. Extract the complete bm_console folder beside vimp-server.exe. Review permissions.cfg first. Its default grants give group.admin control over players, resources and restarts. Remove any staff grants you do not want before installing.
3. Your directory should look like this.

~~~text
VI-MP/
  vimp-server.exe
  server/
    server.cfg
    resources/
  bm_console/
    service.mjs
    setup.mjs
    install.mjs
    policy.mjs
    updates.mjs
    permissions.cfg
    resource/bm_console/
~~~

4. In an interactive terminal inside bm_console, run **node service.mjs --start**. On first run it backs up server.cfg in private/, copies the bridge to server/resources/bm_console, creates its pairing file and appends the required ACE and ensure lines once. It starts the panel and game. Keep this window open.
5. Open private/first-login.txt and save the username and password in a password manager before signing in. Open **http://127.0.0.1:40120/** on the host. After signing in, check for **Online** and **Game bridge · Connected**. F11 or /bmconsole opens the in-game UI for authorized staff.
6. For future launches use the same command. In an existing launcher replace the direct game start with the manager command, preserving necessary environment setup. Do not start two servers against the same data. You can use **node service.mjs** without --start, then start the game from the web panel. The automatic installer runs only when private/config.json is absent.

**Do not put the entire package inside resources.** The resource alone cannot keep a web service alive through a game restart. Hosts that prohibit an external process cannot use this release as designed. The release does not install a Windows service, scheduled task or BAT.

## Custom server path, VPS or direct HTTPS

For a new install with nonstandard folders or direct HTTPS, use **node setup.mjs** before starting the manager. Supply the executable and the folder containing server.cfg. The wizard installs the resource, pairs it and adds the config lines automatically. Press Enter at the username prompt to generate a random username, or choose your own. For a custom working directory, set root and args in private/config.json before starting. Use one string per command-line argument. Keep startup secrets out of command arguments.

- **Local** uses 127.0.0.1 only. On a VPS open it over Remote Desktop or use an SSH tunnel, for example **ssh -N -L 40120:127.0.0.1:40120 user@SERVER_IP**, then open the local URL on your computer.
- **Direct remote access** requires a trusted TLS certificate for your actual hostname or IP. The wizard accepts PEM chain and private key paths. Bind TCP 40120 only where needed and restrict inbound access with your firewall or VPN before starting. The exact origin including the port must match the URL you open. Never bypass browser certificate warnings.
- **Existing config** can switch to direct HTTPS by setting bind to 0.0.0.0, origin to https://YOUR_HOST:40120 without a trailing slash and tlsCert and tlsKey to full PEM paths. Escape backslashes in JSON or use forward slashes. Refresh the bridge with **node setup.mjs deploy** while offline to update its printed URL. Restart standalone HTTPS after replacing certificates.
- **Bridge** uses 127.0.0.1 TCP 40121 and a per-install secret. Never forward this port. Keep bridge.json out of the client manifest, source control and downloads. Changing bridgePort or the pairing key requires redeploying the bridge while offline.

## Configuration and login protection

Each new installation independently generates the owner password and bridge key using 24 random bytes each. A random salt and scrypt password hash are stored in private/config.json. A normal restart preserves the login. Everyone receiving a copy of an already configured folder could share its secrets. **Distribute only a clean release ZIP**. Never include private/, backups, state files, active resources, bridge.json, keys, passwords or certificates.

Edit the following fields inside the existing private/config.json, keeping all other fields intact. Restart the manager to apply changes. For a standalone installation stop the game from the dashboard first.

~~~json
{
  "console": { "hidePeriodicStats": true, "scriptColours": true },
  "allowedIPs": []
}
~~~

- **scriptColours** automatically assigns a different colour to each identified resource, including uncoloured startup, stop and error messages. Set false to disable. Choose **All scripts** or a specific script to filter the live view and copied text. Timestamps stay neutral. Error and warning markers remain visible. Lines without an identifiable source use the standard console colour. The standalone --start terminal uses colour when attached to a compatible terminal. Raw server logs remain plain text.
- **hidePeriodicStats** hides recurring player, network and loop timing summaries from the BM console by default. Set false to show them. Game log files are unchanged. Separate warnings, errors and resource messages remain visible.
- **allowedIPs** defaults to an empty list, so any client that can reach the panel can attempt login. To restrict access, use exact trusted source addresses, for example ["127.0.0.1","192.0.2.10"]. Replace the example before use. CIDR ranges and wildcards are unsupported. Include the address the server actually sees. Forwarded IP headers are ignored. With a reverse proxy, enforce client restrictions at the proxy too. Keep local file access for recovery.
- The manager limits failed and in-progress logins to 5 per source IP and 10 per username over 5 minutes, plus 40 across the panel per minute. It permits up to 3 simultaneous password checks. Throttled responses return HTTP 429 with Retry-After. Limits are held in memory and reset when the manager restarts. A throttling notice appears in Activity at most once per minute. Successful logins are recorded.
- The session cookie is HttpOnly and SameSite Strict, plus Secure on HTTPS. Sessions expire 24 hours after login. Background refresh does not extend this deadline. Access checks run server-side.
- **Security limits** include no built-in MFA, no protection against a stolen password or compromised host, and no guarantee against denial of service. Repeated attempts can temporarily delay a legitimate login. Prefer a VPN or trusted-IP firewall rule, unique accounts and least privilege. Do not share owner passwords. Keep Node, VI:MP and your OS patched. Use trusted scripts only. Log masking is best effort. Protect player data, logs, backups and private files with operating system permissions and encrypted storage where needed.

## Recovery, upgrade and troubleshooting

- **Lost password** — Stop the manager, run **node setup.mjs account**, enter the existing username, select its role and save the new password. To list existing names and roles locally without printing secrets run **node -e "console.table(require('./private/config.json').accounts.map(({name,role})=>({name,role})))"**. Restart the manager. Never delete config.json to reset a password.
- **Waiting for bridge** — Confirm VI:MP is running under the intended manager, the correct server.cfg has one ensure bm_console, and the resource loaded without errors. An already running game needs the new configuration loaded. The Lua resource retries while the manager is unavailable. The manager restores a missing bridge.json at startup for a known matching resource. If the resource had already failed to load, restart it after repair. A different pairing key is never silently overwritten.
- **Existing install or interrupted setup** — The installer refuses to overwrite an existing resource or duplicate startup directive. Verify paths and the backup before proceeding. With both processes stopped, **node setup.mjs deploy** copies the bundled resource and current pairing file over the configured target. It overwrites bundled resource edits. Verify permissions.cfg against server.cfg manually after recovery.
- **Upgrade** — Stop both processes and back up the installation, game data, vimp.db, server.cfg and private folder. Replace only the packaged manager files and resource template. Keep private/config.json, private/state.json and the installed pairing. Use deploy for a resource upgrade. Recheck permissions and test before reopening. Do not run the fresh installer over an existing server.
- **Remove** — Stop the manager and game. Remove just the bm_console lines added to server.cfg, remove the deployed resource and restore your original launcher. Retain unrelated config changes and protect backups.
- **Tests** — Run **node --test test/policy.test.mjs** to check sign-in limiting and filtering with synthetic data. Verify access with a staff and non-staff client, then test the restore path using a disposable resource on a staging server.


## Staff keybind and ACE permissions

Edit **config.lua** in the deployed bm_console resource, beside client.lua. The default is **BMConsole.Keybind = 'F11'**. Change the Keybind value to another supported key or set it to false to disable the mapping. Restart the resource and reconnect to apply changes. Existing player overrides can take priority. The **/bmconsole** command remains available. Redeploy preserves the installed config.lua. This file is client-visible. Never put server secrets in it.

Grant **bm_console.open** to allow access. Additional ACE permissions are **bm_console.announce**, **bm_console.moderate**, **bm_console.ban**, **bm_console.resources** and **bm_console.restart**. All are granted to group.admin by the default permissions.cfg. For least privilege remove unwanted grants. Preserve the resource.bm_console command grants needed for resource controls. These checks are separate from web authentication.

## Overview and monitoring

The web and in-game overviews include a **Versions** card for the VI:MP server and BM Console. It shows the installed version, update availability, last check and local file issues. The panel checks GitHub on startup, every six hours and when a web owner selects Check now. No public release means no accessible stable release was found. A failed check is not evidence that software is current.

- Select an update or file warning to open the matching section. Web owners can inspect and install updates in Settings. Other staff see a read-only Updates page without private paths or update controls.
- The service checks the configured executable, data folder, server.cfg, resources folder, console resource files and local bridge pairing. Corrections are detected on subsequent dashboard refreshes. If a file is missing, confirm the working directory before restoring a backup. A missing manager entry point or invalid private configuration must be repaired locally before the panel can start.
- Monitor shows player counts, running resources and web-only host memory, subject to permissions. Samples are recorded every 30 seconds with an active bridge. The web dashboard shows up to 120 samples. The in-game panel shows up to 30. Event history records observed player connections, departures and changes to resource states. Player durations start when the bridge first sees the player. History and the peak count reset when the panel process restarts.
- Use the live console search, script dropdown and severity filter together. Pause freezes your view while the log continues to collect. Resume returns to current lines. Copy log copies the filtered view.
- **Restart with warning** offers a 1, 5, 10, 15, 30 or 60 minute delay. Staff with restart rights can cancel the one-time countdown from the dashboard. Warnings are sent immediately and at remaining intervals of 15, 10, 5, 3, 2 and 1 minute, 30 seconds and 10 seconds. This does not change the daily schedule. A panel restart clears manual countdowns. A game process change or an unavailable bridge at the deadline cancels the pending action. Check Activity if a scheduled action was skipped.

## Staying signed in

Logins are valid for 24 hours after sign-in, even if the page is idle. A game restart leaves the panel online. If the panel service itself goes offline, the page retries automatically. Reopening the same URL with the same browser profile resumes the session while the cookie and private session record remain valid. Clearing cookies, closing private browsing or using a different origin may require another login. The desktop sidebar shows the local expiration time.

Only sign in on trusted devices. Select **Sign out** before leaving a shared PC. Tokens are random and only their digests are saved server-side in private/sessions.json. Password resets, role changes and account removal invalidate old logins when the updated accounts load. Each account retains up to 32 logins. To revoke every login, stop the panel service, remove private/sessions.json and start the service again. Never share or restore a session file with a release or backup. Upgrading from memory-only sessions requires one fresh sign-in.

## F11 staff menu

**F11** opens a compact staff menu. Use the arrow keys to move between available actions and Enter to select. Backspace returns to the mini menu from the full console or closes the mini menu. While editing a field, Backspace edits the text. Press **Tab** or select **Full console** to switch views. Press Tab again or choose Quick menu to return. Escape closes the panel. Close chat or another focused UI before opening it. If the optional VI:MP debug panel is enabled, change its debug_key or choose a different BM key.

Edit the deployed resource's **config.lua**. Defaults are Keybind = 'F11', FullConsoleKey = 'Tab', MiniFirst = true, NoclipSpeed = 10.0 and NoclipFastSpeed = 35.0. Use a browser key name such as 'F9' for FullConsoleKey, or false for button-only switching. Set MiniFirst to false to start in the full console. Restart the resource after editing. The config is downloaded by clients and must never include secrets.

| Staff action | Required in addition to bm_console.open |
| --- | --- |
| Toggle on-foot noclip | bm_console.noclip |
| Revive self | bm_console.reviveSelf |
| Revive another connected player by ID | bm_console.revivePlayer |
| Server announcement | bm_console.announce |

The default permissions grant these to group.admin. Review them before deployment. Existing 1.1 installations should add the three new ACE lines from permissions.cfg and load the updated server.cfg. The updater never inserts new privileges on upgrade. The revive actions use the **vimp-death** resource's Revive export. Ensure it is started. Check the displayed name before confirming a player ID. If a player disconnects or the ID is reused, select the new player again. Quick actions are recorded in the game console.

**Noclip** is for staff on foot. W/S follow camera aim, including pitch by default. To fly level, open F11 → Keybinds, turn off Follow camera pitch and save. This preference is local and Reset defaults enables it again. A/D strafe horizontally. Q rises and E descends independently. The character turns toward actual travel and holds its heading during vertical movement or hovering. Hold Shift for fast movement. Open the menu again to switch it off. Land close to the ground. Avoid using the trainer's own noclip simultaneously. Server permission is rechecked every four seconds. An expired grant, vehicle entry or stopping the resource ends flight and restores collision. These checks control BM features and do not provide anti-cheat protection.

### Personal controls and visibility

Open **Keybinds** from the F11 menu or the full in-game panel. Click a binding to open the in-game key grid. Click a key or use arrows and Enter. Backspace cancels the picker. Select keys for the menu, switching views, noclip, revive self, opening the revive-by-ID form and each movement direction. Choose Save to apply immediately. The three action shortcuts are unbound by default. Each staff member has their own local VI:MP KVP settings. Reset defaults removes overrides. Duplicate keys are rejected. Avoid keys already used by VI:MP or other resources. If the menu shortcut is disabled, enter bmconsole in the F8 console. The server checks permissions even when actions are triggered by shortcuts.

Server-wide defaults live in config.lua under Keybind, FullConsoleKey, Shortcuts and Movement. During noclip, NoclipSelfOpacity defaults to 30 percent for the flying player (range 0 to 100). Other clients running BM Console hide the character completely while in range. Set InvisibleNoclip to false in config.lua before loading to disable masking. The prior alpha is restored when flight ends or expires. Other scripts can still display name tags and map markers. Noclip is not an anti-detection or privacy feature.

## Settings and safe updates

Only web owners see **Settings**. These checks run on panel launch and every six hours. Choose **Check now** for a manual refresh. The regular Releases page is for third-party scripts.

### Server folders

For standalone installs, stop VI:MP before editing the folders. Enter the absolute local folder containing vimp-server.exe, the data folder containing server.cfg, and its resources subfolder. The target must already have the matching bridge and an identical server binary. This prevents pointing a privileged launcher at an arbitrary program. The panel saves a backup of its configuration in private/. It does not move or copy a server. Use local setup for a new instance. With the JDM manager, the external native launcher hardcodes its directories, so Settings shows those paths read-only.

### VI:MP executable

- In web Settings, choose **Stable** for public releases or **Beta** for the newest eligible stable or beta build. Changing the channel saves it in private/state.json and checks GitHub. Only Update now and confirmation install a newer build. Switching back to Stable never downgrades an installed beta. A fresh installation defaults to Stable unless private/config.json specifies beta or JDM specifies jdm_server_update_channel in server.cfg. Start VI:MP once for version detection. The separate JDM launch updater still follows server.cfg. This selector only affects BM Console server updates.
- **Update now** becomes available for a newer eligible [official VI:MP release](https://github.com/VI-MP/VI-MP/releases). After confirmation, the panel verifies GitHub's SHA-256 asset digest before taking a running game offline. It extracts only the expected Windows x64 vimp-server.exe. Server scripts, server.cfg, databases, resources, pairing files and keys are excluded. The panel records installed.json and backs up the executable under server-updates/. A running server is started again after a successful replacement. An offline server stays offline.
- This requires Windows PowerShell and permission to write to the server directory. An unexpected executable hash, missing digest, file lock, download error or incompatible archive blocks installation. Check server-updates/ before retrying. A verified executable can still introduce incompatible changes. Read release notes and back up game data separately. If startup fails, stop all launchers, restore the saved executable and its matching .bak.json metadata as installed.json when available. Keep launch-time updating disabled during recovery. Avoid simultaneous updates from other panels.

### BM Console itself

The trusted source is [BIGxMIGS/bm_console](https://github.com/BIGxMIGS/bm_console). The panel shows a waiting message until the repository and a public stable release exist. The checks do not publish your files. Only the owner can approve a new release. Stop VI:MP, select **Update console**, review the release commit and confirm. Restart the panel after installation and then start the game. A running manager keeps its old code in memory until restarted.

Only recognized package files are fetched from the selected commit. The updater checks the Git blob IDs, release version, installation paths and pairing. It leaves private/, deployed config.lua, bridge.json, server.cfg and unrelated resources alone. The packaged config template may change. Merge any new settings manually. Local edits to bundled source files can be replaced. Backups are under private/self-backups/<id>/manager and resource. With both processes stopped, copy those contents back over the corresponding directories to restore the previous code. Failed writes trigger a restore attempt. File checks do not independently authenticate the publisher. Protect the publishing GitHub account with MFA, review releases and use trusted networks.

**Publishing a release** — Upload the contents of the clean ZIP at the repository root or under a single bm_console/ directory. The updater uses the Git tree at the published tag. Uploading a ZIP asset alone is insufficient. Keep all packaged files including tests and update-server.ps1. Set the same version in maintenance.mjs and resource/bm_console/fxmanifest.lua, then publish a stable GitHub release with a matching tag such as v0.1.1. Only versions newer than the installed copy are offered. Releases that change the required file layout may require manual upgrade. Never upload an installed directory containing secrets.

## Accounts and access

Stop the companion before account maintenance. Run **node setup.mjs account** to add a user or reset an existing password, and **node setup.mjs remove** to revoke one. Keep one owner. Start the companion again. Sessions expire 24 hours after login.

- Viewer sees status, players and next restart.
- Moderator adds warnings, kicks, messages and announcements.
- Operator adds power, schedules, resource management, bans, activity and logs.
- Owner adds player license visibility, the console command field and GitHub release installation.

The in-game UI checks bm_console.open on every request. Separate ACE grants control announce, moderate, ban, resources and restart. Remove individual grants from permissions.cfg or the active server.cfg as appropriate. VI:MP license bans use resource KVP in vimp.db and are separate from other ban systems. A duration of zero is permanent.

## Console and schedules

The console supports status, players, resources, refresh and start/stop/restart/ensure followed by a resource name. It does not expose a shell. Verify the reported resource state after each request. Runtime changes do not rewrite server.cfg. The last 800 filtered console lines are kept in memory. Logs can contain sensitive player or script information despite filtering.

Daily schedules use UTC. Restart notices are sent 15, 10, 5, 3, 2 and 1 minute before the restart. Missed times are skipped. Manual restarts and managed updates are immediate. Announce maintenance first. The panel retains 500 activity records and shows the latest 120.

## Player licenses

Open **Players** as the web owner or in the full F11 panel. **Copy license** copies the exact VI:MP value, such as `license:…`, for scripts that check a player license. **Copy ACE ID** copies `identifier.license:…` for an ACE principal. Neither button grants a permission. Verify the player and the target script before granting access. If the game browser blocks clipboard access, select the displayed value and press Ctrl+C.

Only the web owner and in-game staff with both **bm_console.open** and **bm_console.licenses** can view licenses. New installs grant both to group.admin by default. Upgrading preserves server.cfg. To enable this feature for an existing trusted staff group, add the following line in server.cfg and apply it at your next server startup.

~~~text
add_ace group.admin bm_console.licenses allow
~~~

Only connected players are listed. If a license is unavailable, do not substitute the temporary server ID. Treat licenses as private and avoid exposing them in screenshots or streams.

## Server.cfg editor

Sign in as an owner on the web panel and open **Server.cfg**. The left card reads the paired server data directory. Use the line search, edit values directly, add a line, copy, comment out with #, enable with On, or remove with ×. Reload discards the draft. Unsaved changes stay in this tab until refresh or logout. Recognized sensitive lines and the panel startup line must be edited on the host. Keep secrets out of comments and custom convars. Redaction cannot recognize every custom secret.

The right card uses packaging/server.cfg.example from the GitHub release tag matching the detected VI:MP version. It caches examples for six hours. Refresh fetches the catalog again. When GitHub is unavailable the local server.cfg.example is marked unverified. Examples are suggestions, not a complete list of internal engine settings. Search for a setting or topic such as ped amounts. Active, Commented and Missing describe the draft only. Find jumps to the first active match or the first commented match. Unverified local settings such as vimp_npc_max may have no effect. Check command-line overrides, resource dependencies and any included files separately. Never grant permissions from an example without reviewing it.

Choose **Review changes** before **Save server.cfg**. The panel rejects stale drafts and creates a private backup under private/cfg-backups before replacing the file. A save records the backup name in Activity. To restore, copy the chosen backup over the paired server.cfg on the host. Backups can contain passwords. Restrict access and retain only what you need. Saving never restarts VI:MP. Apply changes on a planned restart. With vimp_autoreload enabled, editing resource files may reload a resource separately.

Activity entries occupy one row by default. Click or focus a row to expand truncated text.

## GitHub updates

In the owner web panel, open **Resources → +Updater** beside the installed resource. The name comes from the selected row. The panel checks local manifest metadata and vimp-resource.json for a version and GitHub URL. Verify the publisher or paste a trusted public repository URL. It tries a matching installed tag and common repository folders. Use Advanced options to specify a different tag or subfolder. Enter additional protected files or folders as comma-separated paths relative to the resource. Edit them later under +Updater → Save protection. Stable releases are checked every six hours or with Check updates.

Public resource links use the GitHub latest release page. If the GitHub API quota runs out, Preview can read a standard GitHub tag archive in memory and verify changed files against its pinned commit. Complex archives may require waiting for the API quota to reset. Panel and server version checks still require the API. Select **Update** or **+Updater → Review files** to inspect changes. Diff shows changed text with local lines marked − and incoming lines marked +. Large or binary files show sizes. Common text file comparisons ignore CRLF versus LF. Checked files follow GitHub, including selected removals. Unchecked files stay as they are. Keep all clears the choices. Use GitHub for all selects every unlocked change, including local edits and removals. Protected files stay locked. Local edits start unchecked. Review the commit before installing. Selections expire after 30 minutes. For skipped changes or unknown installed versions, use +Updater → Review files. Config, settings, secret, locale, database, storage and common configuration paths are preserved. Protect any custom filenames explicitly. Without a known baseline, existing differing files start unchecked. Only unchanged obsolete upstream files from a known baseline are removed. Select a local edit only when you want to replace it. New files can be added. Config schema changes, builds and database migrations require manual review.

Use Stop, install & start for an online server or Install release while offline. A failed installation after stopping leaves the server offline for review. Staged files are checked against GitHub blob hashes. Review the publisher and source separately. Private repositories, symlinks, release-only binaries, build pipelines and Git LFS content are unsupported. Limits are 1,500 files, 10 MB per file and 80 MB overall. The panel and jdm_admin are excluded.

Rollback requires an offline game. It backs up the current folder, restores the previous release and retains current configuration and protected paths. Backups are retained in the server-data .vimp-backups directory. Keep separate backups of databases, KVP and live config. If power is lost between folder renames, restore the matching backup manually before starting. Monitor disk usage.

## Verification

The bridge was tested on an isolated VI:MP 0.3.8 game server. Before production maintenance, test the NUI with an authorized client, confirm denied access for other players, and verify announcements and a disposable resource. Validate updates against a trusted staging repository before changing production scripts. Never run a second server pointed at the same active database.



