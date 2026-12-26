> **Legacy BAT guide**. For v0.4.0 and later use the [Windows launcher instructions](../INSTALLATION.md).

# VxAdmin | Windows PC & Windows Server

1. [English](#english) · 2. [Español](#español) · 3. [Deutsch](#deutsch) · 4. [Русский](#русский) · 5. [Français](#français) · 6. [Português](#português) · 7. [Italiano](#italiano) · 8. [Polski](#polski) · 9. [Nederlands](#nederlands)

## English

VxAdmin by BIGxMIGS · [Official project](https://github.com/BIGxMIGS/VxAdmin) · [Community licence](VxAdmin%20Files/README.md)

### New installation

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

**Start VxAdmin.bat** · `/exit`
Keep the BAT window open to stay online. After every shutdown, run the same **Start VxAdmin.bat** again. For multiple servers, click **Start** on each one you want online.

**Staff → Grant access**
Give staff individual accounts. Share the link below or **Staff URL**, never the owner login. `https://IP:40120`
Each staff member can choose their own language in **Settings → Language**.

**Trusted HTTPS for a public IPv4 address**

1. Start **Start VxAdmin.bat**. On a supported 64-bit Windows host using a self-signed public IPv4 address, the launcher asks once. Choose **Y** to accept the Let’s Encrypt terms or press Enter to keep your current certificate. Owners can change this later in **Settings → Trusted HTTPS**.
2. Approve the Windows Firewall prompt on the server PC. Allow inbound TCP **80** through your hosting firewall or router for validation and renewals. Port 80 must be free. The panel stays on **40120**. Keep the launcher open.
3. Wait for **Trusted certificate**. Use the exact public IP shown in Settings. Localhost and private addresses are outside the certificate. The IP appears in public certificate logs.

VxAdmin downloads a verified copy of lego on demand and checks for renewal while running. If validation fails, the current certificate stays in place. Fix the IP or firewall and allow an hour for retry. Disabling renewal restores the original certificate at the next launch.

**Optional usage reporting**

Sharing is off by default. **Start VxAdmin.bat** asks once for each new or existing server. On an empty manager the first choice applies only to the first server you create. For later servers, use their Settings or answer on the next launch.

- **Y** shares usage and the detected server name. **N** or **Enter** keeps sharing off. Single servers use the same prompt without needing Server Manager.
- Every five minutes while online, VxAdmin sends a random per-server ID, VxAdmin version, player count and optional name over HTTPS to BIG MIGS for adoption statistics. The collector sees the connection IP and keeps usage history for 30 days. Reports exclude player identities, credentials and resource lists.
- In **Settings → Usage reporting**, clear the name to share counts without a name, or stop sharing entirely. Keep VxAdmin open while removal is pending. This requests deletion of that server’s shared history.

**HTTPS warning before login**
Only for the expected self-signed certificate at the correct address. Open the browser’s certificate details and copy the certificate’s SHA-256 fingerprint. In the server window type **/verify** followed by a space and the fingerprint. Remote staff should confirm the match with the owner separately. Only if it matches and the sole warning is an unknown issuer, choose **Advanced → Proceed to …** if offered. Otherwise stop. A trusted certificate for the exact address prevents this warning.

**Can’t connect? Check the router or hosting firewall. Keep bridge ports private.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

### In-game controls

**F11** opens or closes the menu by default. **Esc** closes the entire panel, including open dialogs. VxAdmin blocks pause while open on clients supporting VI:MP pause controls.

| Xbox control | Action |
| --- | --- |
| LB + D-pad Left | Open the mini menu |
| LB + D-pad Down | Open the full console |
| LB + D-pad Up | Toggle noclip |
| D-pad | Navigate. Left and Right cycle teleport destinations on the Teleport row. |
| A / B | Select / go back |
| Left stick / right stick | Move / aim during noclip on foot or as the driver |

Staff permissions still apply. Controller support needs a VI:MP client with `GetGamepadButtons` and `GetGamepadAxes`. Older clients can use the keyboard. Text entry still needs a keyboard.

**Resources** shows **Commands** only when the local scan finds a command. Dynamically registered commands may be missed. Refresh to rescan after editing a script.

### Resources

**Refresh** rescans local files. VxAdmin checks resource releases automatically every five minutes in batches. The GitHub bar shows the shared API allowance and reset time. Large lists may need several rounds.

Open **Resources → Find New Resources** to browse VI:MP and approved GitHub releases. Owners can import a ZIP or GitHub release. Only install trusted code. [Library guide](https://github.com/BIGxMIGS/VxAdmin/blob/main/RESOURCE_LIBRARY.md)

### Admin jail

Open **Moderation → Admin jail** as owner. Add a safe location using XYZ coordinates, radius in metres and an exit point. Use **Players → select a player → Admin jail** or type **/adminjail ID minutes reason** in game to use the first location. Sentences use real time, continue offline and require the VxAdmin bridge for enforcement. Grant jail, release and location editing separately.

**Server.cfg → Categories → New in recent releases** compares official examples for your build and the two releases before it. The comparison uses your installed build, including a beta, and the two preceding stable releases. Labels show the first appearance in these examples.

### Verify and repair

In the web panel, open **Settings → VI:MP server → Verify server files**. In the manager, use **VI:MP Server Config** on the selected server. Verification checks the exact installed Windows release and does not stop the game. **Repair server files** restores missing files. Use **Update now** for a newer build.

- Review changes first. **Keep** is the default for local edits. Select **Replace** only for files you want restored. A modified core file can block an upgrade. Automated updates wait for review if there are conflicts.
- Updates preserve server.cfg, private data, protected paths and files outside the package. Extra files are never cleaned up. Close other editors and back up first.
- Applying changes can disconnect players. Replaced files are backed up under **server-updates/backup-…**. Failed writes trigger rollback. Check the log and backup before restarting after a failure. Game client files are separate.

### Updates

Choose Stable or Beta separately for each Windows VI:MP server in **Settings** or **VI:MP Server Config**. Switching channels checks for a newer version and never downgrades. Automatic installation is off by default. Instant game updates can disconnect players. For a scheduled change choose **On next server restart**.

VxAdmin updates are shared across the installation, including enabled resources. Stop all managed games before installing a panel update and reopen the BAT afterwards.

### Server access

- **1** opens VxAdmin directly. **2** opens the server manager. **3** lets you choose either layout for an existing server.
- On a standalone install, the owner can select **Settings → Enable Server Manager**. Back up first. You can cancel before restarting. Type **/exit** and reopen **Start VxAdmin.bat** to switch.
- The manager owner can manage every server. Use **Server panel → Staff** for each server and give staff that server’s **Staff URL**. After switching, share the new link. Logins, permissions and sessions are separate per server.
- To update from v0.3.9, stop the games, use **Settings → VxAdmin** or the VxAdmin card in **VxServer Manager**, then reopen the BAT.

### Updating from v0.3.3

Back up your installation and stop all managed games. In **Settings**, select **Check now** under Software updates, then **Update VxAdmin**. For multiple servers, use **Servers → VxAdmin updates → Check for updates → Install update**. Type **/exit** and reopen **Start VxAdmin.bat** after installation.

From v0.3.5 onward, use **Settings → Software updates** or the **VxAdmin** card on **Servers**. The updater checks direct startup commands in each managed server’s **server.cfg**. Use **ensure VxAdmin** to enable the resource. The last matching start, ensure, restart or stop command takes precedence. Settings loaded through other CFG files are not scanned.

### Upgrading from v0.3.2

**Use the ZIP once, especially for multiple servers.** The old multi-server updater expects a package that has been retired.

1. Stop every managed game. Type **/exit** in the launcher and wait for it to close.
2. Back up your entire installation, including any game folders stored elsewhere.
3. Download [VxAdmin.zip](https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.3.10/VxAdmin.zip) under **Assets** and extract it to a temporary folder.
4. Open the extracted **VxAdmin** folder. Copy its **contents** into your current installation beside **Start VxAdmin.bat**. Merge folders and replace matching files. Do not create a second VxAdmin folder inside the first.
5. Keep **VxAdmin Files/private**, including its **versions** cache. Also keep the **servers** and **VI-MP** folders. Leave the old game resources in place for migration.
6. Run **Start VxAdmin.bat** from the original location. If it asks for first-time setup, close it and check the folder and private files. In multi-server mode, start each game from **Servers** after migration.

Check the panel and the VxAdmin resource both show **0.3.10**. If migration reports local edits, save a copy of those edits before restoring the original v0.3.2 files. Keep your backup until you have verified each server.

## Español

F11 abre y cierra el menú. Esc lo cierra. Xbox con VI:MP compatible — LB + ← menú rápido, LB + ↓ consola, LB + ↑ noclip. Cruceta para navegar, A para seleccionar y B para volver. En noclip usa el stick izquierdo para moverte y el derecho para mirar.

**v0.3.2 → v0.3.10** · Detén todos los servidores, escribe **/exit** y haz una copia de seguridad completa. Extrae **VxAdmin.zip** en otra carpeta. Copia el contenido de VxAdmin junto a tu BAT original, combina carpetas y reemplaza los archivos coincidentes. Conserva **VxAdmin Files/private/versions**, **private**, **servers**, **VI-MP** y los recursos. Abre el BAT original. Si aparece la instalación inicial, ciérralo y comprueba la ruta. Inicia cada servidor y verifica la versión 0.3.10.

1. Extrae el ZIP directamente en Documentos, fuera de la nube. Abre `Documents\VxAdmin\Start VxAdmin.bat`
2. Elige primero el idioma y después el modo de servidor.
   - **1** — Un servidor (pulsa Intro). Ponle nombre y decide si aparecerá en la lista pública. Siempre se podrá conectar por IP.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Varios servidores. Tras iniciar sesión, pulsa **Nuevo servidor**, elige el nombre y el acceso y pulsa **Crear e iniciar**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Servidor existente. Detén VI:MP. Instala VxAdmin y solicita acceso HTTPS solo para el panel (TCP 40120). Pega la ruta de la carpeta que contiene `vimp-server.exe` o de `server\resources`. VxAdmin guarda una copia de `server.cfg` en `VxAdmin Files\private`, añade el puente y conserva el puerto del juego. Usa **Start VxAdmin.bat** en adelante. No se importan argumentos del BAT anterior.
3. Confirma la IP o el dominio para el equipo. Si usas un VPS, verifica la IP pública en el panel del proveedor. Escribe **Y** y acepta el aviso del firewall de Windows.
4. Antes de iniciar sesión, guarda las credenciales del propietario que muestra el Bloc de notas en un gestor de contraseñas. Si no se abre el archivo, búscalo aquí
   `VxAdmin Files\private\first-login.txt`
5. Espera a que aparezca **En línea**. En VI:MP, usa la IP del servidor y el puerto **7788** o el de su tarjeta.

**Start VxAdmin.bat** · `/exit`
Mantén abierta la ventana BAT para seguir en línea. Tras cada apagado, vuelve a ejecutar el mismo **Start VxAdmin.bat**. Si tienes varios servidores, pulsa **Iniciar** en cada uno que quieras activar.

**Personal → Dar acceso**
Crea cuentas individuales. Comparte el enlace o **Enlace del equipo**, nunca las credenciales del propietario. `https://IP:40120`
Cada miembro del equipo puede elegir su idioma en **Ajustes → Idioma**.

**Aviso HTTPS antes de iniciar sesión**
Solo para el certificado autofirmado previsto y la dirección correcta. Abre los detalles del certificado en el navegador y copia su huella SHA-256. En la ventana del servidor escribe **/verify**, un espacio y la huella. Si estás fuera, confirma la coincidencia con el propietario por otro medio. Solo si coincide y el único aviso es de emisor desconocido, pulsa **Configuración avanzada → Acceder a …** si aparece. En otro caso, detente. Un certificado de confianza para esa dirección evita el aviso.

**¿No conecta? Revisa el router o el firewall del proveedor. Mantén privados los puertos del puente.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

## Deutsch

F11 öffnet und schließt das Menü. Esc schließt es. Xbox mit kompatiblem VI:MP — LB + ← Schnellmenü, LB + ↓ Konsole, LB + ↑ Noclip. Steuerkreuz zum Navigieren, A zum Auswählen und B für Zurück. Im Noclip links bewegen und rechts umsehen.

**v0.3.2 → v0.3.10** · Alle Server stoppen, **/exit** eingeben und alles sichern. **VxAdmin.zip** separat entpacken. Den Inhalt des Ordners VxAdmin neben die bestehende BAT kopieren, Ordner zusammenführen und gleichnamige Dateien ersetzen. **VxAdmin Files/private** samt **versions**, **servers**, **VI-MP** und Ressourcen behalten. Die ursprüngliche BAT öffnen. Bei Ersteinrichtung schließen und Pfad prüfen. Server starten und Version 0.3.10 prüfen.

1. Entpacke die ZIP direkt in Dokumente außerhalb der Cloud. Öffne `Documents\VxAdmin\Start VxAdmin.bat`
2. Wähle zuerst die Sprache und dann den Servermodus.
   - **1** — Ein Server (Eingabetaste). Gib einen Namen ein und wähle, ob er öffentlich gelistet wird. Die direkte Verbindung per IP bleibt möglich.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Mehrere Server. Klicke nach der Anmeldung auf **Neuer Server**, wähle Name und Zugriff und klicke auf **Erstellen und starten**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Vorhandener Server. VI:MP stoppen. Installiert VxAdmin und beantragt HTTPS-Freigabe nur für das Panel (TCP 40120). Den Ordner mit `vimp-server.exe` oder `server\resources` einfügen. VxAdmin sichert `server.cfg` unter `VxAdmin Files\private`, ergänzt die Bridge und behält den Spielport bei. Fortan **Start VxAdmin.bat** verwenden. Eigene BAT-Parameter werden nicht übernommen.
3. Bestätige die IP oder Domain für dein Team. Prüfe bei einem VPS die öffentliche IP beim Anbieter. Gib **Y** ein und bestätige die Anfrage der Windows-Firewall.
4. Speichere die im Editor angezeigten Zugangsdaten des Eigentümers vor der Anmeldung im Passwortmanager. Falls die Datei nicht erscheint, öffne sie hier
   `VxAdmin Files\private\first-login.txt`
5. Warte auf **Online**. Verbinde dich in VI:MP mit der Server-IP und Port **7788** oder dem Port auf der Serverkarte.

**Start VxAdmin.bat** · `/exit`
Das BAT-Fenster muss für den Betrieb offen bleiben. Starte nach jedem Herunterfahren wieder dieselbe **Start VxAdmin.bat**. Klicke bei mehreren Servern auf **Starten** für jeden gewünschten Server.

**Team → Zugriff gewähren**
Erstelle eigene Teamkonten. Teile den Link oder die **Team-URL**. Gib dein Eigentümerkonto nie weiter. `https://IP:40120`
Jedes Teammitglied wählt seine Sprache unter **Einstellungen → Sprache**.

**HTTPS-Warnung vor der Anmeldung**
Nur beim erwarteten selbstsignierten Zertifikat an der richtigen Adresse. Kopiere den SHA-256-Fingerabdruck aus den Zertifikatdetails im Browser. Gib im Serverfenster **/verify**, ein Leerzeichen und den Fingerabdruck ein. Lass dir bei Fernzugriff die Übereinstimmung separat vom Betreiber bestätigen. Nur bei Übereinstimmung und ausschließlich unbekanntem Aussteller wähle **Erweitert → Weiter zu …**, falls verfügbar. Sonst abbrechen. Ein vertrauenswürdiges Zertifikat für diese Adresse verhindert die Warnung.

**Keine Verbindung? Prüfe den Router oder die Firewall des Anbieters. Halte die Bridge-Ports privat.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

## Русский

F11 открывает и закрывает меню. Esc закрывает его. Xbox в совместимом клиенте VI:MP — LB + ← быстрое меню, LB + ↓ консоль, LB + ↑ noclip. Крестовина для навигации, A для выбора, B для возврата. В noclip левый стик отвечает за движение, правый за обзор.

**v0.3.2 → v0.3.10** · Остановите серверы, введите **/exit** и сделайте полную резервную копию. Распакуйте **VxAdmin.zip** отдельно. Скопируйте содержимое папки VxAdmin рядом с исходным BAT, объедините папки и замените совпадающие файлы. Сохраните **VxAdmin Files/private** вместе с **versions**, **servers**, **VI-MP** и ресурсами. Запустите исходный BAT. Если появилась первая настройка, закройте окно и проверьте путь. Запустите серверы и проверьте версию 0.3.10.

1. Распакуйте ZIP прямо в «Документы» без облачной синхронизации. Откройте `Documents\VxAdmin\Start VxAdmin.bat`
2. Сначала выберите язык, затем режим сервера.
   - **1** — Один сервер (нажмите Enter). Введите название и выберите, показывать ли сервер в общем списке. Подключение по IP доступно и без публикации.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Несколько серверов. После входа нажмите **Новый сервер**, задайте имя и доступ, затем нажмите **Создать и запустить**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Существующий сервер. Остановите VI:MP. Установка VxAdmin и запрос доступа HTTPS только для панели (TCP 40120). Вставьте путь к папке с `vimp-server.exe` или к `server\resources`. VxAdmin сохранит копию `server.cfg` в `VxAdmin Files\private`, добавит мост и сохранит порт игры. Запускайте через **Start VxAdmin.bat**. Свои параметры старого BAT не переносятся.
3. Подтвердите IP или домен для администрации. Для VPS сверьте публичный IP с панелью хостинга. Введите **Y** и разрешите доступ в брандмауэре Windows.
4. До входа сохраните логин и пароль владельца из Блокнота в менеджере паролей. Если файл не открылся, найдите его здесь
   `VxAdmin Files\private\first-login.txt`
5. Дождитесь статуса **В сети**. В VI:MP укажите IP сервера и порт **7788** или порт на карточке сервера.

**Start VxAdmin.bat** · `/exit`
Чтобы сервер работал, оставьте окно BAT открытым. После каждого выключения снова запускайте тот же **Start VxAdmin.bat**. Для нескольких серверов нажмите **Запустить** на нужных карточках.

**Персонал → Дать доступ**
Создайте отдельные учётные записи. Передайте ссылку или **Ссылка для персонала**. Не сообщайте пароль владельца. `https://IP:40120`
Каждый сотрудник может выбрать свой язык в разделе **Настройки → Язык**.

**Предупреждение HTTPS до входа**
Только для ожидаемого самоподписанного сертификата по верному адресу. Скопируйте отпечаток SHA-256 из сведений о сертификате в браузере. В окне сервера введите **/verify**, пробел и отпечаток. При удалённом доступе подтвердите совпадение у владельца по другому каналу. Только если отпечаток совпал и единственная причина — неизвестный издатель, выберите **Дополнительные → Перейти на сайт …**, если возможно. Иначе остановитесь. Доверенный сертификат для этого адреса устранит предупреждение.

**Нет подключения? Проверьте роутер или брандмауэр хостинга. Не открывайте порты моста.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

## Français

F11 ouvre et ferme le menu. Échap le ferme. Xbox avec VI:MP compatible — LB + ← menu rapide, LB + ↓ console, LB + ↑ noclip. Croix pour naviguer, A pour choisir, B pour revenir. En noclip, stick gauche pour se déplacer et droit pour regarder.

**v0.3.2 → v0.3.10** · Arrêtez tous les serveurs, tapez **/exit** et sauvegardez toute l’installation. Décompressez **VxAdmin.zip** à part. Copiez le contenu de VxAdmin à côté du BAT d’origine, fusionnez les dossiers et remplacez les fichiers correspondants. Gardez **VxAdmin Files/private** avec **versions**, **servers**, **VI-MP** et les ressources. Relancez le BAT d’origine. Si la configuration initiale apparaît, fermez et vérifiez le chemin. Démarrez les serveurs et vérifiez la version 0.3.10.

1. Extrayez le ZIP directement dans Documents, hors synchronisation cloud. Ouvrez `Documents\VxAdmin\Start VxAdmin.bat`
2. Choisissez la langue puis le mode serveur.
   - **1** — Un serveur (appuyez sur Entrée). Donnez-lui un nom et choisissez de le publier ou non. La connexion directe par IP reste possible.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Plusieurs serveurs. Après connexion, cliquez sur **Nouveau serveur**, choisissez le nom et les accès, puis cliquez sur **Créer et démarrer**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Serveur existant. Arrêtez VI:MP. Installe VxAdmin et demande un accès HTTPS uniquement pour le panneau (TCP 40120). Collez le chemin du dossier contenant `vimp-server.exe` ou de `server\resources`. VxAdmin sauvegarde `server.cfg` dans `VxAdmin Files\private`, ajoute le pont et conserve le port du jeu. Utilisez ensuite **Start VxAdmin.bat**. Les arguments personnalisés de l’ancien BAT ne sont pas importés.
3. Confirmez l’IP ou le domaine de votre équipe. Pour un VPS, vérifiez l’IP publique chez votre hébergeur. Tapez **Y** et acceptez la demande du pare-feu Windows.
4. Avant de vous connecter, enregistrez les identifiants du propriétaire affichés dans le Bloc-notes dans un gestionnaire de mots de passe. Si le fichier ne s’ouvre pas, retrouvez-le ici
   `VxAdmin Files\private\first-login.txt`
5. Attendez **En ligne**. Dans VI:MP, utilisez l’IP du serveur et le port **7788** ou celui de sa fiche.

**Start VxAdmin.bat** · `/exit`
Gardez la fenêtre BAT ouverte pour rester en ligne. Après chaque arrêt, relancez le même **Start VxAdmin.bat**. Pour plusieurs serveurs, cliquez sur **Démarrer** sur chaque serveur souhaité.

**Équipe → Accorder l’accès**
Créez des comptes individuels. Partagez le lien ou **Lien de l’équipe**. Gardez les identifiants du propriétaire privés. `https://IP:40120`
Chaque membre peut choisir sa langue dans **Paramètres → Langue**.

**Avertissement HTTPS avant connexion**
Uniquement pour le certificat autosigné attendu à la bonne adresse. Copiez l’empreinte SHA-256 dans les détails du certificat du navigateur. Dans la fenêtre du serveur, tapez **/verify**, une espace puis l’empreinte. À distance, confirmez la correspondance auprès du propriétaire par un autre moyen. Si elle correspond et que le seul problème est un émetteur inconnu, choisissez **Paramètres avancés → Continuer vers …** si possible. Sinon, arrêtez-vous. Un certificat de confiance pour cette adresse évite cet avertissement.

**Connexion impossible ? Vérifiez le routeur ou le pare-feu de l’hébergeur. Gardez les ports du pont privés.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

## Português

F11 abre e fecha o menu. Esc fecha o painel. Xbox com VI:MP compatível — LB + ← menu rápido, LB + ↓ console, LB + ↑ noclip. Direcional para navegar, A para selecionar e B para voltar. Em noclip, analógico esquerdo para mover e direito para olhar.

**v0.3.2 → v0.3.10** · Pare os servidores, escreva **/exit** e faça uma cópia de segurança completa. Extraia **VxAdmin.zip** à parte. Copie o conteúdo de VxAdmin para junto do BAT original, una as pastas e substitua os ficheiros correspondentes. Mantenha **VxAdmin Files/private** com **versions**, **servers**, **VI-MP** e os recursos. Abra o BAT original. Se aparecer a configuração inicial, feche e verifique o caminho. Inicie os servidores e confirme a versão 0.3.10.

1. Extraia o ZIP diretamente para Documentos, sem sincronização na nuvem. Abra `Documents\VxAdmin\Start VxAdmin.bat`
2. Escolha primeiro o idioma e depois o modo do servidor.
   - **1** — Um servidor (prima Enter). Escolha o nome e se quer aparecer na lista pública. A ligação direta por IP continua disponível.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Vários servidores. Depois de iniciar sessão, clique em **Novo servidor**, escolha o nome e o acesso e clique em **Criar e iniciar**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Servidor existente. Pare o VI:MP. Instala VxAdmin e solicita acesso HTTPS apenas para o painel (TCP 40120). Cole o caminho da pasta com `vimp-server.exe` ou de `server\resources`. O VxAdmin guarda uma cópia de `server.cfg` em `VxAdmin Files\private`, adiciona a ponte e mantém a porta do jogo. Passe a usar **Start VxAdmin.bat**. Os argumentos do BAT antigo não são importados.
3. Confirme o IP ou domínio da equipa. Num VPS, confirme o IP público no painel do fornecedor. Escreva **Y** e autorize a firewall do Windows.
4. Antes de iniciar sessão, guarde os dados do proprietário apresentados no Bloco de Notas num gestor de palavras-passe. Se o ficheiro não abrir, procure aqui
   `VxAdmin Files\private\first-login.txt`
5. Aguarde o estado **Online**. No VI:MP, use o IP do servidor e a porta **7788** ou a indicada no cartão.

**Start VxAdmin.bat** · `/exit`
Mantenha a janela BAT aberta para ficar online. Após cada paragem, execute novamente o mesmo **Start VxAdmin.bat**. Com vários servidores, clique em **Iniciar** em cada um que quiser ligar.

**Equipe → Acesso ao subsídio**
Crie contas individuais. Partilhe o link ou **URL da equipa**, nunca os dados do proprietário. `https://IP:40120`
Cada membro da equipa pode escolher o seu idioma em **Configurações → Idioma**.

**Aviso HTTPS antes de entrar**
Apenas para o certificado autoassinado esperado no endereço correto. Copie a impressão digital SHA-256 nos detalhes do certificado no navegador. Na janela do servidor, escreva **/verify**, um espaço e a impressão digital. À distância, confirme o resultado com o proprietário por outro meio. Só se coincidir e o único aviso for de emissor desconhecido, escolha **Avançadas → Continuar para …** se disponível. Caso contrário, pare. Um certificado de confiança para esse endereço evita o aviso.

**Sem ligação? Verifique o router ou a firewall do fornecedor. Mantenha privadas as portas da ponte.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

## Italiano

F11 apre e chiude il menu. Esc lo chiude. Xbox con VI:MP compatibile — LB + ← menu rapido, LB + ↓ console, LB + ↑ noclip. Croce per navigare, A per scegliere, B per tornare. In noclip usa la levetta sinistra per muoverti e la destra per guardarti intorno.

**v0.3.2 → v0.3.10** · Arresta tutti i server, digita **/exit** e fai un backup completo. Estrai **VxAdmin.zip** a parte. Copia il contenuto di VxAdmin accanto al BAT originale, unisci le cartelle e sostituisci i file corrispondenti. Conserva **VxAdmin Files/private** con **versions**, **servers**, **VI-MP** e le risorse. Avvia il BAT originale. Se appare la configurazione iniziale, chiudi e verifica il percorso. Avvia i server e verifica la versione 0.3.10.

1. Estrai lo ZIP direttamente in Documenti, senza sincronizzazione cloud. Apri `Documents\VxAdmin\Start VxAdmin.bat`
2. Scegli prima la lingua, poi la modalità server.
   - **1** — Un server (premi Invio). Scegli il nome e se mostrarlo nell’elenco pubblico. La connessione diretta tramite IP resta disponibile.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Più server. Dopo l’accesso, fai clic su **Nuovo server**, scegli nome e accesso e premi **Crea e avvia**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Server esistente. Arresta VI:MP. Installa VxAdmin e richiede accesso HTTPS solo per il pannello (TCP 40120). Incolla il percorso della cartella con `vimp-server.exe` o di `server\resources`. VxAdmin salva una copia di `server.cfg` in `VxAdmin Files\private`, aggiunge il bridge e mantiene la porta del gioco. Usa **Start VxAdmin.bat**. Gli argomenti del vecchio BAT non vengono importati.
3. Conferma l’IP o il dominio per lo staff. Per un VPS, verifica l’IP pubblico nel pannello del provider. Digita **Y** e autorizza il firewall di Windows.
4. Prima di accedere, salva in un gestore di password le credenziali del proprietario mostrate nel Blocco note. Se il file non si apre, cercalo qui
   `VxAdmin Files\private\first-login.txt`
5. Attendi **Online online**. In VI:MP usa l’IP del server e la porta **7788** o quella indicata nella scheda.

**Start VxAdmin.bat** · `/exit`
Lascia aperta la finestra BAT per restare online. Dopo ogni arresto riavvia lo stesso **Start VxAdmin.bat**. Se hai più server, fai clic su **Avvia** per ciascuno di quelli desiderati.

**Staff → Accesso ai sussidi**
Crea un account per ogni membro dello staff. Condividi il link o **URL dello staff**, mai le credenziali del proprietario. `https://IP:40120`
Ogni membro dello staff può scegliere la lingua in **Impostazioni → Lingua**.

**Avviso HTTPS prima di accedere**
Solo per il certificato autofirmato previsto all’indirizzo corretto. Copia l’impronta SHA-256 dai dettagli del certificato nel browser. Nella finestra del server digita **/verify**, uno spazio e l’impronta. Da remoto, conferma la corrispondenza con il proprietario tramite un altro canale. Solo se coincide e l’unico avviso riguarda un emittente sconosciuto, scegli **Avanzate → Procedi su …** se disponibile. Altrimenti fermati. Un certificato attendibile per questo indirizzo evita l’avviso.

**Problemi di connessione? Controlla il router o il firewall del provider. Mantieni private le porte del bridge.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

## Polski

F11 otwiera i zamyka menu. Esc je zamyka. Xbox ze zgodnym klientem VI:MP — LB + ← szybkie menu, LB + ↓ konsola, LB + ↑ noclip. Krzyżak do nawigacji, A wybiera, B cofa. W noclip lewy drążek steruje ruchem, a prawy kamerą.

**v0.3.2 → v0.3.10** · Zatrzymaj serwery, wpisz **/exit** i wykonaj pełną kopię zapasową. Rozpakuj **VxAdmin.zip** osobno. Skopiuj zawartość folderu VxAdmin obok oryginalnego BAT, scal foldery i zastąp pasujące pliki. Zachowaj **VxAdmin Files/private** wraz z **versions**, **servers**, **VI-MP** i zasobami. Uruchom oryginalny BAT. Jeśli pojawi się pierwsza konfiguracja, zamknij ją i sprawdź ścieżkę. Uruchom serwery i sprawdź wersję 0.3.10.

1. Rozpakuj ZIP bezpośrednio w Dokumentach poza synchronizacją w chmurze. Otwórz `Documents\VxAdmin\Start VxAdmin.bat`
2. Najpierw wybierz język, potem tryb serwera.
   - **1** — Jeden serwer (naciśnij Enter). Nadaj nazwę i zdecyduj, czy serwer ma być widoczny na publicznej liście. Nadal można łączyć się przez IP.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Kilka serwerów. Po zalogowaniu kliknij **Nowy serwer**, wybierz nazwę i dostęp, a następnie **Utwórz i uruchom**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Istniejący serwer. Zatrzymaj VI:MP. Instaluje VxAdmin i prosi o dostęp HTTPS tylko do panelu (TCP 40120). Wklej ścieżkę folderu z `vimp-server.exe` lub `server\resources`. VxAdmin zapisze kopię `server.cfg` w `VxAdmin Files\private`, doda most i zachowa port gry. Używaj **Start VxAdmin.bat**. Argumenty starego pliku BAT nie są importowane.
3. Potwierdź adres IP lub domenę dla administracji. W przypadku VPS sprawdź publiczny IP w panelu dostawcy. Wpisz **Y** i zatwierdź prośbę Zapory systemu Windows.
4. Przed zalogowaniem zapisz dane właściciela z Notatnika w menedżerze haseł. Jeśli plik się nie otworzy, znajdziesz go tutaj
   `VxAdmin Files\private\first-login.txt`
5. Poczekaj na **Online**. W VI:MP podaj IP serwera i port **7788** lub port z karty serwera.

**Start VxAdmin.bat** · `/exit`
Zostaw okno BAT otwarte, aby serwer działał. Po każdym wyłączeniu ponownie uruchom ten sam **Start VxAdmin.bat**. Przy kilku serwerach kliknij **Uruchom** na wybranych kartach.

**Personel → Dostęp do dotacji**
Utwórz osobne konta. Udostępnij link lub **Adres dla zespołu**. Nie udostępniaj danych właściciela. `https://IP:40120`
Każdy członek zespołu może wybrać swój język w **Ustawienia → Język**.

**Ostrzeżenie HTTPS przed logowaniem**
Tylko dla oczekiwanego certyfikatu z podpisem własnym pod właściwym adresem. Skopiuj odcisk SHA-256 ze szczegółów certyfikatu w przeglądarce. W oknie serwera wpisz **/verify**, spację i odcisk. Przy dostępie zdalnym potwierdź zgodność z właścicielem innym kanałem. Tylko gdy odcisk się zgadza, a jedynym problemem jest nieznany wystawca, wybierz **Zaawansowane → Przejdź do …**, jeśli opcja jest dostępna. W przeciwnym razie przerwij. Zaufany certyfikat dla tego adresu usuwa ostrzeżenie.

**Brak połączenia? Sprawdź router lub zaporę dostawcy. Nie otwieraj portów mostu.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120

## Nederlands

F11 opent en sluit het menu. Esc sluit het paneel. Xbox met een geschikte VI:MP-client — LB + ← snelmenu, LB + ↓ console, LB + ↑ noclip. Navigeer met het kruis, kies met A en ga terug met B. Gebruik in noclip de linkerstick om te bewegen en de rechterstick om rond te kijken.

**v0.3.2 → v0.3.10** · Stop alle servers, typ **/exit** en maak een volledige back-up. Pak **VxAdmin.zip** apart uit. Kopieer de inhoud van VxAdmin naast het oorspronkelijke BAT-bestand, voeg mappen samen en vervang overeenkomende bestanden. Bewaar **VxAdmin Files/private** inclusief **versions**, **servers**, **VI-MP** en de resources. Start het oorspronkelijke BAT-bestand. Verschijnt de eerste installatie, sluit dan af en controleer het pad. Start de servers en controleer versie 0.3.10.

1. Pak het ZIP-bestand direct uit in Documenten, buiten cloudsynchronisatie. Open `Documents\VxAdmin\Start VxAdmin.bat`
2. Kies eerst je taal en daarna de servermodus.
   - **1** — Eén server (druk op Enter). Geef de server een naam en kies of hij in de openbare lijst verschijnt. Rechtstreeks verbinden via IP blijft mogelijk.
     `Documents\VxAdmin\VI-MP\server\` → `server.cfg` + `resources\`
   - **2** — Meerdere servers. Klik na het aanmelden op **Nieuwe server**, kies een naam en wie toegang heeft en klik op **Aanmaken en starten**.
     `Documents\VxAdmin\servers\Name - ID\server\` → `server.cfg` + `resources\`
   - **3** — Bestaande server. Stop VI:MP. Installeert VxAdmin en vraagt HTTPS-toegang voor alleen het paneel (TCP 40120). Plak het pad naar de map met `vimp-server.exe` of naar `server\resources`. VxAdmin maakt een kopie van `server.cfg` in `VxAdmin Files\private`, voegt de brug toe en behoudt de spelpoort. Gebruik voortaan **Start VxAdmin.bat**. Aangepaste BAT-argumenten worden niet overgenomen.
3. Bevestig het IP-adres of domein voor je team. Controleer bij een VPS het openbare IP-adres in het hostingpaneel. Typ **Y** en geef toestemming in Windows Firewall.
4. Bewaar de eigenaarsgegevens uit Kladblok vóór het aanmelden in een wachtwoordmanager. Als het bestand niet opent, vind je het hier
   `VxAdmin Files\private\first-login.txt`
5. Wacht op **Online**. Gebruik in VI:MP het IP-adres van de server en poort **7788** of de poort op de serverkaart.

**Start VxAdmin.bat** · `/exit`
Laat het BAT-venster open om online te blijven. Start na elke afsluiting dezelfde **Start VxAdmin.bat** opnieuw. Klik bij meerdere servers op **Starten** voor elke gewenste server.

**Team → Toegang tot subsidie**
Maak aparte accounts aan. Deel de link of **Teamlink**. Houd je eigenaarsgegevens geheim. `https://IP:40120`
Elk teamlid kiest een eigen taal via **Instellingen → Taal**.

**HTTPS-waarschuwing vóór het aanmelden**
Alleen voor het verwachte zelfondertekende certificaat op het juiste adres. Kopieer de SHA-256-vingerafdruk uit de certificaatgegevens in de browser. Typ in het servervenster **/verify**, een spatie en de vingerafdruk. Bevestig bij toegang op afstand de overeenkomst via een ander kanaal met de eigenaar. Kies alleen bij een overeenkomst en uitsluitend een onbekende uitgever **Geavanceerd → Doorgaan naar …** indien beschikbaar. Stop anders. Een vertrouwd certificaat voor dit adres voorkomt deze waarschuwing.

**Geen verbinding? Controleer de router of de firewall van je provider. Houd de bridgepoorten privé.**
VI:MP · TCP + UDP  |  VxAdmin · TCP 40120
