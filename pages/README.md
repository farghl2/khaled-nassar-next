# Why this folder is empty

Next.js would treat `src/pages` as the old Pages Router. Our `src/pages` is the **FSD pages layer** (screens), not routes.
Keeping an empty root `pages/` folder tells Next.js to ignore `src/pages`. Routes live in `app/`. See ADR 011.
