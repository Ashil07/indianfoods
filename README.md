# Indian Foods

A mobile-first grocery catalogue. Customers search, fill a cart and send the order to the shop as a prefilled WhatsApp message. The shop manages everything at `/admin`.

This is a **demo version**. It has no server database: products, photos and settings are saved in the browser (IndexedDB) on each device. A change made in admin on one phone is not seen on another.

## Run it on your computer

You need Node.js 22.18 or newer.

1. Install the packages: `npm install`
2. Copy `.env.example` to `.env.local` and set the two values:

   | Name | What it is |
   | --- | --- |
   | `NEXT_PUBLIC_WHATSAPP_NUMBER` | Number that receives orders. Country code first, digits only, like 91 followed by the 10-digit number. |
   | `ADMIN_PASSCODE` | Passcode for `/admin`. |

3. Start it: `npm run dev`, then open http://localhost:3000

The number in `.env.example` is a placeholder. Until you replace it, or save a number in **Admin > Settings**, checkout says that orders can't be sent.

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the automated tests (search, WhatsApp message, checkout checks, store, Excel import) |
| `npm run build` | Makes the production build |
| `npm start` | Runs the production build |
| `npm run lint` and `npm run typecheck` | Check the code |
| `npm run sample-import` | Writes `public/sample-import.xlsx` again |

## Put it on Vercel

1. Push the project to a GitHub, GitLab or Bitbucket repository.
2. On vercel.com choose **Add New > Project** and pick the repository. The default settings are right.
3. Under **Environment Variables** add `NEXT_PUBLIC_WHATSAPP_NUMBER` and `ADMIN_PASSCODE`.
4. Deploy. After changing a variable, deploy again for it to take effect.

"Share my location", "Add to home screen" and the clipboard need `https://` (Vercel has it) or `localhost`.

## 5-minute demo script

Before you start: use one phone, set your own WhatsApp number, then **Admin > Settings > Reset demo** for a clean start. Have `sample-import.xlsx` on the phone (**Admin > Excel import > Download a sample file to try**).

**Customer (about 2 minutes)**

1. Open the home page. Point out the top panel, the delivery note, offers, categories and sections.
2. Tap the search bar and type `panner`, spelled wrong. Paneer still comes first. Tap **Add** without leaving search.
3. Search `pyaz`. Onion appears, with "Price on request". Drag the slider to 2.5 kg and add it.
4. Search `rice 5 kg`. The 5 kg size is already chosen.
5. Open the cart, change a quantity, and show the delivery note and the "priced on request" note.
6. Tap **Continue to delivery details**. Tap **Place order on WhatsApp** with the form empty to show the messages beside each field. Fill it in and try **Share my location**.
7. Place the order. WhatsApp opens with the full message. Send it, go back, and tap **I've sent it**.
8. On the home page, show the **Reorder** button.

**Shop (about 3 minutes)**

1. Open `/admin` and enter the passcode.
2. **Products**: search `paneer` and switch 200 g to out of stock. Tap **View shop** and show it can't be added.
3. **Products > Add product**: take a photo, fill in a name, code and price, and save. Search for it in the shop.
4. **Home page**: move a section up or rename it, then show the home page.
5. **Excel import**: choose `sample-import.xlsx`. The preview shows 5 new, 4 updated and 3 rows with errors. Import it. Choose the same file again: nothing is duplicated.
6. **Settings**: show the WhatsApp number, delivery times and disclaimer. Finish with **Reset demo**.

## Change the sample data

Edit `data/sample-catalogue.json`. Prices are in rupees, and `null` means price on request. Add `"loose": true` to a size to sell it by weight with the kg slider; its price is then for 1 kg. Products refer to categories by name, and home sections refer to products by name.

Pictures go in `public/`, for example `public/sample/paneer.webp` is used as `/sample/paneer.webp`.

The sample photos are openly licensed pictures from Open Food Facts, its sister sites and Wikimedia Commons. The licences ask for credit, so `data/image-credits.json` lists each one. The site itself doesn't show them. The packs and brand names belong to their owners: use the shop's own photos before going live.

The words and products in the coloured panel at the top of the home page are in `components/shop/hero.tsx`.

A browser that has already opened the site keeps its own saved copy. Use **Admin > Settings > Reset demo** to load the new sample data.

## Loose items and the kg slider

In **Admin > Products**, turn on **Sold loose by weight** for a size and enter the price for 1 kg. A product can have a loose size and packs side by side. The slider runs from 500 g to 10 kg in 500 g steps; change that in `lib/weight.ts`.

An Excel import can't turn the slider on, but it keeps it on when you update the price of a loose item with the size `1 kg`.

## Change the look

- Colours and font: the `@theme` block in `app/globals.css`
- Buttons, fields, cards and messages: `components/ui/`
- App icons: `public/icons/`, `app/icon.svg`, `app/apple-icon.png`. The app name is in `app/manifest.ts`.

## How it is organised

```
app/(shop)/          Customer pages
app/admin/           Admin pages
app/api/passcode/    Checks the demo passcode
components/ui/       Shared controls
components/shop/     Search, product cards, cart
components/admin/    Admin forms
lib/data/            Data layer (see below)
lib/search/          Search index and ranking rules
lib/import/          Reading, checking and planning Excel imports
lib/                 Money, dates, phone numbers, cart, WhatsApp message
data/                Sample data
tests/               Automated tests
```

Prices are kept in whole paise, so totals never drift. In the code, `price: 9050` is ₹90.50 and `price: null` is price on request.

## Add Supabase later

Pages only use the `CatalogueStore` interface in `lib/data/store.ts`. They never touch IndexedDB.

1. Create one table for each type in `lib/data/types.ts`. The field names are already database-style. Add a unique index on the upper-case, trimmed `variants.code`, and foreign keys for the `_id` columns.
2. Create a storage bucket for product images.
3. Write `lib/data/supabase-store.ts` with `class SupabaseStore implements CatalogueStore`. The rules in `lib/data/mutations.ts` and `lib/data/validate.ts`, and the import planning in `lib/import/plan.ts`, don't depend on the browser and can be reused.
   - `saveImage` uploads both sizes and returns a reference. `getImageUrl` returns the public address.
   - `subscribe` can use Supabase Realtime.
   - Run `importRows` and `saveProduct` as database functions, so each one saves completely or not at all.
4. Return the new class from `getStore()` in `lib/data/index.ts`.

The cart, recent searches and customer details stay in the customer's browser.

## Before going live

- **Real database**, so every customer and every staff phone sees the same catalogue.
- **Real admin login.** The passcode is for the demo only and is **not security**. Anyone who knows how can get past it. Today that exposes nothing, because admin changes only affect the person's own browser. With a shared database it would matter.
- **Access rules** in the database: anyone can read visible products, only signed-in staff can write.
- Checks on the server for everything admin saves, including image size and type.
- Backups of the database and images.
- A privacy note. Checkout details stay in the customer's browser and go only into the WhatsApp message.
- Real product photos, prices, and the shop's own name, logo and icons.

## Good to know

- The site can't tell whether a WhatsApp message was sent, so it never says an order is confirmed.
- Safari may clear a website's saved data after 7 days without a visit. Adding the site to the home screen avoids this.
- Old iPhones that can't create WebP images save JPEG instead.
