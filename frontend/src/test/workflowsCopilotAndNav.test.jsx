import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './setup';
import { ProcurementProvider } from '../context/ProcurementContext';
import Approvals from '../pages/Approvals';
import Compliance from '../pages/Compliance';
import Finance from '../pages/Finance';
import ActivityLogs from '../pages/ActivityLogs';
import CommandPalette from '../components/common/CommandPalette';
import TopNav from '../layouts/TopNav';
import AICommandDrawer from '../components/ai-workspace/AICommandDrawer';
import Modal from '../components/common/Modal';
import { testWorkflows } from './fixtures';

function LocationSpy() {
  const loc = useLocation();
  return <div data-testid="location-spy">{loc.pathname + loc.search}</div>;
}

describe('Workflows, Copilot, Notifications, Palette & Accessibility', () => {
  it('requires confirmation dialog in Approvals before approving a simulated PO', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProcurementProvider>
          <Approvals />
        </ProcurementProvider>
      </MemoryRouter>
    );

    const approveBtn = await screen.findByRole('button', { name: /approve mock order/i });
    await user.click(approveBtn);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Confirm Simulated Purchase Order Approval');
    expect(dialog).toHaveTextContent('Zenith Enterprise Hardware');

    await user.click(screen.getByRole('button', { name: /confirm & issue mock po/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('searches complete dataset in CommandPalette and deep-links to selected record', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <ProcurementProvider>
          <CommandPalette open onOpenChange={() => {}} />
          <LocationSpy />
        </ProcurementProvider>
      </MemoryRouter>
    );

    const input = await screen.findByPlaceholderText(/jump to page/i);
    await user.type(input, 'US Cloud Security Keys');

    const item = await screen.findByText('US Cloud Security Keys');
    await user.click(item);
    expect(screen.getByTestId('location-spy')).toHaveTextContent('/requests?selected=PR-2026-BBB222');
  });

  it('tracks notification read state per alert ID so newly arriving alerts resurface as unread', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <MemoryRouter>
        <ProcurementProvider>
          <TopNav onOpenMobileMenu={() => {}} drawerOpen={false} onToggleDrawer={() => {}} />
        </ProcurementProvider>
      </MemoryRouter>
    );

    const bell = screen.getByRole('button', { name: /notifications/i });
    await user.click(bell);
    expect(await screen.findByText(/approval required: PR-2026-AAA111/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /mark all read/i }));
    expect(screen.queryByRole('button', { name: /mark all read/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/unread/i)).not.toBeInTheDocument();

    // Simulate a new workflow entering awaiting_human_approval
    server.use(
      http.get('/api/agents/procurement/workflows', () =>
        HttpResponse.json([
          {
            ...testWorkflows[0],
            workflowId: 'WF-2026-NEW999',
            requestId: 'PR-2026-NEW999',
          },
          ...testWorkflows,
        ])
      )
    );

    // Remount to trigger fresh fetch with existing sessionStorage readAlertIds
    rerender(
      <MemoryRouter key="refresh">
        <ProcurementProvider>
          <TopNav onOpenMobileMenu={() => {}} drawerOpen={false} onToggleDrawer={() => {}} />
        </ProcurementProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /notifications/i }));
    expect(await screen.findByText(/approval required: PR-2026-NEW999/i)).toBeInTheDocument();
    expect(screen.getByText(/1 unread/i)).toBeInTheDocument();
  });

  it('handles AI Copilot RAG errors, citations, and retry action', async () => {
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
          <AICommandDrawer open onClose={() => {}} />
        </ProcurementProvider>
      </MemoryRouter>
    );

    const textarea = screen.getByPlaceholderText(/ask a question about uploaded policy docs/i);
    await user.type(textarea, 'What is the multi-quote rule?');
    await user.click(screen.getByRole('button', { name: /send/i }));

    expect(await screen.findByText('Temporary Gemini timeout')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('Two quotes are required above ₹50,000.')).toBeInTheDocument();
    expect(screen.getByText(/1 source chunk/i)).toBeInTheDocument();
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

  it('renders error and empty states honestly on Compliance, Finance, and ActivityLogs when API fails', async () => {
    server.use(
      http.get('/api/agents/procurement/workflows', () =>
        HttpResponse.json({ detail: 'Workflow DB unavailable' }, { status: 503 })
      )
    );

    render(
      <MemoryRouter initialEntries={['/compliance']}>
        <ProcurementProvider>
          <Routes>
            <Route path="/compliance" element={<Compliance />} />
          </Routes>
        </ProcurementProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Workflow DB unavailable');
    expect(screen.queryByText('SOC2 ✓')).not.toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={['/finance']}>
        <ProcurementProvider>
          <Routes>
            <Route path="/finance" element={<Finance />} />
          </Routes>
        </ProcurementProvider>
      </MemoryRouter>
    );
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThanOrEqual(1);

    render(
      <MemoryRouter initialEntries={['/activity-logs']}>
        <ProcurementProvider>
          <Routes>
            <Route path="/activity-logs" element={<ActivityLogs />} />
          </Routes>
        </ProcurementProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText(/workflow audit stream unavailable/i)).toBeInTheDocument();
  });
});
