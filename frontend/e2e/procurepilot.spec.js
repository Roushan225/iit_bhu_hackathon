import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import path from 'node:path';
import {
  testInventory,
  testQuotes,
  testRequests,
  testVendors,
  testWorkflows,
} from '../src/test/fixtures.js';

const SCREENSHOT_DIR =
  '/home/mehndi/.gemini/antigravity-cli/brain/67ad416e-f074-4e0f-bc05-b3be113c0bb7/scratch/screenshots';

const ALL_ROUTES = [
  { path: '/', heading: /autonomous procurement command|dashboard/i },
  { path: '/requests', heading: /purchase requests/i },
  { path: '/requests/new', heading: /new purchase request/i },
  { path: '/vendors', heading: /vendors|supplier directory/i },
  { path: '/quotations', heading: /quotations/i },
  { path: '/inventory', heading: /inventory/i },
  { path: '/data-imports', heading: /data imports|bulk/i },
  { path: '/ai-workspace', heading: /ai workspace|multi-agent/i },
  { path: '/analytics', heading: /agent runs|analytics/i },
  { path: '/observability', heading: /observability|system status/i },
  { path: '/finance', heading: /finance/i },
  { path: '/compliance', heading: /compliance/i },
  { path: '/purchase-orders', heading: /purchase orders/i },
  { path: '/approvals', heading: /human approvals/i },
  { path: '/activity-logs', heading: /activity logs/i },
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

test.describe('ProcurePilot Browser E2E Verification', () => {
  test('renders all 15 routes plus /agent-runs redirect with zero console/runtime errors and passes Axe', async ({ page }) => {
    test.setTimeout(120_000);
    await installApiMocks(page);
    const { consoleErrors, pageErrors } = trackErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    const allViolations = [];

    for (const route of ALL_ROUTES) {
      await page.goto(route.path, { waitUntil: 'networkidle' });
      await expect(page.locator('main')).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 10000 });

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

    // Legacy /agent-runs redirect
    await page.goto('/agent-runs', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/analytics$/);

    await page.goto('/', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'dashboard-1440.png') });

    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('verifies React Flow controls, fullscreen Escape, node inspector sync, Command Palette, Approvals, and PO print preview', async ({ page }) => {
    test.setTimeout(90_000);
    await installApiMocks(page);
    const { consoleErrors, pageErrors } = trackErrors(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    // AI Workspace + React Flow
    await page.goto('/ai-workspace', { waitUntil: 'networkidle' });
    await expect(page.locator('.react-flow__node').first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /minimap/i }).click();
    await expect(page.locator('.react-flow__minimap')).toBeVisible();

    const zoomIn = page.locator('.react-flow__controls-zoomin');
    await zoomIn.click();
    await page.getByRole('button', { name: /reset view/i }).click();

    // Select a node and verify Agent Inspector syncs
    await page.locator('.react-flow__node', { hasText: 'Inventory Sage' }).click();
    await expect(page.getByText(/Agent Inspector/i).first()).toBeVisible();

    // Fullscreen toggle + Escape close
    await page.getByRole('button', { name: /open fullscreen graph/i }).click();
    await expect(page.getByRole('dialog', { name: /fullscreen multi-agent orchestration graph/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'ai-workspace-fullscreen-1280.png') });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: /fullscreen multi-agent orchestration graph/i })).toBeHidden();

    // Command Palette (Ctrl+K) deep-linking
    await page.keyboard.press('Control+k');
    const paletteInput = page.getByPlaceholder(/jump to page/i);
    await expect(paletteInput).toBeVisible();
    await paletteInput.fill('US Cloud Security Keys');
    await page.getByText('US Cloud Security Keys').first().click();
    await expect(page).toHaveURL(/\/requests\?selected=PR-2026-BBB222/);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    // Approvals confirmation modal
    await page.goto('/approvals', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /approve mock order/i }).first().click();
    const confirmDialog = page.getByRole('dialog');
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog.getByText(/simulated mock purchase order/i)).toBeVisible();
    await confirmDialog.getByRole('button', { name: /cancel/i }).click();
    await expect(confirmDialog).toBeHidden();

    // Purchase Orders + print preview verification
    await page.goto('/purchase-orders', { waitUntil: 'networkidle' });
    await page.getByText('PO-MOCK-9901').first().click();
    await expect(page.locator('#po-print-sheet')).toBeVisible();
    await expect(page.locator('#po-print-sheet')).toContainText('Simulated Purchase Order (Mock Record)');
    await page.emulateMedia({ media: 'print' });
    const printBg = await page.locator('#po-print-sheet').evaluate((el) => getComputedStyle(el).backgroundColor);
    const printColor = await page.locator('#po-print-sheet').evaluate((el) => getComputedStyle(el).color);
    expect(printBg).not.toBe('rgb(6, 7, 10)');
    expect(printColor).toBe('rgb(15, 23, 42)');
    await page.emulateMedia({ media: 'screen' });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'purchase-order-modal-1280.png') });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('verifies responsive layouts without overflow at 360px through 1920px, plus mobile sidebar and AI drawer', async ({ page }) => {
    test.setTimeout(120_000);
    await installApiMocks(page);
    const { consoleErrors, pageErrors } = trackErrors(page);

    const responsiveRoutes = ['/', '/requests', '/inventory', '/ai-workspace', '/purchase-orders'];
    for (const route of responsiveRoutes) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route, { waitUntil: 'networkidle' });
      for (const vp of VIEWPORTS) {
        await page.setViewportSize(vp);
        await page.waitForTimeout(80);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Horizontal overflow at ${vp.width}px on ${route}`).toBeLessThanOrEqual(1);
        if (vp.width === 360 && route === '/') {
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'dashboard-mobile-360.png') });
        }
        if (vp.width === 768 && route === '/ai-workspace') {
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'ai-workspace-tablet-768.png') });
        }
      }
    }

    // Mobile nav + AI Copilot drawer at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/requests', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /open menu/i }).click();
    await expect(page.getByRole('dialog', { name: /navigation/i })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /toggle ai command drawer/i }).click();
    const drawerDialog = page.getByRole('dialog', { name: /ai command drawer/i });
    await expect(drawerDialog).toBeVisible();
    await drawerDialog.getByPlaceholder(/ask a question about uploaded policy docs/i).fill('What is the quote rule?');
    await drawerDialog.getByRole('button', { name: /^send$/i }).click();
    await expect(drawerDialog.getByText(/two supplier quotes are required/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-copilot-drawer-390.png') });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('renders honest unavailable and error states when backend returns 503', async ({ page }) => {
    await installApiMocks(page, { failAll: true });
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/inventory', { waitUntil: 'networkidle' });
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page.getByText(/unavailable/i).first()).toBeVisible();

    await page.goto('/observability', { waitUntil: 'networkidle' });
    await expect(page.getByText(/unhealthy|unavailable|degraded|error/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
