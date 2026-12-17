# Installing Eff Spez (step by step, no experience needed)

Eff Spez isn't in the Chrome Web Store, so you install it manually. This
takes about two minutes and you only do it once. The steps below work for
Google Chrome and Microsoft Edge — Edge wording is noted where it differs.

You do **not** need to know how to code, and you don't need any accounts
beyond the Reddit account you're already logged into.

## Step 1: Download Eff Spez

1. Go to the Eff Spez GitHub page:
   https://github.com/BradGroux/eff-spez
2. Click the green **Code** button (near the top right of the file list).
3. Click **Download ZIP** at the bottom of the little menu that opens.
4. Your browser downloads a file named `eff-spez-main.zip`, usually into
   your **Downloads** folder.

## Step 2: Unzip it somewhere permanent

1. Open your **Downloads** folder.
2. Right-click `eff-spez-main.zip` and choose **Extract All…** (Windows)
   or just double-click it (Mac). This creates a folder named
   `eff-spez-main`.
3. **Move that folder somewhere it can stay**, like your Documents folder.

> ⚠️ Important: your browser runs the extension *from that folder*. If you
> delete it, move it, or leave it in Downloads and later clean Downloads
> out, the extension stops working. Pick a permanent home now.

Inside the folder you should see files like `manifest.json`, `page.html`,
and a `docs` folder. If instead you see *another* folder inside, that's the
one you'll pick in Step 3 — the folder that directly contains
`manifest.json`.

## Step 3: Load it into your browser

1. Open a new tab and type this into the address bar, then press Enter:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
2. Turn on **Developer mode**:
   - Chrome: the toggle is in the **top-right corner** of the page.
   - Edge: the toggle is in the **bottom-left corner** (it may say
     "Developer mode" with a switch next to it).
3. New buttons appear. Click **Load unpacked**.
4. A file picker opens. Navigate to the folder from Step 2 (the one
   containing `manifest.json`), select the **folder itself** — don't open
   it and pick a file — and click **Select Folder** (Windows) or **Open**
   (Mac).
5. An **Eff Spez** card appears on the extensions page. That's it — it's
   installed.

> "Developer mode" sounds scary but it's just the switch that lets you
> install extensions that aren't in the store. It doesn't change anything
> else about your browser, and you can turn it back off later — but note
> that turning it off disables Eff Spez, so leave it on while you use it.

## Step 4: Pin the icon (optional, recommended)

1. Click the **puzzle-piece icon** in your browser toolbar (top right,
   next to the address bar).
2. Find **Eff Spez** in the list and click the **pin icon** next to it.
3. The purple Eff Spez icon now sits on your toolbar. Clicking it opens
   the Eff Spez tab.

## Step 5: First run

1. Make sure you're logged in to Reddit in this browser, as the account
   whose history you want to delete. If you have more than one Reddit
   account, this matters — Eff Spez deletes from whichever account is
   logged in, and it shows you the username before anything happens.
2. Click the Eff Spez icon. A tab opens and checks your account.
3. Follow the numbered sections on the page: account → what to delete →
   filters → preview/backup → delete. The full walkthrough is in
   [usage.md](usage.md).

**Before your first real deletion**, use the **Preview** button and the
**Download backup** button. Preview shows exactly what would be deleted
without deleting anything. Deletion cannot be undone.

## Updating Eff Spez

1. Download the new ZIP from GitHub (Step 1) and unzip it.
2. Replace the contents of your existing Eff Spez folder with the new
   files (keep the folder in the same place).
3. Go back to `chrome://extensions` / `edge://extensions` and click the
   **reload (circular arrow) icon** on the Eff Spez card.

Your settings, schedule, and deletion record are stored by the browser,
not in the folder, so they survive updates.

## Uninstalling

1. Go to `chrome://extensions` / `edge://extensions`.
2. Click **Remove** on the Eff Spez card and confirm.
3. Delete the Eff Spez folder from your computer.

Uninstalling also deletes Eff Spez's stored data (schedule, deletion
record). It does not restore anything you deleted from Reddit — nothing
can.

## Install problems?

- **"Manifest file is missing or unreadable"** — you picked the wrong
  folder. Pick the folder that *directly* contains `manifest.json`. If
  unzipping gave you a folder inside a folder, pick the inner one.
- **No "Load unpacked" button** — Developer mode isn't on yet (Step 3.2).
- **The extension disappeared / stopped working** — the folder was moved
  or deleted. Put it back, or remove the broken card and redo Step 3 with
  the folder's new location.
- **Edge asks about extensions from other stores** — that's for the Chrome
  Web Store; loading unpacked doesn't need it.

More help: [troubleshooting.md](troubleshooting.md).
