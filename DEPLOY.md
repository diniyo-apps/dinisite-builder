# Deploy to this VM (v1.10.0)

One tap in the builder puts the website on your Oracle VM. Works only on the Oracle address (not Vercel, not the office laptop).

## Switch it on (once)
On the VM: `dini update`, then `dini sync install`, then `dini deploy install`.
Check any time: `dini deploy status`.

## Use it
Builder > Export & publish > **Deploy to this VM**.
1. Pick a site from the list, or "New site" and type the address (for example mysite.duckdns.org). A new address must already point to the VM.
2. Read the health card. Green = go. Amber = go, but read the advice. Red = the VM is busy or low on memory/disk: the button is off and nothing changes.
3. Press the button and confirm. Progress shows. The link appears when it is live.
4. Something wrong? **Go back to the older version** (one tap). The version you had is kept, so you can switch forward again.

## What protects the VM
- Health check before and again just before sending (disk, memory, swap, CPU, Nginx, ZIP size, one deploy at a time).
- The worker runs at the lowest CPU and disk priority and is limited to 250 MB of memory.
- ZIP limits: 60 MB, 150 MB unpacked, 4000 files. Links, `..` paths and absolute paths are refused.
- The site folder is switched in an instant. If the new version does not load, the old one is put back by itself.
- The builder's own site and any other Nginx site can never be replaced.
- One older version per site is kept (hidden folder `/var/www/.dinideploy-prev`).

## Switch off
`dini deploy off` hides the button. `dini deploy on` shows it again. Nothing is deleted.
