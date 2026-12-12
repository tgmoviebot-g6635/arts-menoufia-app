#!/usr/bin/env bash
# One-command check after the Worker is deployed:  ./smoke.sh https://arts-menoufia-ai.xxx.workers.dev
# Signs in as a throwaway Firebase account, calls /ai, and prints what came back.
set -u
W="${1:-}"; KEY="${FIREBASE_API_KEY:-AIzaSyA3mSWBgVepGIcBv9kqLxsk9osYE59Xamo}"
[ -z "$W" ] && { echo "usage: ./smoke.sh https://<worker-url>"; exit 1; }
echo "1) health:"; curl -s "$W/health"; echo
echo "2) no token (expect 401):"; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$W/ai" -H 'content-type: application/json' -d '{"message":"hi"}'
TOK=$(curl -s -X POST "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$KEY" -H 'content-type: application/json' \
  -d '{"email":"qa.smoke.arts@example.com","password":"Qa123456!","returnSecureToken":true}' | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("idToken",""))')
[ -z "$TOK" ] && TOK=$(curl -s -X POST "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$KEY" -H 'content-type: application/json' \
  -d '{"email":"qa.smoke.arts@example.com","password":"Qa123456!","returnSecureToken":true}' | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("idToken",""))')
echo "3) real token + question:"
curl -s -X POST "$W/ai" -H "authorization: Bearer $TOK" -H 'content-type: application/json' -d '{"message":"اكتب سطر واحد: إيه هو علم الجغرافيا؟"}' | head -c 400; echo
