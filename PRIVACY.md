# Maki privacy policy

Effective December 18, 2026.

Maki is an unofficial Android and iPhone companion for [Herdr](https://github.com/herdrdev/herdr). It is not affiliated with the Herdr project. Its source is published at <https://github.com/nihey/maki>.

## Summary

The developer runs no server and receives no data from the app. If you use the optional Hermes chat, your computer sends your Hermes messages and the agent output it reads to Hermes's AI model provider. If you scan a pairing code, Google's code scanner sends Google diagnostic and usage data (see below). The app has no accounts, ads or crash reporting, and no analytics of its own. Otherwise it talks only to your own devices: the bridges that you pair (small programs that you run on your own computers) and, when you tap discover, port 8787 of the devices on your tailnet.

## Offline demo

**Try offline demo** creates two fictional computers in memory. Prompts, sample replies, project changes and simulated commands stay in memory and disappear when you exit the demo or quit the app. The demo does not connect to a bridge or an AI provider. Dictation language is a separate device preference. Opening a support link or a draft email uses your browser or mail app.

## Data stored on your phone

- Each paired bridge's address, name and pairing token. Expo SecureStore protects these with Android Keystore on Android and Keychain on iPhone.
- Your dictation language choice (English or Portuguese).

Removing a machine in the app deletes its saved entry. Clearing app storage or uninstalling removes the local credentials on Android. On iPhone, Keychain entries can survive reinstallation. Remove a machine before uninstalling if you want to clear its entry. Rotate its token on the bridge to revoke access.

## Data sent over the network

Maki sends live session requests to the bridge addresses you enter or pick. Use a private Tailscale network or HTTPS. Plain HTTP outside an encrypted network may expose tokens and session data in transit. These requests carry the pairing token, the prompts, keys and text that you send, the sessions and terminals that you start (project, home or other folder, agent kind and name), the commands that you run in terminals, and the agent status and terminal output that your computer returns. When you open device discovery, they also return the names and private addresses of the devices on your tailnet. When you tap discover, the app also sends one request without your pairing token to port 8787 of each online device on your tailnet (at most 64) to see which ones run the bridge; the results are kept only while the screen is open. When you browse folders for a new session, they return the names of the folders on your computer that you open, never files or their contents; the app keeps them only while the folder list is open. This data moves between your phone and your own computer. It is not sent to the developer or to any other party, except for services you choose to use on your computer, including agent and quota providers.

**Scanning a pairing code.** On iPhone, enter the address and token manually. When you tap **scan code**, Android opens Google's code scanner, which is part of Google Play services. The app has no camera permission and never sees the camera image: the scanner hands the app only the text of the code (the bridge address, its pairing token and the computer's name), which the app puts into the pairing fields and saves like a typed pairing. Google states that all image processing happens on the device and that Google does not store the results or image data. The first time it is used, Google Play services may need to download the scanner. Google's ML Kit, which provides the scanner, sends Google diagnostic and usage data when it is used: the device's manufacturer, model and OS version, the app's package name and version, a per-installation identifier that is not meant to identify you or your device, and performance metrics, settings and error codes. Google states that it uses this data for diagnostics and usage analytics, encrypts it in transit and does not transfer it to third parties ([ML Kit's Android data disclosure](https://developers.google.com/ml-kit/android-data-disclosure)).

## Projects, limits and clipboard images

In the all-machines view the phone requests task and project information from each paired computer independently while the view is active. These snapshots stay in memory. Group names, pinned headings and tab assignments are saved on the relevant computer. An optional shared assignment file also updates the desktop sidebar. Removing a phone profile leaves those computer settings in place.

When you open limits, a configured computer can query its local tools and their account services. Only provider names, remaining percentages and a limited status reach the phone. The app never requests account credentials for those tools.

The app reads an image from the phone’s clipboard only when you tap the image button. The preview stays on the phone until you choose **add to draft**. This uploads a PNG (up to 3 MiB and 20 megapixels) to your paired computer and puts the file path in the draft. The bridge schedules deletion after one hour and checks for expired files at startup. Cancelling the draft after upload does not delete the file early. If you send the path, an agent may read the image and share it with its provider under that service's own policies.

## Android home screen widget

If you add the optional home screen widget, it shows the active machine's name and its agents' names, project names, status and terminal titles on your home screen, drawn by your launcher. It reads them from your own bridge, the same way the app does: when you add or resize it, tap refresh, every 30 minutes, and while the app is open. It keeps the last list in memory, to show it dimmed while the bridge can't be reached. The only copy on the phone's storage is the picture of the widget as last drawn, kept in the app's private storage until the next redraw or until you remove the widget, and left out of backups. The widget only reads. It never sends anything to your agents.

## Hermes

The app includes an optional chat with a Hermes agent that runs on your computer, started by your bridge. Hermes starts when you open the Hermes chat. When you use it, your messages to Hermes, and what Hermes reads from your agents to answer (their names, task titles, project names and folders, status and recent terminal output, which can include code, logs or anything an agent printed), are sent from your computer to the AI model provider that Hermes is configured to use there. By default that is OpenAI, through your own Codex sign-in. When Hermes starts with a model it has not used before, it first sends one short test request with no agent data. The conversation is kept on your computer in Hermes's own session store. Maki only initiates Hermes model requests when you use the Hermes chat. Reporting a reply opens a draft email in your email app; nothing is sent unless you send it.

## Microphone

The app records audio only while dictation is on. Dictation starts when you tap the microphone and stops when you tap stop. The app requires on-device speech recognition on Android or iPhone, so speech is converted to text on the phone. The app does not save audio. The transcript only fills the text box. It is sent, to your own bridge, only when you tap Send (or start session / open terminal, for a new session's first task or a terminal's first command). Android or Google's speech service may download an offline language model the first time a language is used. That service is provided by your phone's system software and is subject to its own terms.

## Permissions

- **Internet:** connects to your bridges.
- **Microphone:** on-device dictation, only while you are dictating.
- Android pairing uses Google's code scanner. Maki does not request camera access. On iPhone, Maki uses manual pairing and does not browse your photo library.
- iPhone can request local network access to reach the bridge and speech recognition access for dictation.
- **Background work** (keep awake, network state, run at startup): lets Android run the home screen widget's updates. They are not shown as permission prompts.

## Children

The app is a developer tool. It is not directed at children.

## Changes and contact

Changes to this policy are published in this file, with a new effective date. Send questions through [GitHub issues](https://github.com/nihey/maki/issues).
