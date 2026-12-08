# Changelog

## [0.1.1] - Unreleased

### Added

- **Show Table of Contents** menu toggle: enables or disables the "On this page" pane entirely. On by default (INI: `ShowToc`).
- **Align Reader Content Left** menu toggle: pins the content card to the left edge instead of centering it, keeping the right side clear for the table of contents (INI: `AlignLeft`).
- **Fit Reader Content to Window** menu toggle: sizes the content card to the available pane width instead of a fixed width, reserving space for the table of contents when one is shown (INI: `FillWidth`).

### Changed & Improved

- The table of contents is now anchored to the content card's edge and shown only when measured space beside the card fits it, instead of relying on a fixed 1370px window breakpoint. This fixes the contents overlapping the content card when the text width was enlarged, and shows it in narrower windows when content is left-aligned.
- **Faster rendering**: Documents open and refresh several times faster, even very large ones full of links.
- **Faster first open**: The first reader page in a session no longer pauses for about a second before it appears.
- **Faster switching**: Switching back to a tab that has Reader Mode on, or turning Reader Mode back on for a document you have not edited, shows the page again instantly instead of rendering it from scratch, even after you open or save other files.

### Fixed

- **Links to headings**: Heading anchors now match GitHub's, so in-page links such as a hand-written table of contents work for headings with accents, underscores, symbols, or repeated titles, and for fifth- and sixth-level headings.
- **Commands in split view**: With readers open in both views, the toolbar button and Export Reader to PDF now act on the reader you clicked into instead of the other view.
- **Table of contents highlight**: The current section is now highlighted for headings in non-Latin scripts, such as Japanese or Cyrillic.
- **Cloned documents**: Closing one copy of a document that is open in both views no longer turns off Reader Mode in the other view.
- **Dialogs opened from the reader**: Save As, link error, and PDF export messages no longer risk leaving the reader unresponsive.
- **Dark theme flash**: Opening the reader in the dark theme no longer flashes white before the page appears.
- **PDF export while loading**: Exporting while the reader is still loading now asks you to try again instead of saving a blank or outdated PDF.
- **Scroll position**: The reader no longer jumps back to its starting position when images finish loading after you have started scrolling.
- **Image file names with percent signs**: Local images whose file names contain a percent sign followed by two characters, such as `photo%20one.png`, now load instead of showing as unavailable.
- **Browser crashes**: If the reader's embedded browser crashes, the reader restarts it and shows the page again instead of staying blank until Notepad++ restarts.
- **Keyboard focus**: The keyboard now stays with the reader when it first opens in a view, when you switch between tabs that both have Reader Mode on, and after you save from the reader. Before, keys such as Esc went to the hidden editor underneath, and typing changed the document out of sight.

## 0.1.0-source — 2026-07-22

Initial source prototype.

### Added

- Same-pane WebView2 Markdown reader over Notepad++ Scintilla views.
- Main/secondary view and per-buffer state handling.
- GitHub-style Markdown rendering with MD4C.
- Embedded responsive light/dark themes.
- Reading progress, table of contents, heading links, table wrappers, code copy, and language labels.
- Live refresh and proportional scroll restoration.
- Replace All refresh support through `NPPN_GLOBALMODIFIED` and toolbar re-registration after icon-set changes.
- Local images/links with canonical containment validation.
- Remote-image privacy control and warning.
- External navigation policy and restrictive Content Security Policy.
- PDF export.
- Toolbar icon, settings, unit tests, CI, documentation, and build/install scripts.
- Origin validation for web-to-native messages and keyboard escape/save handling even when WebView2 initialization fails.

### Known status

- Source and static validation only in the generation environment; Windows/MSVC build and runtime verification remain required.
