"""Reset procurement tables and seed 200 Indian vendors, multi-spec INR offers, and inventory."""
from __future__ import annotations

import json
import random
from datetime import date
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import text

from app.db.session import get_engine
from app.schemas.sourcing import OfferTerms

SEED = 20261210

PREFIXES = [
    "Aarav", "Agni", "Akash", "Amrit", "Anand", "Arjun", "Arya", "Ashoka",
    "Bharat", "Bhaskar", "Chanakya", "Chola", "Deccan", "Dev", "Dharma", "Disha",
    "Ekta", "Ganga", "Garuda", "Godavari", "Himgiri", "Indra", "Indus", "Ishaan",
    "Jaya", "Kailash", "Kalyani", "Kashi", "Kaveri", "Konark", "Krishna", "Lakshmi",
    "Madhav", "Magadha", "Malabar", "Maratha", "Maurya", "Megh", "Nanda", "Narmada",
    "Navaratna", "Neelgiri", "Nirman", "Ojas", "Pallava", "Pragati", "Prakash", "Pratham",
    "Raghav", "Rajputana", "Rama", "Ratna", "Sahyadri", "Sankalp", "Saraswati", "Satpura",
    "Shakti", "Shivalik", "Siddha", "Sindhu", "Surya", "Swadeshi", "Takshila", "Tara",
    "Trishul", "Uday", "Ujjwal", "Uttam", "Vaibhav", "Vande", "Varuna", "Vayu",
    "Vedant", "Vijaya", "Vikram", "Vindhya", "Vishwa", "Yamuna", "Yash", "Yuga",
]

CORES = [
    "Infotech", "Techmart", "Systems", "Peripherals", "Microsystems", "Solutions",
    "Enterprises", "Networks", "Digital", "Equipments", "Instruments", "Workspace",
    "Cloudworks", "Cybernetics", "Hardware", "Electronics", "Distributors", "Supplies",
    "Automation", "Controls",
]

SUFFIXES = ["Pvt. Ltd.", "LLP", "India Pvt. Ltd.", "Technologies", "Corp"]

FIRST_NAMES = [
    "Aarav", "Aditi", "Akshay", "Ananya", "Ankit", "Arjun", "Bhavna", "Deepak",
    "Divya", "Gaurav", "Harsh", "Ishita", "Karan", "Kavita", "Manish", "Meera",
    "Neha", "Nikhil", "Pooja", "Pranav", "Priya", "Rahul", "Rajesh", "Ritu",
    "Rohan", "Sakshi", "Sanjay", "Shruti", "Siddharth", "Sneha", "Suresh", "Tanvi",
    "Varun", "Vikram", "Vivek",
]

LAST_NAMES = [
    "Agarwal", "Banerjee", "Bhatt", "Chatterjee", "Deshmukh", "Gupta", "Iyer",
    "Jain", "Joshi", "Kapoor", "Kulkarni", "Malhotra", "Mehta", "Mishra",
    "Mukherjee", "Nair", "Pandey", "Patel", "Rao", "Reddy", "Sen", "Sharma",
    "Singhania", "Subramanian", "Tiwari", "Verma",
]

CITIES = [
    ("Bengaluru", "Karnataka", "29", "560001", "Outer Ring Road, Bellandur"),
    ("Mumbai", "Maharashtra", "27", "400093", "Andheri East, MIDC Tech Park"),
    ("Pune", "Maharashtra", "27", "411057", "Hinjewadi Phase 2, Rajiv Gandhi Infotech Park"),
    ("Hyderabad", "Telangana", "36", "500081", "HITEC City, Madhapur"),
    ("Noida", "Uttar Pradesh", "09", "201301", "Sector 62, Institutional Area"),
    ("Gurugram", "Haryana", "06", "122002", "Cyber Hub, DLF Phase 2"),
    ("Chennai", "Tamil Nadu", "33", "600096", "OMR, Perungudi IT Corridor"),
    ("Varanasi", "Uttar Pradesh", "09", "221005", "Lanka Industrial Estate, Sigra"),
    ("Ahmedabad", "Gujarat", "24", "380015", "SG Highway, Prahlad Nagar"),
    ("Kolkata", "West Bengal", "19", "700091", "Salt Lake Sector V"),
    ("Jaipur", "Rajasthan", "08", "302022", "Sitapura Industrial Area"),
    ("Kochi", "Kerala", "32", "682042", "Infopark Phase 1, Kakkanad"),
]

CATEGORIES = [
    "IT Infrastructure",
    "Cloud & Networking",
    "R&D Equipment",
    "Workplace & Facilities",
    "Cybersecurity & Access",
    "Software & SaaS",
    "Other",
]

PAYMENT_TERMS = ["Net 30", "Net 45", "Net 15", "50% Advance / 50% Delivery"]

# Item catalogue: (item_name, category, base_unit_price_inr, gst_percent, spec_variants)
ITEMS = [
    ("Business Laptop", "IT Infrastructure", 56000, 18, [
        "16GB RAM 512GB SSD Intel Core i5 14-inch FHD",
        "16GB RAM 512GB SSD Ryzen 5 14-inch IPS",
        "32GB RAM 1TB SSD Intel Core i7 14-inch QHD",
        "8GB RAM 256GB SSD Intel Core i3 14-inch",
    ]),
    ("Office Monitor 27-inch", "IT Infrastructure", 17500, 18, [
        "27-inch QHD IPS HDMI USB-C 100Hz",
        "27-inch 4K UHD IPS USB-C 65W PD HDMI",
        "27-inch FHD IPS HDMI VGA 75Hz",
    ]),
    ("USB-C 65W Dock", "IT Infrastructure", 5400, 18, [
        "Dual-4K HDMI 65W USB-C PD Gigabit Ethernet",
        "Single-4K HDMI 65W USB-C PD 3x USB-A",
        "HDMI VGA Ethernet 45W USB-C",
    ]),
    ("AI Compute Workstation", "IT Infrastructure", 285000, 18, [
        "Dual RTX 4090 128GB ECC RAM 2TB NVMe",
        "Single RTX 4080 64GB RAM 1TB NVMe",
    ]),
    ("Wireless Keyboard & Mouse Combo", "IT Infrastructure", 1950, 18, [
        "Bluetooth 5.1 Multi-Device Rechargeable Silent",
        "2.4GHz USB Dongle Ergonomic Full-Size",
    ]),
    ("External NVMe SSD 2TB", "IT Infrastructure", 13200, 18, [
        "USB 3.2 Gen 2x2 2000MB/s IP65 Rugged",
        "USB 3.2 Gen 2 1050MB/s Aluminium",
    ]),
    ("Managed Gigabit Switch 24-Port", "Cloud & Networking", 24500, 18, [
        "24-Port PoE+ 370W 4x SFP+ L2+ VLAN",
        "24-Port Non-PoE 4x SFP L2 Managed VLAN",
    ]),
    ("8-Port Managed Switch", "Cloud & Networking", 6800, 18, [
        "8-Port Gigabit PoE+ VLAN Fanless Metal",
        "8-Port Gigabit Smart Managed VLAN",
    ]),
    ("Enterprise Wi-Fi 6E Access Point", "Cloud & Networking", 18500, 18, [
        "Tri-Band Wi-Fi 6E 2.5G PoE+ Ceiling Mount",
        "Dual-Band Wi-Fi 6 PoE Indoor",
    ]),
    ("Cat6A Shielded Cable Box 305m", "Cloud & Networking", 12400, 18, [
        "LSZH Pure Bare Copper 10G 500MHz",
        "PVC Stranded Copper 10G",
    ]),
    ("Rack Mount UPS 3kVA", "Cloud & Networking", 41000, 18, [
        "3kVA Online Double-Conversion Pure Sine LCD",
        "3kVA Line-Interactive Tower/Rack",
    ]),
    ("Bench Digital Multimeter", "R&D Equipment", 16800, 18, [
        "6.5-Digit True-RMS USB LAN SCPI Calibration",
        "4.5-Digit True-RMS Backlit Bench",
    ]),
    ("Digital Storage Oscilloscope", "R&D Equipment", 38500, 18, [
        "100MHz 4-Channel 1GSa/s 7-inch Display",
        "50MHz 2-Channel 500MSa/s USB",
    ]),
    ("Programmable DC Power Supply", "R&D Equipment", 14200, 18, [
        "0-30V 10A Dual-Channel Low-Ripple USB",
        "0-30V 5A Single-Channel Digital",
    ]),
    ("ESD Soldering Rework Station", "R&D Equipment", 8900, 18, [
        "700W Digital Hot Air + Soldering Iron ESD-Safe",
        "60W Temperature-Controlled Iron Only",
    ]),
    ("Ergonomic Mesh Office Chair", "Workplace & Facilities", 12800, 18, [
        "High-Back Breathable Mesh Lumbar Support 4D Armrests",
        "Mid-Back Mesh Fixed Armrests",
    ]),
    ("Height Adjustable Standing Desk", "Workplace & Facilities", 27500, 18, [
        "Dual-Motor Electric 150x75cm Memory Preset",
        "Single-Motor Electric 120x60cm",
    ]),
    ("Conference Room 4K Webcam", "Workplace & Facilities", 14500, 18, [
        "4K Auto-Framing 120-deg Wide Angle Dual Mic",
        "1080p Wide Angle USB",
    ]),
    ("Laser Multifunction Printer", "Workplace & Facilities", 24900, 18, [
        "Auto-Duplex Wi-Fi ADF Print-Scan-Copy 35ppm",
        "Mono Laser Print-Scan USB 28ppm",
    ]),
    ("Next-Gen Firewall Appliance", "Cybersecurity & Access", 88000, 18, [
        "10Gbps Throughput IPS/IDS VPN 3-Year Hardware",
        "2Gbps Small Office UTM Firewall",
    ]),
    ("Hardware Security Key FIDO2", "Cybersecurity & Access", 4200, 18, [
        "USB-C NFC FIDO2 WebAuthn FIPS 140-3",
        "USB-A FIDO2 Basic",
    ]),
    ("Biometric Door Access Terminal", "Cybersecurity & Access", 11200, 18, [
        "Fingerprint RFID Card TCP/IP PoE Attendance",
        "RFID Proximity Card Only",
    ]),
    ("Endpoint Security Annual License", "Software & SaaS", 1850, 18, [
        "EDR Cloud Console Threat Hunting 1-Year Per-Seat",
        "Standard Endpoint Antivirus 1-Year Per-Seat",
    ]),
    ("Team Collaboration Suite License", "Software & SaaS", 5800, 18, [
        "Enterprise SSO eDiscovery Cloud Storage 1-Year",
        "Business Standard 1-Year Per-User",
    ]),
    ("Barcode Thermal Label Printer", "Other", 14800, 18, [
        "300DPI Direct Thermal/Transfer USB Ethernet",
        "203DPI Direct Thermal USB",
    ]),
    ("Industrial Heavy-Duty Shredder", "Other", 18500, 18, [
        "Cross-Cut 20-Sheet 40L Bin Continuous Duty",
        "Strip-Cut 12-Sheet 22L Bin",
    ]),
]

INVENTORY_SEED = [
    ("SKU-IN-LAP-01", "Business Laptop", "IT Infrastructure", "Standard enterprise 14-inch laptop", 0, 0, 5, 56000, "Bengaluru Central Stockroom"),
    ("SKU-IN-MON-27", "Office Monitor 27-inch", "IT Infrastructure", "27-inch IPS office display", 0, 0, 4, 17500, "Bengaluru Central Stockroom"),
    ("SKU-IN-DCK-65", "USB-C 65W Dock", "IT Infrastructure", "65W USB-C docking station with HDMI", 3, 1, 2, 5400, "Bengaluru Central Stockroom"),
    ("SKU-IN-KBD-01", "Wireless Keyboard & Mouse Combo", "IT Infrastructure", "Wireless input peripheral kit", 45, 5, 10, 1950, "Mumbai Regional Warehouse"),
    ("SKU-IN-SW24-01", "Managed Gigabit Switch 24-Port", "Cloud & Networking", "24-port L2+ managed rack switch", 0, 0, 2, 24500, "Hyderabad DC Store"),
    ("SKU-IN-SW08-01", "8-Port Managed Switch", "Cloud & Networking", "8-port gigabit managed switch", 1, 0, 2, 6800, "Hyderabad DC Store"),
    ("SKU-IN-UPS-3K", "Rack Mount UPS 3kVA", "Cloud & Networking", "3kVA online rack UPS", 0, 0, 1, 41000, "Noida Hub Store"),
    ("SKU-IN-DMM-01", "Bench Digital Multimeter", "R&D Equipment", "True-RMS bench multimeter", 0, 0, 2, 16800, "Pune R&D Lab Store"),
    ("SKU-IN-OSC-01", "Digital Storage Oscilloscope", "R&D Equipment", "100MHz 4-channel oscilloscope", 1, 1, 1, 38500, "Pune R&D Lab Store"),
    ("SKU-IN-CHR-01", "Ergonomic Mesh Office Chair", "Workplace & Facilities", "High-back ergonomic office chair", 2, 0, 5, 12800, "Gurugram Facilities Store"),
    ("SKU-IN-PRT-01", "Laser Multifunction Printer", "Workplace & Facilities", "Duplex Wi-Fi laser MFP", 0, 0, 1, 24900, "Chennai Office Store"),
    ("SKU-IN-FWL-01", "Next-Gen Firewall Appliance", "Cybersecurity & Access", "Enterprise NGFW appliance", 0, 0, 1, 88000, "Bengaluru Central Stockroom"),
    ("SKU-IN-FIDO-2", "Hardware Security Key FIDO2", "Cybersecurity & Access", "FIDO2 USB-C security token", 60, 10, 15, 4200, "Bengaluru Central Stockroom"),
    ("SKU-IN-LBL-01", "Barcode Thermal Label Printer", "Other", "300DPI thermal barcode printer", 0, 0, 2, 14800, "Mumbai Regional Warehouse"),
]


def _make_gstin(rng: random.Random, state_code: str, company: str) -> str:
    letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    pan_prefix = "".join(c for c in company.upper() if c.isalpha())[:4].ljust(4, "A")
    pan_mid = f"{rng.randint(1000, 9999)}{rng.choice(letters)}"
    return f"{state_code}AAB{pan_prefix[:2]}{pan_mid}1Z{rng.choice('123456789ABCDEFGH')}"


def seed_all() -> tuple[int, int, int]:
    rng = random.Random(SEED)
    used_names: set[str] = set()
    vendor_rows = []
    vendor_meta = []

    idx = 0
    while len(vendor_rows) < 200:
        prefix = PREFIXES[idx % len(PREFIXES)]
        core = CORES[(idx // len(PREFIXES) + rng.randint(0, 4)) % len(CORES)]
        suffix = SUFFIXES[(idx + rng.randint(0, 2)) % len(SUFFIXES)]
        idx += 1
        company = f"{prefix} {core} {suffix}"
        if company in used_names:
            continue
        used_names.add(company)

        num = len(vendor_rows) + 1
        vendor_id = f"VND-IN-{num:04d}"
        record_id = str(uuid4())
        category = CATEGORIES[(num - 1) % len(CATEGORIES)]
        city, state, state_code, pin, street = CITIES[(num - 1) % len(CITIES)]
        contact = f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"
        slug = re_slug(company)
        email = f"sales@{slug}.in"
        phone = f"+91 {rng.choice(['98', '99', '97', '96', '91', '88'])}{rng.randint(10000000, 99999999)}"
        address = f"Plot {rng.randint(12, 420)}, {street}, {city}, {state} - {pin}"
        website = f"https://{slug}.in"
        gst = _make_gstin(rng, state_code, company)
        payment_terms = rng.choice(PAYMENT_TERMS)
        avg_days = rng.randint(2, 10)
        delivery_time = f"{avg_days}-{avg_days + 2} business days"

        roll = rng.random()
        if roll < 0.82:
            v_status = "Active"
        elif roll < 0.92:
            v_status = "Under Review"
        else:
            v_status = "Inactive"

        total_orders = rng.randint(12, 110)
        reliability = round(rng.uniform(82.0, 98.5), 2)
        successful = min(total_orders, round(total_orders * reliability / 100.0))
        notes = f"Registered Indian supplier in {city} ({category}). GSTIN verified format."

        payload = {
            "_id": record_id,
            "id": vendor_id,
            "vendorId": vendor_id,
            "companyName": company,
            "contactPerson": contact,
            "email": email,
            "phone": phone,
            "address": address,
            "city": city,
            "state": state,
            "category": category,
            "website": website,
            "gstNumber": gst,
            "paymentTerms": payment_terms,
            "deliveryTime": delivery_time,
            "status": v_status,
            "notes": notes,
            "reliabilityScore": reliability,
            "totalOrders": total_orders,
            "successfulDeliveries": successful,
            "averageDeliveryDays": avg_days,
        }
        vendor_rows.append(
            {
                "id": record_id,
                "vendor_id": vendor_id,
                "company_name": company,
                "category": category,
                "status": v_status,
                "contact_person": contact,
                "email": email,
                "phone": phone,
                "address": address,
                "website": website,
                "gst_number": gst,
                "payment_terms": payment_terms,
                "delivery_time": delivery_time,
                "notes": notes,
                "reliability_score": Decimal(str(reliability)),
                "total_orders": total_orders,
                "payload": json.dumps(payload),
            }
        )
        vendor_meta.append((vendor_id, category, city, payment_terms, avg_days, v_status))

    offer_rows = []
    # Guarantee rich competition: every vendor carries all items in its primary category
    # plus 12 additional cross-category items (~16-18 offers per vendor = ~3,300+ multi-spec offers).
    for v_idx, (vendor_id, v_cat, v_city, v_pay, v_days, v_status) in enumerate(vendor_meta):
        primary_items = [item for item in ITEMS if item[1] == v_cat]
        other_items = [item for item in ITEMS if item[1] != v_cat]
        selected_items = primary_items + rng.sample(other_items, k=min(13, len(other_items)))

        for item_idx, (item_name, _icat, base_price, gst_rate, variants) in enumerate(selected_items):
            spec = variants[(v_idx + item_idx) % len(variants)]
            # Higher-spec variant gets realistic price multiplier
            spec_multiplier = Decimal("1.00")
            if "32GB" in spec or "4K" in spec or "Dual RTX 4090" in spec or "10Gbps" in spec:
                spec_multiplier = Decimal("1.35")
            elif "8GB" in spec or "Non-PoE" in spec or "Single" in spec or "Mid-Back" in spec:
                spec_multiplier = Decimal("0.85")

            # Inactive vendors occasionally quote slightly cheaper so Compliance filtering is visible in demos!
            discount_factor = Decimal(str(round(rng.uniform(0.84, 0.92) if v_status == "Inactive" else rng.uniform(0.90, 1.15), 3)))
            unit_price = (Decimal(base_price) * spec_multiplier * discount_factor).quantize(Decimal("1."))
            shipping = Decimal(rng.choice([0, 250, 450, 750, 1200]))
            stock = rng.choice([12, 20, 35, 50, 80, 120]) if rng.random() > 0.08 else rng.randint(1, 4)
            delivery_days = max(1, v_days + rng.randint(-1, 4))
            warranty = rng.choice([12, 24, 36])
            location = "Pan-India" if rng.random() < 0.85 else v_city
            ref = f"CAT-IN-{v_idx + 1:04d}-{item_idx + 1:02d}"

            terms = OfferTerms(
                unitPrice=unit_price,
                quantity=None,
                minQuantity=1,
                pricingMode="per_unit",
                taxRatePercent=Decimal(str(gst_rate)),
                tax=None,
                stock=stock,
                shipping=shipping,
                deliveryDays=delivery_days,
                paymentTerms=v_pay,
                validUntil=date(2027, 12, 31),
                currency="INR",
                source=f"{ref}.pdf",
                location=location,
                specifications=spec,
                warrantyMonths=warranty,
            )
            offer_rows.append(
                {
                    "vendor_id": vendor_id,
                    "item_key": item_name.lower(),
                    "reference": ref,
                    "terms": terms.model_dump_json(),
                    "verified": True,
                }
            )

    inv_rows = []
    for sku, name, cat, desc, avail, resv, min_lvl, price, loc in INVENTORY_SEED:
        ev = f"inventory:{sku}"
        payload = {
            "id": f"INV-{sku}",
            "sku": sku,
            "productName": name,
            "category": cat,
            "description": desc,
            "unitOfMeasurement": "Units",
            "availableQuantity": avail,
            "reservedQuantity": resv,
            "minimumStockLevel": min_lvl,
            "unitPrice": price,
            "storageLocation": loc,
            "supplierName": "",
            "evidenceReference": ev,
            "lastUpdated": date.today().isoformat(),
        }
        inv_rows.append(
            {
                "sku": sku,
                "name": name,
                "cat": cat,
                "desc": desc,
                "avail": avail,
                "resv": resv,
                "min_lvl": min_lvl,
                "price": Decimal(str(price)),
                "loc": loc,
                "ev": ev,
                "payload": json.dumps(payload),
            }
        )

    with get_engine().begin() as conn:
        conn.execute(
            text(
                """TRUNCATE public.procurement_workflows, public.supplier_quotes,
                   public.supplier_offers, public.purchase_requests,
                   public.inventory_items, public.vendors
                   RESTART IDENTITY CASCADE"""
            )
        )
        conn.execute(
            text(
                """INSERT INTO public.vendors
                (id, vendor_id, company_name, category, status, contact_person, email, phone,
                 address, website, gst_number, payment_terms, delivery_time, notes,
                 reliability_score, total_orders, payload)
                VALUES (:id, :vendor_id, :company_name, :category, :status, :contact_person,
                 :email, :phone, :address, :website, :gst_number, :payment_terms,
                 :delivery_time, :notes, :reliability_score, :total_orders, CAST(:payload AS jsonb))"""
            ),
            vendor_rows,
        )
        conn.execute(
            text(
                """INSERT INTO public.supplier_offers (vendor_id, item_key, reference, terms, verified)
                VALUES (:vendor_id, :item_key, :reference, CAST(:terms AS jsonb), :verified)"""
            ),
            offer_rows,
        )
        conn.execute(
            text(
                """INSERT INTO public.inventory_items
                (sku, product_name, category, description, unit_of_measurement,
                 available_quantity, reserved_quantity, minimum_stock_level, unit_price,
                 storage_location, supplier_name, evidence_reference, payload)
                VALUES (:sku, :name, :cat, :desc, 'Units', :avail, :resv, :min_lvl, :price,
                 :loc, '', :ev, CAST(:payload AS jsonb))"""
            ),
            inv_rows,
        )

    return len(vendor_rows), len(offer_rows), len(inv_rows)


def re_slug(name: str) -> str:
    cleaned = "".join(ch.lower() if ch.isalnum() else "" for ch in name)
    return cleaned[:24] or "supplier"


if __name__ == "__main__":
    vendors_n, offers_n, inv_n = seed_all()
    print(f"Seeded {vendors_n} Indian vendors, {offers_n} multi-spec INR offers, {inv_n} inventory items.")
