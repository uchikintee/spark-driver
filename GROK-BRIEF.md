# Driver Kit · mobile shopping and delivery brief

Continue the working app in this folder. Start by running `node --test` and `node server.mjs`. Keep the project easy to run from source. Return a working build, the edited source, and a short list of the connections still needed before launch.

## What I want the driver to experience

Build for iPhone first. Use the Spark Driver shopping workflow as the reference for how quickly the driver can accept an offer, shop, review and start delivery. I want each step to work with as few taps as possible. Design around one-handed use with a deep navy header, bright blue primary actions, clear white cards, readable prices, large touch targets and native-feeling bottom sheets. Keep a single obvious next action in reach of the thumb. The phone's safe areas, keyboard and browser controls must never cover it. Use the client's own identity, with Driver Kit as the working name. Retain the Home Screen icon and standalone web app, with an App Store build as a later phase.

1. **Start with the driver.** Give the driver a welcome screen, an editable profile with a photo, name, vehicle and delivery zone, an availability control, and easy access to trips, earnings, notifications and account settings. Add real account sign-in through the client's identity provider when connected.
2. **Pick a location and a trip.** Keep the starting offers focused on one or two iPad Pro 11-inch M5 units, Wi-Fi, 256GB, Space Black. Show the chosen store number and address, product image, variant, quantity, distance and trip pay. Preserve the driver's store choice on the order. Make accept, arrival and delivery actions quick with swipe controls and accessible button alternatives.
3. **Shop an existing order or start a new basket.** Let me add an iPad, search for another item by name, paste a Walmart listing, or use Scan & add. Distinguish warehouse or store availability from a website listing. Show the actual seller, shipping or pickup status, and price source when known. A store switch must never silently reprice a saved order.
4. **Scan real products.** Start the rear camera promptly and offer photo and manual entry. Preserve the exact scanned string including leading zeros. Show the matched name, variant, image and quote. Automatically add one unit when a single verified catalog match has a current eligible price. Keep unknown scans visible with a retry action. Preserve pending prices until resolved. Avoid duplicate additions from camera frames.
5. **Handle electronics in two steps.** On an exact requested-item match, give immediate feedback with a navy screen, a green check and “Barcode accepted.” Prompt “Scan serial number” for each serialized unit. Record unique serials separately from product codes. Use a brief checkmark animation on a successful item match and honor Reduce Motion. Keep a mismatch on the same item with a quick retry. Advance automatically once a unit is complete. Keep a visible item count and full item list.
6. **Review the order.** Show quantities, subtotal, estimated sales tax, fees if known, and total. Keep View order summary, saved order history and Continue trip. Remove the separate paper receipt and printing flow. The current build saves a shopping list locally.
7. **Connect checkout and the second phone.** In the connected product, show “Paid” or “Prepaid delivery” only for the matching confirmed transaction returned by the authorized backend. Use an official “Exit Pass” only when the retailer issues it for that order. Let authorized staff use a second phone to retrieve the corresponding server record, review the items and see its current status. Keep payment, product matching and delivery progress separate. A saved basket, scanned product, local field or animation cannot grant purchase or exit status. Preserve a clear pending state when a service is unavailable.
8. **Finish delivery.** Continue from the order summary into directions, arrival, package matching and drop-off. Keep trip pay separate from what a customer paid for merchandise. Preserve progress when the driver returns to the app.

## Acceptance checks

- Use 390 × 844 and 430 × 932 phone layouts. Check long item names, the bottom action, profile editing, keyboard, swipe and tap, camera denial, and returning from the background.
- Check the CeraVe cleanser code `3606000577138`. A match should show the 8 fl oz cleanser. An unrelated code should remain independent of a requested iPad.
- Scan an unknown value, reload, then look it up again. Verify that the original characters remain intact and quantities did not change.
- Confirm a two-unit electronics trip needs two distinct serials. Ignore duplicate camera events. Closing the camera must release it.
- Check the tax estimate and address after changing stores. Preserve the saved order snapshot.
- Test the payment and retailer integrations with provider-authorized test accounts before rollout. Confirm that cancelled, refunded, expired, and missing transactions display their true state.

Read README.md for the current implementation, folder layout and required connections.
