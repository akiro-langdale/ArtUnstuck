# ArtUnstuck

**Prototype 01** helps artists get past a blank page with short drawing exercises. Pick up a pencil or open your favorite drawing app. The first prompt is already on the home screen.

## Try it offline

1. Open [ArtUnstuck.html](ArtUnstuck.html) on GitHub and select **Download raw file**.
2. Open the downloaded file in a desktop browser. It contains the entire app, including the exercise library.
3. Select **Start drawing** and follow the three steps at your own pace. The timer is optional.

The app uses Russian when the browser reports Russian as its primary language and English otherwise. **Theme** follows your system by default. Choose **Light** or **Dark** to keep a specific appearance in this browser.

For example, the first exercise asks you to draw a thumb-sized blob, turn the page and add an eye. One more detail can tell us where the creature is rushing off to.

## Choose a practice

On **Home**, choose **Low on energy** to take a break or try one line. You can stop after that line or continue with **Echo a line**.

Choose **Out of ideas** for a sketch prompt. **Another idea** cycles through eight offline prompts. **Start sketching** saves your choice as the current exercise.

Explore **18 exercises** in the **Exercises** tab. Filter by what’s getting in the way or how much time you have.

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

Leave a short next step when you finish. Home shows your most recent non-empty note with its exercise title. Reloading during the final question brings back the question and unfinished note.

The app migrates the original journal and draft automatically. Each draft and journal entry has its own storage key. Browsers with Web Locks allow one tab at a time to edit a particular draft. Open Home in that tab to release it. If an exercise is missing, its saved note is available in Journal. When storage is blocked, changes last only in the open tab.

Moving the HTML file, switching browsers or clearing browser data can make entries inaccessible. Select **Journal → Download journal · JSON** to keep a readable copy. Prototype 01 supports export only.

## Development

Edit the [exercise catalog](prototype/catalog.js), [Russian translations](prototype/ru.js), [interface](prototype/page.html), [storage](prototype/storage.js) or [session logic](prototype/app.js). Rebuild the standalone file from the repository root with Node.js.

```sh
node prototype/build.cjs
```

Commit the rebuilt HTML alongside its source changes. The browser test requires the Playwright package and Microsoft Edge. Set `CHANNEL` to use another installed Chromium channel. Set `PREVIEW=1` to capture local screenshots.

```sh
node prototype/test.cjs
```

The [SQLite schema](prototype/schema.sql) is an experiment for future installed builds. Run its in-memory checks with Node.js 24.

```sh
node prototype/check-db.cjs
```

## Repository conventions

Use English for the interface, code comments, README and commit messages. Follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/), for example `fix(timer): preserve the remaining time on pause`. Keep design notes and generated previews local. This README is the only documentation file tracked in Git.
