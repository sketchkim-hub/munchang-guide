#!/bin/bash
# 에뮬레이터 안에서 정적 서버를 띄우고 E2E를 돌린다
cd "$(dirname "$0")"
export E2E_PORT=${E2E_PORT:-18791}
python3 -m http.server $E2E_PORT --bind 127.0.0.1 -d .. > /tmp/mc-e2e-http.log 2>&1 &
S=$!
sleep 1.5
python3 e2e_stores.py
R=$?
kill $S 2>/dev/null
exit $R
