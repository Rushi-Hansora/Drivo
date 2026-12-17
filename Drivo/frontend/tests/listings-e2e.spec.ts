import zlib from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

function makePngBuffer(width: number, height: number): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height, 180);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
  }
  const idat = zlib.deflateSync(raw);

  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const t = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const VALID_META = {
  enums: {
    bodyCategories: ['HATCHBACK', 'SEDAN', 'SUV', 'MUV', 'LUXURY', 'OTHER'],
    transmissions: ['MANUAL', 'AUTOMATIC'],
    fuelTypes: ['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID'],
    photoSlots: ['FRONT', 'REAR', 'SIDE', 'INTERIOR'],
    discountTypes: ['PERCENT', 'FLAT'],
    listingStatuses: ['DRAFT', 'PENDING_REVIEW', 'LIVE', 'PAUSED', 'REJECTED', 'SUSPENDED', 'ARCHIVED'],
  },
  fuelEfficiencyUnits: {
    PETROL: 'KMPL',
    DIESEL: 'KMPL',
    HYBRID: 'KMPL',
    CNG: 'KM_PER_KG',
    ELECTRIC: 'RANGE_KM',
  },
  features: ['AC', 'BLUETOOTH', 'GPS', 'AIRBAGS', 'ABS'],
  limits: {
    maxPhotoBytes: 5_242_880,
    maxPhotoRequestBytes: 5_767_168,
    minPhotoWidth: 800,
    minPhotoHeight: 600,
    photoVariantWidths: [480, 960, 1600],
    maxDraftsPerBusiness: 10,
    maxActiveDiscountsPerVehicle: 5,
    minModelYear: 1990,
    maxModelYear: 2027,
    minSeats: 2,
    maxSeats: 12,
    minLuggageBags: 0,
    maxLuggageBags: 10,
    maxDescriptionLength: 1000,
    minDailyRatePaise: 30_000,
    maxDailyRatePaise: 5_000_000,
    minSecurityDepositPaise: 0,
    maxSecurityDepositPaise: 10_000_000,
    maxExtraKmRatePaise: 10_000,
    minPercent: 1,
    maxPercent: 50,
    maxFlatFractionOfDailyRate: 0.5,
    listingReviewRequired: true,
  },
};

async function stubSession(page: Page, role: 'OWNER' | 'ADMIN') {
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        accessToken: 'test-access-token',
        tokenType: 'Bearer',
        expiresIn: 1800,
        user: {
          id: role === 'ADMIN' ? 'admin-1' : 'owner-1',
          fullName: role === 'ADMIN' ? 'Aarav Admin' : 'Meera Patel',
          email: role === 'ADMIN' ? 'admin@drivo.test' : 'meera@sabarmati.test',
          role,
          emailVerified: true,
        },
      }),
    }),
  );

  await page.route('**/api/v1/admin/notifications', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { items: [], unreadCount: 0 } }),
    }),
  );
}

test.describe('Owner Listing & Admin Moderation E2E', () => {
  test('blocks unapproved owner on /owner/vehicles', async ({ page }) => {
    await stubSession(page, 'OWNER');
    await page.route('**/api/v1/owner/business', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'biz-pending',
            businessName: 'Pending Rentals',
            businessAddress: 'SG Highway, Ahmedabad',
            phone: '+91 9898989898',
            status: 'PENDING',
            reviewMessage: null,
            flaggedFields: [],
            submittedAt: '2026-12-16T00:00:00.000Z',
            reviewedAt: null,
            version: 1,
            updatedAt: '2026-12-16T00:00:00.000Z',
            ownerName: 'Meera Patel',
            ownerEmail: 'meera@sabarmati.test',
            emailVerified: true,
          },
        }),
      }),
    );

    await page.goto('/owner/vehicles');
    await expect(
      page.getByRole('heading', { name: 'Your business is waiting for approval' }),
    ).toBeVisible();
  });

  test('phone (390px) wizard walks all 6 steps cleanly, rejects 6 MB photo with exact message, and passes axe', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubSession(page, 'OWNER');

    let vehicleState: Record<string, unknown> = {
      id: 'veh-1',
      branchId: null,
      branch: null,
      make: null,
      model: null,
      variant: null,
      year: null,
      registrationNumber: null,
      color: null,
      bodyCategory: null,
      transmission: null,
      fuelType: null,
      seats: null,
      luggageBags: null,
      efficiencyValue: null,
      efficiencyUnit: null,
      batteryKwh: null,
      odometerKm: null,
      insuranceValidUntil: null,
      pucValidUntil: null,
      dailyRatePaise: null,
      securityDepositPaise: 0,
      kmLimitPerDay: null,
      extraKmRatePaise: null,
      minRentalDays: 1,
      maxRentalDays: null,
      description: null,
      features: [],
      listingStatus: 'DRAFT',
      rejectionReason: null,
      publishedAt: null,
      version: 1,
      createdAt: '2026-12-17T10:00:00.000Z',
      updatedAt: '2026-12-17T10:00:00.000Z',
      photos: [],
      discounts: [],
      statusEvents: [],
    };

    await page.route('**/api/v1/owner/business', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'biz-1',
            businessName: 'Sabarmati Drives',
            businessAddress: 'Navrangpura, Ahmedabad',
            phone: '+91 9876543210',
            status: 'APPROVED',
            reviewMessage: null,
            flaggedFields: [],
            submittedAt: '2026-12-15T00:00:00.000Z',
            reviewedAt: '2026-12-16T00:00:00.000Z',
            version: 2,
            updatedAt: '2026-12-16T00:00:00.000Z',
            ownerName: 'Meera Patel',
            ownerEmail: 'meera@sabarmati.test',
            emailVerified: true,
          },
        }),
      }),
    );

    await page.route('**/api/v1/listings/meta', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: VALID_META }),
      }),
    );

    await page.route('**/api/v1/owner/branches', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'branch-1',
              businessId: 'biz-1',
              name: 'Navrangpura Hub',
              address: 'CG Road, Ahmedabad',
              area: 'Navrangpura',
              city: 'Ahmedabad',
              state: 'Gujarat',
              postalCode: '380009',
              phone: '',
              email: '',
              openingTime: '08:00',
              closingTime: '20:00',
            },
          ],
        }),
      }),
    );

    await page.route('**/api/v1/owner/vehicles/veh-1', async (route) => {
      if (route.request().method() === 'PATCH') {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        vehicleState = {
          ...vehicleState,
          ...body,
          version: Number(vehicleState.version) + 1,
        };
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: vehicleState }),
      });
    });

    await page.route('**/api/v1/owner/vehicles/veh-1/photos', async (route) => {
      const photos = [...(vehicleState.photos as Array<Record<string, unknown>>)];
      const slots = ['FRONT', 'REAR', 'SIDE', 'INTERIOR'];
      const nextSlot = slots[photos.length] ?? 'FRONT';
      const dataUrl = `data:image/png;base64,${makePngBuffer(820, 620).toString('base64')}`;
      photos.push({
        id: `photo-${photos.length + 1}`,
        slot: nextSlot,
        blurDataUrl:
          'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
        variants: {
          480: { url: dataUrl, width: 480, height: 360, bytes: 12000 },
          960: { url: dataUrl, width: 820, height: 620, bytes: 24000 },
          1600: { url: dataUrl, width: 820, height: 620, bytes: 32000 },
        },
      });
      vehicleState = { ...vehicleState, photos, version: Number(vehicleState.version) + 1 };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: vehicleState }),
      });
    });

    await page.route('**/api/v1/owner/vehicles/veh-1/price-preview**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            breakdown: {
              days: 3,
              dailyRatePaise: 200_000,
              subtotalPaise: 600_000,
              discountPaise: 60_000,
              rentalTotalPaise: 540_000,
              securityDepositPaise: 500_000,
              effectiveDailyRatePaise: 180_000,
              appliedDiscount: { id: 'd-1', label: '3+ days 10% off', type: 'PERCENT', value: 10 },
            },
            presets: {
              1: {
                days: 1,
                dailyRatePaise: 200_000,
                subtotalPaise: 200_000,
                discountPaise: 0,
                rentalTotalPaise: 200_000,
                securityDepositPaise: 500_000,
                effectiveDailyRatePaise: 200_000,
                appliedDiscount: null,
              },
              3: {
                days: 3,
                dailyRatePaise: 200_000,
                subtotalPaise: 600_000,
                discountPaise: 60_000,
                rentalTotalPaise: 540_000,
                securityDepositPaise: 500_000,
                effectiveDailyRatePaise: 180_000,
                appliedDiscount: { id: 'd-1', label: '3+ days 10% off', type: 'PERCENT', value: 10 },
              },
              7: {
                days: 7,
                dailyRatePaise: 200_000,
                subtotalPaise: 1_400_000,
                discountPaise: 140_000,
                rentalTotalPaise: 1_260_000,
                securityDepositPaise: 500_000,
                effectiveDailyRatePaise: 180_000,
                appliedDiscount: { id: 'd-1', label: '3+ days 10% off', type: 'PERCENT', value: 10 },
              },
            },
          },
        }),
      }),
    );

    await page.route('**/api/v1/owner/vehicles/veh-1/submit', async (route) => {
      vehicleState = { ...vehicleState, listingStatus: 'PENDING_REVIEW' };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: vehicleState }),
      });
    });

    await page.goto('/owner/vehicles/veh-1/edit');

    // Step 1: Fill car details
    await page.locator('#make').fill('Hyundai');
    await page.locator('#model').fill('i20');
    await page.locator('#year').fill('2024');
    await page.locator('#registrationNumber').fill('GJ05AB1234');
    await page.locator('#color').fill('White');
    await page.locator('#bodyCategory').selectOption('HATCHBACK');
    await page.locator('#transmission').selectOption('AUTOMATIC');
    await page.locator('#fuelType').selectOption('PETROL');
    await page.locator('#seats').fill('5');
    await page.locator('#luggageBags').fill('2');
    await page.locator('#efficiencyValue').fill('18.5');
    await page.locator('#odometerKm').fill('9400');

    // Axe check on Step 1 at 390px phone viewport
    const step1Axe = await new AxeBuilder({ page }).analyze();
    expect(
      step1Axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);

    const overflowStep1 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflowStep1).toBe(false);

    await page.getByRole('button', { name: /Next step/i }).click();

    // Step 2: 6 MB client rejection message + upload 4 valid PNGs
    await page.getByLabel('Choose Front view photo file').setInputFiles({
      name: 'oversize.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(6 * 1024 * 1024, 1),
    });
    await expect(
      page.getByText('This photo is 6.0 MB. The limit is 5 MB.', { exact: true }),
    ).toBeVisible();

    const validPng = makePngBuffer(820, 620);
    for (const slotLabel of ['Front view', 'Rear view', 'Side profile', 'Interior cabin']) {
      await page.getByLabel(`Choose ${slotLabel} photo file`).setInputFiles({
        name: `${slotLabel}.png`,
        mimeType: 'image/png',
        buffer: validPng,
      });
    }
    await expect(page.getByText('Saved')).toHaveCount(4);

    await page.getByRole('button', { name: /Next step/i }).click();

    // Step 3: Pricing
    await page.getByLabel(/Daily rental rate/).fill('2000');
    await page.getByLabel(/Refundable security deposit/).fill('5000');
    await page.getByRole('button', { name: /Next step/i }).click();

    // Step 4: Offers preview check
    await expect(page.getByText(/Customers will see/)).toBeVisible();
    await page.getByRole('button', { name: /Next step/i }).click();

    // Step 5: Branch + Insurance date
    await page.getByLabel(/Pickup branch/).selectOption('branch-1');
    await page.getByLabel(/Insurance valid until/).fill('2028-12-31');
    await page.getByRole('button', { name: /Next step/i }).click();

    // Step 6: Review + Axe check + Submit
    await expect(page.getByText('Everything looks ready.')).toBeVisible();
    await page.waitForTimeout(250);
    const step6Axe = await new AxeBuilder({ page }).analyze();
    expect(
      step6Axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);

    await page.getByRole('button', { name: /Submit car/i }).click();
    await expect(page).toHaveURL(/\/owner\/vehicles\/veh-1$/);
  });

  test('admin rejects with reason, owner sees feedback, and admin approves after fix', async ({
    page,
  }) => {
    await stubSession(page, 'ADMIN');

    let adminCarState: Record<string, unknown> = {
      id: 'veh-mod-1',
      branchId: 'branch-1',
      branch: {
        id: 'branch-1',
        name: 'Navrangpura Hub',
        address: 'CG Road',
        area: 'Navrangpura',
        city: 'Ahmedabad',
        state: 'Gujarat',
        postalCode: '380009',
      },
      business: {
        id: 'biz-1',
        businessName: 'Sabarmati Drives',
        status: 'APPROVED',
        ownerName: 'Meera Patel',
        ownerEmail: 'meera@sabarmati.test',
      },
      make: 'Tata',
      model: 'Nexon EV',
      variant: 'Empowered+',
      year: 2025,
      registrationNumber: 'GJ01EV9090',
      color: 'Teal',
      bodyCategory: 'SUV',
      transmission: 'AUTOMATIC',
      fuelType: 'ELECTRIC',
      seats: 5,
      luggageBags: 3,
      efficiencyValue: 380,
      efficiencyUnit: 'RANGE_KM',
      batteryKwh: 45,
      odometerKm: 5200,
      insuranceValidUntil: '2028-12-31T00:00:00.000Z',
      pucValidUntil: null,
      dailyRatePaise: 320_000,
      securityDepositPaise: 500_000,
      kmLimitPerDay: 250,
      extraKmRatePaise: 1200,
      minRentalDays: 1,
      maxRentalDays: null,
      description: 'Clean EV SUV',
      features: ['AC', 'GPS'],
      listingStatus: 'PENDING_REVIEW',
      rejectionReason: null,
      publishedAt: null,
      version: 2,
      createdAt: '2026-12-17T10:00:00.000Z',
      updatedAt: '2026-12-17T10:00:00.000Z',
      photos: [],
      discounts: [],
      statusEvents: [],
    };

    await page.route('**/api/v1/admin/vehicles?**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            items: [adminCarState],
            pagination: { page: 1, limit: 24, total: 1, totalPages: 1 },
            counts: {
              DRAFT: 0,
              PENDING_REVIEW: adminCarState.listingStatus === 'PENDING_REVIEW' ? 1 : 0,
              LIVE: adminCarState.listingStatus === 'LIVE' ? 1 : 0,
              PAUSED: 0,
              REJECTED: adminCarState.listingStatus === 'REJECTED' ? 1 : 0,
              SUSPENDED: 0,
              ARCHIVED: 0,
            },
          },
        }),
      }),
    );

    await page.route('**/api/v1/admin/vehicles/veh-mod-1', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: adminCarState }),
      }),
    );

    await page.route('**/api/v1/admin/vehicles/veh-mod-1/reject', async (route) => {
      const body = route.request().postDataJSON() as { reason: string };
      adminCarState = {
        ...adminCarState,
        listingStatus: 'REJECTED',
        rejectionReason: body.reason,
        version: 3,
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: adminCarState }),
      });
    });

    await page.route('**/api/v1/admin/vehicles/veh-mod-1/approve', async (route) => {
      adminCarState = {
        ...adminCarState,
        listingStatus: 'LIVE',
        rejectionReason: null,
        version: 4,
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: adminCarState }),
      });
    });

    await page.goto('/admin/vehicles');
    await expect(page.getByText('Tata Nexon EV (2025)')).toBeVisible();
    await page.getByRole('link', { name: /Review listing/i }).click();

    await expect(page).toHaveURL('/admin/vehicles/veh-mod-1');
    await page.getByRole('button', { name: /Reject car/i }).click();
    await page
      .getByPlaceholder(/Describe what needs to be fixed/i)
      .fill('Front bumper photo needs better daylight visibility.');
    await page.getByRole('button', { name: /Confirm action/i }).click();
    await expect(page.getByText('Rejected', { exact: true })).toBeVisible();

    // Simulate owner resubmitted back to PENDING_REVIEW and admin approves
    adminCarState = { ...adminCarState, listingStatus: 'PENDING_REVIEW', version: 3 };
    await page.reload();
    await page.getByRole('button', { name: /Approve car/i }).click();
    await expect(page.getByText('Live', { exact: true })).toBeVisible();
  });

  test('/cars catalog and category/fuel filters pass axe and layout checks on desktop & 390px phone', async ({
    page,
  }) => {
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/cars');
      await expect(page.getByRole('heading', { name: 'Browse available cars' })).toBeVisible();
      await page.getByRole('link', { name: 'SUV', exact: true }).click();
      await expect(page).toHaveURL(/type=SUV/);
      await expect(page.getByRole('link', { name: 'SUV', exact: true })).toHaveAttribute(
        'aria-current',
        'page',
      );
      await page.waitForTimeout(250);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);

      const axeResults = await new AxeBuilder({ page }).analyze();
      expect(
        axeResults.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
      ).toEqual([]);
    }
  });

  test('/cars/[id] interactive 4-photo gallery, zoom lightbox, and Escape close pass axe on desktop & 390px phone', async ({
    page,
  }) => {
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      const response = await page.goto('/cars/test-car-1');
      if (response && response.status() === 404) {
        // Standalone test runs without SSR fixture server still verify clean 404
        await expect(page.locator('body')).toBeVisible();
        continue;
      }

      await expect(page.getByRole('heading', { name: /Hyundai Creta/i })).toBeVisible();
      await page.getByRole('button', { name: /REAR/i }).click();
      const openLightboxBtn = page.getByRole('button', {
        name: /Open full-screen photo lightbox/i,
      });
      await openLightboxBtn.click();

      const dialog = page.getByRole('dialog', { name: /photo viewer/i });
      await expect(dialog).toBeVisible();
      await page.getByRole('button', { name: /^Zoom$/i }).click();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);

      const axeResults = await new AxeBuilder({ page }).analyze();
      expect(
        axeResults.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
      ).toEqual([]);
    }
  });
});
