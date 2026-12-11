import { http, HttpResponse } from 'msw';
import { testInventory, testQuotes, testRequests, testVendors, testWorkflows } from './fixtures';

export const handlers = [
  http.get('/health', () => HttpResponse.json({ status: 'ok' })),
  http.get('/health/db', () => HttpResponse.json({ status: 'ok' })),
  http.get('/health/vector', () => HttpResponse.json({ status: 'ok', extension: 'enabled', vector_search: 'ok' })),

  http.get('/api/vendors', () => HttpResponse.json({ data: testVendors })),
  http.get('/api/vendors/catalogue', () => HttpResponse.json([])),
  http.get('/api/vendors/:id', ({ params }) => {
    const found = testVendors.find((v) => v.vendorId === params.id || v._id === params.id);
    if (!found) return HttpResponse.json({ detail: 'Vendor not found' }, { status: 404 });
    return HttpResponse.json({ data: found });
  }),
  http.get('/api/vendors/:id/performance', ({ params }) => {
    const found = testVendors.find((v) => v.vendorId === params.id || v._id === params.id);
    if (!found) return HttpResponse.json({ detail: 'Vendor not found' }, { status: 404 });
    const evaluated = Number(found.totalOrders || 0) > 0 && found.reliabilityScore != null;
    return HttpResponse.json({
      data: {
        evaluated,
        historicalMetrics: {
          reliabilityScore: evaluated ? found.reliabilityScore : null,
          totalOrders: found.totalOrders || 0,
          successfulDeliveries: found.successfulDeliveries || 0,
          deliverySuccessRate: evaluated ? 91.7 : null,
          averageDeliveryDays: null,
        },
      },
    });
  }),

  http.get('/api/requests', () => HttpResponse.json({ data: testRequests })),
  http.get('/api/requests/:id', ({ params }) => {
    const found = testRequests.find((r) => r.requestId === params.id || r._id === params.id);
    if (!found) return HttpResponse.json({ detail: 'Purchase request not found' }, { status: 404 });
    return HttpResponse.json({ data: found });
  }),

  http.get('/api/inventory', () => HttpResponse.json({ data: testInventory })),
  http.put('/api/inventory/:sku', async ({ params, request }) => {
    const body = await request.json();
    return HttpResponse.json({
      data: {
        ...body,
        id: `INV-${params.sku}`,
        evidenceReference: `inventory:${params.sku}`,
        lastUpdated: '2026-12-10',
      },
    });
  }),
  http.delete('/api/inventory/:sku', () => HttpResponse.json({ message: 'Inventory item deleted' })),

  http.get('/api/quotes', () => HttpResponse.json({ data: testQuotes })),
  http.patch('/api/quotes/:id/status', async ({ params, request }) => {
    const body = await request.json();
    const found = testQuotes.find((q) => q.quoteId === params.id || q.id === params.id);
    if (!found) return HttpResponse.json({ detail: 'Quotation not found' }, { status: 404 });
    return HttpResponse.json({ data: { ...found, status: body.status } });
  }),

  http.get('/api/agents/procurement/workflows', () => HttpResponse.json(testWorkflows)),
  http.post('/api/agents/procurement/requests/:id/evaluate', async ({ params, request }) => {
    const body = await request.json();
    const existing = testWorkflows.find((w) => w.requestId === params.id);
    const nextStatus =
      body.human_approval === 'approved'
        ? 'mock_purchase_order_created'
        : body.human_approval === 'rejected'
        ? 'approval_rejected'
        : 'awaiting_human_approval';
    return HttpResponse.json({
      ...(existing?.response || testWorkflows[0].response),
      purchase_request_id: params.id,
      workflow_status: nextStatus,
      mock_purchase_order:
        nextStatus === 'mock_purchase_order_created'
          ? {
              order_id: 'PO-MOCK-NEW1',
              purchase_request_id: params.id,
              vendor_name: 'Zenith Enterprise Hardware',
              amount: 946000,
              currency: 'INR',
              status: 'mock_created',
            }
          : null,
    });
  }),

  http.post('/api/rag/generate', async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      question: body.question,
      answer: `Grounded policy answer for: ${body.question}`,
      sources: [
        {
          source_label: 'Policy Doc',
          document_id: '00000000-0000-0000-0000-000000000001',
          filename: 'procurement-policy.pdf',
          chunk_index: 2,
          page_number: 4,
          similarity_score: 0.912,
        },
      ],
      timings: {
        retrieval_latency_ms: 42,
        generation_latency_ms: 185,
        total_pipeline_latency_ms: 227,
      },
    });
  }),
];
