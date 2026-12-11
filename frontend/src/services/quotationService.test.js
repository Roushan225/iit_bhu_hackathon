import { describe, expect, it } from 'vitest';
import {
  analyzeQuotationAnomalies,
  compareQuotationsForRequest,
  enrichQuotationsWithAnalysis,
} from './quotationService';

describe('quotationService', () => {
  it('flags missing tax, shipping, terms, expired dates, total mismatch, and price outliers', () => {
    const peer = {
      id: 'QT-1',
      requestId: 'PR-1',
      currency: 'INR',
      quantity: 10,
      unitPrice: 100,
      tax: 0,
      deliveryCharges: 0,
      totalAmount: 1000,
    };
    const faulty = {
      id: 'QT-2',
      requestId: 'PR-1',
      currency: 'INR',
      quantity: 10,
      unitPrice: 200,
      tax: null,
      deliveryCharges: null,
      paymentTerms: '',
      validityDate: '2026-01-01',
      totalAmount: 2500,
    };

    const warnings = analyzeQuotationAnomalies(faulty, [peer, faulty], '2026-12-10');
    const codes = warnings.map((w) => w.code);
    expect(codes).toEqual([
      'MISSING_TAX',
      'MISSING_DELIVERY',
      'MISSING_TERMS',
      'EXPIRED',
      'TOTAL_MISMATCH',
      'PRICE_OUTLIER',
    ]);
  });

  it('resolves deliveryTimeline, vendor contacts, and evaluated reliability without fabricating scores', () => {
    const vendors = [
      {
        vendorId: 'VND-1',
        companyName: 'Zenith',
        email: 'sales@zenith.example',
        phone: '+91 99999 00000',
        totalOrders: 8,
        reliabilityScore: 92,
      },
      {
        vendorId: 'VND-2',
        companyName: 'NewCo',
        email: 'hi@newco.example',
        phone: '+91 88888 00000',
        totalOrders: 0,
        reliabilityScore: 80,
      },
    ];
    const quotes = [
      { id: 'QT-A', vendorId: 'VND-1', vendorName: 'Zenith', deliveryDays: 1, quantity: 2, unitPrice: 100, tax: 0, deliveryCharges: 0, totalAmount: 200 },
      { id: 'QT-B', vendorId: 'VND-2', vendorName: 'NewCo', deliveryDays: 4, quantity: 2, unitPrice: 100, tax: 0, deliveryCharges: 0, totalAmount: 200 },
    ];

    const enriched = enrichQuotationsWithAnalysis(quotes, vendors);
    expect(enriched[0].deliveryTimeline).toBe('1 business day');
    expect(enriched[0].vendorEmail).toBe('sales@zenith.example');
    expect(enriched[0].vendorReliabilityScore).toBe(92);

    expect(enriched[1].deliveryTimeline).toBe('4 business days');
    expect(enriched[1].vendorReliabilityScore).toBeNull();
  });

  it('compares quotes safely across single currency, mixed currencies, and missing deliveryDays', () => {
    expect(compareQuotationsForRequest([]).lowestPriceId).toBeNull();

    const mixed = compareQuotationsForRequest([
      { id: 'QT-1', currency: 'INR', totalAmount: 5000, deliveryDays: null },
      { id: 'QT-2', currency: 'USD', totalAmount: 100, deliveryDays: 3 },
    ]);
    expect(mixed.lowestPriceId).toBeNull();
    expect(mixed.fastestDeliveryId).toBe('QT-2');

    const single = compareQuotationsForRequest([
      { id: 'QT-1', currency: 'INR', totalAmount: 5000, deliveryDays: 5 },
      { id: 'QT-2', currency: 'INR', totalAmount: 4200, deliveryDays: 7 },
    ]);
    expect(single.lowestPriceId).toBe('QT-2');
    expect(single.fastestDeliveryId).toBe('QT-1');
  });
});
