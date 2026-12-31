// Standard categories for a store that sells everything. Added with one click (or automatically on first use) from the
// admin; existing categories are never changed or removed. Each top-level category has subcategories you pick in a dropdown.
const TREE: Array<[string, string[]]> = [
  ["Phones & Tablets", ["Smartphones", "Feature phones", "Tablets", "Phone cases & covers", "Screen protectors", "Chargers & cables", "Power banks", "Earphones & headsets", "Smartwatches & bands", "Phone holders & mounts", "Refurbished phones"]],
  ["Computers & Laptops", ["Laptops", "Desktop computers", "Monitors", "Keyboards & mice", "Printers & scanners", "Ink & toner", "Storage & memory", "Networking & routers", "Webcams & microphones", "Laptop bags & sleeves", "Computer components", "Software"]],
  ["Electronics & Gadgets", ["Smart home devices", "Wearables", "Batteries & chargers", "Cables & adapters", "Portable power", "Solar panels & inverters", "Generators", "Electronic accessories", "Gadgets & novelties"]],
  ["TV, Audio & Cameras", ["Televisions", "Soundbars & home theatre", "Bluetooth speakers", "Headphones", "Radios & hi-fi", "Projectors", "Streaming devices & decoders", "Cameras", "Camera accessories", "Drones", "Security cameras"]],
  ["Gaming", ["Consoles", "Video games", "Controllers", "Gaming headsets", "Gaming chairs & desks", "Gaming accessories"]],
  ["Home Appliances", ["Refrigerators & freezers", "Washing machines", "Air conditioners & coolers", "Fans & heaters", "Vacuum cleaners", "Irons & steamers", "Water heaters", "Water dispensers", "Sewing machines"]],
  ["Kitchen Appliances", ["Blenders & juicers", "Microwaves & ovens", "Cookers & hobs", "Kettles & toasters", "Coffee & tea makers", "Air fryers", "Rice cookers", "Food processors", "Mixers", "Electric grills"]],
  ["Home & Kitchen", ["Cookware", "Bakeware", "Dinnerware", "Drinkware", "Cutlery", "Kitchen storage", "Kitchen tools & gadgets", "Bedding", "Curtains & blinds", "Rugs & carpets", "Bath & towels", "Home décor", "Candles & fragrance", "Lighting", "Storage & organisation", "Cleaning supplies", "Laundry"]],
  ["Furniture", ["Living room", "Bedroom", "Dining & kitchen", "Office furniture", "Outdoor furniture", "Shelving & storage", "Mattresses", "Kids' furniture"]],
  ["Women's Fashion", ["Dresses", "Tops & blouses", "Skirts", "Trousers & jeans", "Suits & sets", "Abayas & modest wear", "African & traditional wear", "Lingerie & sleepwear", "Activewear", "Maternity wear", "Coats & jackets", "Women's accessories"]],
  ["Men's Fashion", ["T-shirts & polos", "Shirts", "Trousers & jeans", "Suits & blazers", "Traditional wear", "Underwear & socks", "Activewear", "Jackets & hoodies", "Men's accessories"]],
  ["Kids' Fashion", ["Girls' clothing", "Boys' clothing", "Baby clothing", "School uniforms", "Kids' shoes", "Kids' accessories"]],
  ["Shoes", ["Women's shoes", "Men's shoes", "Sneakers", "Sandals & slippers", "Boots", "Formal shoes", "Sports shoes", "Shoe care"]],
  ["Jewelry & Watches", ["Watches", "Necklaces", "Earrings", "Rings", "Bracelets", "Jewelry sets", "Fashion accessories", "Sunglasses"]],
  ["Bags & Luggage", ["Backpacks", "Handbags", "Wallets & purses", "Suitcases", "Travel bags", "Travel accessories", "Laptop bags", "School bags", "Lunch bags & boxes"]],
  ["Beauty & Personal Care", ["Skincare", "Makeup", "Hair care", "Wigs & extensions", "Fragrances", "Bath & body", "Men's grooming", "Nail care", "Oral care", "Beauty tools & brushes", "Deodorants", "Sun care"]],
  ["Health & Wellness", ["Vitamins & supplements", "First aid", "Medical devices", "Health monitors", "Mobility aids", "Massage & relaxation", "Feminine care", "Masks & sanitisers", "Eye care", "Hearing & ear care"]],
  ["Sports & Fitness", ["Gym equipment", "Weights & dumbbells", "Yoga & pilates", "Running", "Football", "Basketball", "Cycling", "Swimming", "Boxing & martial arts", "Sports nutrition", "Sportswear", "Fitness trackers"]],
  ["Outdoor & Camping", ["Tents & shelters", "Sleeping bags", "Hiking gear", "Fishing", "Camping stoves & cooking", "Flashlights & lanterns", "Binoculars", "Water bottles & coolers"]],
  ["Baby & Maternity", ["Diapers & wipes", "Feeding & nursing", "Strollers & prams", "Car seats", "Baby bedding", "Baby bath & skincare", "Nursery furniture", "Baby monitors", "Baby safety", "Baby carriers", "Maternity essentials"]],
  ["Toys & Games", ["Action figures", "Dolls & plush", "Building blocks", "Educational toys", "Board games & puzzles", "Remote control toys", "Outdoor play", "Kids' arts & crafts", "Baby toys", "Ride-ons & bikes"]],
  ["Groceries & Beverages", ["Rice, pasta & grains", "Cooking oils & fats", "Spices & seasoning", "Canned & packaged food", "Breakfast & cereals", "Snacks & sweets", "Baking supplies", "Tea, coffee & cocoa", "Soft drinks & water", "Juices", "Household staples", "Baby food", "Organic & health foods"]],
  ["Pet Supplies", ["Dog food & treats", "Cat food & treats", "Pet toys", "Beds & carriers", "Pet grooming", "Aquarium & fish", "Bird supplies", "Pet health", "Leashes & collars"]],
  ["Automotive & Motorcycle", ["Car electronics", "Car audio", "Car care & cleaning", "Interior accessories", "Exterior accessories", "Tyres & wheels", "Batteries & jump starters", "Oils & lubricants", "Spare parts", "Automotive tools & equipment", "Motorcycle accessories", "Helmets & riding gear"]],
  ["Tools & Home Improvement", ["Power tools", "Hand tools", "Tool storage", "Electrical & lighting", "Plumbing", "Paint & supplies", "Hardware & fasteners", "Building materials", "Locks & security", "Measuring & testing", "Ladders", "Doors & windows"]],
  ["Garden & Outdoor Living", ["Garden tools", "Plants & seeds", "Pots & planters", "Watering & irrigation", "BBQ & grills", "Outdoor lighting", "Pest control", "Patio & outdoor decor", "Pools & accessories", "Fertilisers & soil"]],
  ["Office & Stationery", ["Pens & pencils", "Notebooks & paper", "Files & folders", "Desk accessories", "Printing supplies", "Calculators", "Boards & presentation", "Packaging & shipping", "School supplies", "Art supplies"]],
  ["Books, Music & Media", ["Books", "Textbooks", "Children's books", "Magazines", "Movies & TV", "Music CDs & vinyl", "Guitars", "Keyboards & pianos", "Drums & percussion", "Musical accessories"]],
  ["Arts, Crafts & Party", ["Painting & drawing", "Sewing & knitting", "Beads & jewelry making", "Scrapbooking", "Party decorations", "Balloons", "Costumes", "Gift wrap & bags", "Wedding supplies", "Candle & soap making"]],
  ["Industrial & Safety", ["Safety clothing", "Gloves", "Helmets & eye protection", "Fire safety", "Janitorial supplies", "Packaging materials", "Lab & scientific", "Industrial tools", "Cables & wiring", "Warehouse & storage"]],
  ["Gifts & Occasions", ["Gift sets", "Flowers & plant gifts", "Greeting cards", "Personalised gifts", "Wedding & anniversary", "Baby shower", "Religious items", "Seasonal & holiday"]],
];

export interface DefaultCategory { name: string; slug: string; parentSlug?: string; order: number }

const slugify = (t: string) =>
  t.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/g, "");

/** Flat list: parents first. Subcategory slugs are prefixed with the parent's so "Accessories" can exist under several parents. */
export function defaultCategories(): DefaultCategory[] {
  const out: DefaultCategory[] = [];
  TREE.forEach(([name, subs], i) => {
    const slug = slugify(name);
    out.push({ name, slug, order: (i + 1) * 10 });
    subs.forEach((sub, j) => out.push({ name: sub, slug: `${slug}-${slugify(sub)}`, parentSlug: slug, order: (j + 1) * 10 }));
  });
  return out;
}
