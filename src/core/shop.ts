/** Which part of the shop something is in. */
const AISLES: [string, RegExp][] = [
  ['Freezer', /frozen|ice cream|fish fingers|ice lollies/i],
  ['Fruit and veg', /apple|banana|avocado|lime|lemon|orange|grape|berr|pear\b|melon|tomato|potato|carrot|onion|garlic|pepper|cucumber|lettuce|salad|broccoli|spinach|mushroom|courgette|coriander|parsley|basil|fruit|veg|celery|sweetcorn|ginger/i],
  ['Fridge', /milk|yogh?urt|cheese|butter|cream|egg|ham|chicken|beef|mince|bacon|sausage|fish|salmon|mozzarella|juice|hummus|pizza base|tofu/i],
  ['Bakery', /bread|rolls?\b|bagel|croissant|wrap|pitta|bun/i],
  ['Home', /toilet|kitchen roll|washing|bin bag|soap|shampoo|toothpaste|nappies|wipes|bleach|foil|batter/i],
];
export const aisleOf = (t: string) => AISLES.find(([, r]) => r.test(t))?.[0] || 'Cupboard';
export const AISLE_ORDER = ['Fruit and veg', 'Bakery', 'Fridge', 'Freezer', 'Cupboard', 'Home'];
