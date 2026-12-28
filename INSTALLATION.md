# Installing VxAdmin

## Which file should I download?

Download **one installer** for the computer running your server.

| Server computer | Download | Start with |
| --- | --- | --- |
| Windows PC or Windows Server | [Windows Installer v0.1.0](https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.3/VxAdmin-Windows-Installer-v0.1.0.zip) | `Start VxAdmin.exe` |
| Debian 12 x64 (Linux preview) | [Debian Installer v0.1.0](https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.3/VxAdmin-Debian-Installer-v0.1.0.zip) | `Start VxAdmin.sh` |

Both installers download and verify **VxAdmin v0.4.3** from GitHub on first launch and reuse the installed files afterwards. The installer has its own version. Skip the shared `VxAdmin-v0.4.3.zip` and GitHub's source archives.

## Upgrading from v0.4.2 on Windows

The old updater looks for an EXE. **Replace the launcher manually once.**

1. Stop every game, close VxAdmin and back up your entire VxAdmin folder and any externally linked games.
2. Download the **Windows Installer** above and extract it to a temporary folder.
3. Open the extracted `VxAdmin` folder. Copy `Start VxAdmin.exe`, `READ ME.txt` and `LICENSE.md` into your **existing** VxAdmin folder, replacing those files. Keep `servers` and `VxAdmin Files` exactly where they are.
4. Open the new EXE from that same folder using the same Windows account. It downloads the shared package and updates the paired resources. If setup asks you to create a new server, close it and check that the EXE sits beside your original `VxAdmin Files` folder.
5. Check that the panel shows **v0.4.3** and your servers are listed, then start your games. The **Upgrade VxAdmin** wizard is for older BAT installations only.

## New Windows installation

1. Extract the installer to a private, writable folder such as `Documents\VxAdmin` or `C:\VxAdmin`.
2. Open **Start VxAdmin.exe**, pick your language and choose a setup below.
3. Copy the owner password from the launcher and sign in on the host PC. Keep the app open while the server runs. Use the same shortcut next time.

## New Debian installation

1. Extract the installer into your home folder so the launcher is at `~/VxAdmin/Start VxAdmin.sh`.
2. Open a terminal as a regular user and run

```sh
cd ~/VxAdmin
sh "Start VxAdmin.sh"
```

3. Approve missing packages and follow the prompts. Public games use an available TCP/UDP port. Check any separate router or VPS firewall.
4. Open the local address printed in the terminal. Copy the login from the indicated `first-login.txt` before signing in. Keep the terminal open. Type `/exit` to stop.

On a Debian VPS, use SSH forwarding to reach the private owner panel. The [installation guide](https://github.com/BIGxMIGS/VxAdmin/blob/main/INSTALLATION.md#debian-vps-access) shows how. Staff can use F11 in game.

## Setup choices

| Choice | When to use it |
| --- | --- |
| Single server | Start with one game and open its panel directly. Add Server Manager later in Settings. |
| Multiple servers | Manage several games with individual channels, ports and staff roles. |
| Existing server | Connect a stopped VI:MP installation where it already lives. |
| Upgrade VxAdmin (Windows only) | Move a supported BAT installation to the desktop launcher. Follow the backup steps below first. |

## Moving from the BAT launcher

For stock Windows v0.3.10 through v0.3.15, stop all games and close the BAT. Back up the entire installation and any externally linked games. **Extract into a new folder** and choose **Upgrade VxAdmin**. Select the old launcher and review paths before confirming. The upgrade archives the BAT. Keep the original backup. For modified builds, test a copy with isolated game paths before switching.

The owner panel and Server Manager now stay on the host. Old public owner links no longer work. Staff web access starts off. Enable it separately for each game that needs it. In-game F11 permissions still apply.

## Updating

Stop all managed games. Check for updates in Start VxAdmin, Server Manager or the local owner panel. One VxAdmin update covers the shared panel, manager interface and enabled game resources. Keep your installer unless the release notes call for a new one. VI:MP Stable and Beta are selected per game. Keep your backups.

## Debian VPS access

Run this on your own computer, replacing USER and HOST with your SSH account and server address. If the launcher prints another port, replace both instances of 40125.

```sh
ssh -N -L 40125:127.0.0.1:40125 USER@HOST
```

Keep SSH connected and open http://127.0.0.1:40125/ in your browser. Forward additional panel ports separately. Leave bridge ports private.

## Windows launcher guide

﻿VxAdmin  /  Windows x64  /  .NET Framework 4.8<br>
Unsigned build. Back up first. Use a spare copy and a standard Windows account.<br>
<br>
ENGLISH<br>
1. Extract the VxAdmin folder to Documents or C:\. Open Start VxAdmin.exe and pick a language.<br>
2. Single server opens VxAdmin directly. Choose Stable or Beta. Use Multiple servers for Server Manager.<br>
   Existing server connects a stopped VI:MP installation. Upgrade VxAdmin imports the old BAT setup.<br>
3. Choose who can join VI:MP. This PC only uses 127.0.0.1 with listing off. Public uses the<br>
   current network IPv4, requests listing and asks Windows to allow the game port (TCP and UDP).<br>
   Behind a router, forward that port to the displayed address and give players your public IP.<br>
   Check your provider firewall too. If the address changes, review both endpoints in server.cfg.<br>
   Staff access is separate. Keep it local unless staff need a website. F11 still works in game.<br>
4. Copy the password from the launcher. Open the local panel and sign in as owner.<br>
5. Keep the app running. Next time use the Start VxAdmin shortcut, then Start server if stopped.<br>
   Settings > Server setup lets you enable Server Manager, grant staff web access or check folders.<br>
   New games go in servers beside Start VxAdmin.exe. Settings and backups go in VxAdmin Files.<br>
   Use a private, writable local folder. Keep both folders and the launcher together.<br>
   Existing games connected from another location stay there.<br>
   Each game has its own VI:MP release channel. One VxAdmin update covers all paired panels.<br>
<br>
ESPAÑOL<br>
Extrae VxAdmin en Documentos o C:\. Abre Start VxAdmin.exe y elige tu idioma.<br>
Elige un servidor (estable o beta), varios, uno existente o la actualización del BAT.<br>
Usa el acceso local y F11. Copia la contraseña e inicia sesión como owner. Mantén la app abierta.<br>
Usa el acceso directo cada vez. En Ajustes puedes añadir el gestor y el acceso web del equipo.<br>
<br>
DEUTSCH<br>
VxAdmin nach Dokumente oder C:\ entpacken. Start VxAdmin.exe öffnen und Sprache wählen.<br>
Einen Server (stabil oder Beta), mehrere, einen vorhandenen oder ein BAT-Upgrade wählen.<br>
Lokal bleiben, F11 nutzen. Passwort kopieren und als owner anmelden. App geöffnet lassen.<br>
Beim nächsten Start die Verknüpfung nutzen. Servermanager und Teamzugriff unter Einstellungen aktivieren.<br>
<br>
РУССКИЙ<br>
Распакуйте VxAdmin в Документы или C:\. Откройте Start VxAdmin.exe и выберите язык.<br>
Выберите один сервер (стабильный или бета), несколько, существующий или переход с BAT.<br>
Оставьте локальный доступ и F11. Скопируйте пароль и войдите как owner. Не закрывайте приложение.<br>
Запускайте через ярлык. Менеджер и веб-доступ персонала включаются в настройках.<br>
<br>
FRANÇAIS<br>
Extrayez VxAdmin dans Documents ou C:\. Lancez Start VxAdmin.exe et choisissez la langue.<br>
Choisissez un serveur (stable ou bêta), plusieurs, un serveur existant ou la migration BAT.<br>
Gardez l’accès local et F11. Copiez le mot de passe et connectez-vous avec owner. Laissez l’application ouverte.<br>
Utilisez ensuite le raccourci. Activez le gestionnaire ou le site de l’équipe dans les paramètres.<br>
<br>
PORTUGUÊS<br>
Extraia VxAdmin em Documentos ou C:\. Abra Start VxAdmin.exe e escolha o idioma.<br>
Escolha um servidor (estável ou beta), vários, um existente ou migre do BAT.<br>
Mantenha o acesso local e F11. Copie a palavra-passe e entre como owner. Mantenha a aplicação aberta.<br>
Use o atalho para iniciar. Nas definições, ative o gestor ou o acesso web da equipa.<br>
<br>
ITALIANO<br>
Estrai VxAdmin in Documenti o C:\. Avvia Start VxAdmin.exe e scegli la lingua.<br>
Scegli un server (stabile o beta), più server, uno esistente o la migrazione dal BAT.<br>
Usa accesso locale e F11. Copia la password, entra come owner e lascia aperta l’app.<br>
Usa il collegamento per riaprire. Abilita gestore e accesso web staff nelle impostazioni.<br>
<br>
POLSKI<br>
Wypakuj VxAdmin do Dokumentów lub C:\. Otwórz Start VxAdmin.exe i wybierz język.<br>
Wybierz jeden serwer (stabilny lub beta), kilka, istniejący serwer lub migrację z BAT.<br>
Zachowaj dostęp lokalny i F11. Skopiuj hasło i zaloguj się jako owner. Nie zamykaj aplikacji.<br>
Korzystaj ze skrótu. Menedżer i dostęp WWW zespołu włączysz w ustawieniach.<br>
<br>
NEDERLANDS<br>
Pak VxAdmin uit in Documenten of C:\. Open Start VxAdmin.exe en kies je taal.<br>
Kies één server (stabiel of bèta), meerdere servers, een bestaande server of de BAT-upgrade.<br>
Houd toegang lokaal en gebruik F11. Kopieer het wachtwoord en meld je aan als owner. Laat de app open.<br>
Gebruik daarna de snelkoppeling. Activeer serverbeheer en teamtoegang via Instellingen.<br>
<br>
STAFF ACCESS<br>
Server Manager and full VxAdmin stay at http://127.0.0.1:40125 on the host.<br>
Never forward or tunnel this port. Keep your Windows account and owner password private.<br>
Use Staff in each server panel to assign permissions. Staff can use F11 without a website.<br>
In Server Manager choose Staff web > Set up on a server. Choose HTTPS or Cloudflare<br>
in the launcher. Reopen the EXE after changing modes. Then click Staff web > Enable<br>
on each game to share. Staff web starts off per game, including on older preview profiles.<br>
Disable it on any game to revoke its staff web sessions. F11 remains available.<br>
The public address is shared. Changing it signs staff out. Re-enable each server as needed.<br>
The Owner role only works locally on the web. Give remote staff a non-owner role.<br>
Share the server-specific staff URL with the intended user. Never share your owner password.<br>
Give each person their own staff login and that game's Staff URL from Server Manager.<br>
<br>
Direct HTTPS uses https://YOUR-IP:40124/server/SERVER-ID/ and needs no domain.<br>
Allow TCP 40124 at your provider or router. Let's Encrypt also needs incoming TCP 80.<br>
Approve the Windows Firewall prompts and wait for validation. For self-signed HTTPS<br>
verify the certificate fingerprint with the owner before signing in.<br>
<br>
Cloudflare Access needs a domain, usually paid yearly. Require MFA and restrict emails.<br>
Enable Protect with Access so cloudflared validates tokens. Keep the original Host header.<br>
Route the staff hostname only to http://127.0.0.1:40124. This does not hide the game IP.<br>
<br>
UPDATING<br>
Earlier AppData preview? Stop games and close the old EXE. Extract to an empty VxAdmin<br>
folder under Documents or C:\ and run this EXE as the same Windows user. Choose Yes to<br>
copy the old setup. The original stays in AppData as a backup. Use only the new launcher.<br>
Check program-specific Windows Firewall rules after a move. Choose No for a fresh install.<br>
Start VxAdmin checks GitHub at launch. Use Check for updates in the launcher, Server Manager<br>
or the local owner panel under Settings. Update now appears for a newer desktop release.<br>
Stop all managed games first. Confirm once. The launcher checks the GitHub SHA-256, backs up<br>
the EXE, replaces it and reopens. Use the same shortcut. If startup fails it tries to restore<br>
the previous build. Backups are under VxAdmin Files\private\launcher-updates beside the EXE.<br>
VI:MP game updates are separate. Review these in the individual server panel.<br>
<br>
Moving from the BAT? Use a new, empty folder. Stop all games and close the BAT.<br>
Back up the whole folder. Select Upgrade VxAdmin and locate Start VxAdmin.bat.<br>
Check external paths carefully. Copied settings can still point at live games.<br>
Stock Windows builds v0.3.10 to v0.3.15 with paired resources are supported.<br>
Review setup compares the old settings with the new ones before upgrading.<br>
The old IP login stops working. The upgrade archives the old launcher and starts with remote access off.<br>
In Server Manager open Firewall and ports. Review old rules and compare port numbers with<br>
your servers. Idle rules may belong to stopped games. Port matches alone cannot confirm<br>
ownership or external reachability. No rules are deleted from this screen.<br>
Use the shortcut or the EXE in the new folder. Review your staff and update settings before starting games.<br>
