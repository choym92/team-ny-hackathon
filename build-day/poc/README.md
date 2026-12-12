# Vera NYC: one-page demo

`index.html` is the demo for the video. It is a single file with no install: open it in Chrome and press **Play demo** (1:58, hands-free).

The server app one folder up now uses this design (`public/index.html`), with Live mode going through the server instead of keys in the browser.

## Sample or live
- **Sample (default):** scripted example searches over real Luma listings saved December 12 at 1:45 PM. The screen says "Sample." If you record this version, say so.
- **Live:** click **Sample** at the top right and paste a Tavily key and a Claude key. They stay in that browser tab and are never written to the file. Never commit keys.

## Status
- **Works:** the full story in sample mode (ask, search tree, calendar conflict, plan, saved research, note, recall, then the phone app and web app file views).
- **Tested with simulated responses only:** live mode and its error messages. Run it once with real keys and check the event's time and place against its source.
- **Not tested:** the microphone. Clicking the orange Action Button uses Chrome's speech recognition. Play demo does not need it.
- The phone is a mockup, and the calendar is sample data. Nothing is sent for the user.

## Where to edit
Everything is in `index.html`. The spoken lines (`STORY`), demo timing (`CUES`, in seconds from the click), calendar (`CAL`) and sample results (`SAMPLE`) are at the top of the script.

`index-v1.html` is the first layout, kept as a backup.
