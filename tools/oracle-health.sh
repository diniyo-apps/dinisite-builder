#!/usr/bin/env bash
# Adds a password-protected health page at https://dinibuilder.duckdns.org/health/ (updates every minute).
set -euo pipefail
CONF="/etc/nginx/sites-available/dinibuilder"
[ -f "$CONF" ] || { echo "Builder site not found. Run setup-builder.sh first."; exit 1; }
echo "== Installing the health collector =="
sudo tee /usr/local/bin/dini-health.sh >/dev/null <<'COL'
#!/usr/bin/env bash
OUT="${OUT:-/var/www/dinihealth}"
SERVICES="${SERVICES:-nginx}"
STATE="${STATE:-/var/lib/dinihealth}"
mkdir -p "$OUT"
now="$(TZ=IST-5:30 date '+%a %d %b %Y, %I:%M:%S %p') IST"
isoz="$(TZ=IST-5:30 date '+%Y-%m-%dT%H:%M:%S+05:30')"
up="$(uptime -p 2>/dev/null | sed 's/^up //')"
cores="$(nproc 2>/dev/null || echo 1)"
read -r l1 l5 l15 _ < /proc/loadavg
mt=$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo); ma=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
st=$(awk '/SwapTotal/{print int($2/1024)}' /proc/meminfo); sf=$(awk '/SwapFree/{print int($2/1024)}' /proc/meminfo)
mu=$((mt-ma)); mp=$((mu*100/(mt>0?mt:1))); su=$((st-sf))
dp=$(df -P / | awk 'NR==2{gsub("%","",$5);print $5}'); dfree=$(df -hP / | awk 'NR==2{print $4}')
bad=0; warn=0; rows=""
row() { rows="$rows<tr><td>$1</td><td class=\"$3\">$2</td></tr>"; }
for s in $SERVICES; do
  if systemctl is-active --quiet "$s" 2>/dev/null; then row "Service: $s" "Running" ok; else row "Service: $s" "NOT running" bad; bad=1; fi
done
lc=$(awk -v l="$l1" -v c="$cores" 'BEGIN{print (l>c*1.5)?"warn":"ok"}'); [ "$lc" = warn ] && warn=1
row "Load (1 / 5 / 15 min)" "$l1 / $l5 / $l15 &nbsp;($cores core)" "$lc"
mc=ok; [ "$ma" -lt 120 ] && { mc=bad; bad=1; } || { [ "$ma" -lt 220 ] && { mc=warn; warn=1; }; }
row "Memory" "$mu of $mt MB used ($mp%), $ma MB free" "$mc"
row "Swap" "$su of $st MB used" ok
dc=ok; [ "$dp" -ge 90 ] && { dc=bad; bad=1; } || { [ "$dp" -ge 75 ] && { dc=warn; warn=1; }; }
row "Disk" "$dp% used, $dfree free" "$dc"
hb(){ awk -v b="$1" 'BEGIN{if(b>=1073741824)printf "%.2f GB",b/1073741824;else if(b>=1048576)printf "%.1f MB",b/1048576;else if(b>=1024)printf "%.0f KB",b/1024;else printf "%d B",b}'; }
# ---- CPU, network and disk I/O (rates come from the change since the last run, about a minute) ----
mkdir -p "$STATE"; t=$(date +%s)
iface=$(ip route show default 2>/dev/null | awk '{for(i=1;i<NF;i++)if($i=="dev"){print $(i+1);exit}}')
[ -n "$iface" ] || iface=$(sed 's/:/ /' /proc/net/dev | awk '$1 ~ /^(eth|ens|enp|eno|wl)/{print $1;exit}')
read -r rx tx < <(sed 's/:/ /' /proc/net/dev | awk -v i="$iface" '$1==i{print $2,$10}'); rx=${rx:-0}; tx=${tx:-0}
src=$(findmnt -n -o SOURCE / 2>/dev/null); dev=""
[ -n "$src" ] && dev=$(lsblk -no pkname "$src" 2>/dev/null | head -1)
[ -n "$dev" ] || dev=$(basename "${src:-x}")
awk -v d="$dev" '$3==d{f=1}END{exit !f}' /proc/diskstats || dev=$(awk '$3 ~ /^(sd[a-z]|vd[a-z]|xvd[a-z]|nvme[0-9]+n[0-9]+)$/{print $3;exit}' /proc/diskstats)
read -r rs ws iot < <(awk -v d="$dev" '$3==d{print $6,$10,$13}' /proc/diskstats); rs=${rs:-0}; ws=${ws:-0}; iot=${iot:-0}
read -r _ cu cn cs ci cw cq csq cst _ < /proc/stat
ct=$((cu+cn+cs+ci+cw+cq+csq+cst)); cb=$((ct-ci-cw)); cst=${cst:-0}
ok_prev=0
if [ -f "$STATE/prev" ]; then
  read -r pt prx ptx prs pws piot pct pcb pcst pcw < "$STATE/prev"
  if [[ "$pt $prx $ptx $prs $pws $piot $pct $pcb $pcst $pcw" =~ ^([0-9]+\ ){9}[0-9]+$ ]]; then ok_prev=1; fi
fi
dt=$((t-${pt:-0}))
if [ "$ok_prev" = 1 ] && [ "$dt" -gt 0 ] && [ "$rx" -ge "$prx" ] && [ "$tx" -ge "$ptx" ] && [ "$rs" -ge "$prs" ] && [ "$ws" -ge "$pws" ] && [ "$ct" -gt "$pct" ]; then
  dtot=$((ct-pct)); cpu=$((100*(cb-pcb)/dtot)); stl=$((100*(cst-pcst)/dtot)); iow=$((100*(cw-pcw)/dtot)); busy=$((100*(iot-piot)/(dt*1000)))
  rxr=$(((rx-prx)/dt)); txr=$(((tx-ptx)/dt)); rdr=$(((rs-prs)*512/dt)); wrr=$(((ws-pws)*512/dt))
  for v in cpu stl iow busy; do [ "${!v}" -lt 0 ] && printf -v "$v" 0; done
  [ "$busy" -gt 100 ] && busy=100
  cc=ok; { [ "$cpu" -ge 90 ] || [ "$stl" -ge 25 ]; } && { cc=warn; warn=1; }
  row "CPU now" "$cpu% busy, $stl% stolen by host, $iow% waiting on disk" "$cc"
  row "Network now ($iface)" "In $(hb "$rxr")/s &nbsp;|&nbsp; Out $(hb "$txr")/s" ok
  ic=ok; [ "$busy" -ge 90 ] && { ic=warn; warn=1; }
  row "Disk I/O now ($dev)" "Read $(hb "$rdr")/s, write $(hb "$wrr")/s, busy $busy%" "$ic"
  hist_ok=1; h_vals="$cpu $stl $mp $rxr $txr $rdr $wrr $busy"
else
  row "CPU, network, disk I/O now" "Measuring... shows after the next minute" ok
fi
printf '%s %s %s %s %s %s %s %s %s %s\n' "$t" "$rx" "$tx" "$rs" "$ws" "$iot" "$ct" "$cb" "$cst" "$cw" > "$STATE/prev"
# ---- history: one line every 5 minutes, 30 days kept, last 24 hours drawn on the page ----
HF="$STATE/history.csv"
if [ "${hist_ok:-0}" = 1 ]; then
  last=$(tail -n 1 "$HF" 2>/dev/null | cut -d' ' -f1); [[ "$last" =~ ^[0-9]+$ ]] || last=0
  if [ $((t-last)) -ge 290 ]; then
    echo "$t $h_vals" >> "$HF"
    if [ "$(wc -l < "$HF")" -gt 8700 ]; then tail -n 8640 "$HF" > "$HF.tmp" && mv -f "$HF.tmp" "$HF"; fi
  fi
fi
hist=$(tail -n 288 "$HF" 2>/dev/null | awk '{ok=(NF==9);for(i=1;i<=NF;i++)if($i!~/^[0-9]+$/)ok=0} ok{printf "%s[%s,%s,%s,%s,%s,%s,%s,%s,%s]",(n++?",":""),$1,$2,$3,$4,$5,$6,$7,$8,$9}')
hist="[${hist}]"
row "Network since start" "In $(hb "$rx"), out $(hb "$tx")" ok
row "Disk I/O since start" "Read $(hb $((rs*512))), written $(hb $((ws*512)))" ok
for c in /etc/letsencrypt/live/*/cert.pem; do
  [ -f "$c" ] || continue
  n="$(basename "$(dirname "$c")")"; e="$(openssl x509 -enddate -noout -in "$c" 2>/dev/null | cut -d= -f2)"
  [ -n "$e" ] || continue
  d=$(( ( $(date -d "$e" +%s) - $(date +%s) ) / 86400 ))
  cc=ok; [ "$d" -lt 7 ] && { cc=bad; bad=1; } || { [ "$d" -lt 20 ] && { cc=warn; warn=1; }; }
  row "Certificate: $n" "$d days left" "$cc"
done
if [ -f /var/run/reboot-required ]; then row "Restart" "Updates are waiting for a restart" warn; warn=1; else row "Restart" "Not needed" ok; fi
if [ "$bad" = 1 ]; then cls=bad; msg="Needs attention"; elif [ "$warn" = 1 ]; then cls=warn; msg="Okay, with a warning"; else cls=ok; msg="All good"; fi
cat > "$OUT/index.tmp" <<HTML
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>VM health</title>
<style>:root{--bg:#f6f7fb;--card:#fff;--text:#0f172a;--mut:#566074;--line:#d5d9e4;--ok:#067647;--okb:#d1fadf;--warn:#93370d;--warnb:#fef0c7;--bad:#b42318;--badb:#fee4e2;--c1:#2563eb;--c2:#c2410c}
@media(prefers-color-scheme:dark){:root{--bg:#0b0f1a;--card:#151b2e;--text:#f1f5f9;--mut:#a3adc2;--line:#2b3350;--ok:#86efac;--okb:#0f3a25;--warn:#fcd34d;--warnb:#3d2c08;--bad:#fca5a5;--badb:#451a1a;--c1:#7aa2ff;--c2:#fdba74}}
*{box-sizing:border-box}body{margin:0;padding:16px;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,sans-serif}
main{max-width:560px;margin:0 auto}h1{font-size:1.2rem;margin:4px 0 12px}
.banner{padding:16px;border-radius:16px;font-weight:700;font-size:1.2rem;background:var(--${cls}b);color:var(--$cls);margin-bottom:14px}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}
td{padding:12px 14px;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child td{border:0}td:first-child{color:var(--mut);width:42%}
.ok{color:var(--ok);font-weight:600}.warn{color:var(--warn);font-weight:600}.bad{color:var(--bad);font-weight:700}
small{display:block;color:var(--mut);margin-top:12px}
h2{font-size:1rem;margin:22px 0 0}.note{color:var(--mut)}
.chart{margin:12px 0 0;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 14px}
figcaption{font-weight:700}.legend{display:flex;flex-wrap:wrap;gap:2px 14px;color:var(--mut);font-size:.875rem;margin:2px 0 6px}
.legend b{color:var(--text)}.legend em{font-style:normal}
.sw{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}.sw.l0{background:var(--c1)}.sw.l1{background:var(--c2)}
svg{width:100%;height:auto;display:block}.gl{stroke:var(--line);stroke-width:1}.ax{fill:var(--mut);font-size:16px}
.ln{fill:none;stroke-width:2.5;stroke-linejoin:round}.ln.l0{stroke:var(--c1)}.ln.l1{stroke:var(--c2)}</style></head><body><main>
<h1>VM health</h1><div class="banner" role="status">$msg</div>
<table>$rows<tr><td>Up for</td><td>$up</td></tr></table>
<h2>Last 24 hours (IST)</h2><div id="hist"></div>
<small>Updated $now. This page refreshes every minute.</small></main>
<script>(function(){
var D=$hist;
var box=document.getElementById('hist');
function hb(b){if(b>=1073741824)return (b/1073741824).toFixed(1)+' GB/s';if(b>=1048576)return (b/1048576).toFixed(1)+' MB/s';if(b>=1024)return Math.round(b/1024)+' KB/s';return Math.round(b)+' B/s';}
function pc(v){return Math.round(v)+'%';}
function hm(ts){var d=new Date((ts+19800)*1000);return ('0'+d.getUTCHours()).slice(-2)+':'+('0'+d.getUTCMinutes()).slice(-2);}
if(D.length<2){box.innerHTML='<p class="note">History is saved every 5 minutes. Charts appear after the second point.</p>';return;}
var t0=D[0][0],t1=D[D.length-1][0],span=(t1-t0)||1;
function col(i){return D.map(function(r){return r[i];});}
function chart(title,ser,fmt,fixed){
var W=520,H=150,L=6,R=6,T=8,B=28,max=fixed||0,txt=[],leg='';
if(!fixed){ser.forEach(function(s){s.d.forEach(function(v){if(v>max)max=v;});});max=(max||1)*1.15;}
function X(t){return L+(t-t0)/span*(W-L-R);}
function Y(v){return T+(1-Math.min(v,max)/max)*(H-T-B);}
var svg='<svg viewBox="0 0 '+W+' '+H+'" aria-hidden="true">';
svg+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(0)+'" y2="'+Y(0)+'"/>';
svg+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(max/2)+'" y2="'+Y(max/2)+'"/>';
svg+='<text x="'+L+'" y="'+(T+12)+'" class="ax">'+fmt(max)+'</text>';
svg+='<text x="'+L+'" y="'+(H-6)+'" class="ax">'+hm(t0)+'</text>';
svg+='<text x="'+(W/2)+'" y="'+(H-6)+'" class="ax" text-anchor="middle">'+hm(Math.round((t0+t1)/2))+'</text>';
svg+='<text x="'+(W-R)+'" y="'+(H-6)+'" class="ax" text-anchor="end">'+hm(t1)+'</text>';
ser.forEach(function(s,k){
var pts=D.map(function(r,j){return X(r[0]).toFixed(1)+','+Y(s.d[j]).toFixed(1);}).join(' ');
svg+='<polyline class="ln l'+k+'" points="'+pts+'"/>';
var last=s.d[s.d.length-1],pk=0;s.d.forEach(function(v){if(v>pk)pk=v;});
leg+='<span><i class="sw l'+k+'"></i>'+s.n+' <b>'+fmt(last)+'</b> <em>(peak '+fmt(pk)+')</em></span>';
txt.push(s.n+' now '+fmt(last)+', peak '+fmt(pk));});
return '<figure class="chart" role="img" aria-label="'+title+', last 24 hours. '+txt.join('; ')+'"><figcaption>'+title+'</figcaption><div class="legend">'+leg+'</div>'+svg+'</svg></figure>';}
box.innerHTML=chart('CPU',[{n:'Busy',d:col(1)},{n:'Stolen',d:col(2)}],pc,100)+chart('Memory used',[{n:'Used',d:col(3)}],pc,100)+chart('Network',[{n:'In',d:col(4)},{n:'Out',d:col(5)}],hb)+chart('Disk',[{n:'Read',d:col(6)},{n:'Write',d:col(7)}],hb);
})();</script>
<script>setTimeout(function(){location.reload()},60000)</script></body></html>
HTML
chmod 644 "$OUT/index.tmp"; mv -f "$OUT/index.tmp" "$OUT/index.html"
printf '{"status":"%s","updated":"%s"}\n' "$cls" "$isoz" > "$OUT/status.json"; chmod 644 "$OUT/status.json"
COL
sudo chmod 755 /usr/local/bin/dini-health.sh
echo '* * * * * root /usr/local/bin/dini-health.sh >/dev/null 2>&1' | sudo tee /etc/cron.d/dini-health >/dev/null
sudo chmod 644 /etc/cron.d/dini-health
sudo mkdir -p /var/www/dinihealth /etc/nginx/snippets
sudo /usr/local/bin/dini-health.sh
echo "== Adding the page to Nginx =="
sudo tee /etc/nginx/snippets/dinibuilder-health.conf >/dev/null <<'NGX'
location = /health { return 301 /health/; }
location /health/ { alias /var/www/dinihealth/; index index.html; add_header Cache-Control "no-store"; }
NGX
sudo cp "$CONF" "$CONF.bak"
if ! grep -q 'snippets/dinibuilder-' "$CONF"; then
  sudo sed -i '/limit_req zone=dinibuilder/a\    include /etc/nginx/snippets/dinibuilder-*.conf;' "$CONF"
fi
if sudo nginx -t 2>/dev/null; then sudo systemctl reload nginx; echo "Done. Open: https://dinibuilder.duckdns.org/health/"
else sudo nginx -t; sudo cp "$CONF.bak" "$CONF"; sudo nginx -t && sudo systemctl reload nginx; echo "Nginx check failed, change undone."; exit 1; fi
