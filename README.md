# Shopify Developer Assignment

This repository contains a Shopify theme implementation for the assignment requirement:

- 100 sample products in a collection
- exactly 15 products tagged `featured`
- first visible batch shows all 15 featured products first, then 5 regular products
- later infinite-scroll loads add only non-featured products
- duplicate products are prevented
- when filters or sorting are applied, normal Shopify ordering is used and featured pinning is disabled

## Included files

- `layout/theme.liquid`
- `templates/collection.json`
- `sections/main-collection-product-grid.liquid`
- `snippets/product-card.liquid`
- `assets/featured-collection.js`
- `assets/base.css`

## Approach

### 1. Loading featured vs non-featured products

Liquid renders the collection using normal Shopify pagination with 20 products per page. Each product card is marked with:

- `data-product-id` for duplicate prevention
- `data-featured="true|false"` for featured detection

Because Liquid only knows the current paginated slice, the theme uses JavaScript to complete the assignment behavior.

On the default collection view:

- the first Shopify page is parsed immediately
- if fewer than 15 featured products are present, the script keeps requesting later Shopify pages
- featured products are collected into a featured list
- non-featured products are collected into a regular queue
- once all 15 featured products are found, the grid is rebuilt as `15 featured + 5 regular`

This satisfies the assignment rule that all featured products must appear first even when some of them exist on later Shopify pages.

### 2. Infinite scroll behavior

After the initial bootstrap:

- the collection keeps using Shopify page URLs as the data source
- each scroll request fetches the next collection page HTML
- only non-featured products are added to the visible grid
- products load in batches of 20 regular items

If a later Shopify page contains a featured product that has already been accounted for in the bootstrap pass, it is skipped from later visible loads so featured products do not reappear.

### 3. Duplicate prevention

The script maintains a `Set` of rendered product IDs.

- every initial product ID is registered
- every fetched product is checked before use
- duplicates are ignored before rendering

This prevents overlap across paginated requests.

### 4. Filtering and sorting

The assignment says filtering and sorting should override the featured-first logic.

That behavior is handled by detecting active collection query parameters:

- if filters are active, the theme uses normal Shopify order
- if a non-default sort is active, the theme uses normal Shopify order
- in those states, featured pinning is disabled
- additional pages still load in normal order without re-pinning featured items

This keeps filtered and sorted collection behavior aligned with the assignment.

### 5. Shopify Liquid limitation

Main limitation:

- Liquid cannot globally reorder products across all collection pages on its own

Solution used here:

- Liquid renders paginated product markup
- JavaScript fetches extra collection pages when needed
- the browser separates featured and regular products
- the browser rebuilds the initial visible batch and later regular-only batches

## Assignment assumptions

This implementation is optimized for the exact assignment brief:

- the featured tag name is `featured`
- the expected featured count is `15`
- the collection uses Shopify pagination at `20` products per page

The featured count is configurable in the section settings if needed.

## Store setup checklist

1. Create a Shopify test store.
2. Add 100 sample products.
3. Tag exactly 15 products with `featured`.
4. Create the target collection, or use Shopify's built-in `/collections/all` path while previewing on a fresh store.
5. Upload this theme.
6. If you create a dedicated assignment collection, assign the collection template to that collection and use its real handle in the theme preview URL.
7. Verify:
   - first view shows all 15 featured products first
   - exactly 5 regular products appear after them on the first visible batch
   - later scroll loads bring only regular products
   - no duplicate products appear
   - filters and sorting disable featured pinning

## Remaining non-code work

- import the products into the Shopify test store
- tag the featured products in admin
- upload/preview the theme
- create the target collection handle before previewing `/collections/assignment-collection`
- generate the live preview link
- share the repository URL and preview link in the final submission
