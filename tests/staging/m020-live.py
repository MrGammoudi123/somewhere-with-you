"""Local, synthetic DB, three separate browser sessions. Never run against production traffic."""
import os, subprocess, time, math
from playwright.sync_api import sync_playwright
BASE="http://127.0.0.1:3120"
PG=os.environ["SWY_QA_PG_BIN"]
def sql(q):
 return subprocess.check_output([PG+"/psql","-h","127.0.0.1","-p","55439","-U","postgres","-d","app_db","-tAc",q],text=True).strip()
def check(ok,label):
 if not ok: raise AssertionError(label)
 print("[m020 qa] PASS "+label,flush=True)
def probe(p):
 try:return p.evaluate("window.__swyFamily?.()")
 except:return None
def until(p,fn,seconds=40):
 end=time.monotonic()+seconds
 while time.monotonic()<end:
  d=probe(p)
  if d and fn(d):return d
  p.wait_for_timeout(250)
 raise AssertionError("game state timeout")
def distance(a,b):return math.hypot(a["x"]-b["x"],a["y"]-b["y"])
with sync_playwright() as pw:
 browsers=[];cs=[];ps=[];errs=[]
 for role,code,view in [("host","QA-HOST-TEST-2027",{"width":1000,"height":650}),("guest","QA-GUEST-TEST-2027",{"width":844,"height":390}),("sister","QA-KID-TEST-2027",{"width":390,"height":844})]:
  browser=pw.chromium.launch(executable_path=os.environ["SWY_QA_CHROME"],headless=True,args=["--no-sandbox","--disable-setuid-sandbox","--no-zygote","--single-process","--in-process-gpu","--no-proxy-server","--disable-dev-shm-usage","--disable-webgl","--disable-site-isolation-trials","--disable-features=AudioServiceOutOfProcess,IsolateOrigins,site-per-process"])
  browsers.append(browser)
  c=browser.new_context(viewport=view,has_touch=role!="host",is_mobile=role!="host")
  p=c.new_page();p.on("pageerror",lambda _:errs.append(1))
  p.goto(BASE+"/?probe&hour=14",wait_until="domcontentloaded")
  p.locator("#code").fill(code,timeout=20000);p.locator("form button").click();p.wait_for_timeout(1200)
  sql("update players set onboarded=true")
  p.goto(BASE+"/?probe&hour=14",wait_until="domcontentloaded");p.wait_for_selector("canvas",timeout=45000)
  until(p,lambda d:bool(d.get("view")),45);cs.append(c);ps.append(p)
  check(True,role+" normal game login")
 for p in ps:p.goto("about:blank")
 sql("update presence set x=456+18*(player_id-1), y=530, zone='arrival', updated_at=now()")
 for p in ps:
  p.goto(BASE+"/?probe&hour=14",wait_until="domcontentloaded");p.wait_for_selector("canvas",timeout=45000)
 h,g,k=ps
 # Approved protected chapter: wait until its controller actually drives the same companion.
 for p in (h,g):
  until(p,lambda d:d.get("protectedPresent") and d.get("protectedSample") and not d["protectedSample"]["auto"] and d.get("child") is None,90)
  check(True,"restored companion rendered, no public duplicate")
 until(k,lambda d:bool(d.get("child") and d["child"]["visible"]),45)
 before=probe(k)["me"]
 k.keyboard.down("ArrowUp");k.wait_for_timeout(800);k.keyboard.up("ArrowUp");k.wait_for_timeout(2400)
 after=probe(k)["me"]
 check(distance(before,after)>5,"child moves")
 for p in (h,g):
  until(p,lambda d:d.get("protectedSample") and distance(d["protectedSample"],after)<8,25)
  check(True,"restored companion follows third account")
 for method,path in [("GET","/api/journal"),("GET","/api/world/memories"),("GET","/api/world/chapter"),("POST","/api/world/chapter"),("POST","/api/world/chat"),("POST","/api/world/bookshop"),("POST","/api/world/sync"),("PUT","/api/me")]:
  resp=cs[2].request.fetch(BASE+path,method=method,data={} if method!="GET" else None)
  check(resp.status in (401,403,404,405),"private route refuses sister "+method+" "+path+" status="+str(resp.status))
 cs[2].set_offline(True)
 for p in (h,g):
  until(p,lambda d:d.get("protectedSample") and d["protectedSample"]["auto"] and d.get("child") is None,45)
  check(True,"restored companion resumes autonomy")
 cs[2].set_offline(False)
 for p in (h,g):
  until(p,lambda d:d.get("protectedSample") and not d["protectedSample"]["auto"] and d.get("child") is None,60)
  check(True,"restored companion control returns")
 check(not errs,"no browser page errors")
 for browser in browsers: browser.close()
