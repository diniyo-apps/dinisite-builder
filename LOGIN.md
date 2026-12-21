# DiniSite Builder login (Vercel)

The login screen is a small file, `middleware.ts`, that Vercel runs before the app opens.
Your password is **never** stored in the browser or in the code. Vercel only keeps a safe, salted hash of it
in one setting called `DINISITE_AUTH`. Until that setting exists, the app opens with no login.

## Turn it on (about 10 minutes)
1. Open `https://YOUR-APP-ADDRESS/make-password.html` in any browser, phone or computer (or open `tools/make-password.html` from the project files). It works even when the login is on, and it never sends your password anywhere.
2. Type a password of 12 or more characters, twice. Click **Make code**, then **Copy code**.
3. Open Vercel, then your project (`dinisite-builder`), then **Settings, Environment Variables**.
4. Add a variable named `DINISITE_AUTH` and paste the code as its value. Save.
5. Go to **Deployments** and click **Redeploy** on the latest one. About 3 minutes later the login screen appears.

## Change your password
Do the same steps again with a new password. Edit the `DINISITE_AUTH` value, then Redeploy.
Everyone who was signed in is signed out automatically.

## Lost your password (recovery)
Nobody can read your password back, but you can set a new one in 2 minutes:
make a new code with the `/make-password.html` page, replace `DINISITE_AUTH` in Vercel, then Redeploy.
You only need access to your Vercel account (keep its email safe). Your projects are not touched.

## Turn it off
Delete the `DINISITE_AUTH` variable in Vercel and Redeploy.

## Good to know
- Signing in lasts 1 day, or 30 days if you tick "Keep me signed in". Sign out from Settings, Security.
- A wrong password waits 1 second before answering, which slows down guessing. Use a long password.
- Your projects are saved in each browser, not on the server. Keep Export files as backups.

## If you move to another host
The login only works on Vercel. On a new host, set up that host's password feature and reuse the same code:
- Oracle VM (Nginx): ask Claude for the Nginx config. It takes about 5 minutes.
- Other static hosts: use that host's password or access feature.
Your app and your projects are not affected by a move.
