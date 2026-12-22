# Browser tests

These run against a production build on this computer.

**They never write to the database.** The local site uses the real one, so
`fixtures.mjs` answers every order, payment, enquiry and analytics call with a
fake reply, and fails the test if a page tries a write it does not know about.
Do not point these tests at the live site.

| File | Checks |
| --- | --- |
| `site.spec.mjs` | every sitemap page and internal link, titles, structured data |
| `ui.spec.mjs` | layout on phone, tablet and desktop, menus, gallery, sticky bar |
| `a11y.spec.mjs` | automatic WCAG 2.2 AA checks and keyboard focus |
| `uat.spec.mjs` | customer journeys (gift, commission, purchase, bulk, abroad) |
| `failures.spec.mjs` | declined cards, lost internet, double taps, missing details |
| `security.spec.mjs` | headers, private pages refused, no code injection |
| `speed.spec.mjs` | loading on a simulated mid-range phone (runs last, alone) |

Needs Google Chrome. Build and start with a dummy Clerk key (Git Bash):

    export NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_Y2xlcmsuZXhhbXBsZS5jb20k
    npm run build
    CLERK_SECRET_KEY=sk_test_dummy npx next start -p 3123

Then, in another window: `npm run test:e2e`

Not covered: signing in, a real Razorpay payment, order emails, the admin
dashboard, and Safari (test on a real iPhone).
