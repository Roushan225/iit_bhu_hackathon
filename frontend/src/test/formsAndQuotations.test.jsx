import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './setup';
import { ProcurementProvider } from '../context/ProcurementContext';
import NewPurchaseRequest from '../pages/NewPurchaseRequest';
import QuotationUploadModal from '../components/quotations/QuotationUploadModal';
import QuotationDetailModal from '../components/quotations/QuotationDetailModal';
import OfferForm from '../components/vendors/OfferForm';
import { testQuotes, testRequests, testVendors } from './fixtures';

vi.mock('react-pdf', () => ({
  pdfjs: { GlobalWorkerOptions: { workerSrc: '' } },
  Document: ({ file, onLoadSuccess, onLoadError, children }) => {
    useEffect(() => {
      if (!file) return undefined;
      const timer = setTimeout(() => {
        if (file?.name === 'broken.pdf') {
          onLoadError?.(new Error('Corrupt PDF header'));
        } else {
          onLoadSuccess?.({ numPages: 3 });
        }
      }, 0);
      return () => clearTimeout(timer);
    }, [file]);

    if (file?.name === 'broken.pdf') return null;
    return <div data-testid="mock-pdf-doc">{children}</div>;
  },
  Page: ({ pageNumber }) => <div data-testid="mock-pdf-page">Page {pageNumber}</div>,
}));

import PdfDocumentPreview from '../components/common/PdfDocumentPreview';

describe('Forms, Quotations & PDF Preview', () => {
  it('validates past delivery dates, supports Other department, prevents double submit, and preserves input on API error', async () => {
    const user = userEvent.setup();
    let postCount = 0;
    let releasePost;
    server.use(
      http.post('/api/requests', () => {
        postCount += 1;
        return new Promise((resolve) => {
          releasePost = () =>
            resolve(HttpResponse.json({ detail: 'Simulated backend validation outage' }, { status: 503 }));
        });
      })
    );

    render(
      <MemoryRouter>
        <ProcurementProvider>
          <NewPurchaseRequest />
        </ProcurementProvider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/purchase request title/i), { target: { value: 'Q4 Server Rack Expansion' } });
    fireEvent.change(screen.getByLabelText(/item name/i), { target: { value: '42U Rack Cabinet' } });
    fireEvent.change(screen.getByLabelText(/purchase description/i), { target: { value: 'Heavy duty 42U server rack' } });
    fireEvent.change(screen.getByLabelText(/business justification/i), { target: { value: 'Data center capacity expansion' } });
    fireEvent.change(screen.getByLabelText(/^quantity/i), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/estimated unit price/i), { target: { value: '45000' } });
    await user.selectOptions(screen.getByLabelText(/requesting department/i), 'Other');
    fireEvent.change(screen.getByLabelText(/specify department/i), { target: { value: 'Data Center Ops' } });
    fireEvent.change(screen.getByLabelText(/requested by/i), { target: { value: 'Priya Rao' } });
    const dateInput = screen.getByLabelText(/required delivery date/i);
    fireEvent.change(dateInput, { target: { value: '2020-01-01' } });

    const submitBtn = screen.getByRole('button', { name: /submit and evaluate/i });
    await user.click(submitBtn);
    expect(screen.getByText(/cannot be in the past/i)).toBeInTheDocument();

    fireEvent.change(dateInput, { target: { value: '2099-05-01' } });
    await user.click(submitBtn);
    await waitFor(() => expect(postCount).toBe(1));
    await user.click(screen.getByRole('button', { name: /saving request/i }));
    expect(postCount).toBe(1);

    releasePost();
    expect(await screen.findByRole('alert')).toHaveTextContent('Simulated backend validation outage');
    expect(screen.getByLabelText(/purchase request title/i)).toHaveValue('Q4 Server Rack Expansion');
    expect(screen.getByLabelText(/specify department/i)).toHaveValue('Data Center Ops');
  });

  it('validates QuotationUploadModal dates and required numeric fields without Optional placeholder contradiction', async () => {
    const user = userEvent.setup();
    const onUpload = vi.fn();

    render(
      <QuotationUploadModal
        isOpen
        onClose={vi.fn()}
        vendors={testVendors.map((v) => ({ id: v.vendorId, companyName: v.companyName }))}
        requests={testRequests.map((r) => ({ id: r.requestId, title: r.title, itemName: r.itemName, quantity: r.quantity, currency: r.currency }))}
        preferredRequest="PR-2026-AAA111"
        onUpload={onUpload}
      />
    );

    expect(screen.queryByPlaceholderText('Optional')).not.toBeInTheDocument();
    const validityInput = screen.getByLabelText(/validity date/i);
    fireEvent.change(validityInput, { target: { value: '2020-01-01' } });

    await user.click(screen.getByRole('button', { name: /save quotation/i }));
    expect(screen.getByText(/validity date must be on or after/i)).toBeInTheDocument();
    expect(screen.getByText(/unit price must be greater than 0/i)).toBeInTheDocument();
    expect(onUpload).not.toHaveBeenCalled();
  });

  it('prevents duplicate status mutations in QuotationDetailModal', async () => {
    const user = userEvent.setup();
    let resolvePatch;
    const onUpdateStatus = vi.fn(
      () =>
        new Promise((resolve) => {
          resolvePatch = resolve;
        })
    );

    render(
      <QuotationDetailModal
        quotation={{ ...testQuotes[0], status: 'Pending' }}
        isOpen
        onClose={vi.fn()}
        onUpdateStatus={onUpdateStatus}
        onCompareRequest={vi.fn()}
      />
    );

    const verifyBtn = screen.getByRole('button', { name: /mark verified/i });
    await user.click(verifyBtn);
    await user.click(verifyBtn);

    expect(onUpdateStatus).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /updating/i })).toBeDisabled();
    resolvePatch();
    await waitFor(() => expect(onUpdateStatus).toHaveBeenCalledWith('QT-1000000001', 'Verified'));
  });

  it('synchronizes OfferForm values when initial prop changes', () => {
    const { rerender } = render(
      <OfferForm initial={{ unitPrice: '100', currency: 'INR' }} missing={['unitPrice']} onSave={vi.fn()} />
    );
    expect(screen.getByLabelText(/unit price/i)).toHaveValue(100);

    rerender(
      <OfferForm initial={{ unitPrice: '250', currency: 'INR' }} missing={['unitPrice']} onSave={vi.fn()} />
    );
    expect(screen.getByLabelText(/unit price/i)).toHaveValue(250);
  });

  it('resets PdfDocumentPreview pageNumber and loadError when switching files', async () => {
    const user = userEvent.setup();
    const goodFile = new File(['%PDF-1.4'], 'good.pdf', { type: 'application/pdf' });
    const brokenFile = new File(['bad'], 'broken.pdf', { type: 'application/pdf' });
    const nextGoodFile = new File(['%PDF-1.4'], 'next.pdf', { type: 'application/pdf' });

    const { rerender } = render(<PdfDocumentPreview file={goodFile} />);
    expect(await screen.findByTestId('mock-pdf-page')).toHaveTextContent('Page 1');

    await user.click(await screen.findByRole('button', { name: /next pdf page/i }));
    expect(screen.getByTestId('mock-pdf-page')).toHaveTextContent('Page 2');

    rerender(<PdfDocumentPreview file={brokenFile} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Corrupt PDF header');

    rerender(<PdfDocumentPreview file={nextGoodFile} />);
    await screen.findByRole('button', { name: /next pdf page/i });
    expect(screen.getByTestId('mock-pdf-page')).toHaveTextContent('Page 1');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
