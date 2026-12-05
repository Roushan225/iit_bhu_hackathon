// Frontend-only quotation service layer (demonstration mode).
// Structured with clean async/pure interfaces so real REST API calls can replace mock logic later.

export function analyzeQuotationAnomalies(quotation, peerQuotations = [], referenceDate = '2026-12-05') {
  const warnings = [];

  const subtotal = Number(quotation.quantity || 0) * Number(quotation.unitPrice || 0);
  const taxVal = quotation.tax === null || quotation.tax === undefined || quotation.tax === '' ? null : Number(quotation.tax);
  const deliveryVal =
    quotation.deliveryCharges === null || quotation.deliveryCharges === undefined || quotation.deliveryCharges === ''
      ? null
      : Number(quotation.deliveryCharges);

  if (taxVal === null) {
    warnings.push({
      code: 'MISSING_TAX',
      title: 'Missing tax information',
      explanation: 'Tax line item was not included in the uploaded quotation; landed cost may be understated.',
    });
  }

  if (deliveryVal === null) {
    warnings.push({
      code: 'MISSING_DELIVERY',
      title: 'Missing delivery charges',
      explanation: 'Freight/shipping charges are unspecified and require supplier confirmation.',
    });
  }

  if (!quotation.paymentTerms || !String(quotation.paymentTerms).trim()) {
    warnings.push({
      code: 'MISSING_TERMS',
      title: 'Missing payment terms',
      explanation: 'No Net/milestone payment terms were stated on the quotation.',
    });
  }

  if (quotation.validityDate && quotation.validityDate < referenceDate) {
    warnings.push({
      code: 'EXPIRED',
      title: 'Expired quotation',
      explanation: `Quotation validity expired on ${quotation.validityDate}. Request an updated quote.`,
    });
  }

  const computedTotal = subtotal + (taxVal || 0) + (deliveryVal || 0);
  if (Math.abs(computedTotal - Number(quotation.totalAmount || 0)) > 1) {
    warnings.push({
      code: 'TOTAL_MISMATCH',
      title: 'Line-item total mismatch',
      explanation: `Subtotal + tax + delivery equals $${computedTotal.toLocaleString()}, which differs from stated total $${Number(
        quotation.totalAmount
      ).toLocaleString()}.`,
    });
  }

  // Compare against peer quotations for the same purchase request
  const peers = peerQuotations.filter(
    (p) => p.requestId === quotation.requestId && p.id !== quotation.id && Number(p.totalAmount) > 0
  );
  if (peers.length > 0) {
    const peerAvg = peers.reduce((sum, p) => sum + Number(p.totalAmount), 0) / peers.length;
    if (Number(quotation.totalAmount) > peerAvg * 1.2) {
      const pctAbove = Math.round(((Number(quotation.totalAmount) - peerAvg) / peerAvg) * 100);
      warnings.push({
        code: 'PRICE_OUTLIER',
        title: 'Unusually high quoted price',
        explanation: `Quoted total is ${pctAbove}% higher than the average of competing quotations ($${Math.round(
          peerAvg
        ).toLocaleString()}).`,
      });
    }
  }

  return warnings;
}

export function enrichQuotationsWithAnalysis(quotations) {
  return quotations.map((q) => {
    const anomalies = analyzeQuotationAnomalies(q, quotations);
    return {
      ...q,
      subtotal: Number(q.quantity || 0) * Number(q.unitPrice || 0),
      anomalies,
    };
  });
}

export function compareQuotationsForRequest(quotes) {
  if (!quotes || quotes.length === 0) {
    return {
      lowestPriceId: null,
      fastestDeliveryId: null,
      bestOverallId: null,
      summary: 'Select at least one quotation to generate a comparison.',
      highlightsNote: '',
    };
  }

  const lowestPriceQuote = [...quotes].sort((a, b) => a.totalAmount - b.totalAmount)[0];
  const fastestQuote = [...quotes].sort((a, b) => a.deliveryDays - b.deliveryDays)[0];

  // Best overall is ONLY selected when criteria support it (must have no critical anomalies, valid terms, >= 2 quotes)
  const eligible = quotes.filter(
    (q) => q.status !== 'Flagged' && (!q.anomalies || q.anomalies.length === 0)
  );

  let bestOverallQuote = null;
  if (quotes.length >= 2 && eligible.length > 0) {
    const minTotal = Math.min(...eligible.map((q) => q.totalAmount));
    const minDays = Math.min(...eligible.map((q) => q.deliveryDays));

    bestOverallQuote = [...eligible].sort((a, b) => {
      const scoreQuote = (q) => {
        const priceScore = (minTotal / Math.max(q.totalAmount, 1)) * 45;
        const speedScore = (minDays / Math.max(q.deliveryDays, 1)) * 25;
        const reliabilityScore =
          q.vendorReliabilityScore !== null && q.vendorReliabilityScore !== undefined
            ? (q.vendorReliabilityScore / 100) * 30
            : 15; // Neutral baseline when vendor is Not Evaluated
        return priceScore + speedScore + reliabilityScore;
      };
      return scoreQuote(b) - scoreQuote(a);
    })[0];
  }

  const flaggedCount = quotes.filter((q) => q.anomalies && q.anomalies.length > 0).length;
  const priceSpread =
    quotes.length > 1
      ? Math.max(...quotes.map((q) => q.totalAmount)) - Math.min(...quotes.map((q) => q.totalAmount))
      : 0;

  let summary = `Comparing ${quotes.length} quotation(s)`;
  if (quotes.length > 1) {
    summary += ` with a total price spread of $${priceSpread.toLocaleString()}. `;
  } else {
    summary += '. Add or select a second quotation for side-by-side benchmarking. ';
  }

  if (lowestPriceQuote && bestOverallQuote && lowestPriceQuote.id !== bestOverallQuote.id) {
    summary += `Although ${lowestPriceQuote.vendorName} shows the lowest stated price ($${lowestPriceQuote.totalAmount.toLocaleString()}), it carries ${
      lowestPriceQuote.anomalies?.length || 'compliance/discrepancy'
    } warning flag(s), so ${bestOverallQuote.vendorName} is highlighted as the best supported overall option.`;
  } else if (bestOverallQuote) {
    summary += `${bestOverallQuote.vendorName} leads on balanced landed cost ($${bestOverallQuote.totalAmount.toLocaleString()}), ${
      bestOverallQuote.deliveryDays
    }-day delivery, and clean compliance terms.`;
  } else if (eligible.length === 0) {
    summary += 'No best overall option is recommended because all selected quotations currently contain flagged warnings or missing details.';
  }

  if (flaggedCount > 0 && bestOverallQuote) {
    summary += ` (${flaggedCount} quotation(s) flagged for review.)`;
  }

  return {
    lowestPriceId: lowestPriceQuote?.id || null,
    fastestDeliveryId: fastestQuote?.id || null,
    bestOverallId: bestOverallQuote?.id || null,
    summary,
  };
}
