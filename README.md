# DisasterLink 🚨

**Stay Connected. Stay Safe. Stay Alive.**

DisasterLink is an offline-first disaster-support app concept designed
to help people stay connected to essential assistance when internet
connectivity or infrastructure becomes unreliable.

During floods, earthquakes, storms, and other emergencies, people may
struggle to request help, share their location, or make small essential
payments. DisasterLink explores a single mobile platform for three
practical needs: **offline payment records, SOS/location sharing, and
charging assistance coordination**.

> **Project status:** Prototype concept / development README. Confirm
> each feature against the current code before describing it as
> implemented.

## 🎯 Problem Statement

Many digital services depend on internet connectivity. During disasters
and network outages, affected people may be unable to:

-   Record small essential transactions.
-   Share their location or send an SOS request.
-   Find someone nearby who can provide charging assistance.

DisasterLink aims to provide useful local and nearby-device
functionality during limited or unavailable connectivity, then
synchronize eligible records when internet access returns.

## 💡 Proposed Solution

DisasterLink brings together three emergency-support modules:

### 1. Offline QR Payment Record

-   Create and scan QR codes for a limited-value demo transaction.
-   Store transaction records locally while offline.
-   Use unique transaction IDs and replay checks to reduce duplicate
    processing.
-   Mark records as **Pending Sync** until a server can reconcile them.
-   Demo transaction limit: **₹100 per transaction**.

**Important:** This is a prototype transaction-recording simulation. It
does **not** transfer money, connect to UPI, or settle funds with banks.
A locally recorded transaction is not proof of a completed real-world
payment.

### 2. SOS & Location Sharing

-   Let a user create an SOS request.
-   Capture GPS coordinates and a timestamp when location permission and
    GPS are available.
-   Share an SOS/location request with nearby devices when a supported
    peer-to-peer connection is available.
-   Make sharing consent-based and provide controls to stop or expire a
    request.
-   Keep the last-known location clearly identified as such when a fresh
    GPS fix is unavailable.

Location sharing depends on device permissions, GPS availability,
compatible nearby devices, and the communication method being
implemented. It does not guarantee that emergency services will receive
the request.

### 3. Charging Assistance

-   Let users request help when their phone battery is low.
-   Help nearby users coordinate physical charging support, such as a
    power bank, charger, USB-C cable, or supported reverse charging.
-   Exchange assistance requests between nearby devices if peer-to-peer
    communication is implemented.

**Important:** Software cannot transfer battery power between phones.
Actual charging requires compatible physical hardware and user action.

## ✨ Key Goals

-   Keep essential app functions useful during network disruption.
-   Store important records locally.
-   Support nearby-device communication without requiring internet
    access for the peer-to-peer exchange.
-   Synchronize eligible pending records when connectivity returns.
-   Make emergency sharing explicit, time-limited, and
    privacy-conscious.

## 🧱 Proposed Technology Stack

  -----------------------------------------------------------------------
  Area                                Proposed technology
  ----------------------------------- -----------------------------------
  Platform                            Android

  Language                            Kotlin

  UI                                  Jetpack Compose

  Local storage                       Room / SQLite

  Nearby communication                Google Nearby Connections
                                      (Bluetooth, BLE, Wi-Fi transports
                                      as supported)

  Location                            Android location APIs / GPS

  Background synchronization          WorkManager

  Cloud synchronization               Firebase or a suitable backend

  QR workflow                         QR generation and scanning library
  -----------------------------------------------------------------------

The stack is a proposed implementation direction; update this table if
the repository uses different tools.

## 🏗️ High-Level Architecture

``` text
                DISASTERLINK ANDROID APP
                          |
          +---------------+---------------+
          |               |               |
     QR Payment       SOS & Location   Charging Help
       Module            Module           Module
          |               |               |
          +---------------+---------------+
                          |
                 Local Data Layer
                    Room / SQLite
                          |
              Pending / Sync Queue
                          |
              Nearby Device Exchange
             (when supported and enabled)
                          |
                Internet Available?
                     /        \
                   No          Yes
                   |            |
             Keep locally    Backend / Firebase
             queued          reconciliation
                                |
                         Update sync status
```

## 🔐 Safety, Privacy & Limitations

-   Ask for location permission only when the user chooses a
    location-related feature.
-   Show users what location information is being shared and with whom.
-   Provide a way to stop or expire location sharing.
-   Use unique IDs and validation to help detect duplicate or replayed
    demo transactions.
-   Treat offline payment records as **pending/unverified** until a
    trusted backend reconciliation process is completed.
-   Do not present the prototype as a replacement for UPI, banking
    systems, emergency services, or official disaster-response channels.
-   Nearby communication works only when devices are compatible,
    discoverable, sufficiently close, and have the required radios and
    permissions enabled.
-   Charging assistance is coordination for physical charging equipment,
    not wireless or software-based energy transfer.

## 🚀 Getting Started

The following are general setup steps for the proposed Android
implementation. Adjust them to match the actual project repository.

1.  Install Android Studio.

2.  Clone this repository:

    ``` bash
    git clone <YOUR_REPOSITORY_URL>
    ```

3.  Open the project folder in Android Studio.

4.  Allow Gradle to sync and install the required dependencies.

5.  Connect an Android device or start an emulator.

6.  Run the `app` configuration.

### Device permissions

Depending on which modules are implemented, the app may request:

-   Location permission for GPS-based location sharing.
-   Bluetooth / nearby-device permissions for peer-to-peer discovery and
    communication.
-   Camera permission for QR scanning.

Request permissions at the point of use and explain why they are needed.
Exact Android permissions depend on the target SDK and libraries used.

## 🧪 Suggested Prototype Tests

  -----------------------------------------------------------------------
  Test                                Expected behavior
  ----------------------------------- -----------------------------------
  Create a demo payment while offline Record is saved locally and marked
                                      pending

  Attempt a demo amount above ₹100    App rejects the amount or asks the
                                      user to reduce it

  Process the same transaction ID     Duplicate/replay attempt is
  again                               detected

  Create an SOS with location         App records available coordinates
  permission                          and timestamp

  Deny location permission            App explains that precise location
                                      is unavailable and does not
                                      silently share it

  Send a nearby request with internet Request is exchanged only if nearby
  disabled                            communication is implemented and a
                                      compatible peer is available

  Restore internet connectivity       Eligible pending records enter the
                                      synchronization/reconciliation flow

  Request charging assistance         App displays or exchanges a
                                      request; physical charging still
                                      requires compatible equipment
  -----------------------------------------------------------------------

## 🗺️ Future Scope

-   Connect with verified local volunteers and relief centers.
-   Add multilingual emergency instructions.
-   Add trusted responder verification and abuse-reporting controls.
-   Improve conflict handling for records created on multiple devices.
-   Add secure backend reconciliation and audit logs.
-   Conduct field testing with different Android devices and
    connectivity conditions.
-   Explore integration with authorized emergency-response
    organizations.

## 🤝 Contributing

Contributions, suggestions, and feedback are welcome.

1.  Fork the repository.
2.  Create a feature branch.
3.  Make focused changes and add tests where possible.
4.  Submit a pull request describing the change.

Please do not include real personal location data, payment credentials,
or other sensitive information in test data or issue reports.

## 📄 License

Choose a license before publishing the repository. If you want others to
use, modify, and distribute the code, add the chosen license text in a
`LICENSE` file and update this section accordingly.

## 👥 Project

**Project name:** DisasterLink\
**Tagline:** Stay Connected. Stay Safe. Stay Alive.\
**Focus:** Offline-first emergency support for disaster-affected
communities.

------------------------------------------------------------------------

*Disclaimer: DisasterLink is a prototype/project concept. It is not an
official emergency-response service or a regulated payment system. In a
real emergency, contact the appropriate local emergency services
whenever possible.*
