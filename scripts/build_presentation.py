"""Build repeatable storefront metadata from immutable academic product IDs."""

import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DESTINATION = ROOT / "datasets" / "presentation" / "catalog.json"

# The model names identify real product families. Variants state a supported
# commercial configuration or a demo pack size, independent of the source row.
FAMILIES = [
    [
        "Lenovo|ThinkPad T14 Gen 5", "Apple|MacBook Air 13-inch (M3)", "ASUS|ROG Strix G16",
        "Dell|XPS 13", "HP|EliteBook 840 G11", "Acer|Swift Go 14",
        "Microsoft|Surface Laptop 6", "Lenovo|Yoga Slim 7", "ASUS|Zenbook 14 OLED",
    ],
    [
        "Samsung|Galaxy S24 Ultra", "Apple|iPhone 15 Pro", "Google|Pixel 8",
        "Samsung|Galaxy S24", "OnePlus|12", "Motorola|Edge 50 Pro",
        "Google|Pixel 8a", "Apple|iPhone 15", "Xiaomi|14",
    ],
    [
        "Sony|DualSense Wireless Controller", "Microsoft|Xbox Wireless Controller",
        "Nintendo|Switch Pro Controller", "8BitDo|Ultimate Bluetooth Controller",
        "Logitech|F310 Gamepad", "Razer|Wolverine V2", "Turtle Beach|Recon Controller",
        "PowerA|Enhanced Wired Controller for Xbox", "Nacon|Revolution 5 Pro",
    ],
    [
        "Sony|WH-1000XM5", "Bose|QuietComfort Ultra Headphones", "Sennheiser|Momentum 4 Wireless",
        "JBL|Tour One M2", "Sony|WH-CH720N", "Audio-Technica|ATH-M50xBT2",
        "Marshall|Monitor II A.N.C.", "Beats|Studio Pro", "Bowers & Wilkins|Px7 S2e",
    ],
    [
        "JBL|Flip 6", "Bose|SoundLink Flex", "Sony|SRS-XE200",
        "Marshall|Emberton II", "JBL|Charge 5", "Ultimate Ears|BOOM 3",
        "Anker|Soundcore Motion+", "Sony|ULT FIELD 1", "Marshall|Willen II",
    ],
    [
        "Patagonia|Torrentshell 3L Jacket", "The North Face|Antora Jacket", "Columbia|Watertight II Jacket",
        "Arc’teryx|Beta Jacket", "Patagonia|Better Sweater Fleece Jacket", "Mammut|Convey Tour HS Hooded Jacket",
        "The North Face|Resolve 2 Jacket", "Rab|Downpour Eco Jacket", "Helly Hansen|Seven J Jacket",
    ],
    [
        "Nike|Air Max 270", "Adidas|Ultraboost 1.0", "New Balance|Fresh Foam X 1080v13",
        "ASICS|GEL-KAYANO 30", "Nike|Pegasus 40", "Brooks|Ghost 15",
        "HOKA|Clifton 9", "On|Cloud 5", "Saucony|Ride 17",
    ],
    [
        "Nike|Brasilia Training Backpack", "Adidas|Power Backpack", "Puma|Phase Backpack",
        "Under Armour|Hustle 5.0 Backpack", "Osprey|Daylite Plus", "Deuter|Speed Lite 21",
        "The North Face|Borealis", "Deuter|Giga", "Salomon|Trailblazer 20",
    ],
    [
        "Ace Books|Dune", "Orbit|Leviathan Wakes", "Del Rey|The Martian",
        "Penguin Books|Pride and Prejudice", "Penguin Books|Nineteen Eighty-Four", "HarperCollins|The Hobbit",
        "HarperCollins|The Alchemist", "O’Reilly|Designing Data-Intensive Applications", "No Starch Press|The Rust Programming Language",
    ],
    [
        "IKEA|TÄRNABY Table Lamp", "IKEA|FADO Table Lamp", "IKEA|TOKABO Table Lamp",
        "IKEA|TERTIAL Work Lamp", "Anglepoise|Original 1227 Desk Lamp", "Anglepoise|Type 75 Desk Lamp",
        "Flos|Bellhop Table Lamp", "Louis Poulsen|Panthella 160 Portable", "Philips Hue|Go Portable Table Lamp",
    ],
    [
        "De’Longhi|Dedica EC685", "Breville|Bambino Plus", "Smeg|DCF02 Drip Coffee Machine",
        "Philips|Series 2200 Espresso Machine", "Moccamaster|KBG Select", "Braun|MultiServe Coffee Maker",
        "De’Longhi|Magnifica S", "Nespresso|Vertuo Pop", "Melitta|Look V Therm Timer",
    ],
    [
        "CeraVe|Hydrating Cleanser", "La Roche-Posay|Toleriane Double Repair Face Moisturizer",
        "The Ordinary|Niacinamide 10% + Zinc 1%", "The Inkey List|Hyaluronic Acid Serum",
        "Avène|Cicalfate+ Restorative Protective Cream", "Bioderma|Sensibio H2O",
        "Vichy|Minéral 89", "Clinique|Dramatically Different Moisturizing Lotion+", "Neutrogena|Hydro Boost Water Gel",
    ],
    [
        "Logitech|MX Master 3S", "Apple|Magic Mouse", "Microsoft|Surface Arc Mouse",
        "Logitech|MX Anywhere 3S", "Razer|Pro Click Mini", "ASUS|ROG Keris Wireless AimPoint",
        "Logitech|Signature M650", "Razer|DeathAdder V3 Pro", "Microsoft|Bluetooth Mouse",
    ],
    [
        "Moleskine|Classic Notebook", "Leuchtturm1917|Medium A5 Hardcover Notebook", "Rhodia|Webnotebook",
        "Dingbats|Wildlife A5+ Hardcover Notebook", "Lamy|Hardcover Notebook", "PAPERBLANKS|Black Moroccan Notebook",
        "Moleskine|Smart Writing Notebook", "Leuchtturm1917|Bullet Journal Edition 2", "Oxford|Black n’ Red Hardcover Notebook",
    ],
    [
        "Apple|Apple Watch Series 9", "Samsung|Galaxy Watch6", "Garmin|Venu 3",
        "Google|Pixel Watch 2", "Garmin|Forerunner 265", "Amazfit|GTR 4",
        "Huawei|Watch GT 4", "Samsung|Galaxy Watch6 Classic", "Fitbit|Sense 2",
    ],
]

KINDS = [
    ("Computers", "Informatique", "Laptop", "Ordinateur portable", "Everyday work, study and travel.", "Pour le travail, les études et les déplacements."),
    ("Smartphones", "Smartphones", "Smartphone", "Smartphone", "Mobile essentials in a pocket-size format.", "L’essentiel de la téléphonie dans un format de poche."),
    ("Gaming", "Jeux vidéo", "Game controller", "Manette de jeu", "A dedicated controller for comfortable play.", "Une manette dédiée pour jouer confortablement."),
    ("Audio", "Audio", "Over-ear headphones", "Casque circum-aural", "Wireless listening with over-ear cushions.", "Écoute sans fil avec coussinets enveloppants."),
    ("Electronics", "Électronique", "Portable speaker", "Enceinte portable", "Portable audio for listening at home or on the go.", "Le son nomade, à domicile ou en déplacement."),
    ("Clothing", "Vêtements", "Outdoor jacket", "Veste de plein air", "An outer layer for everyday outings.", "Une couche extérieure pour les sorties du quotidien."),
    ("Shoes", "Chaussures", "Lace-up sneaker", "Basket à lacets", "A low-top design with a lace-up fit.", "Une coupe basse avec un maintien à lacets."),
    ("Sports", "Sport", "Sports backpack", "Sac à dos de sport", "A hands-free carry option for sports and travel.", "Un sac pratique pour le sport et les déplacements."),
    ("Books", "Livres", "Printed book", "Livre imprimé", "A printed edition for your own library or for gifting.", "Une édition imprimée pour votre bibliothèque ou pour offrir."),
    ("Home", "Maison", "Table lamp", "Lampe de table", "Accent lighting for a desk, shelf or nightstand.", "Un éclairage d’appoint pour un bureau, une étagère ou une table de nuit."),
    ("Kitchen", "Cuisine", "Coffee brewer", "Machine à café", "Prepare coffee with a dedicated countertop appliance.", "Préparez votre café avec un appareil de comptoir dédié."),
    ("Beauty", "Beauté", "Skincare product", "Soin de la peau", "Follow the manufacturer’s directions for this skincare product.", "Suivez les instructions du fabricant pour utiliser ce soin."),
    ("Accessories", "Accessoires", "Wireless mouse", "Souris sans fil", "A wireless pointing device for a computer setup.", "Un dispositif de pointage sans fil pour votre ordinateur."),
    ("Office", "Bureau", "Hardcover notebook", "Carnet à couverture rigide", "A bound notebook for writing and planning.", "Un carnet relié pour écrire et organiser vos idées."),
    ("Smartwatches", "Montres connectées", "Smartwatch", "Montre connectée", "Wearable functions in a wristwatch format.", "Des fonctions connectées au format montre-bracelet."),
]

BRAND_COPY = {
    "Apple": ("Mac, iPhone and Apple Watch.", "Mac, iPhone et Apple Watch."),
    "Lenovo": ("ThinkPad business laptops and Yoga ultraportables.", "Portables professionnels ThinkPad et ultraportables Yoga."),
    "Sony": ("Personal audio and PlayStation controllers.", "Audio personnel et manettes PlayStation."),
    "Samsung": ("Galaxy smartphones and watches.", "Smartphones et montres de la gamme Galaxy."),
    "Logitech": ("Computer peripherals and gaming accessories.", "Périphériques informatiques et accessoires de jeu."),
    "Nike": ("Footwear and training equipment.", "Chaussures et équipements d’entraînement."),
    "Adidas": ("Footwear and equipment for sports and daily wear.", "Chaussures et équipements pour le sport et le quotidien."),
    "IKEA": ("Lighting and furnishings for everyday rooms.", "Luminaires et mobilier pour les pièces du quotidien."),
}

# Laptop configurations stay within the memory and SSD ranges of the
# respective model. Shoes and jackets use size variants. Other products use
# explicit retail pack quantities to avoid invented manufacturer editions.
LAPTOPS = [
    [(16, 256), (16, 512), (16, 1024), (32, 512), (32, 1024), (32, 2048)],
    [(8, 256), (8, 512), (16, 256), (16, 512), (16, 1024), (24, 1024)],
    [(16, 512), (16, 1024), (16, 2048), (32, 512), (32, 1024), (32, 2048)],
    [(16, 512), (16, 1024), (16, 2048), (32, 512), (32, 1024), (32, 2048)],
]


def slug(value):
    return "-".join(
        word for word in "".join(char.lower() if char.isascii() and char.isalnum() else " "
                                  for char in value.replace("’", "").replace("'", "")).split()
    )


PHONE_STORAGE = [
    (256, 512, 1024), (128, 256, 512), (128, 256),
    (128, 256), (256, 512), (256, 512),
    (128, 256), (128, 256, 512), (256, 512),
]
PHONE_SCREENS = ("6.8", "6.1", "6.2", "6.2", "6.82", "6.7", "6.1", "6.1", "6.36")
BOOK_AUTHORS = (
    "Frank Herbert", "James S. A. Corey", "Andy Weir", "Jane Austen", "George Orwell",
    "J. R. R. Tolkien", "Paulo Coelho", "Martin Kleppmann", "Steve Klabnik & Carol Nichols",
)


def characteristics(category, family):
    if category == 1:
        screen = PHONE_SCREENS[family]
        return {"en": {"Display diagonal": f"{screen} in", "Mobile network": "5G", "Charging port": "USB-C"},
                "fr": {"Diagonale d’écran": f"{screen.replace('.', ',')} po", "Réseau mobile": "5G", "Port de charge": "USB-C"}}
    if category == 2:
        platform = ("PlayStation 5", "Xbox / Windows", "Nintendo Switch", "Nintendo Switch / Windows",
                    "Windows", "Xbox / Windows", "Xbox / Windows", "Xbox / Windows", "PlayStation 5 / Windows")[family]
        wireless = family in {0, 1, 2, 3, 8}
        return {"en": {"Platform": platform, "Connection": "Wireless" if wireless else "Wired USB"},
                "fr": {"Plateforme": platform, "Connexion": "Sans fil" if wireless else "USB filaire"}}
    if category == 3:
        anc = family != 5
        return {"en": {"Connection": "Bluetooth", "Active noise cancellation": "Yes" if anc else "No"},
                "fr": {"Connexion": "Bluetooth", "Réduction active du bruit": "Oui" if anc else "Non"}}
    if category == 4:
        return {"en": {"Connection": "Bluetooth", "Power": "Rechargeable battery"},
                "fr": {"Connexion": "Bluetooth", "Alimentation": "Batterie rechargeable"}}
    if category == 5:
        return {"en": {"Outer layer": "Fleece" if family == 4 else "Shell", "Closure": "Front zip"},
                "fr": {"Couche extérieure": "Polaire" if family == 4 else "Veste de protection", "Fermeture": "Zip frontal"}}
    if category == 1:
        options = PHONE_STORAGE[family]
        storage = options[index % len(options)]
        pack = 1 + index // len(options)
        return f"{storage} GB · {pack}×", f"{storage} Go · {pack}×", {
            "en": {"Storage": f"{storage} GB", "Units per listing": str(pack)},
            "fr": {"Stockage": f"{storage} Go", "Unités par offre": str(pack)},
        }
    if category == 6:
        return {"en": {"Closure": "Laces", "Style": "Low-top"},
                "fr": {"Fermeture": "Lacets", "Coupe": "Basse"}}
    if category == 7:
        return {"en": {"Carry style": "Two shoulder straps", "Access": "Zipped main compartment"},
                "fr": {"Portage": "Deux bretelles", "Accès": "Compartiment principal zippé"}}
    if category == 8:
        return {"en": {"Author": BOOK_AUTHORS[family], "Format": "Print"},
                "fr": {"Auteur": BOOK_AUTHORS[family], "Format": "Imprimé"}}
    if category == 9:
        kind = "portable" if family >= 6 else "desk" if family >= 3 else "table"
        return {"en": {"Placement": {"portable": "Portable", "desk": "Desk", "table": "Tabletop"}[kind]},
                "fr": {"Installation": {"portable": "Portable", "desk": "Bureau", "table": "Sur table"}[kind]}}
    if category == 10:
        method = ("Espresso", "Espresso", "Filter", "Espresso", "Filter", "Filter", "Espresso", "Capsule", "Filter")[family]
        return {"en": {"Brewing method": method}, "fr": {"Extraction": "Filtre" if method == "Filter" else method}}
    if category == 11:
        en = ("Cleanser", "Moisturizer", "Serum", "Serum", "Barrier cream", "Micellar water", "Serum", "Moisturizer", "Moisturizer")
        fr = ("Nettoyant", "Hydratant", "Sérum", "Sérum", "Crème barrière", "Eau micellaire", "Sérum", "Hydratant", "Hydratant")
        return {"en": {"Routine": en[family]}, "fr": {"Routine": fr[family]}}
    if category == 12:
        return {"en": {"Connection": "Wireless", "Input": "Optical pointer"},
                "fr": {"Connexion": "Sans fil", "Pointage": "Capteur optique"}}
    if category == 13:
        return {"en": {"Binding": "Hardcover", "Use": "Notes and journaling"},
                "fr": {"Reliure": "Couverture rigide", "Usage": "Prise de notes et journal"}}
    if category == 14:
        systems = ("watchOS", "Wear OS", "Garmin", "Wear OS", "Garmin", "Zepp OS", "HarmonyOS", "Wear OS", "Fitbit")
        shape = "Rectangular" if family in {0, 8} else "Round"
        return {"en": {"Platform": systems[family], "Case": shape},
                "fr": {"Plateforme": systems[family], "Boîtier": "Rectangulaire" if shape == "Rectangular" else "Rond"}}
    return {"en": {}, "fr": {}}


def variant_for(category, family, index):
    if category == 0:
        memory, storage = LAPTOPS[family % len(LAPTOPS)][index]
        values = ("Memory", f"{memory} GB", "RAM", f"{memory} Go", "Storage", f"{storage} GB SSD", "Stockage", f"SSD de {storage} Go")
        return f"{memory}/{storage} GB", f"{memory}/{storage} Go", {"en": {values[0]: values[1], values[4]: values[5]}, "fr": {values[2]: values[3], values[6]: values[7]}}
    if category == 1:
        options = PHONE_STORAGE[family]
        storage = options[index % len(options)]
        pack = 1 + index // len(options)
        return f"{storage} GB · {pack}×", f"{storage} Go · {pack}×", {
            "en": {"Storage": f"{storage} GB", "Units per listing": str(pack)},
            "fr": {"Stockage": f"{storage} Go", "Unités par offre": str(pack)},
        }
    if category == 6:
        label = f"EU {39 + index}"
        return label, label, {"en": {"Size": label}, "fr": {"Pointure": label}}
    if category == 5:
        size = ("XS", "S", "M", "L", "XL", "XXL")[index]
        return size, size, {"en": {"Size": size}, "fr": {"Taille": size}}
    count = index + 1
    return f"{count} {'unit' if count == 1 else 'units'}", f"{count} {'unité' if count == 1 else 'unités'}", {
        "en": {"Units per listing": str(count)}, "fr": {"Unités par offre": str(count)},
    }


def build():
    source = json.loads((ROOT / "datasets/raw/products.json").read_text(encoding="utf-8"))
    categories, products, brands = {}, {}, {}
    assets = json.loads((DESTINATION.parent / "brand_assets.json").read_text(encoding="utf-8"))
    for index, (en, fr, *_) in enumerate(KINDS, 1):
        categories[f"CAT{index:03}"] = {"en": en, "fr": fr}

    offsets = defaultdict(int)
    for row in source:
        category_id = row["category_id"]
        category = int(category_id[3:]) - 1
        slot = offsets[category_id]
        offsets[category_id] += 1
        family, variant = divmod(slot, 6)
        brand, model = FAMILIES[category][family].split("|", 1)
        brand_id = slug(brand)
        if brand_id not in brands:
            desc_en, desc_fr = BRAND_COPY.get(brand, (
                f"Discover the {brand} products available in this demonstration catalog.",
                f"Découvrez les produits {brand} proposés dans ce catalogue de démonstration.",
            ))
            brands[brand_id] = {"slug": brand_id, "name": brand, "description": {"en": desc_en, "fr": desc_fr}, "logo": assets.get(brand_id)}
        short_en, short_fr, specs = variant_for(category, family, variant)
        _, _, kind_en, kind_fr, copy_en, copy_fr = KINDS[category]
        traits = characteristics(category, family)
        specs["en"] = {"Product type": kind_en, **traits["en"], **specs["en"]}
        specs["fr"] = {"Type de produit": kind_fr, **traits["fr"], **specs["fr"]}
        identifier = row["product_id"]
        name = model if category == 8 or model.startswith(brand) else f"{brand} {model}"
        products[identifier] = {
            "name": name, "category_id": category_id, "brand_slug": brand_id,
            "variant": {"en": short_en, "fr": short_fr},
            "description": {"en": f"{name}. {copy_en}", "fr": f"{name}. {copy_fr}"},
            "specifications": specs,
            "image": f"/store/catalog/{identifier.lower()}.webp",
            "image_alt": {"en": f"Representative studio photograph, {kind_en.lower()}",
                          "fr": f"Photo de studio représentative, {kind_fr.lower()}"},
            "slot": slot,
        }
    return {"categories": categories, "brands": dict(sorted(brands.items())), "products": products}


if __name__ == "__main__":
    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    DESTINATION.write_text(json.dumps(build(), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
