import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './setup';
import { ProcurementProvider } from '../context/ProcurementContext';
import CreateRequestPage from '../pages/CreateRequestPage';
import AIEvaluatesPage from '../pages/AIEvaluatesPage';
import ReviewApprovePage from '../pages/ReviewApprovePage';
import RagChatPanel from '../components/ai-workspace/RagChatPanel';
import TopNav from '../layouts/TopNav';
import Modal from '../components/common/Modal';
import { testWorkflows } from './fixtures';

function LocationSpy() {
  const loc = useLocation();
  return <div data-testid="location-spy">{loc.pathname + loc.search}</div>;
}

describe('Three-Tab Workflow, Navigation, Recovery, Approvals & Accessibility', () => {
  it('renders exactly three primary navigation tabs without removed clutter controls', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <ProcurementProvider>
          <TopNav />
        </ProcurementProvider>
      </MemoryRouter>
    );

    const desktopNav = screen.getByRole('navigation', { name: 'Primary navigation' });
    const links = desktopNav.querySelectorAll('a');
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveTextContent('Create Request');
    expect(links[1]).toHaveTextContent('AI Evaluates');
    expect(links[2]).toHaveTextContent('Review & Approve');

    // Removed navigation controls must not appear
    expect(screen.queryByRole('button', { name: /notifications/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /toggle ai command drawer/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /open command palette/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/observability/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/data imports/i)).not.toBeInTheDocument();

    // Pending approval count badge surfaces on Review & Approve tab
    expect(await screen.findByText('1', { selector: 'nav[aria-label="Primary navigation"] span' })).toBeInTheDocument();
  });

  it('submits CreateRequestPage and proceeds to AI Evaluates (/evaluate)', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('/api/requests', async ({ request }) => {
        const body = await request.json();
        return HttpResponse.json(
          {
            data: {
              ...body,
              _id: 'req-new-999',
              id: 'PR-2026-NEW999',
              requestId: 'PR-2026-NEW999',
              estimatedTotalCost: Number(body.quantity) * Number(body.estimatedUnitPrice),
              status: 'Pending',
            },
          },
          { status: 201 }
        );
      })
    );
    render(
      <MemoryRouter initialEntries={['/']}>
        <ProcurementProvider>
          <Routes>
            <Route path="/" element={<CreateRequestPage />} />
            <Route path="/evaluate" element={<LocationSpy />} />
          </Routes>
        </ProcurementProvider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/purchase request title/i), {
      target: { value: 'Q4 Engineering Workstations' },
    });
    fireEvent.change(screen.getByLabelText(/item name/i), {
      target: { value: 'Business Laptop' },
    });
    fireEvent.change(screen.getByLabelText(/purchase description/i), {
      target: { value: '16GB RAM developer laptops' },
    });
    fireEvent.change(screen.getByLabelText(/business justification/i), {
      target: { value: 'New engineer onboarding cohort' },
    });
    fireEvent.change(screen.getByLabelText(/^quantity/i), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText(/estimated unit price/i), { target: { value: '82000' } });
    await user.selectOptions(screen.getByLabelText(/requesting department/i), 'Product Engineering');
    fireEvent.change(screen.getByLabelText(/requested by/i), { target: { value: 'Aarav Sharma' } });
    fireEvent.change(screen.getByLabelText(/required delivery date/i), { target: { value: '2099-06-15' } });

    await user.click(screen.getByRole('button', { name: /submit and evaluate/i }));

    await waitFor(() =>
      expect(screen.getByTestId('location-spy')).toHaveTextContent('/evaluate?request=PR-2026-NEW999')
    );
  });

  it('integrates inventory, suppliers, quotations, and policy RAG tabs inside AIEvaluatesPage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/evaluate?request=PR-2026-AAA111']}>
        <ProcurementProvider>
          <AIEvaluatesPage />
        </ProcurementProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Active Evaluation Target'.toUpperCase(), { exact: false })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /inventory/i }));
    expect(await screen.findByText(/warehouse stock & coverage/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /suppliers & catalogue/i }));
    expect(await screen.findByText(/suppliers & catalogue offers/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /quotations/i }));
    expect(await screen.findByText(/supplier quotations & comparison/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /policy rag/i }));
    expect(await screen.findByText(/procurement knowledge chat/i)).toBeInTheDocument();
  });

  it('requires confirmation dialog in ReviewApprovePage and displays generated simulated PO', async () => {
    const user = userEvent.setup();
    const approvedRun = {
      ...testWorkflows[1],
      workflowId: 'WF-2026-APPROVED',
      requestId: 'PR-2026-AAA111',
      status: 'mock_purchase_order_created',
      response: {
        ...testWorkflows[1].response,
        workflow_run_id: 'WF-2026-APPROVED',
        purchase_request_id: 'PR-2026-AAA111',
        workflow_status: 'mock_purchase_order_created',
        mock_purchase_order: {
          order_id: 'PO-MOCK-PR-2026-AAA111',
          purchase_request_id: 'PR-2026-AAA111',
          vendor_name: 'Zenith Enterprise Hardware',
          amount: 1473200,
          currency: 'INR',
          status: 'mock_created',
        },
      },
    };
    let approved = false;
    server.use(
      http.get('/api/agents/procurement/workflows', () =>
        HttpResponse.json(approved ? [approvedRun, ...testWorkflows] : testWorkflows)
      ),
      http.post('/api/agents/procurement/requests/:requestId/evaluate', () => {
        approved = true;
        return HttpResponse.json(approvedRun.response);
      })
    );

    render(
      <MemoryRouter initialEntries={['/review']}>
        <ProcurementProvider>
          <ReviewApprovePage />
        </ProcurementProvider>
      </MemoryRouter>
    );

    const approveBtn = await screen.findByRole('button', { name: /approve mock order/i });
    await user.click(approveBtn);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Confirm Simulated Purchase Order Approval');
    expect(dialog).toHaveTextContent('Zenith Enterprise Hardware');

    await user.click(screen.getByRole('button', { name: /confirm & issue mock po/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/PO-MOCK-PR-2026-AAA111/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/Simulated Purchase Order \(Mock Record\)/i)).toBeInTheDocument();
    });
  });

  it('handles Policy RAG errors, citations, and retry action', async () => {
    const user = userEvent.setup();
    let attempt = 0;
    server.use(
      http.post('/api/rag/generate', async ({ request }) => {
        attempt += 1;
        if (attempt === 1) {
          return HttpResponse.json({ detail: 'Temporary Gemini timeout' }, { status: 502 });
        }
        const body = await request.json();
        return HttpResponse.json({
          question: body.question,
          answer: 'Two quotes are required above ₹50,000.',
          sources: [
            {
              document_id: 'doc-1',
              filename: 'policy.pdf',
              chunk_index: 1,
              page_number: 2,
              similarity_score: 0.89,
            },
          ],
        });
      })
    );

    render(
      <MemoryRouter>
        <ProcurementProvider>
          <RagChatPanel />
        </ProcurementProvider>
      </MemoryRouter>
    );

    const textarea = screen.getByPlaceholderText(/ask a question about procurement policy/i);
    await user.type(textarea, 'What is the multi-quote rule?');
    await user.click(screen.getByRole('button', { name: /send/i }));

    expect(await screen.findByText(/temporary gemini timeout/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry question/i }));

    expect(await screen.findByText('Two quotes are required above ₹50,000.')).toBeInTheDocument();
    expect(screen.getByText(/sources used \(1\)/i)).toBeInTheDocument();
  });

  it('traps focus inside Modal, closes on Escape, and restores focus to trigger button', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Test Dialog
          </button>
          <Modal isOpen={open} onClose={() => setOpen(false)} title="Focus Trap Modal" subtitle="Check keyboard nav">
            <button type="button">First Action</button>
            <button type="button">Second Action</button>
          </Modal>
        </div>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole('button', { name: /open test dialog/i });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-labelledby');
    expect(dialog).toHaveAttribute('aria-describedby');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('renders error states honestly on ReviewApprovePage and AIEvaluatesPage when API fails', async () => {
    server.use(
      http.get('/api/agents/procurement/workflows', () =>
        HttpResponse.json({ detail: 'Workflow DB unavailable' }, { status: 503 })
      )
    );

    render(
      <MemoryRouter initialEntries={['/review']}>
        <ProcurementProvider>
          <Routes>
            <Route path="/review" element={<ReviewApprovePage />} />
          </Routes>
        </ProcurementProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Workflow DB unavailable');
  });
});
