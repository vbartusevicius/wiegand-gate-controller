"""What only this project knows (see boardkit.project)."""

LIBRARY = "gateway"

PASSIVES = {
    ("R", "120R", "0805"): ("C17437", "UNI-ROYAL", "0805W8F1200T5E"),
    ("R", "330R", "0805"): ("C17630", "UNI-ROYAL", "0805W8F3300T5E"),
    ("R", "390R", "0805"): ("C17655", "UNI-ROYAL", "0805W8F3900T5E"),
    ("R", "470R", "0805"): ("C17710", "UNI-ROYAL", "0805W8F4700T5E"),
    ("R", "1k", "0805"): ("C17513", "UNI-ROYAL", "0805W8F1001T5E"),
    ("R", "2k2", "0805"): ("C17520", "UNI-ROYAL", "0805W8F2201T5E"),
    ("R", "3k3", "0805"): ("C26010", "UNI-ROYAL", "0805W8F3301T5E"),
    ("R", "4k7", "0805"): ("C17673", "UNI-ROYAL", "0805W8F4701T5E"),
    ("R", "5k1", "0805"): ("C27834", "UNI-ROYAL", "0805W8F5101T5E"),
    ("R", "10k", "0805"): ("C17414", "UNI-ROYAL", "0805W8F1002T5E"),
    ("R", "27k", "0805"): ("C17593", "UNI-ROYAL", "0805W8F2702T5E"),
    ("R", "33k", "0805"): ("C17633", "UNI-ROYAL", "0805W8F3302T5E"),
    ("R", "47k", "0805"): ("C17713", "UNI-ROYAL", "0805W8F4702T5E"),
    ("R", "51k", "0805"): ("C17737", "UNI-ROYAL", "0805W8F5102T5E"),
    ("R", "100k", "0805"): ("C149504", "UNI-ROYAL", "0805W8F1003T5E"),
    ("R", "150k", "0805"): ("C17470", "UNI-ROYAL", "0805W8F1503T5E"),
    ("R", "200k", "0805"): ("C17539", "UNI-ROYAL", "0805W8F2003T5E"),
    ("R", "470k", "0805"): ("C17709", "UNI-ROYAL", "0805W8F4703T5E"),
    ("C", "47p C0G 50V", "0805"): ("C14857", "Samsung", "CL21C470JBANNNC"),
    ("C", "22n 50V", "0805"): ("C1729", "Samsung", "CL21B223KBANNNC"),
    ("C", "33n 50V", "0805"): ("C1739", "FH", "0805B333K500NT"),
    ("C", "100n 50V", "0805"): ("C28233", "Samsung", "CL21B104KCFNNNE"),
    ("C", "100n 100V", "0805"): ("C28233", "Samsung", "CL21B104KCFNNNE"),
    ("C", "1u 50V", "0805"): ("C28323", "Samsung", "CL21B105KBFNNNE"),
    ("C", "2u2 100V", "1206"): ("C170101", "Samsung", "CL31B225KCHSNNE"),
    ("C", "10u 10V", "0805"): ("C15850", "Samsung", "CL21A106KAYNNNE"),
    ("C", "22u 25V", "1206"): ("C12891", "Samsung", "CL31A226KAHNNNE"),
    ("C", "47u 10V", "1206"): ("C96123", "Samsung", "CL31A476MPHNNNE"),
}

UTILITY_ITEMS = [
    {
        "item": "External 2.4 GHz U.FL Adhesive Antenna (optional, recommended)",
        "qty": 1,
        "part": "Molex 1461530200 (200 mm coax; the 100 mm 1461530100 suits plastic cabinets only)",
        "description": "Optional adhesive flex dipole; plugs into XIAO U.FL jack, routes out the ANT slot, and sticks outside metal gate cabinets (firmware Auto-selects via RSSI)",
        "source": "Mouser 538-1461530200 / Digi-Key",
        "category": "electronics",
    },
    {
        "item": "3D-printed enclosure (base + lid print plate)",
        "qty": 1,
        "part": "enclosure/print/enclosure_plate.stl (MJF PA12 or UV-stabilised ASA, white or natural: the status lights shine through it)",
        "description": "Compact 92.8 x 64.8 x 27.7 mm enclosure (108.8 mm across ears) meant for the ROGER BH30 battery bay (measure yours first)",
        "source": "JLC3DP (PA12 / ASA)",
        "category": "printed",
    },
    {
        "item": "M3 Stainless Fastener Set",
        "qty": 1,
        "part": "4x M3x20 DIN 912 / ISO 4762 socket head screws + 4x M3 hex nuts (DIN 934)",
        "description": "Secures the enclosure lid to base through the 4 corner bosses",
        "source": "Local hardware / McMaster-Carr",
        "category": "utility",
    },
]


def derived(variant):
    from blocks import mcu_xiao  # the blocks import this file through common

    return {"mcu_pins": mcu_xiao.MCU_PINS}


def assembly_parts(variant, spec, parts):
    boards = spec["variants"][variant]["boards"]
    hand_by_mpn = {}
    for b in boards:
        for p in parts[b]:
            if p["assembly"] == "hand":
                entry = hand_by_mpn.setdefault(p["mpn"], {"p": p, "locs": []})
                entry["locs"].append(f"{b} {p['ref']}")
    items = []
    if "102010636" in hand_by_mpn:
        locs = ", ".join(hand_by_mpn["102010636"]["locs"])
        items.append(
            {
                "item": "MCU module (socketed)",
                "qty": len(hand_by_mpn["102010636"]["locs"]),
                "part": "ONE of: Seeed Studio XIAO ESP32C6 Pre-Soldered (SKU 102010636), or plain XIAO ESP32C6 (SKU 113991254, two loose 1x7 headers included)",
                "description": f"Plugs into two 1x7 2.54 mm female sockets ({locs}). Plain version: solder its headers first, pins down. Both versions: trim the pins to 3.5 mm (2.7-4.0) below the black plastic",
                "source": "Digi-Key 1597-102010636-ND / Mouser / Seeed Studio",
                "category": "electronics",
            }
        )
        items.append(
            {
                "item": "XIAO sockets (hand-soldered)",
                "qty": 2 * len(hand_by_mpn["102010636"]["locs"]),
                "part": "Samtec CES-107-01-G-S, or CES-107-02-G-S with its tails cut (1x7 2.54 mm female header, 5.08 mm tall; any plating)",
                "description": f"Female sockets soldered onto {locs}. Cut the -02 tails to 2.5 mm or less under the board",
                "source": "Mouser 200-CES10702GS / Digi-Key",
                "category": "electronics",
            }
        )
    items.extend(UTILITY_ITEMS)
    return items
