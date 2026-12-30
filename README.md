# Maki for Android and iPhone

![Maki • One quiet view of your fleet](mobile/assets/maki-night.png)

**See which coding agents need you, across all your computers.** Maki groups [Herdr](https://github.com/herdrdev/herdr) sessions by project. Open a task to read its terminal, reply to an agent, or start a new session in the same folder.

[Pair a computer](#start-the-bridge) · [Build the APK](#build-an-installable-apk-locally) · [Manage projects](#projects-on-your-phone) · [Widgets and alerts](#home-screen-widgets-and-alerts) · [Privacy](PRIVACY.md) · [Security](SECURITY.md)

| Pair a computer                                  | Find a task                                                | Check remaining limits                                       |
| ------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------ |
| ![Pairing in Maki](docs/images/maki-connect.png) | ![Projects across machines](docs/images/maki-projects.png) | ![Codex, Claude and Agy limits](docs/images/maki-limits.png) |

Maki connects over Tailscale to a small GraphQL bridge on each computer. The bridge talks to the local Herdr socket. Your agents keep running when the phone disconnects. The optional Hermes chat can summarize work across agents on the selected computer.

Maki is an unofficial Herdr companion, previously called **Herd Remote**. The Android package stays `io.github.nihey.herdremote` so an update signed with the same key keeps your paired computers. See [verification notes](docs/verification.md) for the emulator checks and sample data.

```text
Maki → Tailscale → GraphQL bridge :8787 → Herdr Unix socket
```

## Try it without a computer

Tap **Try offline demo** on the pairing screen. Open **All machines**, switch to **Running**, try **Limits** or tap the **+** on a project. The two sample machines simulate commands and replies. Tap **Offline demo · Exit** to discard the demo and return to pairing. Live mode requires a bridge on your own computer.

## Requirements

- Node.js 22.13+ and npm.
- A running Herdr server (tested against 0.9.5, public JSON API/protocol 22).
- Tailscale on your computer and phone, joined to the same tailnet. Your tailnet ACL must allow the phone to reach the computer on TCP 8787.
- Optional, for the Hermes chat: [Hermes Agent](https://github.com/NousResearch/hermes-agent) installed on the computer (tested with 0.21.0 and the 2026.9.24 git build `b200f5b`, default location `~/.hermes/hermes-agent`), signed in to a model provider (by default OpenAI through `hermes login` with Codex).
- Android 7+; local builds need a full JDK 17+ (including `javac`) and the Android SDK. The build script discovers the installed Android Studio JDK when the system Java has no compiler. Set `JAVA_HOME` to override it.
- iPhone with iOS 16.4 or later. Use manual pairing. Local iOS builds require macOS and Xcode.

## Start the bridge

```bash
git clone https://github.com/nihey/maki.git
cd maki
npm ci
npm run build:bridge
npm start -w bridge
```

The bridge discovers your Tailscale IPv4 and listens there on port 8787. It does not expose a public listener by default. Keep this process running while using the app.

In a second terminal, show your pairing settings:

```bash
npm run pairing -w bridge
```

Use the bridge URL printed by the pairing command (`http://<your-tailscale-ip>:8787`); verify your address with `tailscale ip -4`. The pairing command prints the token locally. Do not share it: it authorizes control of this Herdr session. Token generation is automatic; `.local/pairing-token` is ignored and restricted to its owner. The app saves credentials in Expo SecureStore.

Open Maki, enter that address and token, then tap **Connect**. On Android, you can also tap **Scan code** and scan the QR code the pairing command prints in your terminal: it fills in the address and token and connects. The QR holds the token too, so treat it like the token (it is printed only to a terminal, never into a file or log). Neither an Expo account nor a public hosting service is required to use a locally built APK.

## Discover and add other machines

1. Pair your first computer manually using the steps above.
2. Tap the machine name at the top of the home screen. A **switch machine** list shows every saved machine with its status (how many agents need input or are working, or `offline`, `token rejected`, `herdr not running`); tap one to switch to it. Its last row, **add or manage machines** (also under **Settings → Manage machines**), opens the full machines screen.
3. Tap **Discover devices** to list the Tailscale peers visible to that connected computer. Names, OS, private addresses and online status come from its local Tailscale inventory. The phone then checks port 8787 on each online device (one request without your token, at most 64 devices): devices whose bridge answers are listed under **bridge found** (marked **saved** if you already have them), the rest under **other devices**.
4. Tap **Add <device>**. The app prefills its address (port 8787); enter a display name and the pairing token from that computer's bridge, then tap **Verify and add machine**.
5. Use the **Your machines** screen to switch between saved profiles or remove one. You can also **Add manually**, including when the current bridge is offline.

Every computer needs its own running Herdr server and Maki bridge. Copy this checkout to that machine, install/build/start its bridge, and run `npm run pairing -w bridge` there to get its token. Discovery lists devices; it does not install software remotely. **bridge found** means a bridge answered your phone on port 8787; a bridge on another port, or behind an ACL that blocks your phone, shows under **other devices** and can still be added manually. Tailnet ACLs/firewalls must allow phone → computer TCP 8787.

On each computer, check `herdr status server` for the socket path. Set `HERDR_SOCKET_PATH` in its bridge configuration if the platform or named session uses a different path from the default.

Discovery runs the local `tailscale status --json` command on the paired bridge, not a phone subnet scan. It needs no Tailscale admin API key and returns no users, keys, public endpoints or traffic statistics. Results are cached for up to 10 seconds. If discovery says the bridge needs updating, rebuild/restart that bridge; manual pairing remains available.

Machine tokens are stored separately in Expo SecureStore; up to 20 profiles are supported. Upgrading from 0.1.0 migrates the existing pairing automatically. Saving the same normalized bridge address updates its profile. Different addresses or DNS aliases are separate profiles, even if they refer to one computer.

Selecting a machine resets its agent list/output, and pane IDs are always scoped to that profile. Removing a profile leaves its agents running; removing the active profile selects another saved machine or returns to initial pairing. It does not revoke the bridge token on the computer.

Optional configuration goes in `bridge/.env` (copy from `bridge/.env.example`). For localhost testing set `HERDR_MOBILE_HOST=127.0.0.1`. For a named session set `HERDR_SOCKET_PATH` to its socket path. Defaults point to the installed user's `~/.config/herdr/herdr.sock`. Token rotation: stop the bridge, delete `.local/pairing-token`, restart, and re-pair the app. Explicit environment tokens must be at least 32 characters.

## Run with Expo

```bash
npm start -w mobile
```

Open the displayed QR code with a compatible Expo Go version on Android. Both devices must be able to reach Metro (port 8081) as well as the bridge. For remote tailnet development, set `REACT_NATIVE_PACKAGER_HOSTNAME` to your computer's Tailscale IP before starting Expo. A standalone APK only needs the bridge and Tailscale; Metro is unnecessary.

`./dev.sh` launches the bridge and Metro in tmux split panes.

## Build an installable APK locally

```bash
npm run build:android
```

Output: `artifacts/maki.apk`. This is a standalone release-mode APK with its JS bundle included. It is signed with your private upload key when `.local/upload-keystore.properties` exists (see below). Otherwise it uses React Native's public debug key, which is suitable only for personal sideloading. The default architecture is arm64-v8a. Use `ANDROID_ARCHITECTURES=arm64-v8a,x86_64 npm run build:android` for an emulator-compatible APK, or include all supported architectures if needed.

Install by copying the APK to your phone and opening it, or with a connected USB device:

```bash
adb install -r artifacts/maki.apk
```

## Over-the-air app updates

Maki 1.1.0 is the first version with [Expo Update](https://docs.expo.dev/eas-update/getting-started/). Install a signed build once on each device. Older versions have update checks disabled. The app checks for a compatible update at launch, downloads it in the background and normally applies it the next time you fully close and reopen it. The embedded app works offline.

The local release APK and EAS production builds use the `production` channel. The runtime is the app version in `mobile/app.json`. For a JavaScript or bundled asset change, test and push the commit, then publish from `mobile/` as the project owner.

```bash
npx eas-cli@latest update --channel production --environment production --platform all --message "Describe the change"
npx eas-cli@latest channel:view production
```

Check that both platforms appear on the correct runtime. Changes to native modules, permissions, registered widgets and launcher preview images need a new native build. Increment the app version and the Android and iPhone build counters before rebuilding. Forks must replace the Expo project ID, owner and update URL before building.

### Test builds over the air

Firebase App Distribution is the Android counterpart to TestFlight and accepts the APK as is; the app needs no Firebase SDK or `google-services.json`. In your own Firebase project, register an Android app with package `io.github.nihey.herdremote`, create a tester group, then bump `version`/`versionCode` in `mobile/app.json`, build, and drop `artifacts/maki.apk` on App Distribution › Releases (or run `firebase appdistribution:distribute artifacts/maki.apk --app <firebase-app-id> --groups <group-alias>`). Testers accept the emailed invite and install updates through the Firebase App Tester app. An update installs only when it has the same signing key, so build test APKs with the upload key before inviting other people.

### Publish to Google Play

Play requires an App Bundle signed with a private upload key. Create the key once and keep both files out of Git (`.local/` is ignored):

```bash
umask 077
keytool -genkeypair -keystore .local/upload-keystore.jks -storetype PKCS12 -alias upload \
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Maki upload key"
printf 'storeFile=%s\nstorePassword=<password>\nkeyAlias=upload\nkeyPassword=<password>\n' \
  "$PWD/.local/upload-keystore.jks" > .local/upload-keystore.properties
```

Back up both files privately. Play App Signing holds the key that signs the installed app. If you lose the upload key, Play support can reset it, but you can't upload updates until it does.

```bash
npm run build:android:bundle
```

Output: `artifacts/maki.aab`, covering all four Android ABIs. The build script passes the key to Gradle through the environment, so passwords never appear in process arguments. Bump `version` and `versionCode` in `mobile/app.json` for every upload. Upload the bundle in Play Console › Test and release, starting with internal testing. Use [PRIVACY.md](PRIVACY.md) on GitHub as the privacy policy URL.

Native projects are generated from `mobile/app.json`. Do not edit generated Android files. To create a signed distributable through EAS, run `npx eas-cli@latest build --platform android --profile preview` from `mobile/` after configuring your own Expo project. `production` builds an AAB. The local APK is intended for personal use; retain your signing key if you plan to distribute updates.

## Build for iPhone

After `npm ci` at the repository root, run `cd mobile` and `npx expo run:ios` on a Mac. A simulator can run the offline demo. A physical iPhone must be able to reach your bridge. For distribution, use `npx eas-cli build --platform ios --profile production` with an authorized Expo project and Apple signing team. Increase `ios.buildNumber` before each upload. Forks should choose their own Expo project, owner and bundle identifier. Keep signing material outside the repository.

## Projects on your phone

**Projects** opens on the active computer. Pair another computer, then tap **all machines** to combine them. Identical project names share a heading. Each task shows its computer. The workspace appears when its name differs from the group. Opening a task switches to its computer first. **Agents** keeps the original single-machine view. Hermes and the widget still follow the active computer.

| Goal                 | On your phone                                                                                                                                                                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Find work            | **All** includes shells. **Needs you** includes blocked agents and finished tasks ready for review. **Running** includes working agents. Search by project, task, machine, agent or directory.                                                                                  |
| Reduce clutter       | Tap a heading to fold it, use **fold** or **expand** for all visible groups, or tap the sliders to hide extra details.                                                                                                                                                          |
| Open another session | Tap **+** beside the project. Pick a task when several folders or machines match. The new tab inherits its directory and group. Choose **terminal** or an agent and confirm in the sheet.                                                                                       |
| Keep an empty group  | Use **+ group** on the active machine. Pin an existing name or create a new one. Use **+** on an empty heading to choose a starting folder.                                                                                                                                     |
| Move a tab           | Tap **…** or hold a task. Choose a heading, type a name, apply **use folder match** when offered, or reset to the workspace group. All panes in the tab move together. Processes and files stay on their computer.                                                              |
| Remove a heading     | When empty, tap **remove empty group** for that computer and confirm. The bridge checks again before removal. No terminals, files or workspaces are deleted.                                                                                                                    |
| See quota            | Tap **limits** for 5-hour and 7-day percentages remaining on the active computer. A dash means no current reading. Codex can report only one window.                                                                                                                            |
| Paste an image       | Copy an image on your phone, open an agent, tap **…** on the key row and then the image icon, review the preview and choose **add to draft**. The bridge saves a temporary PNG and appends its path. Send it when ready. The agent needs access to that path and image support. |

An interrupted connection leaves the last known tasks dimmed and read-only until a successful poll. Those rows count only in **All**. A network outage can leave work running, while shutting down the computer stops its processes. Check the task after reconnecting. The phone never restarts jobs automatically.

### Computer load and memory pressure

**Projects** and **Agents** show the active computer's load averages over **1, 5 and 15 minutes**, from left to right, alongside memory pressure and free swap. On Linux the three numbers come from `/proc/loadavg`, just like [htop](https://github.com/htop-dev/htop/blob/3.4.1/linux/Platform.c#L264-L284). Tap the readings for logical CPU count, free and total swap, and available RAM where supported. Tap the computer name to compare machines.

- **Linux** shows the percentage of the last minute when at least one task was waiting for memory ([memory PSI](https://docs.kernel.org/accounting/psi.html)). A computer can use most of its RAM and still show 0.00% pressure. **RAM available** estimates how much memory new applications can use without swapping. **Swap free** shows the unused space in the configured swap pool.
- **macOS** reports pressure as normal, warning or critical. Its swap pool can grow, so free swap refers to the current allocation.
- **0 B** means the swap pool is full. **None** means no swap is allocated. A dash means the reading is unavailable.

Install bridge 0.11.0 on each computer for all readings. Update the checkout, run `npm ci` and `npm run build:bridge`, then restart the bridge process. Phone updates leave the computer’s bridge unchanged. Older bridges still show agents and any readings they support.

### Bridge options for Projects

Rebuild and restart each bridge after upgrading to 0.10.0. Older bridges still support grouping by workspace and the original session actions. Updated bridges support group edits and image uploads by default. Pins and tab overrides are stored per socket under the bridge's private state directory. A pin survives closing the last session. Tab overrides expire when the terminal IDs change.

Optionally set these environment variables on the **computer running the bridge**. Use absolute paths and keep machine-specific settings outside Git.

- `HERDR_MOBILE_PROJECTS` can point to your Herdr Sidebar JSON configuration. The bridge reads `projects` and optionally `assignmentsFile`. Point that file at the local sidebar's tab assignments **only for the same Herdr socket** if you want edits shared in both directions. Phone pins remain separate. Rules match workspace names and suggest a group from the closest matching directory when all panes agree.
- `HERDR_MOBILE_QUOTA_SOURCE` can point to the installed Herdr Sidebar `src/quota-source.mts`. Use Node 22.18+ or 24 for TypeScript modules. Make sure the service can find the signed-in CLIs. The bridge reads the source only when limits are requested. The phone receives percentages and a restricted Codex status.
- An operator with custom desktop rules may instead point `HERDR_MOBILE_PROJECTS` at a local ES module exporting `projectNames`, `matchProject(text)` and `tabFile`. Both module options execute local code as the bridge user. Only use trusted, owner-controlled files.

Example JSON for a computer with two related workspaces and a persistent empty heading

```json
{
  "projects": [
    {
      "name": "Orbit",
      "labels": ["orbit-web", "orbit-api"],
      "prefixes": ["orbit-tool-"]
    },
    { "name": "Notes" }
  ]
}
```

## Home screen widgets and alerts

Open **Widgets & alerts** from the pairing screen or **Connection settings**. Pick **Overview**, **Needs you** or **Running**, then choose a **Preview size** to see an example with fictional data. Each widget follows the **active computer**, even in All machines mode.

All three widgets show the [1-, 5- and 15-minute load averages, memory pressure and free swap](#computer-load-and-memory-pressure) at the displayed time. Small Android layouts keep just the agent information when space is tight. Offline and expired views hide computer readings.

![Android and iPhone home screen examples with fictional agents](docs/images/maki-widgets.png)

| Widget      | What to look for                                                     | Android examples                                                | iPhone examples                                                    |
| ----------- | -------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------ |
| Maki agents | Input, working and idle counts. Completed agents count as idle here. | [1×1 to 4×4](docs/images/widgets/Maki-Android-01-Overview.png)  | [Small to Large](docs/images/widgets/Maki-iPhone-01-Overview.png)  |
| Needs you   | Blocked agents first, then completed work awaiting review.           | [1×1 to 4×4](docs/images/widgets/Maki-Android-02-Needs-you.png) | [Small to Large](docs/images/widgets/Maki-iPhone-02-Needs-you.png) |
| Running     | Agents still working.                                                | [1×1 to 4×4](docs/images/widgets/Maki-Android-03-Running.png)   | [Small to Large](docs/images/widgets/Maki-iPhone-03-Running.png)   |

**Android** · Tap **Add** or long-press the home screen and choose **Widgets → Maki**. Touch and hold the placed widget and drag its edges to resize. The launcher sets the initial size and available grid. The preview size only changes the example in Maki.

| Example sizes         | What fits                                              |
| --------------------- | ------------------------------------------------------ |
| 1×1                   | Total agents, items needing attention or running jobs  |
| 2×1 · 3×1 · 4×1       | A strip with status counts or the selected queue total |
| 2×2                   | Stacked counts or the first project in the queue       |
| 3×2 · 4×2 · 4×3 · 4×4 | Agent rows, with more visible as the widget grows      |

Maki adapts to the actual space and your text size. Tap a compact widget to open Maki. In larger layouts tap a live row to open its agent or ↻ to refresh. Android schedules a refresh roughly every 30 minutes. When the bridge is offline, compact views show a warning and cached rows in larger views are dimmed.

**iPhone** · Launch Maki once. Touch and hold the Home Screen, choose **Edit → Add Widget → Maki**, then select a widget and choose **Small**, **Medium** or **Large**. Open Maki to refresh. The widget shows a time and asks you to reopen Maki after 15 minutes. WidgetKit controls when a change appears.

**Agent notifications** · Select **Enable notifications** and allow the system prompt. The first reading is silent. A new request for input triggers a local alert without any task details. Turning alerts off clears the saved comparison. Checks run while Maki's home screen is visible and during Android widget updates. There is no remote push service, so an agent can start and finish waiting between checks.

For iOS device builds, provision the main app and `org.nihey.maki.widgets` extension with the shared App Group `group.org.nihey.maki`. Regenerate the native project with Expo prebuild. A fork needs its own identifiers in `mobile/app.json`. Android keeps the original widget provider so existing placements continue to work.

## Using the app

- **Navigation** — Tap **Projects** for grouped tasks, **Agents** for the active computer’s list or **Machines** to pair and manage computers. Tap the machine name to switch computers. **New** stays in the top bar when you scroll.
- **Pixel Crest Night** — Maki uses an indigo background with ivory text. Coral marks actions and input requests, blue marks reviews, and mint marks running jobs. The pixel headings use Pixelify Sans. Session labels use JetBrains Mono. Terminal output keeps Noto Sans Mono. The fonts and their licenses are in [mobile/assets/fonts](mobile/assets/fonts).
- **Agents:** agents that need input are listed first. Filter by workspace, by directory/name, or tap the all / ◐ working / ● input counters; tap an agent to inspect its terminal. Status is Herdr's detection; inspect the screen before acting on an unexpected question.
- **New session:** tap **New**. The top row is the machine it starts on (the current one, with its status); tap **change** to pick another saved machine. Nothing switches until the session starts; the app then switches to that machine and opens it, and closing the sheet changes nothing. **New** also shows when the current machine can't be reached, opening on the machine list. Then pick a project open in Herdr, **Home folder**, or **browse folders…** for any folder on that computer, pick the agent (defaults to the one you use there) and optionally type or dictate a first task. Herdr opens a new tab in that project's folder on your computer (your screen there doesn't switch), starts the agent and waits until it is ready (up to about 40 seconds), then the app sends the first task and opens the terminal. Existing agents are untouched. The agent CLI must be installed on that computer. If the agent is still starting or delivery is uncertain, the task stays in the terminal's text box instead of being sent. Requires the 0.4.0 bridge (0.5.0 for the home folder): rebuild and restart it after updating.
- **Any folder:** **browse folders…** starts in your home folder. Tap a folder to open it, `..` to go up, then **use** it. Type to filter the list, type a path starting with `~` or `/` to jump there, or a `.` to show hidden folders. A folder already open as a project gets a new tab there; any other folder opens as a new Herdr workspace named after it (your screen there doesn't switch) and is listed as a project from then on. The bridge sends folder names only, never files. Requires the 0.9.0 bridge.
- **Terminal:** in the same sheet, choose **terminal** instead of an agent to open a plain shell in a new tab: in the project's folder, or in your home folder. Home terminals share one Herdr workspace named `phone`, created the first time. An optional first command runs once the shell shows its prompt; if it is still starting, the command waits in the text box. Type `claude` (or any agent) there and the screen switches to the agent controls once Herdr detects it. Requires the 0.5.0 bridge.
- **Recent / Screen:** choose recent output or the current terminal screen. Lines are shown exactly as on your computer, never re-wrapped: swipe sideways to read wide terminals (a `← swipe →` hint shows when the screen is wider than the phone). Full-screen apps such as Claude's interface have no scrollback, so they always show their screen; the bridge never scrolls them to collect history. Select/copy terminal text. Scrolling up freezes the text where you are reading (**PAUSED**) while the agent keeps working; the pill counts new lines. Tap it or scroll to the bottom to resume following.
- **Prompt** (agents): sends the text plus Enter. **Run** (plain terminals): types the command and presses Enter. **Type:** writes literal terminal text without Enter, for interactive responses, Tab completion or half-written commands. If Run's Enter does not arrive, the command stays typed and is not resent. Use the key toolbar to finish a reply or navigate a question. The app does not automatically answer approvals.
- **Dictation:** tap the mic beside the composer and speak; words appear in the draft as you talk. Tap ■ to stop, review, then send. Nothing is sent automatically. The **EN/PT** chip picks English or Brazilian Portuguese before you speak and is remembered. Recognition runs only on the phone when an on-device language model is available. On Android 13+, you may be offered an offline download. On iPhone, allow microphone and speech recognition access. Audio and transcripts never go to the bridge or any cloud service.
- **Hermes:** the first row on the home screen is a conversation with a Hermes agent running on that computer. Ask "how is the payments migration going?" or "what's everyone doing?"; tell it "tell the invoices agent to also check the staging logs" or "start a claude in shop-web to compare pricing pages". It reads your agents' recent output, sends messages as normal prompts and starts agents in new tabs, then names the agents it read, messaged or started (tap one to open it). It does not edit files or run commands itself, and never answers approval prompts. The bridge allows at most 3 agents messaged or started per message, and a request you stop never runs later. Hermes uses Codex's default model (from `~/.codex/config.toml`) and says so on screen if it has to fall back to Hermes's own default. Long-press a reply to report it. Set `HERDR_MOBILE_HERMES_PYTHON` if Hermes is installed elsewhere. Requires the 0.6.0 bridge.
- **Widgets & alerts** previews the [three home screen widgets](#home-screen-widgets-and-alerts) and lets you enable agent notifications.
- **Herdr crashed:** when the bridge is up but Herdr is not running on that computer, the home screen shows **herdr is not running** with a **start herdr** button. The bridge starts the Herdr server in the background and waits until it answers (up to 20 seconds); Herdr then reopens its saved workspaces and resumes the agents it can, and `herdr` on the computer attaches to that same server. It only starts a Herdr whose socket is gone or refuses connections: never automatically, never a second copy, and it never stops or restarts one (a Herdr that is running but frozen shows the usual error and has to be handled on the computer). With systemd (Linux), Herdr runs in its own user unit, `herdr-mobile-server` (`herdr-mobile-server-<session>` for a named Herdr session), so restarting the bridge never takes Herdr or its agents down; check it with `systemctl --user status herdr-mobile-server`. The bridge looks for `herdr` on its PATH and in `~/.local/bin`; set `HERDR_MOBILE_HERDR_BIN` if it is elsewhere. Requires a bridge newer than 0.7.0.
- **Ctrl+C** interrupts the selected terminal and can stop its foreground task. The arrows send keys to that same terminal without changing your draft.
- **Shift+Left** in Codex works by tapping **Shift** and then **←**, or by holding **←**. This works in all four directions. Shift clears after one key. Tap Shift again to cancel.
- **…** opens the extra keys, including Esc, Tab, Backspace, Enter, y and n. Tap Shift and then Tab for Shift+Tab.
- **Terminals:** inspect a shell or unrecognized process. **Start an agent here** launches an installed agent CLI in that explicit pane; Herdr verifies availability. Enter a unique lowercase agent name and a Herdr agent kind.
- Foreground state and output refresh about every 3 and 1.5 seconds respectively, with bounded backoff on failures. App polling pauses in the background.
- A disconnected mutation is never retried automatically. If delivery is uncertain, inspect refreshed output before sending it again. Failed sends retain your draft.
- **Settings → Forget connection** removes the active saved profile. **Manage machines** offers confirmed removal and switching; other saved profiles remain available.

## Keep the bridge running

For development, use `./dev.sh`. For a persistent Linux service, copy [the example unit](bridge/maki.service.example) to `~/.config/systemd/user/maki.service` and edit the checkout and Node paths. Build the bridge, then run `systemctl --user daemon-reload` and `systemctl --user enable --now maki`. Use `journalctl --user -u maki` to check the logs. After changing bridge code, run `npm run build:bridge && systemctl --user restart maki`.

### Updating an existing checkout

Change the Git remote with `git remote set-url origin https://github.com/nihey/maki.git`. If you move the directory, keep the ignored `.local/` folder, update the service’s `WorkingDirectory` and check the `storeFile` path in `.local/upload-keystore.properties` if present. Existing `herdr-mobile.service` installations can retain the original unit name. Run only one bridge per port. Existing `HERDR_MOBILE_*` settings still work.

## Checks

```bash
npm run lint:fix
npm run typecheck
npm test
npm run integration
npm run build:bridge
npm run export:android -w mobile
```

Tests exercise socket framing, daemon errors, correlation, disconnect/timeout handling, size limits, authentication before daemon access, GraphQL mapping/validation, and URL normalization. Mutation tests use a fake socket or an isolated test session, never existing user agents.

`npm run integration` requires the installed `herdr` executable. It creates a unique disposable named server, exercises GraphQL snapshot/input/keys/output, a new session (tab → agent start → first task), a reclassified tab and a grouped terminal running a `printf` marker, two home terminals sharing one `phone` workspace (in a temporary home folder), and a folder browsed to and started in (a new workspace named after it, reused by a terminal in the same folder) end to end, and stops only that test server. With Hermes installed it also runs the real Hermes host against a scripted fake model (no model calls): list, one send, the 3-agent limit and a start in the home workspace, only in that disposable session. The "agent" is a stand-in `codex` script on a plain `/bin/sh` PATH; the test refuses to start or prompt anything unless the stand-in is what runs, so no real agent CLI or AI provider is used.

## Troubleshooting

- **Cannot reach bridge:** verify Tailscale is connected on both devices, the bridge process is running, the saved IP/port are correct, and the tailnet ACL/firewall permits TCP 8787. Check `tailscale status` and `tailscale ping <computer>`.
- **Token rejected:** show the current pairing token locally and re-pair. Installing a different signed build or rotating the bridge token can require re-pairing.
- **Herdr unavailable:** confirm `herdr status server` and the configured socket path. Named sessions use different sockets. Run the bridge as the same user as Herdr.
- **Agent blocked:** inspect the visible screen, switch to Type text, and use logical terminal keys to answer intentionally.
- **No such agent / pane:** refresh the list; panes may have closed or moved. Cross-workspace moves change public pane IDs.
- **Start timeout or uncertain delivery:** inspect the pane before retrying; the agent may still have started.
- **Dictation unavailable:** grant the microphone permission (Android Settings › Apps › Maki › Permissions). If the download prompt keeps returning, check the language under Settings › Android System Intelligence › On-device speech recognition, or update Speech Recognition & Synthesis from Google Play.
- **Local build SDK error:** set `ANDROID_HOME` to your SDK and install SDK 36 plus any SDK/NDK components requested by Gradle. Gradle downloads its toolchain on the first build.

Android allows HTTP. iPhone allows local networking and HTTP to configured private IP ranges including Tailscale IPv4. Tailscale encrypts traffic between tailnet devices; use an HTTPS endpoint for connections outside that network. The bridge has no unauthenticated data operations, arbitrary shell API, or Herdr shutdown endpoint.
