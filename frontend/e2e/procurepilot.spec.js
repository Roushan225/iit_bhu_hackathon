import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  testInventory,
  testQuotes,
  testRequests,
  testVendors,
  testWorkflows,
} from '../src/test/fixtures.js';

const PRIMARY_ROUTES = [
  { path: '/', heading: /create purchase request/i },
  { path: '/evaluate', heading: /ai evaluation & orchestration/i },
  { path: '/review', heading: /review & approve/i },
];

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

async function installApiMocks(page, { failAll = false } = {}) {
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;

    if (!p.startsWith('/api/') && !p.startsWith('/health')) {
      return route.continue();
    }

    const json = (body, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });

    if (failAll) {
      return json({ detail: 'Simulated backend unavailable' }, 503);
    }

    if (p === '/health' || p === '/health/db') {
      return json({ status: 'ok' });
    }
    if (p === '/health/vector') {
      return json({ status: 'ok', extension: 'enabled', vector_search: 'ok' });
    }
    if (p === '/api/vendors' && req.method() === 'GET') {
      return json({ data: testVendors });
    }
    if (p === '/api/vendors/catalogue') {
      return json([]);
    }
    if (p.match(/^\/api\/vendors\/[^/]+\/performance$/)) {
      return json({
        data: {
          evaluated: true,
          historicalMetrics: {
            reliabilityScore: 94,
            totalOrders: 12,
            successfulDeliveries: 11,
            deliverySuccessRate: 91.7,
            averageDeliveryDays: 4.5,
          },
        },
      });
    }
    if (p.match(/^\/api\/vendors\/[^/]+$/)) {
      const id = p.split('/').pop();
      const found = testVendors.find((v) => v.vendorId === id || v._id === id) || testVendors[0];
      return json({ data: found });
    }
    if (p === '/api/requests' && req.method() === 'GET') {
      return json({ data: testRequests });
    }
    if (p === '/api/requests' && req.method() === 'POST') {
      const body = req.postDataJSON() || {};
      return json(
        {
          data: {
            ...body,
            _id: 'req-e2e-1',
            id: 'PR-2026-E2E001',
            requestId: 'PR-2026-E2E001',
            estimatedTotalCost: Number(body.quantity || 1) * Number(body.estimatedUnitPrice || 1),
            status: 'Pending',
          },
        },
        201
      );
    }
    if (p.match(/^\/api\/requests\/[^/]+$/)) {
      const id = p.split('/').pop();
      const found = testRequests.find((r) => r.requestId === id || r._id === id) || testRequests[0];
      return json({ data: found });
    }
    if (p === '/api/inventory' && req.method() === 'GET') {
      return json({ data: testInventory });
    }
    if (p === '/api/quotes' && req.method() === 'GET') {
      return json({ data: testQuotes });
    }
    if (p === '/api/agents/procurement/workflows') {
      return json(testWorkflows);
    }
    if (p.match(/^\/api\/agents\/procurement\/requests\/[^/]+\/evaluate$/)) {
      return json({
        ...testWorkflows[0].response,
        workflow_status: 'awaiting_human_approval',
      });
    }
    if (p === '/api/rag/generate') {
      const body = req.postDataJSON() || {};
      return json({
        question: body.question || '',
        answer: 'Two supplier quotes are required above ₹50,000 under Procurement Policy.',
        sources: [
          {
            source_label: 'Policy Doc',
            document_id: '00000000-0000-0000-0000-000000000001',
            filename: 'procurement-policy.pdf',
            chunk_index: 2,
            page_number: 4,
            similarity_score: 0.91,
          },
        ],
      });
    }

    return json({ detail: `Unhandled mock route: ${req.method()} ${p}` }, 404);
  });
}

function trackErrors(page) {
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });
  return { consoleErrors, pageErrors };
}

test.describe('ProcurePilot Three-Tab E2E Verification', () => {
  test('renders strictly 3 primary tabs, passes Axe, and preserves legacy redirects', async ({ page }) => {
    test.setTimeout(90_000);
    await installApiMocks(page);
    const { consoleErrors, pageErrors } = trackErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    const allViolations = [];

    for (const route of PRIMARY_ROUTES) {
      await page.goto(route.path, { waitUntil: 'networkidle' });
      await expect(page.locator('main')).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(route.heading, { timeout: 10000 });

      const navLinks = page.getByRole('navigation', { name: 'Primary navigation' }).locator('a');
      await expect(navLinks).toHaveCount(3);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Overflow on ${route.path} at 1440px`).toBeLessThanOrEqual(1);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

      const criticalOrSerious = results.violations.filter((v) =>
        ['critical', 'serious'].includes(v.impact)
      );
      if (criticalOrSerious.length > 0) {
        allViolations.push({
          route: route.path,
          violations: criticalOrSerious.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.slice(0, 3).map((n) => ({ html: n.html, summary: n.failureSummary })),
          })),
        });
      }
    }

    expect(
      allViolations,
      `Critical/serious Axe violations: ${JSON.stringify(allViolations, null, 2)}`
    ).toEqual([]);

    // Legacy deep-link redirects
    await page.goto('/ai-workspace?request=PR-2026-AAA111', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/evaluate\?request=PR-2026-AAA111$/);

    await page.goto('/approvals', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/review$/);

    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('verifies React Flow controls, fullscreen Escape, integrated workbench tabs, and PO print preview', async ({ page }) => {
    test.setTimeout(90_000);
    await installApiMocks(page);
    const { consoleErrors, pageErrors } = trackErrors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    // AI Evaluates + React Flow
    await page.goto('/evaluate', { waitUntil: 'networkidle' });
    await expect(page.locator('.react-flow__node').first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /minimap/i }).click();
    await expect(page.locator('.react-flow__minimap')).toBeVisible();

    await page.locator('.react-flow__controls-zoomin').click();
    await page.getByRole('button', { name: /reset view/i }).click();

    await page.locator('.react-flow__node', { hasText: 'Inventory Sage' }).click();
    await expect(page.getByText(/Agent Inspector/i).first()).toBeVisible();

    // Integrated domain tabs inside AI Evaluates
    await page.getByRole('tab', { name: /inventory/i }).click();
    await expect(page.getByText(/warehouse stock & coverage/i)).toBeVisible();
    await page.getByRole('tab', { name: /policy rag/i }).click();
    await expect(page.getByText(/procurement knowledge chat/i)).toBeVisible();
    await page.getByRole('tab', { name: /execution & findings/i }).click();

    // Fullscreen toggle + Escape close
    await page.getByRole('button', { name: /open fullscreen graph/i }).click();
    await expect(page.getByRole('dialog', { name: /fullscreen multi-agent orchestration graph/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: /fullscreen multi-agent orchestration graph/i })).toBeHidden();

    // Review & Approve confirmation modal + PO print preview
    await page.goto('/review', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /approve mock order/i }).first().click();
    const confirmDialog = page.getByRole('dialog');
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog.getByText(/simulated mock purchase order/i)).toBeVisible();
    await confirmDialog.getByRole('button', { name: /cancel/i }).click();
    await expect(confirmDialog).toBeHidden();

    await page.getByRole('button', { name: /decisions & mock pos/i }).click();
    await page.getByRole('button', { name: /view & print po/i }).click();
    await expect(page.locator('#po-print-sheet')).toBeVisible();
    await expect(page.locator('#po-print-sheet')).toContainText('Simulated Purchase Order (Mock Record)');
    await page.emulateMedia({ media: 'print' });
    const printBg = await page.locator('#po-print-sheet').evaluate((el) => getComputedStyle(el).backgroundColor);
    const printColor = await page.locator('#po-print-sheet').evaluate((el) => getComputedStyle(el).color);
    expect(printBg).not.toBe('rgb(6, 7, 10)');
    expect(printColor).toBe('rgb(15, 23, 42)');
    await page.emulateMedia({ media: 'screen' });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('verifies responsive layouts without overflow at 360px through 1920px and honest 503 error state', async ({ page }) => {
    test.setTimeout(120_000);
    await installApiMocks(page);
    const { consoleErrors, pageErrors } = trackErrors(page);

    for (const route of ['/', '/evaluate', '/review']) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route, { waitUntil: 'networkidle' });
      for (const vp of VIEWPORTS) {
        await page.setViewportSize(vp);
        await page.waitForTimeout(80);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Horizontal overflow at ${vp.width}px on ${route}`).toBeLessThanOrEqual(1);
      }
    }

    expect(consoleErrors).toEqual([]);

    await installApiMocks(page, { failAll: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/review', { waitUntil: 'networkidle' });
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page.getByText(/unavailable/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
