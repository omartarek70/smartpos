#!/usr/bin/env bash
# API smoke test. Usage: docs/smoke.sh http://127.0.0.1:5055  (fresh seeded API)
B=${1:-http://127.0.0.1:5055}/api; fail=0
tok(){ curl -s -XPOST $B/auth/login -H 'content-type: application/json' -d "{\"email\":\"$1@smartpos.demo\",\"password\":\"Demo@12345\"}" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])'; }
O=$(tok owner); M=$(tok manager); C=$(tok cashier); J='content-type: application/json'
code(){ exp=$1; shift; got=$(curl -s -o /tmp/pos_out -w "%{http_code}" "$@"); if [ "$got" = "$exp" ]; then echo "PASS $exp $LABEL"; else echo "FAIL want $exp got $got: $LABEL"; cat /tmp/pos_out; echo; fail=1; fi; }
chk(){ python3 -c "$1" && echo "PASS $LABEL" || { echo "FAIL $LABEL"; fail=1; }; }
LABEL="bad login"; code 401 -XPOST $B/auth/login -H "$J" -d '{"email":"x@y.z","password":"no"}'
LABEL="no token"; code 401 $B/sales
LABEL="cashier products hide cost"; curl -s $B/catalog/products -H "Authorization: Bearer $C" > /tmp/pos_c; chk 'import json;d=json.load(open("/tmp/pos_c"));assert d and all(p["cost"] is None for p in d)'
LABEL="manager products show cost"; curl -s $B/catalog/products -H "Authorization: Bearer $M" > /tmp/pos_m; chk 'import json;d=json.load(open("/tmp/pos_m"));assert all(p["cost"] for p in d)'
LABEL="cashier cannot read reports"; code 403 $B/reports/summary -H "Authorization: Bearer $C"
LABEL="cashier cannot purchase"; code 403 -XPOST $B/purchases -H "Authorization: Bearer $C" -H "$J" -d '{}'
SH=$(python3 -c 'import json;print([p["id"] for p in json.load(open("/tmp/pos_c")) if p["sku"]=="CLO-SHIRT"][0])'); Q0=$(python3 -c 'import json;print([p["qty"] for p in json.load(open("/tmp/pos_c")) if p["sku"]=="CLO-SHIRT"][0])')
LABEL="empty sale"; code 400 -XPOST $B/sales -H "Authorization: Bearer $C" -H "$J" -d '{"clientId":"t0","items":[],"discount":0,"method":"Cash"}'
LABEL="over stock"; code 400 -XPOST $B/sales -H "Authorization: Bearer $C" -H "$J" -d "{\"clientId\":\"t1\",\"items\":[{\"productId\":$SH,\"qty\":9999}],\"discount\":0,\"method\":\"Cash\"}"
LABEL="cashier discount over 10%"; code 400 -XPOST $B/sales -H "Authorization: Bearer $C" -H "$J" -d "{\"clientId\":\"t2\",\"items\":[{\"productId\":$SH,\"qty\":2}],\"discount\":500,\"method\":\"Cash\"}"
LABEL="cash sale ok"; code 200 -XPOST $B/sales -H "Authorization: Bearer $C" -H "$J" -d "{\"clientId\":\"t3\",\"items\":[{\"productId\":$SH,\"qty\":2}],\"discount\":50,\"method\":\"Cash\"}"
chk 'import json;d=json.load(open("/tmp/pos_out"));assert d["total"]==710 and d["paid"]==710 and not d["duplicate"],d'
LABEL="retry same clientId is idempotent"; code 200 -XPOST $B/sales -H "Authorization: Bearer $C" -H "$J" -d "{\"clientId\":\"t3\",\"items\":[{\"productId\":$SH,\"qty\":2}],\"discount\":50,\"method\":\"Cash\"}"
chk 'import json;assert json.load(open("/tmp/pos_out"))["duplicate"]'
LABEL="stock reduced by exactly 2 (not 4)"; curl -s "$B/catalog/products" -H "Authorization: Bearer $C" > /tmp/pos_c2; Q0=$Q0 chk 'import json,os;q=[p["qty"] for p in json.load(open("/tmp/pos_c2")) if p["sku"]=="CLO-SHIRT"][0];assert q==int(os.environ["Q0"])-2,q'
LABEL="credit sale needs customer"; code 400 -XPOST $B/sales -H "Authorization: Bearer $C" -H "$J" -d "{\"clientId\":\"t4\",\"items\":[{\"productId\":$SH,\"qty\":1}],\"discount\":0,\"method\":\"Credit\"}"
CUST=$(curl -s $B/catalog/customers -H "Authorization: Bearer $M" | python3 -c 'import sys,json;print([c["id"] for c in json.load(sys.stdin) if c["name"]=="Nadia Store"][0])')
B0=$(curl -s $B/catalog/customers -H "Authorization: Bearer $M" | python3 -c "import sys,json;print([c['balance'] for c in json.load(sys.stdin) if c['id']==$CUST][0])")
LABEL="installment 3 months, 100 down"; code 200 -XPOST $B/sales -H "Authorization: Bearer $M" -H "$J" -d "{\"clientId\":\"t5\",\"customerId\":$CUST,\"items\":[{\"productId\":$SH,\"qty\":2}],\"discount\":0,\"method\":\"Installment\",\"paid\":100,\"installmentMonths\":3}"
LABEL="installments created (3 x ~220, sum 660)"; curl -s $B/catalog/customers/$CUST/installments -H "Authorization: Bearer $M" > /tmp/pos_i; chk 'import json;d=json.load(open("/tmp/pos_i"));n=[i for i in d if abs(i["amount"]-220)<0.01];assert len(n)>=3,d'
LABEL="customer pays over balance"; code 400 -XPOST $B/catalog/customers/$CUST/payment -H "Authorization: Bearer $M" -H "$J" -d '{"amount":99999999}'
LABEL="customer pays 100"; code 200 -XPOST $B/catalog/customers/$CUST/payment -H "Authorization: Bearer $M" -H "$J" -d '{"amount":100}'
LABEL="credit limit enforced"; code 400 -XPOST $B/sales -H "Authorization: Bearer $O" -H "$J" -d "{\"clientId\":\"t6\",\"branchId\":1,\"customerId\":$CUST,\"items\":[{\"productId\":$(python3 -c 'import json;print([p["id"] for p in json.load(open("/tmp/pos_m")) if p["sku"]=="ELE-WASH"][0])'),\"qty\":1}],\"discount\":0,\"method\":\"Credit\"}"
SUP=$(curl -s $B/catalog/suppliers -H "Authorization: Bearer $M" | python3 -c 'import sys,json;print(json.load(sys.stdin)[0]["id"])')
LABEL="purchase adds stock + supplier balance"; code 200 -XPOST $B/purchases -H "Authorization: Bearer $M" -H "$J" -d "{\"supplierId\":$SUP,\"branchId\":1,\"items\":[{\"productId\":$SH,\"qty\":10,\"cost\":300}],\"paid\":1000}"
chk 'import json;d=json.load(open("/tmp/pos_out"));assert d["total"]==3000 and d["supplierBalance"]>=2000,d'
LABEL="purchase paid > total"; code 400 -XPOST $B/purchases -H "Authorization: Bearer $M" -H "$J" -d "{\"supplierId\":$SUP,\"branchId\":1,\"items\":[{\"productId\":$SH,\"qty\":1,\"cost\":100}],\"paid\":500}"
LABEL="report summary"; code 200 $B/reports/summary -H "Authorization: Bearer $O"
chk 'import json;d=json.load(open("/tmp/pos_out"));assert d["revenue"]>0 and 0<d["profit"]<d["revenue"],d'
LABEL="low stock report"; code 200 $B/reports/low-stock -H "Authorization: Bearer $M"
exit $fail
