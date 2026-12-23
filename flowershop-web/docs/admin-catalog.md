# Admin Catalog — 6.12

## Products

- `/admin/products` filters by name, category and state. `/admin/products/new` creates a product. Pictures can be chosen in the same form; they are uploaded one after the other once the product is saved, then its page opens. If an upload fails, the product stays saved and the picture can be added there.
- The link (slug) is suggested from the name while it is empty. Changing it breaks old links.
- A product is taken off sale by clearing "Đang bán". The Backend's delete does exactly the same, so the interface has no separate delete button.
- Stock is set once when the product is created. Later changes only add or take an amount, so that orders placed in the meantime are never overwritten. A product that is not for sale can only receive stock.

## Images

- JPG, PNG or WebP up to 5 MB. The browser checks the type and size; the Backend also checks the content.
- Uploads pass through the private BFF as `multipart/form-data`, limited to 6 MB in total and 60 seconds. Only the field `file` is forwarded. A hosting platform with a smaller request limit must be configured for this.
- The Backend stores the files with Cloudinary. Deleting an image is permanent.

## Categories

- `/admin/categories` reads the public category list, because categories have no private fields. Creating and editing happen in the list.
- Deleting is permanent and refused while the category still has products, including products that are not for sale.
