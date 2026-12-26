# Recovery guide (Oracle VM)

## One-time setup after you upload this version
On the VM run `dini update`, then `dini sync install`, then once `dini deploy install` (switches on the "Deploy to this VM" button). After that, `dini update` also keeps dini itself up to date. If you ever change the builder files and the button misbehaves, run `dini sync install` and `dini deploy install` again.

## Every month (2 minutes)
1. `dini backup`
2. Copy the file from the VM to your phone or laptop (Termius > SFTP > backups). Never WhatsApp or email: it holds certificate keys and the login hash.

`dini backup` saves your websites, editable projects (device sync), login, Nginx settings and certificates.

## Repair the VM you have
- `dini restore --list`  shows what the newest backup holds. Changes nothing.
- `dini restore`  brings everything back (asks you to type `restore`, saves the current state first).
- `dini restore FILE sites`  only the websites.
- `dini restore FILE projects`  replaces the projects with the backup ones.
- `dini restore FILE nginx`  replaces Nginx site settings (undone if Nginx rejects them).

## The VM is gone: new VM
1. Oracle console: create a new Ubuntu VM. Use your SSH key. In Networking > Security List allow ports 80 and 443.
2. If you reserved a public IP, attach it to the new VM. Otherwise change the IP at duckdns.org for each of your names.
3. Connect with Termius. Copy your backup file to the VM (Termius > SFTP).
4. Run:
   - `sudo apt-get update && sudo apt-get install -y git`
   - `git clone https://github.com/diniyo-apps/dinisite-builder.git ~/dinisite-builder-src`
   - `bash $(find ~/dinisite-builder-src -name oracle-recover.sh | head -1) ~/dini-backup-XXXX.tar.gz`
   (this also switches "Deploy to this VM" back on. The old versions kept for rollback are not in the backup, they start again from your next deploy.)
5. Run `dini status`.

## First time on a new VM, no backup
Same as above but run the last command without the backup file. It asks you to choose a login and a certificate email.

## What you must keep yourself
SSH key, Nginx login username and password, certificate email, DuckDNS login and token, Oracle account, the backup files.

## Starting a new Claude session (to keep building)
1. Attach this repo (or its zip) to the new session.
2. Tell Claude: "Read HANDOVER.md and follow it."
3. Ask it to run the tests first: `cd tests && npm i && npx playwright install chromium`, then `bash run-all.sh`.
