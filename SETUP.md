# VxConsole 0.2.15 · Windows

[English](#english) · [Español](#español) · [Deutsch](#deutsch) · [Русский](#русский) · [Français](#français) · [Português](#português) · [Italiano](#italiano) · [Polski](#polski) · [Nederlands](#nederlands)

## English

1. Stop VI:MP and back up the server. Extract **VxConsole.zip** beside `vimp-server.exe`. Keep **Start VxConsole.bat** and **VxConsole Files** together.
2. Double-click **Start VxConsole.bat**. Choose **1** for English. Press **Enter** at the web panel prompt for local access or choose **2** for staff HTTPS. The BAT starts the game and opens the panel in your browser. Keep it open.
   Existing game addresses are preserved. If asked, choose 1 for local play, 2 for public listing or 3 to reuse the detected address. Keep the game port or enter your own. The web access question is separate.
3. Open `VxConsole Files\private\first-login.txt`. Save the login before signing in. The file disappears after the first owner login. Type `/panel` in the server window. Check **Resources → VxConsole**.
4. Fresh installs include four staff roles. Each level includes the permissions below it.

- **Owner** has all permissions, including staff management and server settings.
- **Head Admin** adds offline bans, whitelist rules, custom messages, resources, restarts, schedules and console commands.
- **Admin** adds manual whitelist grants and blocks, staff logs, console and resource viewing, profile identifiers, live bans and player and vehicle tools.
- **Moderator** can review join attempts, manage reports, use staff chat, monitor players, message, warn, kick, announce and teleport to players or coordinates.

Existing groups keep their saved access. On upgrade, groups with whitelist management retain manual access. In **Staff → Edit group**, enable **View join attempts** and **Search and ban offline players** where needed. Offline bans require **Ban and unban** too.

**Staff → Assign player**, choose a connected player and a role. F11 opens the menu and Tab opens the full panel. Save the new login and password shown once. For an existing login, use **Web logins → Edit** to link the player.

For remote access, enter the server IP or domain without a port. Confirm with **Y**. Anyone who reaches TCP 40120 can see the login page. Check your provider firewall. Keep 40121 private. Use the printed HTTPS link. Verify a generated certificate before trusting it.

**Recovery** — In PowerShell beside the BAT, use the commands below. The encrypted desktop backup needs the same Windows account. To reset, stop the game and close the panel, enter the exact owner name, then `owner`. Existing installations keep their settings and skip the language prompt. Use the language command with the manager closed.

Language · View login · Reset login · Network settings

```powershell
& '.\Start VxConsole.bat' language
& '.\Start VxConsole.bat' login
& '.\Start VxConsole.bat' account
& '.\Start VxConsole.bat' setup
```

Stop the game and close the panel before changing the network. Public mode needs the game port open on TCP and UDP. Check the masterlist on Overview after restarting.

`& '.\Start VxConsole.bat' network`

**HTTPS** — Option 1 is local only. Option 2 allows all addresses. Option 3 limits access to the IPv4 addresses you enter. On a VPS, use the public address. HTTPS replaces local HTTP. On each Windows device, open PowerShell in the certificate folder and run the check below. Compare the result with the server window through a separate trusted channel. Only if they match, double-click the certificate and install it for the current user under Trusted Root Certification Authorities. Never bypass browser warnings. Share only the public certificate.

```powershell
Get-FileHash '.\Staff HTTPS.cer' -Algorithm SHA256
```

**Updates** — Back up, stop the game and use **Settings → Check now → Update console**. Coming from v0.2.6 or earlier, reopen the BAT once after installation. From v0.2.7 onward, use **Overview → Start server** after an update. Keep your existing folders. Owners should sign in again to create an encrypted backup. Anyone using your Windows account can view it. Never share credentials or private files.

## Español

1. Detén VI:MP y haz una copia de seguridad. Extrae **VxConsole.zip** junto a `vimp-server.exe`. Mantén juntos **Start VxConsole.bat** y **VxConsole Files**.
2. Abre **Start VxConsole.bat** y elige **2** para español. En la pregunta sobre el panel web pulsa **Intro** para acceso local o **2** para HTTPS. El BAT inicia el panel y el juego. Deja la ventana abierta.
   Se conservan las direcciones del juego. Si se solicita, elige 1 para jugar en local, 2 para publicar o 3 para usar la dirección detectada. Conserva el puerto o indica otro. El acceso web se configura aparte.
3. Guarda los datos de `VxConsole Files\private\first-login.txt` antes de entrar. El archivo se elimina al iniciar sesión el propietario. Escribe `/panel` en la ventana del servidor y comprueba **Recursos → VxConsole**.
4. En **Personal**, asigna un rol al jugador conectado. F11 abre el menú y Tab abre el panel completo. Guarda la contraseña que aparece una sola vez. Para vincular una cuenta existente, edita su acceso web.

Para el acceso remoto, introduce la IP o el dominio del servidor sin puerto. Confirma con **Y**. Cualquiera que alcance TCP 40120 puede ver el inicio de sesión. Comprueba el firewall del proveedor y mantén 40121 privado. Usa el enlace HTTPS mostrado. Verifica el certificado generado antes de confiar en él.

**Recuperación** — Abre PowerShell en la carpeta del BAT. La copia cifrada del escritorio requiere la misma cuenta de Windows. Para restablecer la contraseña, detén el juego, cierra el panel y escribe el nombre exacto del propietario y después `owner`. Las instalaciones existentes conservan los ajustes. Cambia el idioma del servidor con el panel cerrado.

Idioma · Ver acceso · Restablecer acceso · Red

```powershell
& '.\Start VxConsole.bat' language
& '.\Start VxConsole.bat' login
& '.\Start VxConsole.bat' account
& '.\Start VxConsole.bat' setup
```

Detén el juego y cierra el panel antes de cambiar la red. Abre el puerto del juego en TCP y UDP para el modo público. Revisa la lista en Resumen al reiniciar.

`& '.\Start VxConsole.bat' network`

**HTTPS** — La opción 1 es local. La 2 permite todas las direcciones. La 3 limita el acceso a las IPv4 indicadas. En un VPS usa la dirección pública. HTTPS sustituye a HTTP local. En cada equipo Windows, abre PowerShell en la carpeta del certificado y ejecuta la comprobación de abajo. Compara la huella con la ventana del servidor por otro canal seguro. Solo si coincide, abre el certificado e instálalo para el usuario actual en Entidades de certificación raíz de confianza. Nunca ignores las advertencias. Comparte únicamente el certificado público.

```powershell
Get-FileHash '.\Staff HTTPS.cer' -Algorithm SHA256
```

**Actualizaciones** — Haz una copia de seguridad, detén el juego y usa **Ajustes → Comprobar ahora → Actualizar consola**. Cierra el panel, copia solo el nuevo BAT del ZIP junto al anterior y reinicia. Conserva las carpetas originales. Vuelve a entrar como propietario para crear la copia cifrada. Quien use tu cuenta de Windows puede leerla. No compartas contraseñas ni archivos privados.

## Deutsch

1. Beende VI:MP und sichere den Serverordner. Entpacke **VxConsole.zip** neben `vimp-server.exe`. **Start VxConsole.bat** und **VxConsole Files** müssen zusammenbleiben.
2. Starte **Start VxConsole.bat** und wähle **3** für Deutsch. Drücke bei der Frage zum Webpanel **Eingabe** für lokalen Zugriff oder **2** für HTTPS. Die BAT startet Panel und Spiel. Lass das Fenster offen.
   Bestehende Spieladressen bleiben erhalten. Falls gefragt, wähle 1 für lokal, 2 für öffentlich oder 3 für die erkannte Adresse. Spielport behalten oder ändern. Der Webzugriff wird separat eingerichtet.
3. Sichere die Zugangsdaten aus `VxConsole Files\private\first-login.txt` vor der Anmeldung. Nach der ersten Anmeldung des Inhabers wird die Datei gelöscht. Gib im Serverfenster `/panel` ein und prüfe **Ressourcen → VxConsole**.
4. Weise unter **Team** einem verbundenen Spieler eine Rolle zu. F11 öffnet das Menü und Tab das ganze Panel. Speichere das einmal angezeigte Passwort. Bearbeite einen bestehenden Webzugang, um ihn mit dem Spieler zu verknüpfen.

Für Fernzugriff gib die Server-IP oder Domain ohne Port ein und bestätige mit **Y**. Wer TCP 40120 erreicht, sieht die Anmeldung. Prüfe die Firewall des Anbieters. Port 40121 bleibt privat. Verwende den angezeigten HTTPS-Link und prüfe ein erzeugtes Zertifikat, bevor du ihm vertraust.

**Wiederherstellung** — Öffne PowerShell im BAT-Ordner. Die verschlüsselte Desktopsicherung benötigt dasselbe Windows-Konto. Zum Zurücksetzen beende Spiel und Panel und gib den genauen Inhabernamen und dann `owner` ein. Bestehende Installationen behalten ihre Einstellungen. Ändere die Serversprache bei geschlossenem Panel.

Sprache · Zugang anzeigen · Zugang zurücksetzen · Netzwerk

```powershell
& '.\Start VxConsole.bat' language
& '.\Start VxConsole.bat' login
& '.\Start VxConsole.bat' account
& '.\Start VxConsole.bat' setup
```

Vor der Änderung Spiel und Panel schließen. Für öffentlichen Zugriff den Spielport für TCP und UDP freigeben. Nach dem Neustart die Serverliste in der Übersicht prüfen.

`& '.\Start VxConsole.bat' network`

**HTTPS** — Option 1 ist lokal. Option 2 erlaubt alle Adressen, Option 3 nur die angegebenen IPv4-Adressen. Nutze auf einem VPS die öffentliche Adresse. HTTPS ersetzt lokales HTTP. Öffne auf jedem Windows-Gerät PowerShell im Zertifikatsordner und führe die folgende Prüfung aus. Vergleiche den Fingerabdruck über einen zweiten sicheren Kanal mit dem Serverfenster. Nur bei Übereinstimmung das Zertifikat öffnen und für den aktuellen Benutzer unter Vertrauenswürdige Stammzertifizierungsstellen installieren. Keine Browserwarnungen umgehen. Nur das öffentliche Zertifikat weitergeben.

```powershell
Get-FileHash '.\Staff HTTPS.cer' -Algorithm SHA256
```

**Updates** — Sicherung erstellen, Spiel beenden und **Einstellungen → Jetzt prüfen → Konsole aktualisieren** wählen. Panel schließen, nur die neue BAT aus dem ZIP neben den bisherigen Starter kopieren und neu starten. Bestehende Ordner behalten. Als Inhaber erneut anmelden, um die verschlüsselte Sicherung zu erstellen. Wer dein Windows-Konto verwendet, kann sie lesen. Passwörter und private Dateien geheim halten.

## Русский

1. Остановите VI:MP и создайте резервную копию сервера. Распакуйте **VxConsole.zip** рядом с `vimp-server.exe`. Оставьте **Start VxConsole.bat** и **VxConsole Files** в одной папке.
2. Запустите **Start VxConsole.bat** и выберите **4** для русского языка. В вопросе о веб-панели нажмите **Enter** для локального доступа или **2** для HTTPS. BAT запускает панель и игру. Не закрывайте окно.
   Имеющиеся адреса игры сохраняются. При запросе выберите 1 для локальной игры, 2 для публикации или 3 для найденного адреса. Оставьте порт или введите свой. Веб-доступ настраивается отдельно.
3. Сохраните данные из `VxConsole Files\private\first-login.txt` до входа. Файл удаляется после первого входа владельца. Введите `/panel` в окне сервера и проверьте **Ресурсы → VxConsole**.
4. В разделе **Персонал** назначьте роль подключённому игроку. F11 открывает меню, а Tab — полную панель. Сохраните пароль, он появится только один раз. Для привязки существующей учётной записи измените её веб-доступ.

Для удалённого доступа введите IP или домен сервера без порта и подтвердите клавишей **Y**. Страница входа доступна всем, кто может подключиться к TCP 40120. Проверьте брандмауэр провайдера. Не открывайте 40121. Используйте указанный адрес HTTPS. Проверьте созданный сертификат перед добавлением в доверенные.

**Восстановление** — Откройте PowerShell в папке BAT. Для зашифрованной копии на рабочем столе нужна та же учётная запись Windows. Для сброса остановите игру, закройте панель, введите точное имя владельца и затем `owner`. При обновлении настройки сохраняются. Меняйте язык сервера при закрытой панели.

Язык · Показать пароль · Сбросить пароль · Сеть

```powershell
& '.\Start VxConsole.bat' language
& '.\Start VxConsole.bat' login
& '.\Start VxConsole.bat' account
& '.\Start VxConsole.bat' setup
```

Перед изменением сети остановите игру и закройте панель. Для публикации откройте порт игры по TCP и UDP. После перезапуска проверьте список серверов в разделе «Обзор».

`& '.\Start VxConsole.bat' network`

**HTTPS** — Вариант 1 только для локального доступа. Вариант 2 разрешает все адреса, вариант 3 только указанные IPv4. Для VPS используйте публичный адрес. HTTPS заменяет локальный HTTP. На каждом устройстве Windows откройте PowerShell в папке сертификата и выполните проверку ниже. Сверьте отпечаток с окном сервера через другой надёжный канал. Только при совпадении откройте сертификат и установите его для текущего пользователя в «Доверенные корневые центры сертификации». Не игнорируйте предупреждения браузера. Передавайте только открытый сертификат.

```powershell
Get-FileHash '.\Staff HTTPS.cer' -Algorithm SHA256
```

**Обновления** — Сделайте резервную копию, остановите игру и выберите **Настройки → Проверить сейчас → Обновить консоль**. Закройте панель, скопируйте только новый BAT из архива рядом со старым и перезапустите. Сохраните прежние папки. Войдите снова как владелец для создания зашифрованной копии. Все, у кого есть доступ к вашей учётной записи Windows, могут её прочитать. Не передавайте пароли и закрытые файлы.

## Français

1. Arrêtez VI:MP et sauvegardez le serveur. Extrayez **VxConsole.zip** à côté de `vimp-server.exe`. Gardez **Start VxConsole.bat** et **VxConsole Files** ensemble.
2. Lancez **Start VxConsole.bat** et choisissez **5** pour le français. À la question sur le panneau web, appuyez sur **Entrée** pour un accès local ou sur **2** pour HTTPS. Le BAT lance le panneau et le jeu. Gardez la fenêtre ouverte.
   Les adresses de jeu existantes sont conservées. Si demandé, choisissez 1 pour jouer localement, 2 pour publier ou 3 pour reprendre l’adresse détectée. Gardez le port ou saisissez le vôtre. L’accès web se règle séparément.
3. Conservez les identifiants de `VxConsole Files\private\first-login.txt` avant de vous connecter. Le fichier disparaît à la première connexion du propriétaire. Tapez `/panel` dans la fenêtre du serveur et vérifiez **Ressources → VxConsole**.
4. Dans **Équipe**, attribuez un rôle au joueur connecté. F11 ouvre le menu et Tab le panneau complet. Enregistrez le mot de passe affiché une seule fois. Pour lier un compte existant, modifiez son accès web.

Pour l’accès distant, saisissez l’IP ou le domaine du serveur sans port et confirmez avec **Y**. Toute personne pouvant atteindre TCP 40120 voit la page de connexion. Vérifiez le pare-feu de l’hébergeur. Gardez 40121 privé. Utilisez le lien HTTPS affiché. Vérifiez le certificat généré avant de lui faire confiance.

**Récupération** — Ouvrez PowerShell dans le dossier du BAT. La sauvegarde chiffrée du bureau exige le même compte Windows. Pour réinitialiser le mot de passe, arrêtez le jeu, fermez le panneau et saisissez le nom exact du propriétaire puis `owner`. Les mises à jour conservent les paramètres. Changez la langue du serveur lorsque le panneau est fermé.

Langue · Afficher les identifiants · Réinitialiser le compte · Réseau

```powershell
& '.\Start VxConsole.bat' language
& '.\Start VxConsole.bat' login
& '.\Start VxConsole.bat' account
& '.\Start VxConsole.bat' setup
```

Arrêtez le jeu et fermez le panneau avant de modifier le réseau. En mode public, ouvrez le port du jeu en TCP et UDP. Après redémarrage, vérifiez la liste dans Vue d’ensemble.

`& '.\Start VxConsole.bat' network`

**HTTPS** — L’option 1 est locale. La 2 accepte toutes les adresses et la 3 limite l’accès aux IPv4 indiquées. Sur un VPS, utilisez l’adresse publique. HTTPS remplace HTTP local. Sur chaque appareil Windows, ouvrez PowerShell dans le dossier du certificat et lancez la vérification ci-dessous. Comparez l’empreinte avec celle du serveur par un autre canal sûr. Uniquement si elles correspondent, ouvrez le certificat et installez-le pour l’utilisateur actuel dans Autorités de certification racines de confiance. Ne contournez jamais un avertissement. Partagez seulement le certificat public.

```powershell
Get-FileHash '.\Staff HTTPS.cer' -Algorithm SHA256
```

**Mises à jour** — Sauvegardez le serveur, arrêtez le jeu puis choisissez **Paramètres → Vérifier maintenant → Mettre à jour la console**. Fermez le panneau, copiez seulement le nouveau BAT du ZIP à côté de l’ancien et relancez-le. Conservez les dossiers existants. Reconnectez-vous comme propriétaire pour créer la sauvegarde chiffrée. Toute personne utilisant votre compte Windows peut la lire. Ne partagez pas vos mots de passe ni vos fichiers privés.

<details>
<summary>English reference · installation, legacy upgrades, web roles and ACE</summary>

## Português

1. Pare o VI:MP e faça um backup. Extraia **VxConsole.zip** junto de `vimp-server.exe`.
2. Execute **Start VxConsole.bat**, escolha **6** e mantenha a janela aberta. Pressione Enter para acesso local ou escolha 2 para HTTPS da equipe.
3. Salve os dados de `VxConsole Files\private\first-login.txt` antes de entrar. Digite `/panel` no servidor para abrir o painel.

## Italiano

1. Arresta VI:MP e crea un backup. Estrai **VxConsole.zip** accanto a `vimp-server.exe`.
2. Avvia **Start VxConsole.bat**, scegli **7** e lascia aperta la finestra. Premi Invio per l’accesso locale o scegli 2 per HTTPS per lo staff.
3. Salva le credenziali di `VxConsole Files\private\first-login.txt` prima del primo accesso. Digita `/panel` nella console del server per aprire il pannello.

## Polski

1. Zatrzymaj VI:MP i wykonaj kopię zapasową. Wypakuj **VxConsole.zip** obok `vimp-server.exe`.
2. Uruchom **Start VxConsole.bat**, wybierz **8** i pozostaw okno otwarte. Naciśnij Enter dla dostępu lokalnego lub wybierz 2 dla dostępu zespołu przez HTTPS.
3. Przed pierwszym logowaniem zapisz dane z `VxConsole Files\private\first-login.txt`. Wpisz `/panel` w konsoli serwera, aby otworzyć panel.

## Nederlands

1. Stop VI:MP en maak een back-up. Pak **VxConsole.zip** naast `vimp-server.exe` uit.
2. Open **Start VxConsole.bat**, kies **9** en laat het venster open. Druk op Enter voor lokale toegang of kies 2 voor HTTPS voor het team.
3. Bewaar de gegevens uit `VxConsole Files\private\first-login.txt` vóór de eerste aanmelding. Typ `/panel` in de serverconsole om het paneel te openen.

## Upgrading from BM Console?

Keep your current manager and private folder. Back up, stop VI:MP from the panel and use **Settings → Check now → Update console**. Close the manager after installation. Copy only **Start VxConsole.bat** from the new ZIP beside your existing launcher and use it from now on. The old folder, resource name, ACE permissions and custom config stay in place. Do not install a second resource. The compatibility ZIP is for the old updater only.

## Game access and masterlist

Existing VxConsole arguments take priority. Without an explicit bind, VI:MP reads the first active endpoint_add_tcp or endpoint_add_udp in server.cfg. An older launcher or log is a suggestion only. Option 3 reuses that address without changing listing settings. Enter preserves the current behavior, which defaults to localhost if no endpoint exists.

To change game access later, stop VI:MP, close the panel and run the network command above with the new BAT. Options 1 and 2 back up the config, set --bind and append set sv_master 0 or 1. They do not change Windows Firewall or web access. Check TCP and UDP for your game port, including provider rules and router forwarding. Keep port 40121 private.

Overview shows the last masterlist response from VI:MP. Verified means the masterlist confirmed the entry. Unverified means listing was requested but not verified. Connection failed means the heartbeat failed or was refused. Private means listing is off. A custom unlisted server may still allow direct connections. Online refers to the game bridge.

## 1. Install and start

On a VPS, sign in with Remote Desktop first. Use Windows PowerShell 5.1 and .NET Framework 4.8. No Node.js installation is needed.

1. Stop VI:MP and back up your server folder.
2. Extract the release ZIP. Place both items beside the server program.

```text
VI-MP server folder
├── vimp-server.exe
├── Start VxConsole.bat
├── VxConsole Files
└── server
    ├── server.cfg
    └── resources
```

3. Double-click **Start VxConsole.bat**. It starts the panel and VI:MP. Keep the window open and use this BAT every time. Leave the original launcher closed.
4. Select a language, then choose who can open the panel. Setup remembers your choice.

| Choose | Who can connect | Address |
| --- | --- | --- |
| **Enter** or **1** | This computer only | http://127.0.0.1:40120 |
| **2** | Staff with logins. Anyone who can reach the server can see the sign-in page. | Printed HTTPS link |
| **3** | Host and listed IPv4 addresses only. Login required. | Printed HTTPS link |

For **2** or **3**, follow [Remote access](#remote-access) before signing in. HTTPS replaces the local HTTP address, including on the VPS.

## 2. Sign in

1. Open `VxConsole Files\private\first-login.txt` on the server. No one needs to join the game.
2. Save the unique username and password privately. **The file disappears after the first owner login.**
3. Use the address printed in the VxConsole window. Type `/panel` there to reopen it.
4. Check **Online** and **Resources → VxConsole → Started**. Use **Restart server** to restart VI:MP while the panel stays open.

## 3. Give staff access

**Web panel** — As owner, open **Staff → Grant access**. Enter a username, choose a role and click **Create login**. Use **Copy login** and send it privately. The password appears once. Use **Copy staff URL** for the HTTPS link.

Fresh installs include four staff roles. Each level includes the permissions below it.

- **Owner** has all permissions, including staff management and server settings.
- **Head Admin** adds offline bans, whitelist rules, custom messages, resources, restarts, schedules and console commands.
- **Admin** adds manual whitelist grants and blocks, staff logs, console and resource viewing, profile identifiers, live bans and player and vehicle tools.
- **Moderator** can review join attempts, manage reports, use staff chat, monitor players, message, warn, kick, announce and teleport to players or coordinates.

Existing groups keep their saved access. On upgrade, groups with whitelist management retain manual access. In **Staff → Edit group**, enable **View join attempts** and **Search and ban offline players** where needed. Offline bans require **Ban and unban** too.

**Staff → Assign player** grants F11 and creates a web login for the connected player. Verify the player before assigning a role. The login uses their in-game name, with unsupported characters replaced and a number added if needed. Send the one-time password privately. The license identifies the player after reconnects and name changes.

**Web logins → Edit** links an existing account without changing its password. Both panels use the same role. Changing permissions signs the affected users out of the web panel. Unlinking keeps the web login. Removing a linked member revokes both the login and the assignment. Previous ACE access applies again.

**Staff → + Group** creates a role for both panels. View resources permits inspection. Manage resources also enables start, restart and stop. Only give updates, configuration and staff permissions to trusted operators. Reassign all users before deleting a role. Existing installations keep custom groups and old web permissions.

## Staff commands and profiles

Use **/vxhelp** in chat for the commands available to your role. Press Enter to run a command. F11 access is required.

| Command | Action |
| --- | --- |
| `/tp 12` | Go to player 12 on foot. |
| `/tp -152.25, 48, 73.5` | Teleport to exact X, Y, Z coordinates on foot. Spaces also work. Check the height before teleporting. |
| `/coords` | Copy your current X, Y, Z. If automatic copying is blocked, use Ctrl+C in the selected field. |
| `/bring 12` · `/tpcar 12` | Bring a player to you or join their vehicle as a passenger. |
| `/noclip` · `/heal` · `/fix` · `/flip` | Toggle flight, heal yourself, repair your vehicle or turn it upright. |
| `/revive` · `/revive 12` | Revive yourself or a player using vimp-death. |
| `/warn 12 reason` · `/dm 12 message` · `/announce message` | Warn a player, send a private message or broadcast to everyone. |

Choose **Players → View player** to view session details, identifiers, staff role, whitelist overrides and recent staff activity according to your permissions. Notes and moderation requests follow the player’s license. The panel keeps the latest 2,000 entries across players and shows up to 15 per profile. Requested actions indicate a request was queued. Direct messages are excluded from profile history.

## Overview and staff permissions

- **Read live console** shows the feed. **Type and run console commands** adds the input and includes read access. Resource commands still require resource management.
- **Show restart schedule** displays the next restart. **Show and edit restart schedule** adds **Overview → Operations → Edit schedule** for daily restarts and announcements in UTC. Save empty lists to clear them.
- **Restart server and manage countdowns** controls restart, warning and cancellation buttons. **Start and stop server** is separate. The server.cfg editor is web-only.
- Fresh installations give Moderators read-only console access. Admins also see the next restart. Head Admins can run commands, restart and edit schedules. Existing role assignments stay as configured. ACE-only installations can use VxConsole.logs for viewing, VxConsole.logs plus VxConsole.console for input, VxConsole.scheduleView for viewing, VxConsole.schedule for editing and VxConsole.restart for restarts.

## Players, whitelist and logs

- **Whitelist** shows staff groups, manual overrides and matching Discord whitelist roles. Offline Discord roles show the last check when available. Only a fresh check or manual grant allows access. Staff membership alone does not grant whitelist access.
- **Join attempts** lists rejections for a missing required Discord role or missing manual access. Successful joins, bans, blocks and unverifiable connections remain in Logs. Select **Grant whitelist** beside a verified record or use **Manual grant**. Check the reference when names match. A manual grant never removes a ban.
- **Players → Offline players** searches up to 2,500 recently seen identities, including verified declined attempts. Enter a reason and hours (0 for permanent). Revoke under **Bans**. Offline bans are checked even when the whitelist is off. Keep the paired panel running while bans are active. If verification is unavailable, new joins are held or declined.
- **Logs** filters staff actions and permitted server events by category, time and search text. Select a row for details. The panel keeps 500 staff actions and 300 recent join records in private server storage. The live console is on **Overview**.

## Reports and staff chat

- **Players** can type `/vxreport` to create a private report, check replies or respond. Use `/report` too when JDM Admin is absent. The two panels keep separate queues. Each player can have three active reports.
- **Staff** can open Reports in F11 or the web panel. Claim a ticket to reply. Private notes stay with staff. Unclaim to hand it over, or close and reopen it as needed. Owners can release another staff member’s claim.
- **Add player** or **Add staff** on a claimed report as the claimant or owner. Invite up to 20 online participants. Players see earlier public messages and can reply until removed. Staff with report access can help reply while the ticket is claimed. Removing a helper leaves their normal staff permissions intact.
- **Notifications** appear under the bell at the top of the panel. Select an alert to jump to the conversation. Mark all read clears your unread count. Players receive a bell alert on replies and a private chat reminder while online. Staff receive alerts for new tickets and player replies.
- **Staff chat** is shared across F11 and web. Assign Manage reports and Staff chat separately under Staff. The standard moderation groups receive both on upgrade if they still have moderation access. Custom groups require manual selection. Existing ACE-only servers can grant `VxConsole.reports` and `VxConsole.staffChat` alongside `VxConsole.open`.
- **Owners** can select the red × to remove a staff chat message, report reply or private note. Confirm to clear its text for all viewers. An audit entry records the removal. Ticket events stay in the conversation.
- **Storage** stays on the server in `VxConsole Files/private/support.json`. Protect it with your other private settings. The panel keeps up to 150 reports, the first message and latest 59 entries in each, and 1,200 staff chat messages. Staff chat shows 60 messages at a time. Scroll up for older messages or press **Latest messages** to return. At capacity, new reports replace the oldest closed report.

## Announcement sound

Open **F11 → Keybinds → Test announcement sound**. If silent, click **Playback** to switch between WAV and Web Audio, then test again. This preference applies to the bundled recording on this PC. If playback finishes silently, check the VI:MP output device and Windows Volume Mixer. A custom AlertFile takes priority.

## Discord, whitelist and messages

Open **Discord → Bot setup & server ID** for guided setup. If the launcher shows a linked account but the game asks you to link Discord, fully exit the game, update the launcher and game client, then launch directly into the same public server address as other players. If needed, unlink and relink on the gaming PC. A missing verified ID is checked before Discord roles.

**Link your own Owner account first.** Join VI:MP, then open **Staff → Web logins → Link player** next to your login. Select your online player and save. Press F11 after the bridge syncs. Use Tab for the full panel. You do not need a second account or another ACE line.

1. Use a VI:MP build with verified Discord identifiers (tested against the v0.3.8 source). Players link in **Launcher → Settings → Discord account → Link Discord**. Both the launcher and server must support this. Check [VI:MP’s guide](https://github.com/VI-MP/VI-MP/blob/v0.3.8/docs/DISCORD.md) if identifiers are missing.
2. Create a bot in the [Discord Developer Portal](https://discord.com/developers/applications). Invite it to your Discord server using the **bot** scope. It reads the server’s roles and individual memberships. It does not need Administrator or Manage Roles. In Discord enable Developer Mode and right-click your server to copy its ID.
3. In the **Owner web panel → Discord → Connect bot**, enter that server ID and the bot token. Use local loopback or trusted HTTPS. VxConsole encrypts the token under your Windows account. Re-enter it if you move hosts. Never put it in Lua, server.cfg or screenshots. Click **Refresh roles** after changing Discord roles.
4. **Whitelist → Add player** lets you allow your own license first. **Edit rules** enables the gate and accepts any checked role. Rules apply to new joins only. Bans always win. When enabled, manual blocks and allows override Discord. Role-based joins fail closed if verification fails. Other whitelist resources remain independent.
5. **Staff → Discord** next to a group maps a role to F11, even if the whitelist is off. The first matching role in the displayed Discord list wins. A manual VxConsole membership takes priority. Automatic grants refresh in the background and expire if verification fails. They do not create permanent web logins. Mapping Owner grants full control to every holder of that role.
6. **Messages** lets you edit, preview, reset and save join checks, refusals, kicks, bans, warnings and direct messages. Use `$user`, `$Staff`, `$reason`, `$duration` and `$invite`. Tags ignore case. Add your Discord invite in this tab. Older bans without an actor display “Server”.

Back up the private folder before upgrading. The gate starts off. The bot token and saved rules are stored in private/community.json. Keep that folder private. When updating manually, update the manager and the deployed resource together. With VI:MP and VxConsole stopped, run `& '.\Start VxConsole.bat' deploy` in PowerShell beside the launcher, then start the BAT normally.


## Find or reset the owner password

**Open PowerShell** on the server. In File Explorer, open the folder containing the BAT, type `powershell` in the address bar and press **Enter**.

### View the encrypted desktop backup

Run this with the v0.2.15 BAT under the same Windows account that started VxConsole. The server can stay running.

```powershell
& '.\Start VxConsole.bat' login
```

Close the terminal afterwards. Each owner has an encrypted **VxConsole Login - … .txt** on the server desktop. Setup, password resets and successful owner sign-ins refresh it. After upgrading, sign in with your password once. An existing browser session cannot create the backup.

Anyone using that Windows account can retrieve the login. Keep desktop copies private and remove obsolete backups. Staff passwords are excluded. Never share the owner login, `private` folder or `bridge.json`.

### No backup or older launcher

1. Stop VI:MP, close VxConsole and back up the `private` folder securely.
2. In PowerShell, run the following command.

```powershell
& '.\Start VxConsole.bat' account
```

3. With v0.2.15 and an older BAT, enter **?** at **Account name** to check the backup. If none exists, run the command again.
4. To reset, enter the **exact existing owner name** shown, then enter **owner** for the role. A different name creates another account.
5. Save the new password, close PowerShell and double-click the BAT.

Still on v0.2.3? Use your original BAT and folder names. Run this in PowerShell to find the owner name before step 2.

```powershell
(Get-Content '.\BM Console Files\private\config.json' -Raw | ConvertFrom-Json).accounts | Where-Object role -eq 'owner' | Select-Object -ExpandProperty name
```

## Remote access

1. At the access prompt, choose **2** for staff logins or **3** to restrict staff IPs. Enter the VPS public IPv4 address or domain, or the server's LAN address for the same network. Omit `https://`, ports and paths.
2. Confirm with **Y** and approve the Windows Firewall prompt. Option 2 allows any source on TCP **40120**. Check your VPS firewall or router separately. For LAN only, leave port forwarding off. Keep bridge port **40121** private.
3. If setup uses a trusted certificate, open the printed HTTPS link. If it generates one, privately share only `VxConsole Files\Staff HTTPS.cer`. On each Windows device, open PowerShell in the certificate folder and run this check.

```powershell
Get-FileHash '.\Staff HTTPS.cer' -Algorithm SHA256
```

4. Compare the result with the server window through a separate trusted channel. **Stop if they differ.** If they match, double-click the certificate and select **Install Certificate → Current User → Place all certificates in the following store → Trusted Root Certification Authorities → Finish**. This changes trust for that Windows user. Never bypass a browser warning.
5. Open the exact HTTPS link. Staff can sign in without joining VI:MP. Updates run on the server listed under **Settings → Server folders**.

To change access, renew a certificate within 30 days of expiry or change the address, stop VI:MP and close VxConsole. Run the command below, choose an option and restart the BAT. Option **1** returns to local access. Approve Windows rule removal and remove any provider or router rules separately.

```powershell
& '.\Start VxConsole.bat' setup
```

<details>
<summary>Optional server-wide ACE admin</summary>


First setup backs up `server.cfg`, installs the resource, pairs the bridge and adds missing startup and permission entries. It does not choose an admin. Assigned groups replace VxConsole ACE grants until removed. Other scripts keep their ACE permissions.

For a trusted server-wide admin, join the game and use **Players → View player → ACE → Copy** in the owner panel. Replace the entire middle value below with the copied ID in `server\server.cfg`. Add the line once, save and restart when players can disconnect. Other scripts may also grant admin rights.

```cfg
add_principal identifier.license:YOUR_LICENSE_HERE group.admin
```

</details>

<details>
<summary>Updating older installations</summary>


Back up first. Use **Settings → Check now → Update console** when the release is available. If upgrading from v0.2.6 or earlier, close the manager after installation and start the BAT again. For later updates on a BAT-managed server, click **Overview → Start server**. The panel reconnects automatically.

- **0.2.0 or 0.2.1** — First stop VI:MP and close VxConsole. Extract [the repair ZIP](https://github.com/BIGxMIGS/VxConsole/releases/download/v0.2.2/bm_console-updater-repair.zip) beside the BAT. Run **Repair BM Console.bat** with **Updater.fix** beside it. Open the panel and update as above.
- **0.1.x** — Keep the legacy runtime and backups. See the [archived 0.2.4 migration files](https://github.com/BIGxMIGS/VxConsole/tree/v0.2.4) before upgrading. The legacy Node.js installer is no longer shipped.

</details>

</details>
