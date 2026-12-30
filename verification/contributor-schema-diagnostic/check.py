"""Offline L3 proof of the exact workflow source. Never execute its main or real network."""
import ast
import copy
import io
import itertools
import json
from pathlib import Path
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/contributors-schema-diagnostic.yml"
EXPECTED_HEADER = "name: Contributor schema diagnostic (read only)\non:\n  workflow_dispatch:\n    inputs:\n      expected_sha:\n        description: Exact owner-approved current main commit\n        required: true\n        type: string\npermissions: {}\njobs:\n  diagnostic:\n    if: ${{ github.repository == 'altsun/phi-calculator' && github.repository_id == '1493616805' && github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch' && github.actor == 'altsun' && github.actor_id == '23631165' && github.triggering_actor == 'altsun' && github.run_attempt == '1' && inputs.expected_sha == github.sha }}\n    permissions:\n      contents: read\n    runs-on: ubuntu-latest\n    timeout-minutes: 3\n    steps:\n      - name: Inspect fixed query stages\n        env:\n          EXPECTED_SHA: ${{ inputs.expected_sha }}\n          DIAGNOSTIC_TOKEN: ${{ github.token }}\n        shell: bash\n        run: |\n          python3 -I -B - <<'PY'\n"
RAW = WORKFLOW.read_text(encoding="utf-8")
def need(ok, reason):
    if not ok:
        raise RuntimeError(reason)

need(RAW.startswith(EXPECTED_HEADER) and RAW.endswith("          PY\n"), "exact workflow scope")
source = "\n".join(line[10:] for line in RAW[len(EXPECTED_HEADER):-len("          PY\n")].splitlines()) + "\n"
need(all(not line or line.startswith("          ") for line in RAW[len(EXPECTED_HEADER):-len("          PY\n")].splitlines()), "only inline program")
def load(src):
    result = {"__name__": "isolated_diagnostic_fixture"}
    exec(compile(src, "<isolated-workflow>", "exec"), result)
    return result

actual = load(source)
tree = ast.parse(source)
# Only this one fixed endpoint, constructor and request method; no checkout,
# dynamic executable, subprocess, additional HTTP methods, or other transport.
imports = {name.name for node in ast.walk(tree) if isinstance(node, ast.Import) for name in node.names}
need(imports == {"json", "os", "re"}, "fixed stdlib imports")
froms = {(node.module, name.name) for node in ast.walk(tree) if isinstance(node, ast.ImportFrom) for name in node.names}
need(froms == {("urllib.error", "HTTPError"), ("urllib.error", "URLError"),
               ("urllib.request", "HTTPRedirectHandler"), ("urllib.request", "ProxyHandler"),
               ("urllib.request", "Request"), ("urllib.request", "build_opener")}, "fixed transport imports")
need(len([n for n in ast.walk(tree) if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id=="Request"])==1,"one request constructor")
need(len([n for n in ast.walk(tree) if isinstance(n,ast.Call) and isinstance(n.func,ast.Attribute) and n.func.attr=="open"])==1,"one request send")
need(not any(isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id in ("eval","exec","open","compile","__import__") for n in ast.walk(tree)),"no dynamic writer or filesystem transport")

SHA = "a" * 40
ENV = {"GITHUB_REPOSITORY":"altsun/phi-calculator","GITHUB_REPOSITORY_ID":"1493616805",
       "GITHUB_REF":"refs/heads/main","GITHUB_EVENT_NAME":"workflow_dispatch",
       "GITHUB_ACTOR":"altsun","GITHUB_ACTOR_ID":"23631165","GITHUB_TRIGGERING_ACTOR":"altsun",
       "GITHUB_RUN_ATTEMPT":"1","GITHUB_SHA":SHA,"EXPECTED_SHA":SHA}
BAD = ("other/repo","1","refs/heads/other","pull_request_target","another","1","another","2")
STAGES=("root","repository","branch","input","changes","addition","message")
# Independently transcribed GraphQL reference input field types. Construct
# response trees from the documented notation rather than production tuples.
FIELDS={
 "branch":("CommittableBranch",{"branchName":"String","id":"ID","repositoryNameWithOwner":"String"}),
 "input":("CreateCommitOnBranchInput",{"branch":"CommittableBranch!","clientMutationId":"String","expectedHeadOid":"GitObjectID!","fileChanges":"FileChanges","message":"CommitMessage!"}),
 "changes":("FileChanges",{"additions":"[FileAddition!]","deletions":"[FileDeletion!]"}),
 "addition":("FileAddition",{"path":"String!","contents":"Base64String!"}),
 "message":("CommitMessage",{"body":"String","headline":"String!"}),
}
SCALARS={"String","ID","GitObjectID","Base64String"}
def graphql_type(notation, depth=0):
    if notation.endswith("!"):
        return {"kind":"NON_NULL","name":None,"ofType":graphql_type(notation[:-1],depth+1)}
    if notation.startswith("[") and notation.endswith("]"):
        return {"kind":"LIST","name":None,"ofType":graphql_type(notation[1:-1],depth+1)}
    result={"kind":"SCALAR" if notation in SCALARS else "INPUT_OBJECT","name":notation}
    if depth<2:
        result["ofType"]=None
    return result

def positive(stage):
    if stage=="root":
        return {"data":{"__typename":"Query"}}
    if stage=="repository":
        return {"data":{"repository":{"databaseId":1493616805,"nameWithOwner":"altsun/phi-calculator",
                           "defaultBranchRef":{"name":"main","target":{"__typename":"Commit","oid":SHA}}}}}
    name, fields=FIELDS[stage]
    return {"data":{"__type":{"kind":"INPUT_OBJECT","name":name,"inputFields":[
        {"name":field,"type":graphql_type(notation)} for field,notation in reversed(list(fields.items()))
    ]}}}

class Fake:
    def __init__(self, overrides=None):
        self.calls=[]
        self.overrides=overrides or {}
    def request(self, stage):
        self.calls.append(stage)
        result=self.overrides.get(stage, positive(stage))
        if isinstance(result, Exception): raise result
        return copy.deepcopy(result)

# Fixed independent query strings: even a mutation keyword would fail this
# equality before any synthetic request can be counted as legitimate.
EXPECTED_QUERIES={
 "root":"query DiagnosticRoot { __typename }",
 "repository":'query DiagnosticRepository { repository(owner:"altsun",name:"phi-calculator"){ databaseId nameWithOwner defaultBranchRef { name target { __typename oid } } } }',
}
for stage,(name,_) in FIELDS.items():
    EXPECTED_QUERIES[stage]='query DiagnosticType { __type(name:"'+name+'"){kind name inputFields { name type { kind name ofType { kind name ofType { kind name } } } } } }'
need(actual["ENDPOINT"]=="https://api.github.com/graphql" and tuple(actual["QUERIES"])==STAGES and actual["QUERIES"]==EXPECTED_QUERIES,"exact fixed queries")
need(actual["TIMEOUT"]==15 and actual["MAX_BYTES"]==262144,"fixed network budget")

worlds=fp=fn=accepted=0
for bits in itertools.product((0,1), repeat=10):
    env=dict(ENV)
    for index,(key,bad) in enumerate(zip(list(ENV)[:8],BAD)):
        if not bits[index]: env[key]=bad
    if not bits[8]: env["GITHUB_SHA"]="A"*40
    env["EXPECTED_SHA"]=env["GITHUB_SHA"] if bits[9] else "b"*40
    expected=all(bits)
    fake=Fake()
    result=actual["run"](env,fake)
    got=result["status"]=="OK"
    need(got==expected,"runtime scope oracle")
    need(tuple(fake.calls)==(STAGES if expected else ()),"scope zero request invariant")
    need(result["requests"]==len(fake.calls),"exact request accounting")
    worlds+=1; accepted+=got;fp+=got and not expected;fn+=expected and not got
need(accepted==1,"scope non-vacuity")

def run_with(overrides):
    fake=Fake(overrides)
    receipt=actual["run"](ENV,fake)
    need(receipt["requests"]==len(fake.calls)<=7,"bounded request count")
    return receipt,fake.calls

def state(receipt, stage):
    return next(item for item in receipt["stages"] if item["stage"]==stage)

negative=0
# Failures at first two stages stop all later observations, including partial data.
for stage, bad, why in [
    ("root", {"data":{"__typename":"Mutation"}},"root_mismatch"),
    ("root", {"errors":[{"message":"PRIVATE-MARKER"}],"data":{"__typename":"Query"}},"graphql_error"),
    ("repository", {"data":{"repository":None}},"identity_mismatch"),
    ("repository", {"data":None},"invalid_data"),
    ("repository", {"data":{"repository":{"databaseId":1493616806,"nameWithOwner":"altsun/phi-calculator","defaultBranchRef":{"name":"main","target":{"__typename":"Commit","oid":SHA}}}}},"identity_mismatch"),
    ("repository", {"errors":[{"type":"FORBIDDEN","message":"PRIVATE-MARKER"}],**positive("repository")},"graphql_error"),
]:
    receipt,calls=run_with({stage:bad})
    need(receipt["status"]=="HOLD" and state(receipt,stage)["reason"]==why,"root/repo refusal")
    need(tuple(calls)==STAGES[:STAGES.index(stage)+1],"no later calls after root/ref failure")
    need(all(state(receipt,s)["status"]=="NOT_RUN" for s in STAGES[len(calls):]),"explicit not run")
    negative+=1
for key,value in (("databaseId",True),("nameWithOwner","altsun/other")):
    bad=positive("repository");bad["data"]["repository"][key]=value
    receipt,calls=run_with({"repository":bad})
    need(state(receipt,"repository")["reason"]=="identity_mismatch" and len(calls)==2,"strict repo field")
    negative+=1
for key,value in (("name","other"),("target",{"__typename":"Tag","oid":SHA}),("target",{"__typename":"Commit","oid":"b"*40})):
    bad=positive("repository");bad["data"]["repository"]["defaultBranchRef"][key]=value
    receipt,calls=run_with({"repository":bad})
    need(state(receipt,"repository")["reason"]=="identity_mismatch" and len(calls)==2,"strict ref field")
    negative+=1

# One schema error does not mask observations for the other four fixed names.
for stage in STAGES[2:]:
    for kind in ("missing","duplicate","wrong_type","name","null","extra","partial"):
        bad=positive(stage);info=bad["data"]["__type"];fields=info["inputFields"]
        if kind=="missing": fields.pop()
        elif kind=="duplicate": fields[0]=copy.deepcopy(fields[-1])
        elif kind=="wrong_type": fields[0]["type"]={"kind":"SCALAR","name":"Boolean","ofType":None}
        elif kind=="name": info["name"]="Unexpected"
        elif kind=="null": bad["data"]["__type"]=None
        elif kind=="extra": fields.append({"name":"unexpected","type":graphql_type("String")})
        else: bad["errors"]=[{"type":"FORBIDDEN","extensions":{"code":"undefinedField"},"path":["__type","PRIVATE-MARKER"],"message":"PRIVATE-MARKER"}]
        receipt,calls=run_with({stage:bad})
        need(receipt["status"]=="HOLD" and tuple(calls)==STAGES,"distinct remaining schema probes")
        need(state(receipt,stage)["reason"]==("graphql_error" if kind=="partial" else "schema_mismatch"),"exact schema refusal")
        need(all(state(receipt,s)["status"]=="OK" for s in STAGES if s!=stage),"independent stage coverage")
        need("PRIVATE-MARKER" not in json.dumps(receipt),"no provider content leakage")
        negative+=1
# Error summaries use only allowlisted exact code/type or UNKNOWN. Data never
# overrides a returned error. Unknown raw payload, path, code and message are discarded.
response={"data":positive("branch")["data"],"errors":[
 {"type":"FORBIDDEN","extensions":{"code":"undefinedField"},"path":["__type",1,"PRIVATE-MARKER"],"message":"PRIVATE-MARKER"},
 {"type":"PRIVATE-MARKER","extensions":{"code":"PRIVATE-MARKER"},"path":["PRIVATE-MARKER"],"message":"PRIVATE-MARKER"},
 {"type":{},"extensions":{"code":[]},"path":[True]},
 {"message":"PRIVATE-MARKER"},
]}
result=actual["classify"]("branch",response,SHA)
need(result=={"stage":"branch","status":"HOLD","reason":"graphql_error","error_count":4,
              "types":["FORBIDDEN","UNKNOWN"],"codes":["UNKNOWN","undefinedField"],
              "path_classes":["invalid","missing","other","type"],"data_present":True},"literal sanitized mixed error receipt")
need("PRIVATE-MARKER" not in json.dumps(result),"redaction")
negative+=1
for response in ({"errors":[]},{"errors":[{}]*21},{"errors":"PRIVATE-MARKER"},{"errors":[None]}, {"unexpected":"PRIVATE-MARKER"}, None):
    result=actual["classify"]("branch",response,SHA)
    need(result["status"]=="HOLD" and "PRIVATE-MARKER" not in json.dumps(result),"malformed errors")
    negative+=1
for stage in STAGES:
    result,calls=run_with({stage:actual["ProbeError"]("PRIVATE-MARKER")})
    need(tuple(calls)==STAGES[:STAGES.index(stage)+1] and state(result,stage)["reason"]=="transport_unknown","unknown exception sanitized, no retry")
    negative+=1

# Exercise actual transport against an in-memory opener, no network.
class Response:
    def __init__(self,body=b'{"data":{"__typename":"Query"}}',url="https://api.github.com/graphql",status=200,content="application/json; charset=utf-8"):
        self.body=body;self.url=url;self.status=status;self.headers={"Content-Type":content};self.read_size=None
    def __enter__(self):return self
    def __exit__(self,*args):return False
    def geturl(self):return self.url
    def read(self,n):self.read_size=n;return self.body[:n]
class Opener:
    def __init__(self,response):self.response=response;self.calls=[]
    def open(self,request,timeout):
        self.calls.append((request,timeout))
        if isinstance(self.response,Exception):raise self.response
        return self.response
transport_controls=0
for stage in STAGES:
    answer=Response()
    op=Opener(answer)
    t=actual["ReadTransport"]("synthetic-token",op)
    need(t.request(stage)=={"data":{"__typename":"Query"}},"transport parses JSON")
    req,timeout=op.calls[0]
    need(len(op.calls)==1 and req.full_url=="https://api.github.com/graphql" and req.get_method()=="POST" and timeout==15,"single fixed request")
    need(req.get_header("Authorization")=="Bearer synthetic-token" and json.loads(req.data)=={"query":EXPECTED_QUERIES[stage]},"exact query, no variables")
    need(answer.read_size==262145,"bounded response")
    transport_controls+=1
for response,why in [
    (Response(url="https://example.invalid/"),"redirect_refused"),
    (Response(status=403),"http_403"),
    (Response(status=418),"http_unknown"),
    (Response(content="text/html"),"invalid_content_type"),
    (Response(body=b"x"*262145),"response_size"),
    (Response(body=b'{"data":{},"data":{}}'),"invalid_json"),
    (Response(body=b'{"data":1e999}'),"invalid_json"),
    (Response(body=b'{"data":NaN}'),"invalid_json"),
    (Response(body=b'\xff'),"invalid_json"),
    (URLError("PRIVATE-MARKER"),"transport_failure"),
    (TimeoutError("PRIVATE-MARKER"),"transport_failure"),
    (HTTPError("https://api.github.com/graphql",302,"PRIVATE-MARKER",{},io.BytesIO(b"PRIVATE-MARKER")),"redirect_refused"),
    (HTTPError("https://api.github.com/graphql",401,"PRIVATE-MARKER",{},io.BytesIO(b"PRIVATE-MARKER")),"http_401"),
]:
    op=Opener(response)
    try: actual["ReadTransport"]("synthetic-token",op).request("root")
    except actual["ProbeError"] as error: need(str(error)==why,"transport reason")
    else: raise RuntimeError("transport must refuse")
    need(len(op.calls)==1,"no retry")
    transport_controls+=1
op=Opener(Response())
for token,stage,why in [(None,"root","invalid_token"),("bad\nTOKEN","root","invalid_token"),("a","arbitrary","transport_unknown")]:
    try:actual["ReadTransport"](token,op).request(stage)
    except actual["ProbeError"] as error:need(str(error)==why,"pre-request refusal")
    else:raise RuntimeError("request not refused")
need(not op.calls,"zero sends for invalid token/stage")
need(actual["NoRedirect"]().redirect_request(None,None,302,"",{},"https://example.invalid") is None,"no redirects")
transport_controls+=4

# Purposeful actual source mutations. Test valid witness first, then the
# concrete bad witness. No failure from import or unrelated exception counts.
mutants=0
def mutant(old,new):
    need(source.count(old)==1,"single exact mutation")
    out=load(source.replace(old,new))
    return out
fields=[("GITHUB_ACTOR_ID","1"),("GITHUB_REPOSITORY_ID","1"),("GITHUB_RUN_ATTEMPT","2")]
for key,bad in fields:
    out=mutant("all(env.get(key) == value for key, value in SCOPE.items())",
               "all(env.get(key) == value for key, value in SCOPE.items() if key != "+repr(key)+")")
    changed={**ENV,key:bad}
    need(out["run"](ENV,Fake())["status"]=="OK","mutant positive")
    fake=Fake();need(out["run"](changed,fake)["status"]=="OK" and tuple(fake.calls)==STAGES,"scope guard omission admits bad world")
    mutants+=1
for old,new,env in [
    ('and re.fullmatch(r"[0-9a-f]{40}", sha) is not None','',{**ENV,"GITHUB_SHA":"bad","EXPECTED_SHA":"bad"}),
    ('and env.get("EXPECTED_SHA") == sha','',{**ENV,"EXPECTED_SHA":"b"*40}),
]:
    out=mutant(old,new)
    need(out["permitted"](ENV) and out["permitted"](env) and not actual["permitted"](env),"scope mutation witness")
    mutants+=1
out=mutant('if "errors" in response:','if False:')
bad={"errors":[{"message":"PRIVATE-MARKER"}],**positive("branch")}
need(out["classify"]("branch",positive("branch"),SHA)["status"]=="OK" and out["classify"]("branch",bad,SHA)["status"]=="OK" and actual["classify"]("branch",bad,SHA)["status"]=="HOLD","partial error omission")
mutants+=1
out=mutant('or repo["databaseId"] != ID','')
bad=positive("repository");bad["data"]["repository"]["databaseId"]=2
need(out["classify"]("repository",positive("repository"),SHA)["status"]=="OK" and out["classify"]("repository",bad,SHA)["status"]=="OK","repository binding omission")
mutants+=1
out=mutant("return observed == expected","return True")
bad=positive("branch");bad["data"]["__type"]["inputFields"][0]["type"]=graphql_type("Boolean")
need(out["classify"]("branch",positive("branch"),SHA)["status"]=="OK" and out["classify"]("branch",bad,SHA)["status"]=="OK","schema equality omission")
mutants+=1
out=mutant('if stage in ("root", "repository") and result["status"] != "OK":','if False:')
fake=Fake({"root":{"data":{"__typename":"Other"}}})
need(out["run"](ENV,Fake())["status"]=="OK" and out["run"](ENV,fake)["status"]=="HOLD" and tuple(fake.calls)==STAGES,"stop omission sends later probes")
mutants+=1
out=mutant('return value if type(value) is str and value in allowed else "UNKNOWN"','return value if type(value) is str else "UNKNOWN"')
need(out["classify"]("branch",positive("branch"),SHA)["status"]=="OK" and "PRIVATE-MARKER" in json.dumps(out["classify"]("branch",response={"errors":[{"type":"PRIVATE-MARKER"}]},sha=SHA)),"redaction omission")
mutants+=1
out=mutant('"query DiagnosticRoot { __typename }"','"mutation NotAllowed { __typename }"')
need(out["QUERIES"]!=EXPECTED_QUERIES,"fixed query mutation refuses before any send")
mutants+=1
print(json.dumps({"scope":"OFFLINE_DIAGNOSTIC_ONLY","scope_worlds":worlds,"accepted":accepted,"FP":fp,"FN":fn,
                  "negative_response_controls":negative,"transport_controls":transport_controls,
                  "source_mutants_detected":mutants,"source_mutants_survived":0,"live_requests":0},
                 sort_keys=True,separators=(",",":")))
