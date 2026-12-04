# Mira Mobile (React Native · Expo)

The production mobile app from the blueprint: **React Native (Expo), expo-router tabs**,
mirroring the five core pillars.

## Run it

```bash
cd mobile
npm install
npx expo start          # scan QR with Expo Go (SDK 58)
```

The app talks to the FastAPI backend. Point it at your machine:

```bash
# simulator (default works out of the box):
npx expo start

# physical device — use your computer's LAN IP:
EXPO_PUBLIC_API_URL=http://192.168.1.7:8000 npx expo start
```

Demo login is automatic: `demo@mira.app / mira1234`.

## Screens (expo-router)

| Route            | Pillar                          |
| ---------------- | ------------------------------- |
| `app/(tabs)/index.tsx`  | AI Avatar Companion (chat + cycle context) |
| `app/(tabs)/learn.tsx`  | EdTech reels + telehealth booking |
| `app/(tabs)/map.tsx`    | Nearest clinics directory (Mira Verified) |
| `app/(tabs)/sos.tsx`    | SOS Pad, live location, trusted circle |
| `app/(tabs)/profile.tsx`| Cycle tracker, symptom logs, privacy settings |

## Production upgrades planned (Phase 2+)

- `react-native-maps` + PostGIS for the real clinic map
- `expo-av` / `expo-audio` for encrypted SOS audio capture
- Rive (`rive-react-native`) or Ready Player Me for the 3D avatar
- Mux player for educational reels; 100ms/Agora for telehealth video
- Clerk/Auth0 biometric lock; field-level encryption for cycle & chat logs
