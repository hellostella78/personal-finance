# Mobile

The Expo SDK 54 app currently renders a status screen only. Authentication and financial product screens are intentionally deferred.

From the repository root, start it with:

```text
pnpm dev:mobile
```

When the development environment is remote, such as GitHub Codespaces, use an Expo tunnel:

```text
cd apps/mobile
pnpm dev --tunnel
```

Scan the resulting QR code with the current Expo Go application. The tunnel is needed because a physical phone cannot connect directly to a remote workspace's `localhost` address.
