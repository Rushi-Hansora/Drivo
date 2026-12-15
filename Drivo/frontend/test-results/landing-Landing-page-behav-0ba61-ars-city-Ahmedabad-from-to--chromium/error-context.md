# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: landing.spec.ts >> Landing page behaviors (1440px) >> submitting search form with city Ahmedabad navigates to /cars?city=Ahmedabad&from=...&to=...
- Location: tests\landing.spec.ts:190:3

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/cars\?city=Ahmedabad&from=.+&to=.+/
Received string:  "http://127.0.0.1:3001/"
Timeout: 5000ms

Call log:
  - Expect "toHaveURL" with timeout 5000ms
    14 × locator resolved to <html lang="en" data-intro="done" class="__variable_7c7bf3 __variable_532bb9 __variable_f879ba">…</html>
       - unexpected value "http://127.0.0.1:3001/"

```

```yaml
- link "Skip to content":
  - /url: "#main-content"
- banner:
  - link "Drivo home":
    - /url: /
    - img "Drivo"
  - navigation "Primary navigation":
    - link "Sign in":
      - /url: /login
      - button "Sign in"
    - link "Create account":
      - /url: /signup
      - button "Create account"
- main:
  - region "Your Journey, Your Ride.":
    - img "Drivo"
    - heading "Your Journey, Your Ride." [level=1]
    - paragraph: Rent self-drive cars from verified local owners. Pick a city and your dates, see the full price, then book.
    - form "Search rental cars":
      - text: City
      - textbox "City":
        - /placeholder: e.g. Ahmedabad, Mumbai, Bengaluru
        - text: Ahmedabad
      - text: Pick-up
      - textbox "Pick-up": 2026-12-16T10:00
      - text: Return
      - textbox "Return": 2026-12-18T10:00
      - button "Search cars"
    - list:
      - listitem: Owners checked by an admin
      - listitem: No double bookings
      - listitem: Full price before you pay
  - region "Drivo, by the numbers":
    - heading "Drivo, by the numbers" [level=2]
    - text: Live Updated 10:21 PM 6 Cars on Drivo
    - paragraph: Cars on Drivo
    - paragraph: Ready to book right now.
    - text: 1 Verified owners
    - paragraph: Verified owners
    - paragraph: Each one approved by an admin.
    - text: 1 Cities
    - paragraph: Cities
    - paragraph: Where you can pick up a car.
    - text: 0 Trips completed
    - paragraph: Trips completed
    - paragraph: Finished and returned.
  - region "Popular cars from verified owners":
    - heading "Popular cars from verified owners" [level=2]
    - paragraph: Pick a body style to explore transparent daily rates and verified owner vehicles.
    - button "Previous cars" [disabled]
    - button "Next cars"
    - group "Filter cars by category":
      - button "All" [pressed]
      - button "Hatchback"
      - button "Sedan"
      - button "SUV"
      - button "EV"
    - region "Popular cars list":
      - article:
        - text: Hatchback Sample
        - heading "Swift ZXi+" [level=3]
        - paragraph: Ahmedabad
        - list:
          - listitem: 5 seats
          - listitem: Manual
          - listitem: Petrol
        - text: ₹1,850 / day
        - link "View":
          - /url: /cars?city=Ahmedabad
      - article:
        - text: Sedan Sample
        - heading "City e:HEV Hybrid" [level=3]
        - paragraph: Bengaluru
        - list:
          - listitem: 5 seats
          - listitem: Automatic
          - listitem: Hybrid
        - text: ₹2,950 / day
        - link "View":
          - /url: /cars?city=Bengaluru
      - article:
        - text: SUV Sample
        - heading "XUV700 AX7" [level=3]
        - paragraph: Mumbai
        - list:
          - listitem: 7 seats
          - listitem: Automatic
          - listitem: Diesel
        - text: ₹4,200 / day
        - link "View":
          - /url: /cars?city=Mumbai
      - article:
        - text: EV Sample
        - heading "Nexon EV Max" [level=3]
        - paragraph: Pune
        - list:
          - listitem: 5 seats
          - listitem: Automatic
          - listitem: Electric
        - text: ₹2,650 / day
        - link "View":
          - /url: /cars?city=Pune
    - link "Browse all cars":
      - /url: /cars
  - region "What you can count on":
    - heading "What you can count on" [level=2]
    - paragraph: Built so customers know the exact rules, checks, and costs before paying.
    - heading "Owners are checked first" [level=3]
    - paragraph: A Drivo admin reviews every owner's business documents before their cars appear in search.
    - heading "Dates that hold" [level=3]
    - paragraph: Every booking is checked on the server, so two people can't get the same car for the same days.
    - heading "The full price up front" [level=3]
    - paragraph: Rent, add-ons, taxes and the refundable deposit are shown before you confirm.
  - region "From search to keys in five steps":
    - heading "From search to keys in five steps" [level=2]
    - list:
      - listitem:
        - text: "1"
        - heading "Search" [level=3]
        - paragraph: Pick your city and dates
      - listitem:
        - text: "2"
        - heading "Compare" [level=3]
        - paragraph: Price, owner and car details
      - listitem:
        - text: "3"
        - heading "Book" [level=3]
        - paragraph: Confirm and pay, the dates are held for you
      - listitem:
        - text: "4"
        - heading "Pick up" [level=3]
        - paragraph: Show your licence, check the car, get the keys
      - listitem:
        - text: "5"
        - heading "Drive and return" [level=3]
        - paragraph: Return on time, get your deposit back
  - region "Got a car that sits idle? List it on Drivo.":
    - heading "Got a car that sits idle? List it on Drivo." [level=2]
    - paragraph: Register as an owner, send your business documents, and publish your cars once an admin approves them.
    - link "Become an owner":
      - /url: /register/owner
    - link "How approval works":
      - /url: "#how-it-works"
    - list:
      - listitem: Register as an owner
      - listitem: Add your business documents In review
      - listitem: A Drivo admin reviews them
      - listitem: Your cars go live Live
- contentinfo:
  - link "Drivo Drivo":
    - /url: /
    - img "Drivo"
    - text: Drivo
  - paragraph: Your Journey, Your Ride.
  - paragraph: Self-drive car rentals from admin-verified local owners, with transparent itemized pricing and concurrency-safe booking locks.
  - heading "Platform" [level=2]
  - list:
    - listitem:
      - link "Search cars":
        - /url: /cars
    - listitem:
      - link "Become an owner":
        - /url: /register/owner
    - listitem:
      - link "How it works":
        - /url: "#how-it-works"
    - listitem:
      - link "Sign in":
        - /url: /login
  - heading "Trust & Legal" [level=2]
  - list:
    - listitem:
      - link "What you can count on":
        - /url: "#why-drivo"
    - listitem:
      - link "Terms of service":
        - /url: /terms
    - listitem:
      - link "Privacy policy":
        - /url: /privacy
  - text: © 2026 Drivo. Self-drive car rentals from admin-verified owners.
- alert
```

# Test source

```ts
  98  |           },
  99  |         }),
  100 |       }),
  101 |     );
  102 | 
  103 |     await page.emulateMedia({ reducedMotion: 'reduce' });
  104 |     await page.goto('/');
  105 |     await expect(page.locator('html')).toHaveAttribute('data-intro', 'done');
  106 |     const band = page.getByTestId('live-stats-band');
  107 |     await band.scrollIntoViewIfNeeded();
  108 |     await expect(band.locator('[aria-label="42 Cars on Drivo"]')).toBeVisible();
  109 |     await expect(band.locator('[aria-label="318 Trips completed"]')).toBeVisible();
  110 |   });
  111 | 
  112 |   test('odometer animates between 0 and target at 500ms and reaches exact target by 3s', async ({
  113 |     page,
  114 |   }) => {
  115 |     await page.route('**/api/v1/public/stats', (route) =>
  116 |       route.fulfill({
  117 |         status: 200,
  118 |         contentType: 'application/json',
  119 |         body: JSON.stringify({
  120 |           data: {
  121 |             vehicles: 128,
  122 |             owners: 46,
  123 |             cities: 9,
  124 |             completedTrips: 1284,
  125 |             generatedAt: '2026-12-15T06:00:00.000Z',
  126 |           },
  127 |         }),
  128 |       }),
  129 |     );
  130 | 
  131 |     await page.goto('/');
  132 |     await page.keyboard.press('Escape');
  133 |     const band = page.getByTestId('live-stats-band');
  134 |     await band.scrollIntoViewIfNeeded();
  135 |     await expect(band.locator('[aria-label="128 Cars on Drivo"]')).toBeVisible();
  136 | 
  137 |     const firstUnitStrip = band
  138 |       .locator('.drivo-tabular')
  139 |       .first()
  140 |       .locator('> span')
  141 |       .last()
  142 |       .locator('> span')
  143 |       .first();
  144 |     await page.waitForTimeout(500);
  145 |     const midTransform = await firstUnitStrip.evaluate((el) => el.style.transform);
  146 |     expect(midTransform).not.toBe('translateY(-8em)');
  147 | 
  148 |     await page.waitForTimeout(2600);
  149 |     const finalTransform = await firstUnitStrip.evaluate((el) => el.style.transform);
  150 |     expect(finalTransform).toBe('translateY(-8em)');
  151 |   });
  152 | 
  153 |   test('hides numbers band cleanly with zero uncaught errors when stats API fails', async ({
  154 |     page,
  155 |   }) => {
  156 |     const pageErrors: string[] = [];
  157 |     const appConsoleErrors: string[] = [];
  158 |     page.on('pageerror', (err) => pageErrors.push(err.message));
  159 |     page.on('console', (msg) => {
  160 |       if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) {
  161 |         appConsoleErrors.push(msg.text());
  162 |       }
  163 |     });
  164 | 
  165 |     await page.route('**/api/v1/public/stats', (route) =>
  166 |       route.fulfill({
  167 |         status: 500,
  168 |         contentType: 'application/json',
  169 |         body: JSON.stringify({ success: false }),
  170 |       }),
  171 |     );
  172 | 
  173 |     await page.goto('/');
  174 |     await expect(page.getByTestId('live-stats-band')).toHaveCount(0);
  175 |     expect(pageErrors).toEqual([]);
  176 |     expect(appConsoleErrors).toEqual([]);
  177 |   });
  178 | 
  179 |   test('below-the-fold sections remain unrevealed initially and gain .is-in on scroll', async ({
  180 |     page,
  181 |   }) => {
  182 |     await page.goto('/');
  183 |     const whySection = page.locator('#why-drivo');
  184 |     await expect(whySection).not.toHaveClass(/is-in/);
  185 | 
  186 |     await whySection.scrollIntoViewIfNeeded();
  187 |     await expect(whySection).toHaveClass(/is-in/);
  188 |   });
  189 | 
  190 |   test('submitting search form with city Ahmedabad navigates to /cars?city=Ahmedabad&from=...&to=...', async ({
  191 |     page,
  192 |   }) => {
  193 |     await page.goto('/');
  194 |     await page.keyboard.press('Escape');
  195 |     await page.getByLabel('City').fill('Ahmedabad');
  196 |     await page.getByRole('button', { name: 'Search cars' }).click();
  197 | 
> 198 |     await expect(page).toHaveURL(/\/cars\?city=Ahmedabad&from=.+&to=.+/);
      |                        ^ Error: expect(page).toHaveURL(expected) failed
  199 |     await expect(page.getByRole('heading', { name: 'Cars in Ahmedabad' })).toBeVisible();
  200 |   });
  201 | });
  202 | 
```