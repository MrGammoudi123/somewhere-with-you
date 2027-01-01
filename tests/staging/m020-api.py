"""Smoke test the restored production-mode backend using only disposable localhost data."""
import json, urllib.request, urllib.error, http.cookiejar
BASE="http://127.0.0.1:3120"
def check(ok,label):
 if not ok: raise AssertionError(label)
 print("[m020 qa] PASS "+label,flush=True)
def session():
 return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(op,path,method="GET",data=None):
 req=urllib.request.Request(BASE+path,data=None if data is None else json.dumps(data).encode(),headers={"content-type":"application/json"},method=method)
 try:
  with op.open(req,timeout=15) as r: return r.status,r.read()
 except urllib.error.HTTPError as e: return e.code,b""
clients=[]
for role,code in [("host","QA-HOST-TEST-2027"),("guest","QA-GUEST-TEST-2027"),("child","QA-KID-TEST-2027")]:
 o=session(); status,_=call(o,"/api/auth/login","POST",{"code":code});check(status==200,"restored API login "+role)
 status,body=call(o,"/api/me");check(status==200,"restored API profile "+role);j=json.loads(body)
 check(bool(j.get("child"))==(role=="child"),"restored profile role "+role)
 clients.append(o)
h,g,c=clients
for o,url,x,tab in [(h,"/api/world/sync",450,"qa-host-tab"),(g,"/api/world/sync",495,"qa-guest-tab"),(c,"/api/world/family",476,"qa-child-tab")]:
 s,d=call(o,url,"POST",{"x":x,"y":530,"dir":"down","tab":tab,"claim":True})
 check(s==200,"restored sync "+url)
 for k in ("family",):check(k in json.loads(d),"restored sync family view")
for m,p in [("GET","/api/journal"),("GET","/api/world/memories"),("GET","/api/world/chapter"),("POST","/api/world/chapter"),("POST","/api/world/chat"),("POST","/api/world/bookshop"),("POST","/api/world/sync"),("PUT","/api/me")]:
 s,_=call(c,p,m,{} if m!="GET" else None);check(s in (401,403,404,405),"restored private route refused "+m+" "+p+" status="+str(s))
s,_=call(session(),"/api/world/family/kid");check(s==401,"restored anonymous kid asset refused")
s,b=call(c,"/api/world/family/kid");check(s==200 and len(b)>1000,"restored approved child bundle delivered")
s,_=call(c,"/api/auth/logout","POST",{});check(s==200,"restored third logout")
