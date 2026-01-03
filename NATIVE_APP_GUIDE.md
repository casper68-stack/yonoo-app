# Yonoo Native App Build Guide

This guide will help you build native iOS and Android apps from the Yonoo web application using Capacitor.

## Prerequisites

### Required Software (Mac)
1. **Node.js** (v18 or later) - https://nodejs.org
2. **Xcode** (for iOS) - Free from Mac App Store
3. **Android Studio** (for Android) - https://developer.android.com/studio
4. **CocoaPods** (for iOS dependencies) - Run: `sudo gem install cocoapods`

### Required Accounts
1. **Apple Developer Account** - $99/year - https://developer.apple.com
2. **Google Play Developer Account** - $25 one-time - https://play.google.com/console

---

## Step 1: Download the Project

### Option A: Clone from Git (if you have the repo)
```bash
git clone <your-repo-url>
cd yonoo
```

### Option B: Download from Replit
1. In Replit, click the three dots menu (⋮)
2. Select "Download as zip"
3. Extract the zip file
4. Open Terminal and navigate to the folder

---

## Step 2: Install Dependencies

```bash
# Install Node.js dependencies
npm install

# Install Capacitor CLI and core
npm install @capacitor/cli @capacitor/core

# Install iOS and Android platforms
npm install @capacitor/ios @capacitor/android

# Install useful native plugins
npm install @capacitor/camera @capacitor/filesystem @capacitor/share @capacitor/splash-screen @capacitor/status-bar @capacitor/keyboard
```

---

## Step 3: Prepare the Build

```bash
# Make the preparation script executable
chmod +x scripts/prepare-native-build.sh

# Run the preparation script
./scripts/prepare-native-build.sh
```

This creates a `www` folder with all web assets ready for Capacitor.

---

## Step 4: Initialize Capacitor Platforms

```bash
# Add iOS platform
npx cap add ios

# Add Android platform  
npx cap add android

# Sync web assets to native projects
npx cap sync
```

---

## Step 5: Configure iOS App Icons

1. Open the iOS project: `npx cap open ios`
2. In Xcode, navigate to: **App → Assets.xcassets → AppIcon**
3. Drag and drop icons from `static/icons/` to each size slot:
   - icon-1024.png → App Store (1024pt)
   - icon-180.png → iPhone App (60pt @3x)
   - icon-120.png → iPhone App (60pt @2x)
   - icon-167.png → iPad Pro (83.5pt @2x)
   - icon-152.png → iPad (76pt @2x)
   - And so on for other sizes...

---

## Step 6: Configure Android App Icons

1. Open the Android project: `npx cap open android`
2. In Android Studio:
   - Right-click on `app/src/main/res`
   - Select **New → Image Asset**
   - Choose `static/icons/icon-1024.png` as the source
   - This automatically generates all Android icon sizes

---

## Step 7: Build for Testing

### iOS (Simulator)
```bash
npx cap run ios
```

### iOS (Physical Device)
1. Open Xcode: `npx cap open ios`
2. Select your connected iPhone as the target
3. Click the Play button to build and run
4. You may need to trust the developer certificate on your iPhone

### Android (Emulator)
```bash
npx cap run android
```

### Android (Physical Device)
1. Enable Developer Options on your Android phone
2. Enable USB Debugging
3. Connect via USB
4. Run: `npx cap run android`

---

## Step 8: App Store Submission (iOS)

### Prerequisites
- Apple Developer Account ($99/year)
- App Store Connect setup

### Steps
1. In Xcode, select **Product → Archive**
2. Once archived, click **Distribute App**
3. Select **App Store Connect**
4. Follow the prompts to upload
5. Go to App Store Connect (appstoreconnect.apple.com)
6. Complete the app listing with:
   - Screenshots (required sizes)
   - App description
   - Keywords
   - Privacy Policy URL
   - Support URL
7. Submit for Review

### App Store Guidelines for AI Apps
- Clearly describe AI capabilities
- Include content moderation info
- Add age rating (likely 12+ for AI chat)
- Privacy policy must mention data handling

---

## Step 9: Google Play Submission (Android)

### Prerequisites
- Google Play Developer Account ($25 one-time)

### Steps
1. In Android Studio: **Build → Generate Signed Bundle/APK**
2. Create a new keystore (save this securely!)
3. Generate a signed AAB (Android App Bundle)
4. Go to Google Play Console (play.google.com/console)
5. Create a new app
6. Upload the AAB file
7. Complete the store listing:
   - Feature graphic (1024x500)
   - Screenshots
   - Description
   - Privacy Policy
8. Complete content rating questionnaire
9. Set up pricing (free with in-app purchases)
10. Submit for review

---

## Step 10: In-App Purchases (Optional)

For subscriptions within the app stores, you'll need to implement platform billing:

### iOS (StoreKit)
```bash
npm install @capawesome-team/capacitor-purchases
```

### Android (Play Billing)
Same plugin works for both platforms.

### Important
- Apple takes 30% (15% for small businesses) of in-app purchases
- Google takes 15-30% of in-app purchases
- You can keep Stripe for web users
- Consider "reader app" rules if you link to web signup

---

## Troubleshooting

### "App not trusted" on iOS
1. Go to Settings → General → VPN & Device Management
2. Trust your developer certificate

### Build fails with CocoaPods errors
```bash
cd ios/App
pod install --repo-update
```

### Android build fails
1. Ensure Android SDK is installed
2. Accept all licenses: `sdkmanager --licenses`

### Icons not showing
1. Clean build folder
2. Re-sync: `npx cap sync`
3. Rebuild the app

---

## File Structure After Setup

```
yonoo/
├── capacitor.config.json    # Capacitor configuration
├── www/                     # Web assets for native
├── ios/                     # iOS Xcode project
│   └── App/
│       └── App.xcworkspace  # Open this in Xcode
├── android/                 # Android Studio project
│   └── app/
├── static/icons/            # App icons (all sizes)
└── scripts/
    └── prepare-native-build.sh
```

---

## Support

For issues with:
- **Capacitor**: https://capacitorjs.com/docs
- **iOS Development**: https://developer.apple.com/documentation
- **Android Development**: https://developer.android.com/docs

Good luck with your native apps! 🚀
