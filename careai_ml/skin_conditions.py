"""Patient-facing information for each condition the skin model can predict.

Keys must match the names in models/skin_classes.json (written by the training notebook).
severity: low = usually harmless, medium = see a doctor soon, high = see a doctor promptly.
"""

SEVERITIES = ['low', 'medium', 'high']  # least to most urgent

# Shown instead of a condition when the model is not confident enough to name one
INCONCLUSIVE = {
    'condition': 'No clear match',
    'description': 'The AI could not match this photo to one condition. The possibilities below are only hints, '
                   'not a diagnosis.',
    'recommendations': [
        'Take another photo: close up, in focus and in daylight',
        'Show the affected area and a little of the healthy skin around it',
        'See a doctor if it is painful, spreading, bleeding, changing or not healing',
    ],
}

CONDITIONS = {
    'Acne and Rosacea': {
        'severity': 'low',
        'description': 'Common inflammatory conditions. Acne comes from clogged pores; rosacea causes facial redness, '
                       'flushing and small visible blood vessels.',
        'recommendations': [
            'Wash your face twice a day with a mild, non-comedogenic cleanser',
            'Do not pick or squeeze spots, as this can leave scars',
            'Avoid triggers such as spicy food, alcohol and strong sun',
            'Use sunscreen (SPF 30+) every day',
            'See a dermatologist if it is painful, scarring or not improving',
        ],
    },
    'Actinic Keratosis / Basal Cell Carcinoma': {
        'severity': 'high',
        'description': 'Rough, scaly or pearly patches on sun-exposed skin. Actinic keratosis is pre-cancerous and '
                       'basal cell carcinoma is a slow-growing skin cancer; both need a doctor to examine them.',
        'recommendations': [
            '⚠️ See a dermatologist for an examination and possible biopsy',
            'Do not try to remove or burn the spot yourself',
            'Use broad-spectrum sunscreen (SPF 50+) every day',
            'Wear a hat and protective clothing and avoid the midday sun',
            'Watch for growth, bleeding or a sore that does not heal',
        ],
    },
    'Atopic Dermatitis': {
        'severity': 'medium',
        'description': 'A long-lasting form of eczema that causes dry, red, very itchy skin. It often runs in families '
                       'with allergies or asthma and comes and goes in flares.',
        'recommendations': [
            'Moisturise at least twice a day with a fragrance-free cream',
            'Take short, lukewarm baths and use a mild, soap-free wash',
            'Avoid triggers such as wool, harsh soaps, sweat and stress',
            'Keep nails short to limit damage from scratching',
            'See a doctor if it is widespread, weeping or disturbs sleep',
        ],
    },
    'Bullous Disease': {
        'severity': 'high',
        'description': 'Conditions that cause fluid-filled blisters on the skin or inside the mouth, often due to the '
                       'immune system. They need medical diagnosis and treatment.',
        'recommendations': [
            '⚠️ See a dermatologist promptly',
            'Do not pop or peel the blisters',
            'Keep the area clean and loosely covered',
            'Seek urgent care for blisters in the mouth or eyes, or widespread blistering',
            'Watch for signs of infection: pus, spreading redness or fever',
        ],
    },
    'Cellulitis / Bacterial Infection': {
        'severity': 'high',
        'description': 'A bacterial skin infection causing red, swollen, warm and painful skin. It can spread quickly '
                       'and usually needs antibiotics from a doctor.',
        'recommendations': [
            '⚠️ See a doctor today, as antibiotics are usually needed',
            'Mark the edge of the redness to see whether it is spreading',
            'Rest and keep the affected limb raised',
            'Seek emergency care for fever, chills or fast-spreading redness',
            'Finish the full course of any antibiotics you are prescribed',
        ],
    },
    'Eczema': {
        'severity': 'medium',
        'description': 'Red, inflamed and itchy patches of skin that can become dry, cracked or weepy. It can be '
                       'triggered by irritants, allergens, weather or stress.',
        'recommendations': [
            'Moisturise often with a thick, fragrance-free cream',
            'Use lukewarm water and a gentle, soap-free cleanser',
            'Identify and avoid triggers such as detergents and certain fabrics',
            'Avoid scratching; a cool compress can ease the itch',
            'See a doctor if it is weeping, crusted or not improving',
        ],
    },
    'Drug Eruption / Viral Rash': {
        'severity': 'high',
        'description': 'A widespread rash caused by a reaction to a medicine or by a viral infection such as measles '
                       'or chickenpox. Some drug reactions can become serious.',
        'recommendations': [
            '⚠️ See a doctor promptly, especially if you recently started a new medicine',
            'Do not stop a prescribed medicine without asking your doctor',
            'Seek emergency care for blisters, peeling skin, mouth sores or swelling of the face',
            'Rest and drink plenty of fluids if you have a fever',
            'Avoid close contact with others until a doctor has checked the rash',
        ],
    },
    'Hair Loss (Alopecia)': {
        'severity': 'low',
        'description': 'Thinning or patchy loss of hair. Causes include genetics, stress, thyroid problems, low iron, '
                       'scalp infections and autoimmune alopecia areata.',
        'recommendations': [
            'Handle hair gently and avoid tight hairstyles and harsh treatments',
            'Eat a balanced diet with enough protein and iron',
            'Note when it started and any recent illness, stress or new medicines',
            'Ask a doctor about blood tests for thyroid and iron levels',
            'See a dermatologist for sudden, patchy or scarring hair loss',
        ],
    },
    'Herpes / HPV / STD': {
        'severity': 'medium',
        'description': 'Skin signs of viral or sexually transmitted infections, such as cold sores, genital herpes, '
                       'genital warts or syphilis. These are treatable but often contagious.',
        'recommendations': [
            'See a doctor or sexual-health clinic for testing and treatment',
            'Avoid touching the sores, and wash your hands afterwards',
            'Avoid kissing or sexual contact until a doctor says it is safe',
            'Inform recent partners if an infection is confirmed',
            'Seek prompt care if you are pregnant or have a weak immune system',
        ],
    },
    'Pigmentation Disorder': {
        'severity': 'low',
        'description': 'Areas of skin that are lighter or darker than normal, such as vitiligo, melasma or sun '
                       'damage. Most are harmless but can affect appearance.',
        'recommendations': [
            'Use broad-spectrum sunscreen daily to stop patches getting darker',
            'Avoid bleaching or skin-lightening creams without medical advice',
            'Track the patches with photos to notice changes',
            'See a dermatologist for treatment options',
            'Get any patch that changes quickly, bleeds or itches checked',
        ],
    },
    'Lupus / Connective Tissue Disease': {
        'severity': 'high',
        'description': 'Autoimmune conditions such as lupus or dermatomyositis that can cause rashes (for example a '
                       'butterfly rash on the face) and may also affect joints and internal organs.',
        'recommendations': [
            '⚠️ See a doctor promptly; blood tests are usually needed',
            'Protect your skin from the sun, as it often worsens the rash',
            'Note other symptoms such as joint pain, tiredness, fever or mouth ulcers',
            'A rheumatologist or dermatologist can confirm the diagnosis',
            'Keep regular follow-up appointments once diagnosed',
        ],
    },
    'Melanoma / Moles': {
        'severity': 'high',
        'description': 'Moles are usually harmless, but melanoma is a serious skin cancer that can look like a mole. '
                       'Any changing or unusual mole should be checked by a doctor.',
        'recommendations': [
            '⚠️ See a dermatologist soon; early checks matter for melanoma',
            'Check the ABCDE signs: Asymmetry, Border, Colour, Diameter over 6 mm, Evolving',
            'Take a dated photo to track any changes',
            'Do not try to remove or cut the mole yourself',
            'Use sunscreen and avoid sunburn and tanning beds',
        ],
    },
    'Nail Fungus / Nail Disease': {
        'severity': 'low',
        'description': 'Thickened, discoloured, brittle or separated nails, most often from a fungal infection, but '
                       'also from psoriasis or injury.',
        'recommendations': [
            'Keep nails short, clean and dry',
            'Wear breathable shoes and change socks daily',
            'Do not share nail clippers or towels',
            'See a doctor for treatment; nail infections need weeks to months to clear',
            'Seek care sooner if you have diabetes or there is pain or swelling',
        ],
    },
    'Contact Dermatitis': {
        'severity': 'low',
        'description': 'An itchy red rash where the skin touched an irritant or allergen, such as a plant, metal '
                       '(nickel), cosmetics, detergent or latex.',
        'recommendations': [
            'Wash the area with mild soap and water',
            'Find and avoid what caused it (new products, jewellery, plants)',
            'Use cool compresses and a fragrance-free moisturiser',
            'Avoid scratching to prevent infection',
            'See a doctor if it spreads widely, blisters or affects the face',
        ],
    },
    'Psoriasis / Lichen Planus': {
        'severity': 'medium',
        'description': 'Long-term inflammatory conditions. Psoriasis causes thick, red, scaly plaques; lichen planus '
                       'causes itchy, purple, flat-topped bumps.',
        'recommendations': [
            'Moisturise daily with a thick emollient',
            'Avoid triggers such as stress, smoking, alcohol and skin injury',
            'Short, sensible sun exposure can help, but avoid sunburn',
            'See a dermatologist for prescription treatment options',
            'Mention joint pain or stiffness to your doctor',
        ],
    },
    'Scabies / Insect Bites': {
        'severity': 'medium',
        'description': 'Itchy bumps from tiny mites (scabies) or from insect and tick bites. Scabies spreads easily '
                       'through close contact.',
        'recommendations': [
            'See a doctor; scabies needs prescription treatment',
            'Treat everyone in the household at the same time',
            'Wash bedding and clothes in hot water',
            'Avoid scratching to prevent infection',
            'Seek care for a spreading ring-shaped rash or fever after a tick bite',
        ],
    },
    'Seborrheic Keratosis / Benign Tumor': {
        'severity': 'low',
        'description': 'Harmless (non-cancerous) growths such as seborrheic keratoses, skin tags or cysts. They often '
                       'appear with age and look waxy or "stuck on".',
        'recommendations': [
            'Usually no treatment is needed',
            'Avoid picking or scratching the growth',
            'A doctor can remove it if it is irritated or for cosmetic reasons',
            'Have it checked if it changes, bleeds or grows quickly',
            'Get a skin check if you are unsure, as some cancers can look similar',
        ],
    },
    'Systemic Disease': {
        'severity': 'high',
        'description': 'Skin changes that can be a sign of a condition inside the body, such as diabetes, thyroid, '
                       'liver or kidney disease.',
        'recommendations': [
            '⚠️ See a doctor for a full check-up and blood tests',
            'Note any other symptoms such as weight change, tiredness or thirst',
            'Bring a list of your current medicines to the appointment',
            'Keep any existing long-term conditions under regular review',
            'Seek urgent care if you feel very unwell',
        ],
    },
    'Fungal Infection (Ringworm / Candida)': {
        'severity': 'low',
        'description': 'Fungal infections such as ringworm (an itchy ring-shaped rash), athlete\'s foot, jock itch or '
                       'candida in skin folds. They are common and treatable.',
        'recommendations': [
            'Keep the area clean and completely dry',
            'Wear loose, breathable cotton clothing',
            'Do not share towels, clothes or combs',
            'Ask a pharmacist or doctor about antifungal treatment',
            'Avoid steroid creams unless a doctor prescribes them',
        ],
    },
    'Urticaria (Hives)': {
        'severity': 'medium',
        'description': 'Raised, itchy welts that come and go, often from an allergy to food, medicine or insect '
                       'stings, an infection, or sometimes no clear cause.',
        'recommendations': [
            '⚠️ Get emergency help for swelling of the lips, tongue or throat, or difficulty breathing',
            'Note foods, medicines or activities before each episode',
            'Use cool compresses and loose clothing to ease the itch',
            'Ask a pharmacist or doctor about antihistamines',
            'See a doctor if hives last more than a few days or keep returning',
        ],
    },
    'Vascular Tumor': {
        'severity': 'medium',
        'description': 'Growths made of blood vessels, such as haemangiomas, cherry angiomas or pyogenic granulomas. '
                       'Most are harmless, but some bleed easily.',
        'recommendations': [
            'Protect the growth from knocks and scratches',
            'Apply firm pressure for 10 minutes if it bleeds',
            'See a doctor if it grows quickly, bleeds often or is painful',
            'Infants with growths near the eyes, nose or mouth should see a doctor',
            'A doctor can remove it if it bothers you',
        ],
    },
    'Vasculitis': {
        'severity': 'high',
        'description': 'Inflammation of blood vessels that can cause purple spots, bumps or ulcers on the skin and may '
                       'involve internal organs.',
        'recommendations': [
            '⚠️ See a doctor promptly; blood and urine tests are usually needed',
            'Rest and keep your legs raised if they are affected',
            'Note any fever, joint pain, stomach pain or blood in the urine',
            'Tell the doctor about any recent infections or new medicines',
            'Keep regular follow-up appointments',
        ],
    },
    'Warts / Viral Infection': {
        'severity': 'low',
        'description': 'Small, rough growths or bumps caused by viruses, such as common warts or molluscum '
                       'contagiosum. They are harmless but can spread.',
        'recommendations': [
            'Do not pick, scratch or shave over them',
            'Keep them covered and do not share towels',
            'Many clear up on their own within months',
            'Ask a pharmacist or doctor about treatments such as freezing',
            'See a doctor for warts on the face or genitals, or if they are painful',
        ],
    },
}
