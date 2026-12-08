# Project Memory

## 2026-07-22

- `cmake-4.4.0` in the project is the CMake source archive, not a Windows binary; use an extracted official Windows ZIP locally and prepend its `bin` directory to the process `PATH`.
- CMake's downloader could not reach NuGet in this environment; seed `NPPMR_WEBVIEW2_SDK_DIR` and `NPPMR_MD4C_SOURCE_DIR` in the existing build cache with locally downloaded, pinned dependencies.
- WebView2 compilation requires `windows.h`, `wrl.h`, then `WebView2.h`; `GetPrivateProfileIntW` returns `UINT`, so use unsigned bounds with `std::clamp`.
- MD4C requires angle-bracket destinations for Markdown image filenames containing spaces, e.g. `![x](<images/file name.png>)`.
- Verified x64 release: build, renderer test, install staging, and ZIP packaging all pass.
- Runtime fix: bind the child HWND during WM_NCCREATE before dispatching messages; load toolbar resources with transparency/color mapping. Rebuilt x64 release and CTest passed.
- Reader settings persist in the `[Reader]` INI section; the header toggle omits only `.reader-toolbar`, while the progress element remains. Width commands adjust `560–1400px` in `80px` steps.
- Presentation settings now use WebView2 `ExecuteScript` with navigation readiness, revision ordering, scroll-ratio preservation, and one guarded full-refresh fallback; source and remote-image policy changes still use full navigation.

## 2026-08-15

- Tab-switch scroll reset root cause: `html{scroll-behavior:smooth}` + `scrollTo({behavior:"auto"})` animates, so post-scroll `scrollY` reads reported 0 and poisoned `DocumentState::scrollRatio`; `ExecutePresentation` could cancel the in-flight restore. Fixed via `behavior:"instant"`, a `scroll-ready:<revision>:<ratio>` page→host handshake that gates `scroll:` reports, and dropping the synthetic scroll dispatch.
- Re-show fast path: `RetainedPage{bufferId, contentHash+len, presentationSerial}` per view survives `Hide()`; `RefreshView` re-shows the live page (no navigation) when the fingerprint still matches. Save/rename/lang/delete clear only that buffer's retained page (a global serial made Save All re-render per file); remote-image policy clears all. Toggle-off keeps it; re-show calls `ScrollTo(state.scrollRatio)`. `NPPN_FILEBEFORECLOSE` no longer hides hosts (clone-safe; BUFFERACTIVATED/FILECLOSED cover it).
- This checkout was missing gitignored `cmake/FetchWebView2.cmake` — restored from `C:\Users\Freki\Downloads\NppMarkdownReader\cmake\`. Machine-wide build deps: WebView2 SDK + MD4C at `C:\tmp\nppmarkdownreader-deps\`, CMake at `C:\tmp\nppmarkdownreader-cmake-4.4.0\cmake-4.4.0-windows-x86_64\bin` (prepend to PATH). VS2022 Community is the generator. x64 Release build + renderer tests pass.

## 2026-10-22

- CI `build` failures: `.gitignore` ignored `cmake/` so `FetchWebView2.cmake` was never committed (now tracked, SHA256-pinned); `windows-latest` is VS2026 so the hardcoded `-G "Visual Studio 17 2022"` was dropped (`-A` only); validator command-count tripwire bumped 14->17 (update it whenever commands are added).
- pwsh multi-line `run:` only reports the last native command's exit code; keep one native command per step.
- Tables: `th,td{text-align:left}` overrode MD4C's `align` attribute, ignoring `:--:`/`--:` column alignment; now `th:not([align])`. MD4C (0.5.3) only recognizes a table whose header is the first line of a paragraph, so a table directly under a text line (no blank line) renders as a paragraph.
- Validated the table-alignment fix in Chromium (old reader.css vs current): with `th,td{text-align:left}`, `align="center"/"right"` cells computed `left`; with `th:not([align])` they compute center/right. Real bug, though MD4C-emitted alignment only matters for tables using `:-:`/`--:`; it is unrelated to the no-blank-line table issue.

## 2026-12-07

- WebView2 forbids modal UI or nested message loops inside its event/completion handlers; route dialogs, saves, shell launches through `WebViewHost::Defer`. Source: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/threading-model
- Notepad++ sends `NPPN_FILECLOSED` when one clone closes (only that view's tab removed); `NPPM_GETPOSFROMBUFFERID(id, view)` bits 30-31 tell where it remains.
- Notepad++ reload detaches both views (`SCI_SETDOCPOINTER 0`), so no `SCN_MODIFIED`; it ends in `NPPN_BUFFERACTIVATED`, where the retained-page content hash catches it.
- Heading ids follow github-slugger: keep `\p{L}\p{M}\p{Nd}\p{Nl}\p{Pc}`/Alphabetic/space/`-`, space→`-`, repeats `-1,-2` across h1-h6. Source: https://github.com/Flet/github-slugger
- Verify `reader.js` without Notepad++: `msedge --headless --dump-dom file:///…/test.html` with copied `reader.css`/`reader.js`; ARM64 MSVC toolset is not installed locally (CI only).
- Runtime test without touching the user's editor: portable Notepad++ copy in scratch + `doLocalConf.xml`, launch `-multiInst -nosession -titleAdd=`; drive via `WM_COMMAND` menu IDs, capture with `PrintWindow(...,2)`.
- Never run `notepad++.exe --version`: no such flag; it forwards to the running instance and prompts to create a file named `--version`.
- Posted `WM_MOUSEWHEEL` does not scroll WebView2; scroll by setting the editor's first visible line, then toggling the reader.
- Measured idle CPU with the reader open: skipping `SyncToTarget` repositioning when unchanged saved nothing (noise level); keep the simple 125 ms sync.
- Reloads of `currentHtml_` (F5, browser restart) must re-apply in-place presentation; `htmlPresentationRevision_` tracks what the HTML embeds.
- `-Clean` on `build-release.ps1` wipes the seeded dep cache vars; reconfigure with `-DNPPMR_WEBVIEW2_SDK_DIR=… -DNPPMR_MD4C_SOURCE_DIR=…` afterwards.
- Notepad++ `NPPM_ACTIVATEDOC`/tab switches always `grabFocus()` the editor under the overlay; the reader must reclaim focus (`ShowDocument`, `CompleteControllerCreation`). Check with `GetGUIThreadInfo(...).hwndFocus`.
- Synthetic `*.local` hosts cost a ~1.16 s failing Windows lookup before subresources load; use `*.localhost` (RFC 6761). Source: https://github.com/MicrosoftEdge/WebView2Feedback/issues/2381
- `ICoreWebView2Settings8::put_IsReputationCheckingRequired(FALSE)`: SmartScreen can stall repeated navigations (live refresh). Source: https://github.com/MicrosoftEdge/WebView2Feedback/issues/3398
- Test harness extras: `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=…` gives CDP input (keys, clicks); synchronous `SendMessage(WM_COMMAND, 22000)` times editor blocking. PowerShell `$t` clobbers `$T`.
