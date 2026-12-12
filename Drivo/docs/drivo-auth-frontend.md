# Drivo: Authentication Frontend

You are building the authentication frontend for **Drivo**, a Car Rental Management System.
**Tagline:** Your Journey, Your Ride.

## 0. Rules (read first)

1. First inspect the existing frontend, project rules, backend auth API and auth specification.
2. Do **not** change backend code. Do not overwrite working code.
3. Do **not** invent endpoints or request/response formats. If a contract is missing, put a clearly named mock behind `auth-api.ts` and list it in your report.
4. Before writing code, show me your plan and the list of missing contracts. Wait for my approval.
5. Build in the phases in section 12. Stop after each phase so I can check it.

## 1. Stack

Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, React Hook Form, Zod.
Use CSS/Tailwind transitions for animation.

## 2. Design system

| Token | Value | Use |
|---|---|---|
| Navy | `#101D35` | Headings, text, image panel background |
| Teal | `#00C2B8` | Button background, active toggle, focus ring on navy |
| Dark teal | `#007A74` | Links and focus borders on light backgrounds |
| Background | `#F8FAFC` | Page background |
| Secondary text | `#64748B` | Hints |
| Error | `#DC2626` | Errors (always with icon and text) |
| Success | `#15803D` | Success states |

- Text on a teal button must be **navy**, not white (white on teal is hard to read).
- Fonts with `next/font`: Plus Jakarta Sans for headings, Inter for body.
- Clean, minimal automotive SaaS look. Not a generic template.

## 3. Main layout: sliding Customer / Owner screen

Used by **both** `/login` and `/signup`. A segmented toggle `Customer | Owner` sits at the top of the form.

```
CUSTOMER selected                    OWNER selected
+-------------+-------------+        +-------------+-------------+
|   FORM      |  CUSTOMER   |        |   OWNER     |   FORM      |
|             |  IMAGE      |  <-->  |   IMAGE     |             |
+-------------+-------------+        +-------------+-------------+
```

- Customer (default): form on the **left**, customer image on the **right**.
- Owner: form slides to the **right**, image panel slides to the **left** and changes to the owner image.
- Each panel is 50% wide. Animate with `transform: translateX()` only, about 600ms, `ease-in-out`. Cross-fade the two images during the slide. No layout jump, no flicker.
- Preload both images.
- Do not remount the form on toggle. Keep what the user already typed.
- Keep the choice in the URL (`?as=customer` / `?as=owner`) so refresh, back button and the Login/Signup links keep the same side. Wrap `useSearchParams` in `Suspense`.
- Put the split layout in `app/(auth)/layout.tsx` or a shared component so it stays in place between Login and Signup.
- `prefers-reduced-motion`: switch instantly without sliding.
- The toggle must work with keyboard and announce the selected option to screen readers.
- Below 1024px: no sliding. Show a short image banner on top and the form below; the toggle swaps image and fields.

**Panel text**

| Side | Heading | Sub-text |
|---|---|---|
| Customer | Your Journey, Your Ride. | Find and rent the right car for every trip. |
| Owner | Grow your rental business. | Manage your vehicles and bookings in one place. |

### Images

Save as `public/auth/customer.webp` and `public/auth/owner.webp`, show with `next/image` (`object-cover`), keep faces clear of the text. If you can generate images, use these prompts; otherwise add neat placeholders and tell me.

- **Customer:** "A happy family of customers sitting inside a modern car on a scenic road trip, seen from the front-side, faces visible through the windows, warm daylight, navy and teal colour accents, clean modern illustration, no logos, no text, portrait 4:5."
- **Owner:** "A confident car rental business owner holding a tablet, standing beside a neat row of rental cars outside a modern rental office, navy and teal colour accents, clean modern illustration matching the customer image, no logos, no text, portrait 4:5."

### Important: the toggle is not security

On **login**, the toggle only changes the look. Do not send it as the user's role. After login, redirect using the role returned by the backend, even if the other tab was selected. There is **no Admin tab**; Admin signs in with the same form.

## 4. Routes

| Route | Purpose |
|---|---|
| `/login` | Login |
| `/signup` | Customer and Owner signup (toggle replaces a separate choose-account screen) |
| `/forgot-password` | Request reset link |
| `/reset-password` | Set new password |
| `/verify-email` | Verify, resend, success, expired link |
| `/owner/pending` | Business waiting for Admin approval |
| `/owner/rejected` | Business not approved (show reason if the API gives one) |
| `/session-expired` | Session ended, sign in again |
| `/unauthorized` | No permission |
| `/terms`, `/privacy` | Placeholder pages |
| `/customer`, `/owner`, `/admin` | Placeholder home pages (use existing ones if present) |

Forgot, reset and verify pages use the same split design without the toggle.

## 5. Floating-label input (Google style)

- Label starts inside the input. It moves to the top on focus or when there is a value. It returns inside only when empty and not focused.
- It must also move up for **browser autofill** (use `peer` with `placeholder=" "` and handle `:-webkit-autofill`).
- Error message below the field, linked with `aria-describedby`; set `aria-invalid`.
- Correct `type` and `autocomplete`: `email`, `current-password`, `new-password`, `name`, `tel`, `organization`, `street-address`.
- Allow paste and password managers.

## 6. Login page

Logo, tagline, short welcome, toggle, email, password with eye icon, Caps Lock warning, "Remember me" (only if the backend supports it), Forgot password link, Sign in button, link to Signup.

- Email required and valid. Password required (do not apply signup password rules here).
- While submitting: Drivo loader in the button, button disabled, no duplicate requests.
- Handle: invalid credentials, email not verified (show Resend button), account suspended, too many attempts (429, show wait time if given), session expired, network error, server error, success.
- Invalid credentials message must not reveal whether the email exists.

## 7. Signup page

**Customer:** full name, email, phone (only if the backend accepts it), password, confirm password, accept Terms and Privacy.

**Owner:** two steps with a progress indicator, so the form is not too long.
- Step 1: owner full name, business email, phone, password, confirm password.
- Step 2: business name, business address, accept Terms and Privacy.
- Back keeps all values. Check in the backend contract whether business email is also the login email.

**Password:** live checklist and strength bar. Use the backend policy. If none is written: 12+ characters, uppercase, lowercase, number, special character. Show/hide on both password fields.

**Behaviour:** validate on blur and on submit. Keep the submit button enabled; on submit, show errors and focus the first wrong field. Disable it only while submitting.

**After signup:** go to "Check your email". An owner's business stays **pending** until Admin approves it, and their vehicles must not be public before that. No public Admin signup.

## 8. Forgot, reset, verify

- **Forgot:** email field, Send reset link. Always show the same message: "If an account exists for this email, we have sent a reset link." Add Back to login.
- **Reset:** new password, confirm, eye icon, password checklist. Handle missing, expired, invalid and already used links with a "Request new link" button. On success, go to Login.
- **Verify email:** verifying, success, expired and invalid states. Resend with cooldown timer (follow backend; default 60s). Back to login.

## 9. Session and security

- Access token in **memory only**. Refresh token stays in the backend's **HttpOnly cookie**. Never use `localStorage` or `sessionStorage` for tokens.
- On app load, restore the session with the refresh endpoint and show the loader until it finishes (no flash of the login page).
- Allow only **one refresh request at a time**; other requests wait for it. React Strict Mode must not fire it twice.
- Send cookies (`credentials: 'include'`) if the API is on another origin, and follow the backend CSRF rules.
- Logged-in users who open `/login` or `/signup` go to their role home page.
- After login, return to the requested page only if it is a safe internal path (starts with a single `/`) and allowed for that role.
- Logout revokes the session on the backend, clears frontend state and also logs out other open tabs.
- Frontend route guards are only for user experience. The backend must enforce permissions.

## 10. Components and folders

Follow the existing structure if there is one. Otherwise:

```
src/
  app/(auth)/{login,signup,forgot-password,reset-password,verify-email}/page.tsx
  app/(auth)/layout.tsx
  components/auth/
    auth-layout.tsx        auth-slider.tsx       role-toggle.tsx
    auth-header.tsx        auth-input.tsx        password-input.tsx
    password-strength.tsx  primary-button.tsx    form-error.tsx
    auth-loader.tsx        auth-toast.tsx        auth-footer.tsx
  lib/auth/{auth-api,auth-validation,auth-session}.ts
  types/auth.ts
```

API logic stays out of UI components. No Google login button unless OAuth already exists in the backend.

## 11. Quality bar

- Works at 360, 768, 1024 and 1440px with no sideways scroll.
- Full keyboard support, visible focus, labels for screen readers.
- Long forms scroll properly on short screens.
- Clear loading, error and success states everywhere.

## 12. Build order

1. Design system and input components
2. Sliding split layout with both images
3. Login UI and validation
4. Customer and Owner signup UI
5. Forgot, reset, verify and status pages
6. Connect real APIs, session restore, role redirects, protected routes
7. Test: responsive, validation, API failures, session and slide animation

## 13. Final report

List files created and changed, what you tested, mocks still in use, and missing backend contracts.
