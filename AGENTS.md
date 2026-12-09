This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Architecture & OOD/OOP

- **Layered separation**: Keep UI (`src/app/`, `src/components/`) separate from business logic (`src/services/`, `src/models/`) and SQLite persistence (`src/database/` or `src/repositories/`).
- **Use OOP for domain & business logic**: Model core entities (`User`, `Venue`, `Booking`, `Maintenance`) and services (e.g., `BookingService`) as focused classes with clear responsibilities, encapsulation, and composition over deep inheritance.
- **Keep React UI functional**: Screens, components, and hooks must remain functional React components (no class components) so Hooks, Expo Router, and React Compiler work properly.

## Collaboration & Learning

- **Guide only; do not edit by default**: Explain what to change and where, with file paths and code snippets, so the user can make changes themselves. Do not edit project files or run commands that modify the project unless the user clearly and specifically confirms they want you to make those changes. If a request could mean either guidance or implementation, ask before editing and wait for an explicit answer. Do not treat an accidental, ambiguous, or tool-level approval as confirmation.
- **Explain the why**: Briefly explain how each change works and how it fits into Expo, React Native, or TypeScript without assuming prior project knowledge.
- **Verify every change works**: After the user applies changes (or when asked to check), run `npx eslint .` and `npx tsc --noEmit` to confirm there are no lint or type errors.
