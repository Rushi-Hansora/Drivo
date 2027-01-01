// Added 2026-12-30 (Ticket KYC-06)
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const TINY_WEBP_DATA_URL =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#f1f5f9" stroke="#101d35" stroke-width="6"/><text x="160" y="106" text-anchor="middle" font-family="Arial" font-size="18" fill="#101d35">DRIVO DOC</text></svg>',
    );

async function stubSession(page: Page, role: 'CUSTOMER' | 'ADMIN' | 'OWNER') {
    await page.route('**/api/v1/auth/refresh', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                accessToken: 'test-access-token',
                tokenType: 'Bearer',
                expiresIn: 1800,
                user: {
                    id: `${role.toLowerCase()}-1`,
                    fullName: role === 'ADMIN' ? 'Aarav Admin' : role === 'OWNER' ? 'Meera Owner' : 'Rushi Driver',
                    email: `${role.toLowerCase()}@drivo.test`,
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

async function assertNoSeriousAxeViolations(page: Page) {
    // Allow brief Framer/CSS opacity and color transitions (<= 220ms) to settle before measuring contrast.
    await page.waitForTimeout(350);
    const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
    const blocking = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    expect(blocking, JSON.stringify(blocking.map((v) => ({ id: v.id, nodes: v.nodes.length })))).toEqual([]);
}

test.describe('Customer KYC Two-Tier Portal & Accessibility', () => {
    test('phone (390px) customer KYC wizard walks all 4 steps with zero overflow and passes axe', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await stubSession(page, 'CUSTOMER');

        await page.route('**/api/v1/customer/kyc', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        profile: {
                            id: '11111111-1111-1111-1111-111111111111',
                            fullNameOnLicense: 'Rushi Hansora',
                            dateOfBirth: '2001-05-14T00:00:00.000Z',
                            phone: '+91 9876543210',
                            addressLine: '42 SG Highway',
                            city: 'Ahmedabad',
                            state: 'Gujarat',
                            postalCode: '380009',
                            licenseNumber: 'GJ05 20200012345',
                            licenseNumberMasked: 'GJ05•••••••2345',
                            licenseIssuingState: 'Gujarat',
                            licenseVehicleClass: 'LMV',
                            licenseIssueDate: '2020-05-14T00:00:00.000Z',
                            licenseExpiry: '2040-05-13T00:00:00.000Z',
                            secondaryIdType: 'AADHAAR_MASKED',
                            secondaryIdLast4: '4921',
                            emergencyContactName: 'Rajesh Hansora',
                            emergencyContactPhone: '+91 9825011122',
                            emergencyContactRel: 'PARENT',
                            consentAcceptedAt: null,
                            kycStatus: 'CHANGES_REQUESTED',
                            reviewMessage: 'Re-upload clearer selfie.',
                            rejectionReason: null,
                            flaggedFields: ['selfie'],
                            submittedAt: '2026-12-29T10:00:00.000Z',
                            verifiedAt: null,
                            version: 2,
                            updatedAt: '2026-12-29T10:00:00.000Z',
                        },
                        phone: '+91 9876543210',
                        fullName: 'Rushi Hansora',
                        email: 'customer@drivo.test',
                        kycStatus: 'CHANGES_REQUESTED',
                        isExpired: false,
                        documents: [
                            {
                                slot: 'LICENSE_FRONT',
                                width: 800,
                                height: 520,
                                blurVariance: 2200,
                                glareRatio: 0.02,
                                blurDataUrl: TINY_WEBP_DATA_URL,
                                updatedAt: '2026-12-29T10:00:00.000Z',
                            },
                        ],
                        missingSlots: ['LICENSE_BACK', 'SECONDARY_ID', 'SELFIE'],
                    },
                }),
            }),
        );

        await page.route('**/api/v1/customer/kyc/documents/*/url', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: { slot: 'LICENSE_FRONT', url: TINY_WEBP_DATA_URL, expiresInSeconds: 120 },
                }),
            }),
        );

        await page.goto('/customer/kyc');
        await expect(page.getByText('Changes requested by reviewer')).toBeVisible();
        await assertNoSeriousAxeViolations(page);

        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow).toBe(false);

        await page.getByRole('button', { name: /Next step/i }).click();
        await expect(page.getByText('Driving License Details & Photos')).toBeVisible();

        await page.getByRole('button', { name: /Next step/i }).click();
        await expect(page.getByText('Secondary ID (Masked) & Live Selfie')).toBeVisible();
        const last4 = page.getByLabel(/Last 4 characters only/i);
        await last4.fill('123456789012');
        await expect(last4).toHaveValue('1234');

        await page.getByRole('button', { name: /Next step/i }).click();
        await expect(page.getByText('Consent & Final Review')).toBeVisible();
        await assertNoSeriousAxeViolations(page);
    });

    test('admin KYC queue & review workbench renders Prahari claims, signed docs, and passes axe', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await stubSession(page, 'ADMIN');

        const profileId = '22222222-2222-2222-2222-222222222222';
        await page.route('**/api/v1/admin/kyc?*', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        profiles: [
                            {
                                id: profileId,
                                kycStatus: 'PENDING',
                                licenseNumberMasked: 'GJ05•••••••2345',
                                licenseExpiry: '2040-05-13T00:00:00.000Z',
                                licenseVehicleClass: 'LMV',
                                prahariVerdict: 'flagged',
                                documentCount: 4,
                                submittedAt: '2026-12-30T10:00:00.000Z',
                                verifiedAt: null,
                                version: 1,
                                customer: {
                                    id: 'customer-1',
                                    fullName: 'Rushi Hansora',
                                    email: 'customer@drivo.test',
                                    emailVerified: true,
                                },
                            },
                        ],
                        counts: { NOT_SUBMITTED: 0, PENDING: 1, CHANGES_REQUESTED: 0, APPROVED: 0, REJECTED: 0 },
                        pagination: { page: 1, limit: 15, total: 1, totalPages: 1 },
                    },
                }),
            }),
        );

        await page.route(`**/api/v1/admin/kyc/${profileId}`, (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        profile: {
                            id: profileId,
                            kycStatus: 'PENDING',
                            fullNameOnLicense: 'Rushi Hansora',
                            dateOfBirth: '2001-05-14T00:00:00.000Z',
                            addressLine: '42 SG Highway',
                            city: 'Ahmedabad',
                            state: 'Gujarat',
                            postalCode: '380009',
                            licenseNumber: 'GJ05 20200012345',
                            licenseNumberMasked: 'GJ05•••••••2345',
                            licenseIssuingState: 'Gujarat',
                            licenseVehicleClass: 'LMV',
                            licenseIssueDate: '2020-05-14T00:00:00.000Z',
                            licenseExpiry: '2040-05-13T00:00:00.000Z',
                            secondaryIdType: 'AADHAAR_MASKED',
                            secondaryIdLast4: '4921',
                            emergencyContactName: 'Rajesh Hansora',
                            emergencyContactPhone: '+91 9825011122',
                            emergencyContactRel: 'PARENT',
                            consentAcceptedAt: '2026-12-30T10:00:00.000Z',
                            reviewMessage: null,
                            rejectionReason: null,
                            flaggedFields: [],
                            prahariReport: {
                                generatedAt: '2026-12-30T10:00:00.000Z',
                                verdict: 'flagged',
                                ocrAvailable: true,
                                ocrConfidence: 87.5,
                                durationMs: 320,
                                claims: [
                                    {
                                        id: 'kyc-claim-dl',
                                        field: 'licenseNumber',
                                        label: 'Driving License Number',
                                        status: 'verified',
                                        expectedMasked: 'GJ05•••••••2345',
                                        detectedValue: 'GJ05•••••••2345',
                                    },
                                    {
                                        id: 'kyc-claim-expiry',
                                        field: 'licenseExpiry',
                                        label: 'License Validity / Expiry',
                                        status: 'mismatch',
                                        expectedMasked: '2040-05-13',
                                        detectedValue: '2026-02-01',
                                    },
                                ],
                            },
                            submittedAt: '2026-12-30T10:00:00.000Z',
                            verifiedAt: null,
                            verifiedBy: null,
                            version: 1,
                            customer: {
                                id: 'customer-1',
                                fullName: 'Rushi Hansora',
                                email: 'customer@drivo.test',
                                phone: '+91 9876543210',
                                emailVerified: true,
                                status: 'ACTIVE',
                                createdAt: '2026-12-10T10:00:00.000Z',
                            },
                            documents: [],
                            reviewEvents: [],
                        },
                    },
                }),
            }),
        );

        await page.route(`**/api/v1/admin/kyc/${profileId}/documents`, (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        expiresInSeconds: 120,
                        documents: [
                            {
                                slot: 'LICENSE_FRONT',
                                width: 800,
                                height: 520,
                                blurVariance: 2200,
                                glareRatio: 0.02,
                                blurDataUrl: TINY_WEBP_DATA_URL,
                                updatedAt: '2026-12-30T10:00:00.000Z',
                                url: TINY_WEBP_DATA_URL,
                            },
                        ],
                    },
                }),
            }),
        );

        await page.goto('/admin/kyc');
        await expect(page.getByText('GJ05•••••••2345')).toBeVisible();
        await expect(page.getByText('Prahari: flagged')).toBeVisible();
        await assertNoSeriousAxeViolations(page);

        await page.getByRole('link', { name: 'Review KYC' }).click();
        await expect(page.getByText('Mismatch detected — inspect carefully')).toBeVisible();
        await expect(page.getByText(/Signed URL:/)).toBeVisible();
        await assertNoSeriousAxeViolations(page);
    });

    test('owner /owner/bookings loads handover KYC panel, flags mismatch, and passes axe', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await stubSession(page, 'OWNER');

        const bookingId = '33333333-3333-3333-3333-333333333333';
        await page.route('**/api/v1/owner/business', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        id: 'biz-1',
                        businessName: 'Alpha Fleet',
                        businessAddress: 'CG Road',
                        phone: '+91 9900001111',
                        status: 'APPROVED',
                        reviewMessage: null,
                        flaggedFields: [],
                        submittedAt: '2026-12-15T00:00:00.000Z',
                        reviewedAt: '2026-12-16T00:00:00.000Z',
                        version: 2,
                        updatedAt: '2026-12-16T00:00:00.000Z',
                        ownerName: 'Meera Owner',
                        ownerEmail: 'owner@drivo.test',
                        emailVerified: true,
                    },
                }),
            }),
        );

        await page.route(`**/api/v1/owner/bookings/${bookingId}/kyc`, (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        booking: {
                            id: bookingId,
                            bookingCode: 'DRV-KYC-OPEN',
                            status: 'CONFIRMED',
                            pickupAt: '2027-01-02T00:00:00.000Z',
                            returnAt: '2027-01-05T00:00:00.000Z',
                            ownerKycStatus: 'PENDING_CHECK',
                            ownerKycVerifiedAt: null,
                            ownerKycNotes: null,
                            vehicle: { id: 'veh-1', make: 'Hyundai', model: 'Creta', licensePlate: 'GJ01AB1234' },
                        },
                        customer: { id: 'customer-1', fullName: 'Priya Shah' },
                        kyc: {
                            id: 'profile-1',
                            kycStatus: 'APPROVED',
                            fullNameOnLicense: 'Priya Shah',
                            licenseNumberMasked: 'GJ05•••••••2345',
                            licenseVehicleClass: 'LMV',
                            licenseExpiry: '2040-05-13T00:00:00.000Z',
                            expiryCoversBooking: true,
                            secondaryIdType: 'AADHAAR_MASKED',
                            secondaryIdLast4: '4921',
                            verifiedAt: '2026-12-29T00:00:00.000Z',
                        },
                        expiresInSeconds: 120,
                        documents: [
                            {
                                slot: 'SELFIE',
                                width: 600,
                                height: 600,
                                blurVariance: 1800,
                                glareRatio: 0.01,
                                blurDataUrl: TINY_WEBP_DATA_URL,
                                updatedAt: '2026-12-30T10:00:00.000Z',
                                url: TINY_WEBP_DATA_URL,
                            },
                        ],
                    },
                }),
            }),
        );

        await page.route(`**/api/v1/owner/bookings/${bookingId}/kyc-verify`, (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        bookingId,
                        ownerKycStatus: 'FLAGGED',
                        ownerKycVerifiedAt: '2026-12-30T12:00:00.000Z',
                        ownerKycNotes: 'Selfie does not match driver at pickup.',
                    },
                }),
            }),
        );

        await page.goto('/owner/bookings');
        await page.getByPlaceholder('xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx').fill(bookingId);
        await page.getByRole('button', { name: 'Load Handover Check' }).click();

        await expect(page.getByText('Booking DRV-KYC-OPEN — Handover KYC Check')).toBeVisible();
        await expect(page.getByText('Valid through 2040-05-13')).toBeVisible();
        await assertNoSeriousAxeViolations(page);

        await page.getByPlaceholder(/Optional pickup note/i).fill('Selfie does not match driver at pickup.');
        await page.getByRole('button', { name: 'Flag Mismatch to Admin' }).click();
        await expect(page.getByText('Mismatch flagged and escalated to Admin immediately.')).toBeVisible();
    });
});