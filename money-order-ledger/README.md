# Money order ledger

Camera Godz's private record of its own money-order serials. A partner store signs in from a terminal we ship. This service is the only record of those serials.

This folder is separate from the driver app at the repository root. It does not change that app.

Amounts are integer cents. A sale locks the amount. The serial is sold and unpaid together until it is paid or stopped. It is never both paid and unpaid.

## What a terminal can do

1. Log in to one store account. A second terminal uses the same store password and its own terminal id. Both talk to this same record.
2. Ask for a serial this service already created. The terminal does not invent one.
3. Sell that serial by sending the store, the terminal, the serial, and the amount. The sale is accepted only when the serial is ours and unsold. The amount is then locked.
4. Cash out by sending the store, the terminal, and the four magnetic-line fields: routing, account, serial, and amount.

The cash-out answer is **pay** only when the routing and account are ours, the serial was sold, it is still unpaid, the amount matches the locked amount, and the serial is not stopped. The serial stays unpaid until that same terminal confirms the cash was handed over. Confirm marks it paid. The first confirm wins.

Until that confirm arrives, another scan is not answered pay. If the terminal never confirms, the company clears the open pay. After that clear, a terminal can ask again.

## Decline reasons

| Reason | When |
| --- | --- |
| Never sold | That serial has no completed sale here. A serial this service did not create is the same answer. |
| Already paid | A cash-out on it was already confirmed. |
| Amount mismatch | The scanned amount is not the amount locked at sale. |
| Stopped | The company placed a stop on it. |
| Pay already in progress | A pay was already answered, and that terminal has not confirmed. The company can clear it. The serial stays unpaid until a later confirm. |

If the routing or account is not ours, the answer is **Not our item**. This service stops there. It does not ask another company about the item.

## Company only

The company creates serials, opens store accounts, places a stop, clears a stop, and clears an open pay that never confirmed. The company can download a positive-pay CSV of serials that were sold and are still unpaid.

A store token cannot set or clear a stop, cannot clear an open pay, and cannot list or read the serial database. There is no request that marks a serial paid without a pay answer followed by confirm on a serial this service created.

## What this service does not do

- It does not call Western Union, MoneyGram, the Postal Service, or any other issuer.
- It does not print a money order or any other negotiable instrument. A terminal may show the serial and the amount on its own screen.
- It does not accept a serial it did not create.
- It does not accept a routing number or an account number in a request. The sale barcode and the positive-pay file use `LEDGER_ROUTING` and `LEDGER_ACCOUNT` from the computer that runs the ledger. Those values are not saved on the serial.
- Public cashing stays off. State money-transmitter licenses, and a bank account that holds the unpaid balances, are still required before any paper is cashable by the public. Sold and unpaid records can exist before that account does. Those records are not paper the public can cash.

`LEDGER_ROUTING` and `LEDGER_ACCOUNT` are this company's own identifiers, set on the computer that runs the ledger. Cash-out, the sale barcode, and the positive-pay file all use that same pair. A terminal cannot send a different pair. They are not printed as a magnetic line, and they are not written into the ledger file.

## Run

Node.js 22.13 or later. No package install.

```sh
cd money-order-ledger
export COMPANY_TOKEN="$(openssl rand -hex 32)"
export LEDGER_ROUTING="CG-ROUTING"
export LEDGER_ACCOUNT="CG-ACCOUNT"
node boot.mjs
```

The process listens on `127.0.0.1:4181` when `HOST` is set that way. If `LEDGER_ROUTING` or `LEDGER_ACCOUNT` is unset, the process uses `CG-ROUTING` and `CG-ACCOUNT`. If `COMPANY_TOKEN` is unset on this computer, the process generates one, creates a sample store, and prints that store password once in the terminal. The page does not contain the password. A hosted app does not create that sample store. Set `PORT` or `HOST` to change the address. Sign-in allows 8 attempts per minute for each store from the same address. On this computer the ledger file is `money-order-ledger/data/ledger.json`. The hosted app keeps the same records in its own database. The file stores password hashes, not store passwords. Keep that file and `COMPANY_TOKEN` private. The company token is not a store login and must not be put on a terminal.

## Tests

```sh
cd money-order-ledger
node --test
```

## Sale page

The clerk screen is titled Free Mason Mail Service. It is this service's own sale form. Open `http://127.0.0.1:4181/`. Sign in with the store id, the password, and a terminal id. The sale form starts with empty fields labeled payee name, amount, store, and serial. Amount is the number of cents.

The clerk enters the payee and the amount. Sell fills in the store and asks this service for a serial. The serial field is read-only. The clerk does not invent one. The sale is stored only when that serial is ours and unsold. The payee name is stored with the sale. The page then shows the test barcode for that sale.

The barcode payload is the serial, the amount in cents, the store id, and this computer's `LEDGER_ROUTING` and `LEDGER_ACCOUNT`. The serial stays unpaid. The page does not print a money order.

## Cash-out page

Open `http://127.0.0.1:4181/cash-out`. Sign in with the store id, the password, and a terminal id. Scan the sale barcode into Scan, or enter the serial and the amount in cents. Check uses this computer's routing and account. The page does not ask for a client account. Pay means the serial can be confirmed. Confirm marks it paid in this ledger. It does not move money at the bank.

On the sale page, Print prints the payee, the amount, the serial, and the barcode.

## API

Company requests send `Authorization: Bearer $COMPANY_TOKEN`. Store requests send the token from login. The store, terminal, serial, and amount in a sale or cash-out must match the signed-in terminal.

Create a store. The password is returned once.

```sh
curl -s -X POST http://127.0.0.1:4181/v1/stores \
  -H "authorization: Bearer $COMPANY_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name":"North"}'
```

Create a serial. Any serial in the body is ignored. The new serial starts unsold.

```sh
curl -s -X POST http://127.0.0.1:4181/v1/serials \
  -H "authorization: Bearer $COMPANY_TOKEN" \
  -H 'content-type: application/json' \
  -d '{}'
```

Log a terminal in.

```sh
curl -s -X POST http://127.0.0.1:4181/v1/sessions \
  -H 'content-type: application/json' \
  -d '{"storeId":"st_…","password":"…","terminalId":"term-1"}'
```

Ask for an unsold serial, then sell it.

```sh
curl -s http://127.0.0.1:4181/v1/unsold-serial \
  -H "authorization: Bearer $STORE_TOKEN"

curl -s -X POST http://127.0.0.1:4181/v1/sales \
  -H "authorization: Bearer $STORE_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"storeId":"st_…","terminalId":"term-1","serial":"CGMO-…","amount":2500}'
```

Cash out, then confirm the same terminal.

```sh
curl -s -X POST http://127.0.0.1:4181/v1/cash-outs \
  -H "authorization: Bearer $STORE_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"storeId":"st_…","terminalId":"term-1","routing":"CG-ROUTING","account":"CG-ACCOUNT","serial":"CGMO-…","amount":2500}'

curl -s -X POST http://127.0.0.1:4181/v1/cash-outs/CGMO-…/confirm \
  -H "authorization: Bearer $STORE_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"storeId":"st_…","terminalId":"term-1","serial":"CGMO-…","amount":2500}'
```

Stop and clear are company only.

```sh
curl -s -X POST http://127.0.0.1:4181/v1/serials/CGMO-…/stop \
  -H "authorization: Bearer $COMPANY_TOKEN"

curl -s -X DELETE http://127.0.0.1:4181/v1/serials/CGMO-…/stop \
  -H "authorization: Bearer $COMPANY_TOKEN"
```

Clear an open pay that never confirmed. The serial stays unpaid.

```sh
curl -s -X POST http://127.0.0.1:4181/v1/serials/CGMO-…/clear-open-pay \
  -H "authorization: Bearer $COMPANY_TOKEN"
```

Ask for a barcode of a sold unpaid serial. The image is Code 128. Its payload is the serial, the amount in cents, the signed-in store id, and this computer's `LEDGER_ROUTING` and `LEDGER_ACCOUNT`. The route writes the image, reads that payload back, and checks the ledger. The answer is **pay** only when the serial is ours, it was sold, it is still unpaid, and the amount matches. Otherwise the decline reasons match cash-out: never sold, already paid, amount mismatch, or stopped. A pay answer does not mark the serial paid. The saved sample image at `money-order-ledger/samples/test-barcode.png` uses the labels TEST-ROUTING and TEST-ACCOUNT.

```sh
curl -s -X POST http://127.0.0.1:4181/v1/test-barcodes \
  -H "authorization: Bearer $STORE_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"storeId":"st_…","terminalId":"term-1","serial":"CGMO-…","amount":2500}'
```

Download the positive-pay file. Company token only. Each row is a serial we sold that is still unpaid, with the amount in cents and the sold date. The routing and account columns are this computer's `LEDGER_ROUTING` and `LEDGER_ACCOUNT`.

```sh
curl -s http://127.0.0.1:4181/v1/positive-pay \
  -H "authorization: Bearer $COMPANY_TOKEN"
```

The signed-in store can read its own totals at `GET /v1/account`: `salesCollected` is what that store took in on sales, and `cashOutsPaid` is what it paid out on confirmed cash-outs.
