import unittest
from fastapi import HTTPException
from app.schemas.sourcing import ImportInput
from app.services.catalogue import import_catalogue

class EmptyRows:
    def scalars(self): return self
    def all(self): return []
    def scalar(self): return None

class PreviewConnection:
    def execute(self, *_): return EmptyRows()

class CatalogueImportTests(unittest.TestCase):
    def test_preview_accepts_existing_scenario_columns_without_verifying_offer(self):
        contents = 'companyName,itemName,referenceNumber,unitPrice,quoteQuantity,currency,validityDate\nApex,Office Monitor,APX-1,9000,5,INR,2028-12-31\n'
        preview = import_catalogue(PreviewConnection(), ImportInput(csv_text=contents))
        self.assertEqual(preview['imported'], 0)
        self.assertEqual(preview['rows'][0]['status'], 'pending')
        self.assertIn('stock', preview['rows'][0]['missing'])

    def test_missing_identity_is_reported_before_import(self):
        preview = import_catalogue(PreviewConnection(), ImportInput(csv_text='companyName,itemName,referenceNumber\n,Monitor,REF-1\n'))
        self.assertEqual(preview['rows'][0]['status'], 'invalid')
        with self.assertRaises(HTTPException):
            import_catalogue(PreviewConnection(), ImportInput(csv_text='companyName,itemName,referenceNumber\n,Monitor,REF-1\n', mode='import'))

if __name__ == '__main__': unittest.main()
