# ArtUnstuck

**Prototype 01** helps artists get past a blank page with short drawing exercises. Pick up a pencil or open your favorite drawing app. The first prompt is already on the home screen.

## Try it offline

1. Open [ArtUnstuck.html](ArtUnstuck.html) on GitHub and select **Download raw file**.
2. Open the downloaded file in a desktop browser. It contains the entire app, including the exercise library.
3. Draw what you see in the heading on paper or in your drawing app. That’s step one. Select **Next step** to see step two. **Back** shows the first prompt again. The timer is optional.

The app uses Russian when the browser reports Russian as its primary language and English otherwise. **Theme** follows your system by default. Choose **Light** or **Dark** to keep a specific appearance in this browser.

For example, the first exercise asks you to draw a small blob, turn the page and add an eye. One more detail can tell us where the creature is rushing off to.

## Choose a practice

On **Home**, choose **Low on energy**. **Rest without drawing** takes you home. **Draw one line** gives you a single prompt without a timer. Choose **Stop here** to go home or **Add a second line** to start at step 2 of **Echo a line**. If you already have that exercise open, you can resume it where you left off. Other drafts and unfinished notes stay intact.

Choose **Out of ideas** for a sketch prompt. **Another idea** cycles through eight offline prompts. **Next step** saves your choice and opens step two. Browsing ideas leaves existing drafts untouched.

Explore **18 exercises** in the **Exercises** tab. New exercises opened here start at step one, with modes and the timer available immediately. Filter by what’s getting in the way or how much time you have.

| What’s getting in the way? | 2 minutes | 5 minutes | 15 minutes |
| --- | --- | --- | --- |
| Afraid to start | Who lives in this blob? | Blind contour | Three rough drafts |
| Out of ideas | A key to the weather | The night shift | A bus stop for a giant |
| Low on energy | Echo a line | A shadow on the table | A palmful of rhythm |
| Lost in references | Look away and draw | From window to ocean | Leaf-powered travel |
| Stuck in a rut | Draw the air | Soft stone | Switch viewpoints |
| Stuck on a piece | One square inch | Two ways forward | A light check |

Switch modes at any step. **Guided** gives you a concrete example, **Freeform** leaves room for your own interpretation, and **Challenge** adds a constraint.

Reference exercises let you open Pinterest in a separate tab. You can also use a nearby object or a photo on your device. All exercises work offline.

## Journal and privacy

The app runs locally without an account or a server. It stores your current session, selected mode and journal entries in your browser when local storage is available. Your drawings stay on paper or in your drawing app.

Leave a short next step when you finish. At the top of Home, **Your next step** shows your most recent non-empty note with its exercise title. Finishing another exercise without a note keeps that reminder visible. Reloading during the final question brings back the question and unfinished note.

The app migrates the original journal and draft automatically. Each draft and journal entry has its own storage key. Browsers with Web Locks allow one tab at a time to edit a particular draft. Open Home in that tab to release it. Without Web Locks, the app checks for changes before saving or deleting. Avoid editing the same draft simultaneously because those checks and writes are separate operations. If an exercise is missing, its saved note is available in Journal. When storage is blocked, changes last only in the open tab.

If another tab changes, completes or deletes a draft while you type a note or have edits waiting to be saved, Home keeps your edits as a separate draft in memory. Free up space and select **Retry saving drafts** before closing or reloading the tab. Unfinished drafts are excluded from journal downloads.

After finishing, check the save status. If the entry could not be saved, keep the tab open and select **Retry saving** on the completion screen or in Journal. You can also download the journal with the pending entry before closing or reloading the tab.

On Android, the app also keeps a local recovery copy of new and imported journal results in IndexedDB. It waits for the transaction to finish before confirming a save. If Chrome stops and reopens an older draft, the app checks the recovery copy on startup. Deleting a saved entry replaces its recovery text with an ID and a digest so an interrupted deletion can be repeated. If recovery is unavailable, the app warns you to download the journal. Keep a separate backup before clearing browser data or changing devices.

Moving the HTML file, switching browsers or clearing browser data can make entries inaccessible. Select **Journal → Download journal · JSON** to keep a readable copy. The backup includes journal entries and recovered notes. Unfinished sessions and preferences stay in the original browser.

Large journals are split into numbered JSON files. Download every part and import each one separately. A single entry larger than 10 MB is marked for reading only. Migrated and recovered notes keep their full text even if they exceed the current 400-character input limit.

To restore a backup, open **Journal → Import journal · JSON** and choose a local file (up to 10 MB and 10,000 entries). Review the counts and select **Add entries**. Import works across both interface languages. It leaves drafts untouched and keeps notes from unavailable exercises.

The app matches entries by ID. If an unfinished draft still has the same ID and exercise as a backed-up result, the preview offers to restore the result as a separate journal entry. Importing the original and the exported copy in either order adds the result only once. If you later finish the draft with a different answer, importing the old backup still recognizes the matching copy.

If a matching result exists only in this tab, the preview lists it as **Unsaved**. Select **Retry saving** to save those results, then review any remaining additions. For older exports without IDs the app compares the timestamp, exercise, mode, answer and note. Invalid rows or conflicting journal IDs stop the entire import before any writes. If storage fills up during a merge, free space and select **Retry import** or open the same file again. Entries already added will be skipped.

## Development

Use Node.js 24.24.0 (see `.nvmrc`) with npm 11.21.3. Run these commands from the repository root. The lockfile pins Playwright 1.66.1. Installation requires network access. The browser tests open the standalone file offline.

```sh
npm ci
npx playwright install --only-shell chromium firefox webkit
npm test
```

On Linux, add `--with-deps` to the install command to install browser system libraries. The [GitHub Actions workflow](.github/workflows/checks.yml) runs the same checks on Ubuntu and writes the local file results to the job summary.

Edit the [exercise catalog](prototype/catalog.js), [Russian translations](prototype/ru.js), [interface](prototype/page.html), [storage](prototype/storage.js), [journal import](prototype/import.js) or [session logic](prototype/app.js). Run `npm run build` and commit the rebuilt HTML with source changes.

| Command | What it checks |
| --- | --- |
| `npm run check:build` | Compares the standalone file byte for byte with the expected build without overwriting it. |
| `npm run test:db` | Exercises the experimental [SQLite schema](prototype/schema.sql) in memory. |
| `npm run test:browser` | Runs the full Chromium suite, including the first prompt and the transition to step two in both languages, offline use, imports, multiple tabs, storage quota errors and simulated rollback of Android local storage. Set `CHANNEL=msedge` to use installed Edge or `PREVIEW=1` for screenshots. |
| `npm run test:a11y` | Checks English and Russian keyboard navigation, focus, accessible names, theme changes, a 400-character note and 320 px layouts in Chromium and Firefox. Runs axe-core on key screens. |
| `npm run test:storage` | Opens a temporary HTML copy in Chromium, Firefox and WebKit. Checks Web Locks, reload, malformed journal data, renaming and restoring the original filename. |

The accessibility checks use a reduced viewport to simulate keyboard space. Screen reader speech and a physical phone keyboard still require manual testing.

### Local file compatibility

These observations apply to the tested Windows profiles. A reload in the same profile does not guarantee persistence across browser restarts, private sessions or moves to another folder. Export before moving the file.

| Browser engine | Web Locks | Journal after reload | After rename in the same folder |
| --- | --- | --- | --- |
| Chromium 161.0.8219.4 | Available | Visible | Visible |
| Firefox 162.0.1 | Available | Visible | Visible |
| Playwright WebKit 27.2 | Available | Visible | Visible |
| Safari on macOS | Untested | Untested | Untested |

Safari needs a separate check on macOS. Open a disposable copy, save a test note and reload. Open the same draft in two tabs and check whether the second tab warns that the draft is locked. Close both tabs, rename the copy in place and reopen it. Record the Safari version, whether the note appears and whether restoring the original name restores access.

## Repository conventions

Use English for the interface, code comments, README and commit messages. Follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/), for example `fix(timer): preserve the remaining time on pause`. Keep design notes and generated previews local. This README is the only documentation file tracked in Git.
