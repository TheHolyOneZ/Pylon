# Changelog

## [0.3.1] — 10.12.2026

Safer uploads and sync writes, clearer host key prompts, and a new look built around the line between your machine and the server.

### Fixed — data safety
- An upload whose SHA-256 didn't match used to replace the file on the server anyway and only fail afterwards, so the good copy was gone. The check now runs on the temporary file first: on a mismatch the server copy stays as it was and the broken partial is removed.
- Replacing a file deleted the old one first and renamed the new one in second, so a dropped connection in between left no file at all. Uploads and sync now swap atomically on OpenSSH servers, and elsewhere keep the old file as a backup until the new one is in place (it is put back if the swap fails).
- Sync watchers reset the mode of every file they replaced to 0644, so a 0600 `.env` or a 0755 script lost its permissions on the first sync. Replaced files now keep their mode, and the temporary file is no longer world-readable.
- With Strip metadata on, a file that couldn't be cleaned, or one over 256 MB, was uploaded with its EXIF and GPS data and only a log line said so. It is now not uploaded, and the transfer row, the sync watcher and the activity log say why.
- A paused transfer kept waiting after you disconnected, holding the connection open and showing Paused forever. Disconnecting or losing the connection now stops it with a clear message, keeps the partial file, and Retry continues from there.

### Fixed — security
- A server you already trust that suddenly showed a different key type (an ecdsa key when you saved ed25519) was treated as brand new: Ask said "first time you connect" and Accept new trusted it silently. It now gets its own warning that names both key types, and it always asks, whatever the policy. Pylon also asks the server for the key types already in known_hosts first.
- Accept new never saved the key it accepted, so a later key change could not be noticed for those servers. The first key is now written to known_hosts.

### Changed — interface
- A new look: every transfer is drawn as a line between your machine and the server that carries current while it runs, breaks where it failed and turns quiet when it's done, and the title bar's edge shows the total.
- One accent colour, five themes (Dusk, Daylight, Copper, Blackout, High contrast) or Match the system, and a Motion setting. Daylight is the first light theme.
- New type: Instrument Sans for the interface, Saira for titles, JetBrains Mono for paths and fingerprints.
- The sidebar folds into an icon rail below 1100 px, and long paths fold into "…" plus the last folder, so the 900 × 600 minimum window no longer clips.
- The Sync view and its watcher dialogs use the same controls as the rest of the app. Escape closes the dialogs and keyboard focus stays inside them.
- Settings are plain rows with one sentence each. About lists the real versions and every shortcut from the same table the app uses (it said "Ctrl + D" for disconnect, which is Ctrl+Shift+D, and showed Ctrl on macOS).
- Finished transfers that couldn't be checked now say "Not verified" with the reason, instead of just "Done".
- Deleting a snippet can be undone from the toast.
- The + next to the connection tabs now lists your sidebar servers and ZVault servers, and New connection. Before, it only opened the dialog for typing in a host. Every server still opens in its own tab.
- ZVault can show a saved password, key or key passphrase while you edit an entry. Click the eye in the field.
- Copy to sidebar, in ZVault and in the right-click menu of a ZVault server, puts that server in the sidebar so it connects without the vault passphrase. The dialog says what is stored there without encryption before anything is copied.
- The title bar, the About page and the lock screen show the Pylon app icon again.
- New screenshots in the README.

## [0.3.0] — 31.10.2026

### Fixed — data safety
- **Vault re-encrypted with an empty passphrase**: the frontend sent `""` on save, silently re-keying the vault. Vault rewritten as format v3 (single Argon2id derivation, per-entry AES-GCM, all-or-nothing unlock, damaged files never overwritten, automatic v1/v2 migration with backup).
- **Corrupt resumed downloads**: resume appended to the wrong offset. Transfers now stream into a deterministic `.pylon-part` file and really resume (also after restarts and reconnects).
- **No integrity check**: files ≥ 1 MB are verified with SHA-256 against the server; a mismatch fails the transfer.
- **Lossy metadata stripping**: images were re-encoded at JPEG q75, dropping ICC profiles and flattening GIFs. Stripping is now lossless.
- Uploads replacing a file lost its permissions; downloads lost the modification time.

### Fixed — security
- `known_hosts`: any hashed (`|1|`) line matched every host, and only the first line was checked. Hashed entries, wildcards, negation, `@revoked` and key types are now handled; the approved fingerprint is pinned for the connection.
- "Auto-accept" also accepted *changed* host keys; it now only applies to new hosts.
- Private keys are no longer written to temporary files.
- Real Content-Security-Policy; devtools only with `PYLON_DEVTOOLS=1`; unused `fs` plugin permission removed.
- App lock used unsalted SHA-256; it now uses salted PBKDF2-SHA256 (old hashes upgrade on unlock) and no longer forces a password on first launch.

### Fixed — reliability
- Every blocking SSH/SFTP call ran on the async runtime and could freeze the UI; they now run on worker threads, and the SFTP channel is cached and reopened when needed.
- Dropped connections were noticed only after ~40 s and showed libssh2 jargon ("Failure while draining incoming flow"). They are now detected within a second during activity, reported as "connection to the server was lost", and saved servers auto-reconnect (now the default) and return to the same folder. Retrying a failed transfer after a reconnect targets the new session and resumes.
- Terminal busy-looped a CPU core; partial writes dropped keystrokes; Ctrl+D/Ctrl+K were swallowed by app shortcuts; login shell is now used by default.
- Pausing a throttled transfer caused a burst on resume.
- Sync watcher: renames, nested folders, deletes and `.gitignore` handling fixed; watchers resume after reconnect.
- Panes now refresh when a transfer finishes in the visible folder (retries didn't refresh before).
- Ctrl+Enter (upload/download selection) opened the file instead.
- The breadcrumb opened in edit mode after a reconnect.
- Colour themes changed only the checkmark — every colour now comes from CSS variables.
- Windows: build no longer requires system OpenSSL; local paths, drive letters and file names sanitised.
- macOS: native traffic-light title bar and ⌘ shortcuts.

### Changed — interface
- Shared UI primitives (buttons, fields, modals, toggles) used throughout; modals no longer steal focus on re-render.
- Compact transfer drawer and history with filters and a "Verified" badge.
- New app mark; bundled fonts (no Google Fonts request); breadcrumb fades when clipped; empty terminal bar hidden.
- Removed placeholder UI ("Light — coming soon", decorative bars) and fixed low-contrast text.

## [0.2.0] — 15.05.2026

### Fixed

#### SSH Handshake `[Session(-1)] Unable to exchange encryption keys` on Windows

**Root cause:** `libssh2-sys` on Windows MSVC has two separate feature flags:
- `vendored-openssl` — compiles OpenSSL from source (was already set)
- `openssl-on-win32` — tells libssh2 to **use** OpenSSL as its crypto backend (was missing)

Without `openssl-on-win32`, libssh2 always compiles with **WinCNG** (Windows Cryptography
Next Generation) as its backend, regardless of whether OpenSSL is present. WinCNG's
Diffie-Hellman key exchange implementation has been broken since Windows 10 v1903 (May 2019),
causing the server to close the connection mid-handshake. libssh2 surfaces this as
`LIBSSH2_ERROR_SOCKET_NONE = -1` with the message "Unable to exchange encryption keys".

macOS was unaffected because non-Windows targets unconditionally use OpenSSL.

**Fix (`src-tauri/Cargo.toml`):**
```toml
ssh2 = { version = "0.9", features = ["vendored-openssl", "openssl-on-win32"] }
```

Adding `openssl-on-win32` sets `CARGO_FEATURE_OPENSSL_ON_WIN32` during the libssh2-sys build,
which switches the compile-time define from `LIBSSH2_WINCNG` to `LIBSSH2_OPENSSL`.

**Additional hardening (all 4 handshake sites):**
- Removed pre-handshake TCP `set_read_timeout`/`set_write_timeout` — once libssh2 owns the
  socket via `set_tcp_stream`, Winsock-level timeouts conflict with libssh2's internal I/O loop.
- Added `sess.set_blocking(true)` + `sess.set_timeout(30_000)` — proper libssh2-level
  30 s timeout that works correctly on both Windows and macOS.

**Build requirement (Windows):** Strawberry Perl must be in PATH for the `vendored-openssl`
build step that compiles OpenSSL from source. Install portable Perl to `C:\strawberry-perl`
and add `C:\strawberry-perl\perl\bin` and `C:\strawberry-perl\c\bin` to the system PATH.

---

#### Host Key Policy settings not respected in Vault and Quick Connect

**Problems:**
1. ZVault quick-connect always showed "accept via Quick Connect first" regardless of the
   host key policy setting in Settings → Security.
2. There was no way to accept an unknown host key from ZVault without switching to Quick Connect.
3. The Advanced panel in Quick Connect hardcoded "Ask (known_hosts)" instead of showing
   the live policy value.

**Fix:**
- Added `vault_accept_host_key_and_connect(credential_id, permanent)` Rust command that
  performs a fresh TCP connect + handshake + optional `known_hosts` write + authentication
  using vault-stored credentials (secrets never leave the backend).
- `VaultModal` now reads `hostKeyPolicy` from the settings store on every vault connect:
  - `auto-accept` → silently calls `vaultAcceptHostKeyAndConnect` with `permanent: false`
  - `strict` → rejects immediately with an error toast
  - `ask` (default) → shows the same `HostKeyModal` used by Quick Connect, then calls
    `vaultAcceptHostKeyAndConnect` with the user's permanent/once choice
- `ConnectModal` advanced panel now reads and displays the live policy value.

---

#### App icon not rendering in titlebar and lock screen on Windows

**Problem:** The custom titlebar, app lock screen, and settings panel all load `/pylon-icon.png`
via a root-relative URL. No `public/` directory existed in the project, so Vite had no file
to serve at that path — the `<img>` broke in both dev and production builds.

**Fix:** Created `public/pylon-icon.png` (copied from `src-tauri/icons/icon.png`). Vite serves
the `public/` directory verbatim at the root URL, so the existing `/pylon-icon.png` references
in `TitleBar.tsx`, `AppLock.tsx`, and `SettingsPanel.tsx` now resolve correctly in both modes.

---

#### Installer and bundle still named `Pylon_0.1.0_*` after version bump

**Problem:** `src-tauri/tauri.conf.json` still contained `"version": "0.1.0"`. This is the file
the Tauri bundler reads when naming build artifacts (`Pylon_0.1.0_x64-setup.exe`,
`pylon_0.1.0_x64_en-US.msi`). Updating only `package.json` and `Cargo.toml` had no effect
on the installer names.

**Fix:** Bumped `tauri.conf.json` version to `0.2.0`. Also updated the hardcoded `v0.1` badge
in `TitleBar.tsx` to `v0.2`.

---

#### Rust compiler warning: unused variable `mirror_perms` in `fs_watcher.rs`

**Problem:** `push_file_via_sftp` in `src-tauri/src/fs_watcher.rs:572` accepted a
`mirror_perms: bool` parameter that was never read (permission mirroring not yet implemented
for that path).

**Fix:** Renamed to `_mirror_perms` to explicitly mark the parameter as intentionally unused,
silencing the `#[warn(unused_variables)]` warning.
