# SentivoGuard 2.2.0-beta.2 for Windows x64

Private test build. This unsigned beta has not been tested on Windows. The desktop client uses Electron 32.3.3. Use a disposable test profile or virtual machine. Do not enter real passwords, API keys or personal files. Keep your existing protection enabled.

Extract the entire ZIP into a new folder. Close other copies of SentivoGuard. Open SentivoGuard.exe in the extracted folder. If Windows blocks it, stop. Do not disable security controls.

## Quick checks

1. Confirm the dashboard shows the connection to the local service and no invented protection verdict. Older profiles may retain sample events from version 2.1.
2. Open Link Check and try https://example.org or http://site.example@192.0.2.3/example.exe. The second example should show a numeric host and multiple warnings. No URL is opened. Switch between English and Bulgarian. Press Clear.
3. Choose Disk Scan and select a small test folder containing ordinary documents. The dashboard should report the time, file count and finding count after completion. No findings does not guarantee safety.
4. Open Shield VPN. This version cannot establish a tunnel. Messaging, file transfer and hotspot are also unavailable. Nova requires separate configuration.
5. Exit before removing the extracted folder. If a tray icon is present, choose Quit there. Removing the folder leaves the local profile intact.

The Windows beta uses the existing local app profile and local service port. It is not a production release. The public download is unchanged.

## Privacy Center

Choose Privacy Center in the sidebar. Private mode starts off. Turn it on to hide earlier activity, disk scan summaries and Nova chats and pause recording them across restarts. Switching closes the Nova panel and discards its draft. Private mode also hides file details in new desktop notifications and blocks new Nova sends and VirusTotal hash lookups in the app. It does not prevent other network traffic, recall existing requests or restrict direct calls to the local service.

Clear local history requires confirmation. It removes those three histories from the active app profile, including hidden entries. It does not securely erase disk space or touch Vault, quarantine, settings, credentials, usage totals, service logs or external records.
