# Sync between devices (v1.10.0)

Your projects stay the same on laptop and phone, with no import or export.
It works only on the **Oracle address** (https://dinibuilder.duckdns.org). The Vercel address and the office laptop do not sync.

## Set up (once)
1. Upload `dinisite-builder-source.zip` to GitHub (same as always).
2. On the VM: `dini update`
3. On the VM: `dini sync install`
4. On each device: open the builder, hard-refresh. A "Synced" badge appears.

## Use
- Just work. A save uploads in about 3 seconds. Other devices check every 30 seconds and when you open the tab.
- Badge: Synced / Syncing / Update waiting / Offline / Sync off / Sync problem. Click it to sync now.
- A project you have open is never swapped under you. It updates after you close it ("Update waiting").
- Same project changed on two devices: the newest wins. The older one is kept as a copy named "NAME (copy from ...)".
- Deleting a project deletes it on your other devices too (the warning says so).
- Settings and API keys are never synced. Set them on each device.
- Settings > "Sync between devices" turns it off on that device.

## Check and fix (on the VM)
- `dini sync` shows status, project count, newest saves.
- `dini sync clean` frees server space (deletes older copies and old removed projects; asks first).
- `dini sync limits` shows the server limits. `dini sync limits 20 1000 1 1024` sets them (biggest project MB, all projects MB, older copies, MB of disk always kept free).
- `dini sync fix` restarts it.
- `dini status` also checks it. `dini backup` includes the synced projects.

## Keeping the server light
- Size limits are set in the browser: Settings > Size limits (default: picture 1 MB, PDF or file 4 MB, whole project 15 MB). Pictures are shrunk to fit first. Too-big files are refused with a clear message.
- The server keeps only **1** older copy per project, and refuses uploads if the disk would drop below 1 GB free.
- Settings > Sync shows server space, the biggest projects, a **Free up server space** button, and optional server limits.
- Server defaults: 20 MB per project, 1000 MB total.

## Safety
- It is behind the same login as the builder.
- Older copies live in `/var/lib/dinisync/history`.

## Tested
Server and two-device behaviour were tested on a laptop with a real server. The installer was tested with stubs. First run on the real VM is yours: if something fails, send me the last lines.
