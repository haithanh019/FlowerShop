# FlowerShop form components — 6.3.2

Shared native controls use the semantic tokens introduced in 6.3.1. The existing Tailwind Turbopack loader must remain enabled. No new dependencies. `cn` only joins nonempty strings; it does not resolve competing utilities. Avoid passing classes that conflict with base or variant styles.

- `Button`: default `type="button"`, variants primary/secondary/accent/ghost/danger, sizes sm/md/lg. Explicit `type="submit"` for form submission. `loading` disables the native button, sets `aria-busy` and shows a motion-safe decorative spinner while keeping its accessible name. Provide text or an accessible name for icon-only buttons.
- `Input`, `Select`, `Textarea`: native attributes, controlled/uncontrolled values and React 19 refs. Use native option elements for Select. Use `aria-invalid` for error styling. The primitives do not implement domain validation. Input is intended for text-like fields; specialized file, checkbox and radio controls can be introduced later.
- `FormField`: client component; pass a render function from a Client Component and spread its supplied props onto one native control. It associates label, required, description and error; optional `id` or generated `useId`, optional `describedBy` for existing hint IDs. Do not override those props after spreading. An error is a plain text message, never raw backend exception text. `FormField` is not a form library.

```jsx
<FormField label="Email" required error={errors.email}>
  {(field) => <Input {...field} name="email" type="email" autoComplete="email" />}
</FormField>
<Button type="submit" loading={pending}>Đăng nhập</Button>
```

Home placeholder contains a temporary local demo. It has no API calls, data persistence, actual sign-up or checkout. It deliberately uses `noValidate` to demonstrate custom errors and `FormData` to read native controls. Remove the preview when implementing the actual storefront in 6.5.1; migrate browser checks to a suitable fixture or real feature before deleting it. Existing home section remains unchanged so 6.3.1 assertions still apply.

Run `npm run format`, `npm run check`, `npm run test -- tests/unit/cn.test.js tests/components/form-controls.test.jsx`, then `npm run verify`. New tests: 2 unit, 12 component, 3 Playwright. Live backend is not required. Validate UI at 320px and desktop. React Hook Form, Zod, real validation and mutations are deferred to feature steps. Use actual labels and text-based validation; do not rely on color alone.
