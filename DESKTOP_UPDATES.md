# Stagyon Desktop Application and Updates

## Architecture

Stagyon is one React application packaged for Windows and macOS with Tauri 2. The browser POS remains available. Desktop installers connect to Supabase using the same frontend and role-based database access.

The two desktop release channels are separate applications:

- Beta: com.logiclabs.stagyonpos.beta, product name Stagyon POS Beta, updater release stagyon-beta.
- Stable: com.logiclabs.stagyonpos, product name Stagyon POS, updater release stagyon-stable.

Because their application identifiers differ, Beta and Stable can be installed side by side on one computer. They use distinct Supabase environment variables so Beta must never point at the live Stable database.

## Local development

Install the Windows or macOS prerequisites for Tauri 2, Node.js, Rust stable and the platform build tools.

~~~powershell
npm install
npm run desktop:dev
~~~

Build a local desktop package without a signed updater:

~~~powershell
npm run desktop:build
~~~

Run the Beta desktop configuration locally:

~~~powershell
npm run desktop:build:beta
~~~

Local builds do not check for updates unless VITE_STAGYON_UPDATER_ENABLED=true is set. The default public key is deliberately a placeholder until the Owner creates the permanent updater key pair.

## Separate Supabase environments

The desktop release workflow requires distinct repository Actions variables.

### Beta

- STAGYON_BETA_SUPABASE_URL
- STAGYON_BETA_SUPABASE_PUBLISHABLE_KEY

Use a dedicated test Supabase project or another isolated test endpoint. Never set these two variables to the production Stagyon project. Do not publish a Beta desktop release until an isolated test backend is available.

### Stable

- STAGYON_STABLE_SUPABASE_URL
- STAGYON_STABLE_SUPABASE_PUBLISHABLE_KEY

These must point to the live Stagyon POS project. Only use the production publishable key, never a service-role key, in the desktop frontend.

Add these under GitHub repository Settings > Secrets and variables > Actions > Variables.

The current Supabase Free organisation has reached its two-project limit. A separate remotely accessible Beta database still needs to be arranged before Beta releases can be published. Do not bypass this guard by connecting Beta to production.

## Generate the permanent Tauri updater keys

Tauri requires signed updater artifacts. The public key is embedded in the app. The private key signs every update and must remain confidential. Losing the private key prevents future signed updates for already-installed applications.

On a trusted development computer, run:

~~~powershell
New-Item -ItemType Directory -Force "$HOME\.tauri"
npm run tauri signer generate -- -w "$HOME\.tauri\stagyon-updater.key"
~~~

The CLI writes a private key and a companion public key file. Keep the private file offline, encrypted, and backed up in two secure locations.

Add the public key file's complete contents as a GitHub Actions repository variable:

- TAURI_UPDATER_PUBLIC_KEY

Add the private key file's complete contents as a GitHub Actions repository secret:

- TAURI_SIGNING_PRIVATE_KEY

If the key generation command asked for a password, add it as another repository secret:

- TAURI_SIGNING_PRIVATE_KEY_PASSWORD

Do not commit the private key, paste it into source code, or send it in chat. The release workflow injects the public key into the build configuration on the runner. The repository only contains a deliberate placeholder.

## Release behavior

### Beta releases

Once the signing keys and dedicated Beta Supabase variables are present, pushes to main publish a Beta release automatically.

- Windows x64 NSIS/MSI artifacts.
- macOS Apple Silicon and Intel artifacts.
- Signed update bundles and latest.json.
- Release tag stagyon-beta.
- Version 0.1.<GitHub workflow run number>-beta.1.

Beta builds use a distinct application identifier and Beta database configuration.

### Stable releases

Stable releases are manual. In GitHub:

1. Open Actions.
2. Select Stagyon desktop releases.
3. Select Run workflow.
4. Choose stable.
5. Run from main after Beta testing and approval.

Stable releases use the production Supabase variables, the separate Stable updater endpoint and version 1.0.<GitHub workflow run number>.

Do not publish Stable while the full shop acceptance tests are incomplete.

## In-app updates

The desktop app checks for signed updates shortly after startup and every six hours. It also exposes a manual check in the update panel. When an update is available, the user sees the version and release notes, then chooses Download and install.

Tauri validates the update signature before installation. On Windows, the installer closes the application during update. The application restarts after installation.

## Operating-system code signing

Tauri updater signing verifies update artifacts. It is separate from Windows Authenticode signing and Apple Developer ID signing/notarization.

The current workflow uses an ad-hoc macOS signing identity for internal builds. Windows and macOS packages will still show operating-system trust prompts until the relevant code-signing certificates and notarization credentials are configured. Do not treat this as a public production distribution setup.

## Versioning

The release workflow assigns a new monotonic version for every build. The Beta and Stable applications use different identifiers and release endpoints, so their version tracks do not overlap.

If the application has already shipped to users, never replace or regenerate the updater signing key without a planned key-rotation migration.

## Current setup status

- Tauri project configuration, Rust entry point and capabilities are committed.
- Updater and process plugins are registered.
- Beta and Stable app configurations use distinct identifiers and release endpoints.
- The in-app update panel checks automatically and supports manual installation.
- GitHub Actions release and package-lock synchronization workflows are committed.
- Release publishing remains gated until updater keys and both Supabase environments are configured.
- No installer or public release has been published yet.
