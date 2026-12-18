/** Match product phrases rather than a POS vendor or a real café's product IDs.
 * First specific match wins. Keep retail packets separate from cups.
 * The original label, quantities and prices always come from the café.
 */
type Kind = 'food' | 'drink' | 'retail' | 'other'
type Entry = readonly [string, RegExp]

const food: Entry[] = [
  ['ice-cream', /\b(ice cream|gelato|sorbet|soft serve|sundae|affogato)\b/],
  ['choc-muffin', /\b(choc\w*|cocoa)\b.*muffin|muffin.*\bchoc/],
  ['muffin', /\bmuffins?\b/],
  ['pain-chocolat', /\b(pain au chocolat|choc\w* croissant|chocolatine)\b/],
  ['croissant', /\b(croissants?|croiss|cruffin|croffle)\b/],
  ['sausage-roll', /\b(sausage rolls?|boerie roll|pigs in blankets)\b/],
  ['quiche', /\b(quiche|frittata)\b/],
  ['pie', /\b(pies?|samoosa|samosa|empanada|pasty)\b/],
  ['banana-bread', /\bbanana (bread|loaf|slice)\b/],
  ['red-velvet', /\bred velvet (cake|slice)\b/],
  ['carrot-cake', /\bcarrot (cake|slice|loaf)\b/],
  ['lemon-cake', /\b(lemon|poppy ?seed) (cake|slice|loaf|drizzle)\b/],
  ['cheesecake', /\bcheese ?cake\b/],
  ['tiramisu', /\btiramisu\b/],
  ['cupcake', /\bcup ?cakes?\b/],
  ['chocolate-cake', /\b(choc\w*|black forest|fudge|mud) (cake|slice)\b/],
  ['pancakes', /\b(pancakes?|flap ?jacks?|hot cakes?)\b/],
  ['cake', /\b(cake|sponge|lamington|milk tart slice|red velvet|gateau|malva pudding)\b/],
  ['tart', /\b(tarts?|tartlet|melktert|lemon meringue|custard slice|pastel de nata)\b/],
  ['waffle', /\bwaffles?\b/],
  ['crepe', /\bcrepes?\b/],
  ['brownie', /\b(brownies?|choc\w* square|fudge|choc\w* slice)\b/],
  ['blondie', /\b(blondies?|crunchies|crunchy|crunch|oat bar|granola bar|date square|simple square|florentine)\b/],
  ['rusk', /\b(rusks?|beskuit|biscotti)\b/],
  ['cookie', /\b(cookies?|choc chip)\b/],
  ['biscuit', /\b(biscuits?|shortbread|gingerbread)\b/],
  ['macaron', /\bmacaro{1,2}ns?\b/],
  ['scone', /\bscones?\b/],
  ['chocolate-donut', /\bchoc\w* do(?:ugh)?nuts?\b/],
  ['donut', /\b(do(?:ugh)?nuts?|cronuts?)\b/],
  ['cinnamon-roll', /\b(cinnamon|chelsea|pecan|cinnabon|sticky) (bun|roll|swirl|twist|scroll)s?\b/],
  ['danish', /\b(danish|turnover|strudel|pastries|pastry|pain aux raisins)\b/],
  ['french-toast', /\bfrench toast\b/],
  ['avo-toast', /\b(avocado|avo|guacamole)\b.*\b(toast|sourdough|rye|smash|tartine)\b|\b(toast|smashed|smash)\b.*\bavo(cado)?\b/],
  ['benedict', /\b(benny|bennie|benedict|eggs florentine|eggs royale)\b/],
  ['omelette', /\b(omelettes?|omelets?)\b/],
  ['bagel', /\bbagels?\b/],
  ['burger', /\b(cheese ?burger)\b/],
  ['burger', /\b(burgers?|sliders?)\b/],
  ['hotdog', /\b(hot ?dog|boerewors roll)\b/],
  ['wrap', /\b(wraps?|burrito|quesadilla|shawarma|falafel pita|tortilla)\b/],
  ['panini', /\b(panini|panino|ciabatta roll|sub|baguette sandwich|tramezzini)\b/],
  ['toastie', /\b(toasted|toasties?|toasty|grilled cheese|melts?|jaffle|tosti)\b/],
  ['sandwich', /\b(sandwich(?:es)?|sarmie|sandwhich|sandwch|blt|club|bap|sandos?|rolls?|pita)\b/],
  ['salad', /\bsalad\b/],
  ['soup', /\b(soup|broth|chowder)\b/],
  ['pizza', /\b(pizza|margherita|flatbread)\b/],
  ['pasta', /\b(pasta|spaghetti|lasagn[ae]|macaroni|tagliatelle|linguine|ravioli|noodles|penne)\b/],
  ['curry', /\b(curry|stew|butter chicken|bobotie)\b/],
  ['rice', /\b(rice|risotto|biryani)\b/],
  ['eggs-toast', /\b(eggs?|scrambled|poached)\b.*\b(toast|sourdough)\b/],
  ['breakfast', /\b(breakfast|brekkie|brunch|shakshuka|full english|bacon and egg)\b/],
  ['eggs', /\b(eggs?|scramble)\b/],
  ['bacon', /\bbacon\b/],
  ['salmon', /\bsalmon\b/],
  ['toast', /\btoast\b/],
  ['breadstick', /\b(baguette|breadstick)\b/],
  ['loaf', /\bloaf\b/],
  ['bread', /\b(sourdough|brioche|ciabatta|bread|rye|focaccia)\b/],
  ['bun', /\b(buns?|hot cross|brioche bun)\b/],
  ['acai', /\b(acai|smoothie bowl)\b/],
  ['granola', /\b(granola|muesli)\b/],
  ['oats', /\b(oats|porridge|oatmeal|bircher)\b/],
  ['yoghurt', /\byogh?urt\b/],
  ['bowl', /\b(bowls?|poke|buddha)\b/],
  ['fruit', /\b(fruit cup|fruit pot|fruit skewer|fruit plate)\b/],
  ['fries', /\b(fries|potato wedges|slap chips)\b/],
  ['chips', /\b(chips|crisps)\b/],
  ['chocolate-bar', /\b(choc\w* bar|protein bar)\b/],
  ['snack', /\b(nuts|snacks?|trail mix|biltong)\b/],
]

const drinks: Entry[] = [
  ['frappe', /\b(frapp\w*|freezo|frio|freddo|crush|granita|slush\w*)\b/],
  ['chocolate-shake', /\b(choc\w*|oreo|cocoa)\b.*shake|shake.*choc/],
  ['vanilla-shake', /\bvanilla\b.*shake|shake.*vanilla/],
  ['shake', /\b(milk ?shakes?|shakes?|thick ?shake|malted milk)\b/],
  ['berry-smoothie', /(berr|beet|pink).*(smoothie|smoothy)|(smoothie|smoothy).*berr/],
  ['mango-smoothie', /(mango|pineapple|tropical).*smoothie|smoothie.*mango/],
  ['smoothie', /\b(smoothies?|smoothy|lassi|blended)\b/],
  ['cold-brew', /\b(cold ?brew|nitro)\b/],
  ['iced-tea', /\b(iced? tea|iced? rooibos|iced? chai|boba|bubble tea)\b/],
  ['lemonade', /\b(lemonade|lemon squash|lemon cooler|cordial)\b/],
  ['apple-juice', /\bapple (juice|press|nectar)\b/],
  ['green-juice', /\b(green|celery|kale) (juice|detox)\b/],
  ['juice', /\b(juice|oj|nectar|pressed|ginger shot|immunity shot)\b/],
  ['sparkling', /\b(sparkling|seltzer|soda water)\b/],
  ['water', /\b(water|still|mineral water|h2o)\b/],
  ['cola', /\b(coke|coca cola|cola|pepsi)\b/],
  ['energy', /\b(red ?bull|energy drink|monster)\b/],
  ['soda', /\b(cola float|soda float|coke float|fountain drink)\b/],
  ['can', /\b(can|sprite|fanta|schweppes|stoney|appletiser|grapetiser|soda|soft drink)\b/],
  ['beer', /\b(beer|lager|pilsner|cider|ipa|ale|draught)\b/],
  ['cold-drink', /\b(cooler|cooldrink|kombucha|tonic|mocktail|spritz)\b/],
  ['matcha', /\bmatcha\b/],
  ['chai', /\b(chai|masala tea)\b/],
  ['rooibos', /\b(rooibos|red cappuccino|red latte|red espresso|red capp)\b/],
  ['green-tea', /\b(green tea|mint tea|sencha|peppermint)\b/],
  ['tea', /\b(tea|earl grey|english breakfast tea|camomile|chamomile|ceylon|herbal|honeybush)\b/],
  ['hot-chocolate', /\b(hot choc\w*|hot cocoa|cocoa|milo|horlicks)\b/],
  ['mocha', /\b(moch\w*|mocc\w*)\b/],
  ['flat-white', /\b(flat ?white|fw|flattie)\b/],
  ['cappuccino', /\b(capp?uc\w*|capp?s?|cap|capp?ach\w*)\b/],
  ['cortado', /\b(cortado|piccolo|gibraltar)\b/],
  ['macchiato', /\b(macchiato|machiato)\b/],
  ['latte', /\b(lattes?|cafe au lait|latte macchiato)\b/],
  ['americano', /\b(americano|long black|black coffee|amer|lungo)\b/],
  ['filter', /\b(filter|drip|aeropress|v60|pour over|plunger|chemex|french press)\b/],
  ['espresso', /\b(espresso|expresso|doppio|ristretto|double shot|single shot)\b/],
  ['coffee', /\b(coffee|decaf|java|barista|cafe crema)\b/],
  ['milk', /\bmilk\b/],
  ['takeaway', /\b(takeaway cup|keep ?cup)\b/],
]

function result(art: string, kind: Kind) {
  return { art, kind }
}
export function menuProduct(label: string, category = '') {
  const key = label.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim()
  const find = (entries: Entry[]) => entries.find(([, pattern]) => pattern.test(key))?.[0]
  if (/\b(gift|voucher|hamper)\b/.test(key)) return result('gift', 'retail')
  if (/\b(coffee beans|beans coffee|roasted beans|ground coffee|house blend|whole ?bean)\b/.test(key)
    || /\b(coffee|espresso|beans|blend)\b/.test(key) && /\b\d+\s*(kg|g|grams?)\b/.test(key)) return result('coffee-beans', 'retail')
  if (/\b(english breakfast tea|english breakfast|breakfast tea)\b/.test(key) && !/\b(full|eggs?|bacon)\b/.test(key)) return result('tea','drink')
  const meal = find(food)
  if (meal) return result(meal, 'food')
  const drink = find(drinks)
  if (/\b(iced?|on ice|over ice)\b/.test(key)) {
    if (drink === 'matcha') return result('iced-matcha', 'drink')
    if (drink === 'latte' || drink === 'flat-white') return result('iced-latte', 'drink')
    if (drink && ['coffee','cappuccino','espresso','americano','mocha','macchiato','filter'].includes(drink)) return result('iced-coffee','drink')
    if (drink && ['chai','rooibos','tea','green-tea'].includes(drink)) return result('iced-tea','drink')
  }
  if (drink) return result(drink, 'drink')
  if (/\b(apple|orange|banana|fruit)\b/.test(key)) return result('fruit','food')
  if (/\b(chocolate|choc)\b/.test(key)) return result('chocolate-bar','food')
  if (/retail|merch/i.test(category) || /\b(retail|merch|bag of|pack of)\b/.test(key)) return result('retail','retail')
  if (/drink|beverage|coffee/i.test(category)) return result(/cold/i.test(category) ? 'cold-drink':'takeaway','drink')
  return result('house', /food|bakery|snack/i.test(category) ? 'food' : 'other')
}
