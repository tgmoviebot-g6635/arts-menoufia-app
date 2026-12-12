#!/usr/bin/env bash
# Arts Menoufia — one-shot Firebase config from Cloud Shell (uses the signed-in Google account).
set -u
P="${PROJECT:-arts-menoufia}"
BASE="https://tgmoviebot-g6635.github.io/arts-menoufia-app"
T=$(gcloud auth print-access-token) || { echo "FAIL token"; exit 1; }
RULES=$(curl -s "$BASE/firestore.rules")
if [ -z "$RULES" ]; then echo "FAIL rules download"; exit 1; fi
PAYLOAD=$(RULES="$RULES" python3 -c 'import json,os;print(json.dumps({"source":{"files":[{"name":"firestore.rules","content":os.environ["RULES"]}]}}))')
RS=$(curl -s -X POST -H "Authorization: Bearer $T" -H "Content-Type: application/json" \
  "https://firebaserules.googleapis.com/v1/projects/$P/rulesets" -d "$PAYLOAD" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("name",""))')
if [ -z "$RS" ]; then echo "FAIL ruleset"; exit 1; fi
REL=$(curl -s -X PATCH -H "Authorization: Bearer $T" -H "Content-Type: application/json" \
  "https://firebaserules.googleapis.com/v1/projects/$P/releases/cloud.firestore" \
  -d "{\"release\":{\"name\":\"projects/$P/releases/cloud.firestore\",\"rulesetName\":\"$RS\"}}" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("rulesetName",""))')
if [ -n "$REL" ]; then echo "OK rules published"; else echo "FAIL release"; fi
AUTH=$(curl -s -X PATCH -H "Authorization: Bearer $T" -H "Content-Type: application/json" \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/$P/config?updateMask=signIn.email.enabled,signIn.email.passwordRequired" \
  -d '{"signIn":{"email":{"enabled":true,"passwordRequired":true}}}' | python3 -c 'import json,sys;d=json.load(sys.stdin);print("OK auth email" if d.get("signIn",{}).get("email",{}).get("enabled") else "FAIL auth")')
echo "$AUTH"
for spec in "files:departmentId:ASCENDING:createdAt:DESCENDING" "lectures:departmentId:ASCENDING:createdAt:DESCENDING" "notifications:audience:ASCENDING:departmentId:ASCENDING"; do
  IFS=: read -r coll f1 o1 f2 o2 <<< "$spec"
  IDX=$(python3 -c "import json;print(json.dumps({'queryScope':'COLLECTION','fields':[{'fieldPath':'$f1','order':'$o1'},{'fieldPath':'$f2','order':'$o2'}]}))")
  curl -s -X POST -H "Authorization: Bearer $T" -H "Content-Type: application/json" \
    "https://firestore.googleapis.com/v1/projects/$P/databases/%28default%29/collectionGroups/$coll/indexes" -d "$IDX" \
    | python3 -c "import json,sys;d=json.load(sys.stdin);print('OK index $coll' if d.get('name') else 'INDEX '+str(d.get('error',{}).get('status','FAIL'))+' $coll')"
done
echo "DONE"
