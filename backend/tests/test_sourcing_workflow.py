from datetime import date, timedelta
from decimal import Decimal
import unittest

from app.schemas.sourcing import Candidate, OfferTerms
from app.services.sourcing import inspect_candidate, quote_values


class SourcingWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.today = date.today()
        self.request = {
            "itemName": "Office Monitor", "currency": "INR", "deliveryLocation": "Lab",
            "requiredDeliveryDate": (self.today + timedelta(days=10)).isoformat(),
            "specifications": ["HDMI"],
        }
        self.terms = OfferTerms(
            unitPrice=Decimal("9000"), quantity=5, stock=5,
            tax=Decimal("0"), shipping=Decimal("100"), currency="INR",
            deliveryDays=5, paymentTerms="Net 30", source="quote-A",
            location="Lab", specifications="Office Monitor HDMI",
            validUntil=self.today + timedelta(days=30),
        )

    def candidate(self, **kwargs):
        return Candidate(key="offer-A", vendor_id="VND-A", vendor_name="Apex", item="Office Monitor",
                         terms=self.terms.model_copy(update=kwargs), verified=True)

    def test_current_confirmed_offer_is_usable_with_exact_total(self):
        candidate = self.candidate()
        self.assertTrue(inspect_candidate(candidate, self.request, 5, self.today))
        self.assertEqual(quote_values(candidate)["stated_total"], Decimal("45100"))

    def test_unverified_and_expired_offers_do_not_auto_run(self):
        candidate = self.candidate(validUntil=self.today - timedelta(days=1))
        self.assertFalse(inspect_candidate(candidate, self.request, 5, self.today))
        self.assertIn("validUntil", candidate.missing)
        candidate = self.candidate()
        candidate.verified = False
        self.assertFalse(inspect_candidate(candidate, self.request, 5, self.today))

    def test_scope_changes_require_new_confirmation(self):
        for changed in (self.candidate(quantity=4), self.candidate(stock=4),
                        self.candidate(currency="USD"), self.candidate(deliveryDays=15),
                        self.candidate(location="HQ"), self.candidate(specifications="Office Monitor")):
            self.assertFalse(inspect_candidate(changed, self.request, 5, self.today))
            self.assertTrue(changed.missing)

    def test_offer_does_not_require_location_when_request_has_none(self):
        request = {**self.request, "deliveryLocation": ""}
        candidate = self.candidate()
        self.assertTrue(inspect_candidate(candidate, request, 5, self.today))

    def test_per_unit_indian_offer_supports_flexible_qty_gst_and_pan_india(self):
        offer = Candidate(
            key="offer-IN",
            vendor_id="VND-IN-0001",
            vendor_name="Aarav Infotech Pvt. Ltd.",
            item="business laptop",
            terms=OfferTerms(
                unitPrice=Decimal("50000"),
                quantity=None,
                minQuantity=1,
                pricingMode="per_unit",
                taxRatePercent=Decimal("18"),
                stock=25,
                shipping=Decimal("500"),
                deliveryDays=4,
                paymentTerms="Net 30",
                validUntil=self.today + timedelta(days=30),
                currency="INR",
                source="CAT-IN-0001-01.pdf",
                location="Pan-India",
                specifications="16GB RAM 512GB SSD",
            ),
            verified=True,
        )
        req = {
            "itemName": "Business Laptop",
            "currency": "INR",
            "deliveryLocation": "Bengaluru",
            "requiredDeliveryDate": (self.today + timedelta(days=10)).isoformat(),
            "specifications": ["16GB RAM"],
        }
        self.assertTrue(inspect_candidate(offer, req, 10, self.today))
        quoted = quote_values(offer, requested_quantity=10)
        self.assertEqual(quoted["tax_amount"], Decimal("90000.00"))
        self.assertEqual(quoted["stated_total"], Decimal("590500.00"))


if __name__ == "__main__":
    unittest.main()
