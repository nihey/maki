# Maki privacy policy

Effective December 30, 2026.

Maki is an unofficial Android and iPhone companion for [Herdr](https://github.com/herdrdev/herdr). It is not affiliated with the Herdr project. Its source is published at <https://github.com/nihey/maki>.

## Summary

Maki connects directly to your own computers for live sessions. The developer does not receive your pairing credentials, session content or computer readings. Starting with version 1.1.0, the app checks Expo for software updates. If you use the optional Hermes chat, your computer sends your Hermes messages and the agent output it reads to Hermes's AI model provider. If you scan a pairing code, Google's code scanner sends Google diagnostic and usage data (see below). The app has no accounts, ads or crash reporting, and no analytics of its own. When you tap discover, the app checks port 8787 on devices on your tailnet.

## Offline demo

**Try offline demo** creates two fictional computers in memory. Prompts, sample replies, project changes and simulated commands stay in memory and disappear when you exit the demo or quit the app. The demo does not connect to a bridge or an AI provider. Dictation language is a separate device preference. Opening a support link or a draft email uses your browser or mail app.

## Data stored on your phone

- Each paired bridge's address, name and pairing token. Expo SecureStore protects these with Android Keystore on Android and Keychain on iPhone.
- Your dictation language choice (English or Portuguese).

Removing a machine in the app deletes its saved entry. Clearing app storage or uninstalling removes the local credentials on Android. On iPhone, Keychain entries can survive reinstallation. Remove a machine before uninstalling if you want to clear its entry. Rotate its token on the bridge to revoke access.

## Data sent over the network

**Software updates.** Release builds from 1.1.0 check Expo for updates at launch, including before pairing and when using the demo. Expo receives the request IP address, a randomly generated installation identifier, platform, runtime version, release channel and update identifiers. Expo uses this information to deliver compatible code and assets and report update adoption and failures to the developer. The app caches updates on the phone. These requests exclude bridge credentials, machine names, agent content and computer readings. See [Expo’s privacy policy](https://expo.dev/privacy).

Maki sends live session requests to the bridge addresses you enter or pick. Use a private Tailscale network or HTTPS. Plain HTTP outside an encrypted network may expose tokens and session data in transit. These requests carry the pairing token, the prompts, keys and text that you send, the sessions and terminals that you start (project, home or other folder, agent kind and name), the commands that you run in terminals, and the agent status and terminal output that your computer returns. When you open device discovery, they also return the names and private addresses of the devices on your tailnet. When you tap discover, the app also sends one request without your pairing token to port 8787 of each online device on your tailnet (at most 64) to see which ones run the bridge; the results are kept only while the screen is open. When you browse folders for a new session, they return the names of the folders on your computer that you open, never files or their contents; the app keeps them only while the folder list is open. This data moves between your phone and your own computer. It is not sent to the developer or to any other party, except for services you choose to use on your computer, including agent and quota providers.

**Scanning a pairing code.** On iPhone, enter the address and token manually. When you tap **scan code**, Android opens Google's code scanner, which is part of Google Play services. The app has no camera permission and never sees the camera image: the scanner hands the app only the text of the code (the bridge address, its pairing token and the computer's name), which the app puts into the pairing fields and saves like a typed pairing. Google states that all image processing happens on the device and that Google does not store the results or image data. The first time it is used, Google Play services may need to download the scanner. Google's ML Kit, which provides the scanner, sends Google diagnostic and usage data when it is used: the device's manufacturer, model and OS version, the app's package name and version, a per-installation identifier that is not meant to identify you or your device, and performance metrics, settings and error codes. Google states that it uses this data for diagnostics and usage analytics, encrypts it in transit and does not transfer it to third parties ([ML Kit's Android data disclosure](https://developers.google.com/ml-kit/android-data-disclosure)).

## Projects, limits and clipboard images

In the all-machines view the phone requests task and project information from each paired computer independently while the view is active. These snapshots stay in memory. Group names, pinned headings and tab assignments are saved on the relevant computer. An optional shared assignment file also updates the desktop sidebar. Removing a phone profile leaves those computer settings in place.

When you open limits, a configured computer can query its local tools and their account services. Only provider names, remaining percentages and a limited status reach the phone. The app never requests account credentials for those tools.

When refreshing sessions or checking paired computers, Maki can receive the computer's load averages, logical CPU count, memory pressure, available RAM, and free and total swap space. These are system-wide readings. The app keeps no history of them.

The app reads an image from the phone’s clipboard only when you tap the image button. The preview stays on the phone until you choose **add to draft**. This uploads a PNG (up to 3 MiB and 20 megapixels) to your paired computer and puts the file path in the draft. The bridge schedules deletion after one hour and checks for expired files at startup. Cancelling the draft after upload does not delete the file early. If you send the path, an agent may read the image and share it with its provider under that service's own policies.

## Home screen widgets and local alerts

Widgets display information about the active computer where anyone who can see your Home Screen may read it. Android widget images and iPhone widget snapshots can include the 1-, 5- and 15-minute load averages, memory pressure and free swap space. Widgets only read status. They cannot approve tasks or send instructions.

**Android.** Placed widgets can show machine and agent names, workspace labels, status and task titles. Maki reads your bridge when a widget is added, resized or refreshed, about every 30 minutes when Android permits, and while the app's home screen is open. The widget library keeps its last rendered image in private storage, excluded from backups. Cached rows may remain visible when offline.

**iPhone.** Maki shares a limited snapshot with its WidgetKit extension using a private App Group. This happens when the app refreshes the active computer, even if you have not placed a widget. It includes the machine label, workspace labels, agent types, status, counts and reading time. Pairing tokens, terminal titles and output are excluded. A new snapshot replaces the previous one. Switching or forgetting the active machine clears the previous timeline. The extension does not contact your computers.

**Notifications.** Maki requests notification permission only when you enable agent alerts. To avoid duplicate alerts, SecureStore keeps your preference, the active machine ID and IDs of panes waiting for input. Turning alerts off in Maki clears this record. Alerts are generated locally and may appear on your lock screen. They contain no task names, commands or message text. No push notification token is collected.

## Hermes

The app includes an optional chat with a Hermes agent that runs on your computer, started by your bridge. Hermes starts when you open the Hermes chat. When you use it, your messages to Hermes, and what Hermes reads from your agents to answer (their names, task titles, project names and folders, status and recent terminal output, which can include code, logs or anything an agent printed), are sent from your computer to the AI model provider that Hermes is configured to use there. By default that is OpenAI, through your own Codex sign-in. When Hermes starts with a model it has not used before, it first sends one short test request with no agent data. The conversation is kept on your computer in Hermes's own session store. Maki only initiates Hermes model requests when you use the Hermes chat. Reporting a reply opens a draft email in your email app; nothing is sent unless you send it.

## Microphone

The app records audio only while dictation is on. Dictation starts when you tap the microphone and stops when you tap stop. The app requires on-device speech recognition on Android or iPhone, so speech is converted to text on the phone. The app does not save audio. The transcript only fills the text box. It is sent, to your own bridge, only when you tap Send (or start session / open terminal, for a new session's first task or a terminal's first command). Android or Google's speech service may download an offline language model the first time a language is used. That service is provided by your phone's system software and is subject to its own terms.

## Permissions

- **Internet:** connects to your bridges and checks Expo for app updates.
- **Microphone:** on-device dictation, only while you are dictating.
- Android pairing uses Google's code scanner. Maki does not request camera access. On iPhone, Maki uses manual pairing and does not browse your photo library.
- iPhone can request local network access to reach the bridge and speech recognition access for dictation.
- **Background work** (keep awake, network state, run at startup): lets Android run the home screen widget's updates. They are not shown as permission prompts.

## Children

The app is a developer tool. It is not directed at children.

## Changes and contact

Changes to this policy are published in this file, with a new effective date. Send questions through [GitHub issues](https://github.com/nihey/maki/issues).
