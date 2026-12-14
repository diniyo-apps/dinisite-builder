# Hosting DiniSite Builder (and the sites it makes)

The builder is a plain static web app (no server code, no database needed). It runs in the browser, so any web host works.

## A. Oracle free VM, no build on the server (easiest)
1. Oracle Cloud: Create instance, image **Ubuntu 22.04/24.04**, shape **VM.Standard.E2.1.Micro** (Always Free, 1 GB). Download the SSH key.
2. Copy this kit to the VM (from your PC): `scp -i key.pem -r dinisite-hosting-kit ubuntu@VM_IP:~`
3. **Open the ports in the cloud console** (one time): Networking > Virtual Cloud Networks > your VCN > Subnet > Security List > Add Ingress Rules: Source `0.0.0.0/0`, TCP, ports `80` and `443`.
4. On the VM: `cd dinisite-hosting-kit && sudo ./oracle-setup.sh`
   With a domain and HTTPS: `sudo ./oracle-setup.sh builder.yourdomain.com you@email.com` (point the domain's A record to the VM IP first).
5. Open `http://VM_IP`. Use HTTPS if you want the "Install app" button (browsers need HTTPS for it).

To update later: replace the `app/` folder with the new build, run the same command again.

## B. Host client websites on the same VM
Export the site from the builder (Export > Download website ZIP), copy it to the VM, then:
`sudo ./add-site.sh clientdomain.com website.zip you@email.com`
Run it again with a new ZIP to update that site. One micro VM easily serves many small static sites.

## C. Docker (any server with Docker)
`cd deploy && docker compose up -d --build`   (on a 1 GB VM, build on your PC and use option A instead)

## D. Any shared hosting (cPanel, Hostinger, GoDaddy, etc.)
Upload the contents of the `app/` folder to `public_html` (File Manager or FTP). `.htaccess` is included. For client sites, unzip the exported ZIP into the domain's folder.

## E. Free static hosts
Netlify Drop, Cloudflare Pages, GitHub Pages or Vercel all work: upload the folder as it is.

## Notes
- Your projects and API keys are stored in the browser of whoever uses the builder, not on the server.
- Keep the builder private if you do not want others using it (Oracle: allow only your IP in the Security List, or add basic auth in nginx).
