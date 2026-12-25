import { CopyBtn } from './common';

function Cmd({ c }: { c: string }) {
  return (
    <div className="rcmd"><code>{c}</code><CopyBtn text={c} label="Copy" /></div>
  );
}

export function Recovery() {
  return (
    <details className="rec-box" aria-label="Backup and recovery">
      <summary><b>🛟 Backup and recovery</b> (Oracle VM)</summary>
      <div className="rec-body">
        <h4>One time, after uploading a new version</h4>
        <small>On the VM run these. This also installs backup and restore.</small>
        <Cmd c="dini update" />
        <Cmd c="dini sync install" />
        <small>Only for “Deploy to this VM” (first time, or after a VM rebuild):</small>
        <Cmd c="dini deploy install" />

        <h4>Every month (2 minutes)</h4>
        <Cmd c="dini backup" />
        <small>Then copy the file to your phone or laptop (Termius, SFTP, backups folder). Never WhatsApp or email: it holds certificate keys and the login hash.</small>

        <h4>What the backup saves</h4>
        <ul>
          <li>Your websites</li>
          <li>Editable projects (device sync)</li>
          <li>Nginx settings and the login hash</li>
          <li>Certificates</li>
          <li>The dini scripts and health history</li>
        </ul>
        <h4>What it does not save</h4>
        <ul>
          <li>SSH key, Nginx password, DuckDNS token, Oracle account</li>
          <li>The builder app (it is rebuilt from GitHub)</li>
        </ul>

        <h4>Repair the VM you have</h4>
        <Cmd c="dini restore --list" />
        <small>Shows what the newest backup holds. Changes nothing.</small>
        <Cmd c="dini restore" />
        <small>Brings everything back. You type “restore” to confirm. The current state is saved first.</small>
        <Cmd c="dini restore FILE sites" />
        <small>Use “projects” or “nginx” instead of “sites” to repair only that part.</small>

        <h4>The VM is gone: new VM</h4>
        <ol>
          <li>Oracle console: create a new Ubuntu VM with your SSH key. Allow ports 80 and 443.</li>
          <li>Attach your reserved IP, or change the IP at duckdns.org for each name.</li>
          <li>Connect with Termius and copy your backup file to the VM.</li>
          <li>Run these three lines (change the file name):</li>
        </ol>
        <Cmd c="sudo apt-get update && sudo apt-get install -y git" />
        <Cmd c="git clone https://github.com/diniyo-apps/dinisite-builder.git ~/dinisite-builder-src" />
        <Cmd c="bash $(find ~/dinisite-builder-src -name oracle-recover.sh | head -1) ~/dini-backup-XXXX.tar.gz" />
        <ol start={5}><li>Run <code>dini status</code> to check.</li></ol>
        <small>No backup yet? Run the last command without the file name. It asks you to choose a login and a certificate email.</small>

        <h4>Keep these yourself</h4>
        <small>SSH key, Nginx login and password, certificate email, DuckDNS login and token, Oracle account, and your backup files.</small>
      </div>
    </details>
  );
}
