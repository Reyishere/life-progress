'use strict';
/* Diets: pick an eating style (balanced, high protein, low carb, keto, carnivore, ...). It sets how the
   daily calories split into protein, carbs and fat, explains the diet, suggests foods, and can ask the
   AI coach for meal ideas. Texts are written in both languages here (no runtime translation needed). */

const L2 = (en, cs) => (LANG === 'cs' ? cs : en);
// Food ideas: [emoji, English, Czech, main macro it provides: p / c / f]
const DF = (e, en, cs, m) => ({ e, en, cs, m });

// protein: g per kg body weight (lose: when the goal is losing weight). Then either fatPct (share of
// calories from fat, carbs fill the rest), carbsG (fixed carbs, fat fills the rest), or carbsPct.
const DIETS = [
  { id: 'balanced', e: '🥗', name: ['Balanced', 'Vyvážená'],
    tag: ['A bit of everything — the easy default', 'Od všeho trochu — snadný základ'],
    rule: { protein: 1.8, lose: 2.0, fatPct: 0.3 },
    about: ['Normal mixed eating: lean protein at every meal, plenty of vegetables and fruit, whole grains and healthy fats. Easiest to stick to long-term.',
      'Běžná pestrá strava: libová bílkovina v každém jídle, hodně zeleniny a ovoce, celozrnné přílohy a zdravé tuky. Nejsnáz se jí dá držet dlouhodobě.'],
    good: ['Most people, steady weight loss or maintenance, sports', 'Většina lidí, postupné hubnutí i udržování, sport'],
    watch: ['Easy to drift into too many snacks and sweet drinks — keep protein high.', 'Snadno se sklouzne ke svačinkám a sladkým nápojům — hlídej si bílkoviny.'],
    eat: [DF('🍗', 'Chicken breast', 'Kuřecí prsa', 'p'), DF('🥚', 'Eggs', 'Vejce', 'p'), DF('🐟', 'Salmon', 'Losos', 'p'), DF('🥛', 'Greek yogurt', 'Řecký jogurt', 'p'),
      DF('🍚', 'Rice', 'Rýže', 'c'), DF('🥔', 'Potatoes', 'Brambory', 'c'), DF('🥣', 'Oats', 'Ovesné vločky', 'c'), DF('🍌', 'Banana', 'Banán', 'c'),
      DF('🥑', 'Avocado', 'Avokádo', 'f'), DF('🥜', 'Nuts', 'Ořechy', 'f'), DF('🫒', 'Olive oil', 'Olivový olej', 'f'), DF('🥦', 'Vegetables', 'Zelenina', 'c')],
    limit: [['Sweet drinks', 'Slazené nápoje'], ['Fast food', 'Fast food'], ['Pastries and sweets', 'Pečivo a sladkosti']] },

  { id: 'highprotein', e: '💪', name: ['High protein', 'Vysokobílkovinná'],
    tag: ['Build or keep muscle, stay full', 'Nabrat nebo udržet svaly, být sytý'],
    rule: { protein: 2.2, lose: 2.4, fatPct: 0.25 },
    about: ['Balanced eating with extra protein. Protein keeps you full longest and protects muscle — great while lifting or cutting.',
      'Vyvážená strava s víc bílkovinami. Bílkoviny zasytí nejdéle a chrání svaly — ideální při posilování nebo rýsování.'],
    good: ['Gym, strength training, cutting fat while keeping muscle', 'Posilovna, silový trénink, hubnutí se zachováním svalů'],
    watch: ['Drink enough water. If you have kidney problems, ask a doctor first.', 'Pij dost vody. Máš-li potíže s ledvinami, poraď se nejdřív s lékařem.'],
    eat: [DF('🍗', 'Chicken breast', 'Kuřecí prsa', 'p'), DF('🥩', 'Lean beef', 'Libové hovězí', 'p'), DF('🐟', 'Tuna', 'Tuňák', 'p'), DF('🥛', 'Cottage cheese', 'Tvaroh', 'p'),
      DF('🥤', 'Whey protein', 'Syrovátkový protein', 'p'), DF('🥚', 'Egg whites', 'Vaječné bílky', 'p'), DF('🍚', 'Rice', 'Rýže', 'c'), DF('🥣', 'Oats', 'Ovesné vločky', 'c'),
      DF('🍠', 'Sweet potato', 'Batáty', 'c'), DF('🥜', 'Peanut butter', 'Arašídové máslo', 'f'), DF('🥑', 'Avocado', 'Avokádo', 'f'), DF('🥦', 'Broccoli', 'Brokolice', 'c')],
    limit: [['Low-protein snacks', 'Svačiny bez bílkovin'], ['Sweet drinks', 'Slazené nápoje'], ['Alcohol', 'Alkohol']] },

  { id: 'lowcarb', e: '🥑', name: ['Low carb', 'Nízkosacharidová'],
    tag: ['Fewer carbs, more protein and fat', 'Méně sacharidů, víc bílkovin a tuků'],
    rule: { protein: 2.0, lose: 2.2, carbsG: 100 },
    about: ['About 100 g of carbs a day: cut bread, pasta, sugar and sweet drinks; build meals around meat, fish, eggs, dairy and vegetables.',
      'Asi 100 g sacharidů denně: omez pečivo, těstoviny, cukr a sladké nápoje; jídla stav na mase, rybách, vejcích, mléčných výrobcích a zelenině.'],
    good: ['Cravings, steady energy, people who feel better with fewer carbs', 'Chutě na sladké, stabilní energie, kdo se cítí líp s méně sacharidy'],
    watch: ['Hard training may feel heavier at first. Keep vegetables high for fibre.', 'Tvrdý trénink může být zpočátku náročnější. Jez hodně zeleniny kvůli vláknině.'],
    eat: [DF('🥩', 'Steak', 'Steak', 'p'), DF('🍗', 'Chicken thighs', 'Kuřecí stehna', 'p'), DF('🐟', 'Salmon', 'Losos', 'p'), DF('🥚', 'Eggs', 'Vejce', 'p'),
      DF('🧀', 'Cheese', 'Sýr', 'f'), DF('🥑', 'Avocado', 'Avokádo', 'f'), DF('🥜', 'Nuts', 'Ořechy', 'f'), DF('🫒', 'Olive oil', 'Olivový olej', 'f'),
      DF('🥦', 'Broccoli', 'Brokolice', 'c'), DF('🫐', 'Berries', 'Lesní ovoce', 'c'), DF('🥛', 'Greek yogurt', 'Řecký jogurt', 'p'), DF('🥒', 'Salad', 'Salát', 'c')],
    limit: [['Bread and pasta', 'Pečivo a těstoviny'], ['Sugar and sweets', 'Cukr a sladkosti'], ['Juice and soda', 'Džusy a limonády']] },

  { id: 'keto', e: '🥓', name: ['Keto', 'Keto'],
    tag: ['Very low carb, high fat', 'Velmi málo sacharidů, hodně tuků'],
    rule: { protein: 1.6, lose: 1.8, carbsG: 25 },
    about: ['Under about 25 g of carbs a day so the body runs mostly on fat (ketosis). Meals are meat, fish, eggs, cheese, butter, oils, nuts and low-carb vegetables.',
      'Pod zhruba 25 g sacharidů denně, aby tělo jelo hlavně na tuky (ketóza). Jídla: maso, ryby, vejce, sýr, máslo, oleje, ořechy a zelenina s málem sacharidů.'],
    good: ['Strong appetite control for some people, steady energy once adapted', 'U někoho silná kontrola hladu, stabilní energie po adaptaci'],
    watch: ['The first 1–2 weeks can bring “keto flu” — add salt and water. Not for pregnancy, type 1 diabetes or some medications without a doctor.',
      'První 1–2 týdny může přijít „keto chřipka“ — přidej sůl a vodu. Ne v těhotenství, při diabetu 1. typu či některých lécích bez lékaře.'],
    eat: [DF('🥓', 'Bacon', 'Slanina', 'f'), DF('🥩', 'Steak', 'Steak', 'p'), DF('🥚', 'Eggs', 'Vejce', 'p'), DF('🐟', 'Salmon', 'Losos', 'p'),
      DF('🧀', 'Cheese', 'Sýr', 'f'), DF('🧈', 'Butter', 'Máslo', 'f'), DF('🥑', 'Avocado', 'Avokádo', 'f'), DF('🫒', 'Olive oil', 'Olivový olej', 'f'),
      DF('🥜', 'Macadamia nuts', 'Makadamové ořechy', 'f'), DF('🥬', 'Spinach', 'Špenát', 'c'), DF('🥒', 'Cucumber', 'Okurka', 'c'), DF('🍄', 'Mushrooms', 'Houby', 'c')],
    limit: [['Bread, pasta, rice, potatoes', 'Pečivo, těstoviny, rýže, brambory'], ['Fruit (except a few berries)', 'Ovoce (kromě trochy bobulí)'], ['Sugar, beer, juice', 'Cukr, pivo, džus']] },

  { id: 'carnivore', e: '🥩', name: ['Carnivore', 'Karnivor'],
    tag: ['Animal foods only', 'Jen živočišné potraviny'],
    rule: { protein: 2.2, lose: 2.4, carbsG: 5 },
    about: ['Only animal foods: meat, fish, eggs and some dairy. Practically zero carbs; most calories come from fat and protein.',
      'Jen živočišné potraviny: maso, ryby, vejce a trochu mléčných výrobků. Prakticky nula sacharidů; většina kalorií z tuků a bílkovin.'],
    good: ['People who like simple rules; strong satiety', 'Kdo má rád jednoduchá pravidla; silná sytost'],
    watch: ['Very restrictive: no fibre, few vitamins from plants. Eat organ meat (liver) and fish for nutrients, and check your blood work with a doctor.',
      'Velmi omezující: žádná vláknina, málo vitamínů z rostlin. Jez vnitřnosti (játra) a ryby kvůli živinám a nech si zkontrolovat krev u lékaře.'],
    eat: [DF('🥩', 'Ribeye steak', 'Steak z vysokého roštěnce', 'f'), DF('🍔', 'Ground beef', 'Mleté hovězí', 'f'), DF('🥚', 'Eggs', 'Vejce', 'p'), DF('🐟', 'Salmon', 'Losos', 'p'),
      DF('🍗', 'Chicken thighs', 'Kuřecí stehna', 'p'), DF('🥓', 'Bacon', 'Slanina', 'f'), DF('🧈', 'Butter', 'Máslo', 'f'), DF('🧀', 'Hard cheese', 'Tvrdý sýr', 'f'),
      DF('🫀', 'Beef liver', 'Hovězí játra', 'p'), DF('🦐', 'Shrimp', 'Krevety', 'p'), DF('🐟', 'Sardines', 'Sardinky', 'p'), DF('🍖', 'Pork', 'Vepřové', 'p')],
    limit: [['All plants: bread, fruit, vegetables', 'Všechny rostliny: pečivo, ovoce, zelenina'], ['Sugar and sweet drinks', 'Cukr a sladké nápoje'], ['Processed meat with sugar', 'Uzeniny s cukrem']] },

  { id: 'mediterranean', e: '🫒', name: ['Mediterranean', 'Středomořská'],
    tag: ['Fish, olive oil, vegetables — heart-healthy', 'Ryby, olivový olej, zelenina — pro srdce'],
    rule: { protein: 1.6, lose: 1.8, fatPct: 0.35 },
    about: ['Lots of vegetables, legumes, whole grains, fish and olive oil; little red meat and sugar. One of the best-studied diets for long-term health.',
      'Hodně zeleniny, luštěnin, celozrnných příloh, ryb a olivového oleje; málo červeného masa a cukru. Jedna z nejlépe prozkoumaných diet pro dlouhodobé zdraví.'],
    good: ['Heart health, long-term habits, food you can enjoy', 'Zdraví srdce, dlouhodobé návyky, jídlo, které chutná'],
    watch: ['Olive oil and nuts are calorie-dense — measure them when losing weight.', 'Olivový olej a ořechy mají hodně kalorií — při hubnutí je odvažuj.'],
    eat: [DF('🐟', 'Salmon', 'Losos', 'p'), DF('🐟', 'Sardines', 'Sardinky', 'p'), DF('🍗', 'Chicken', 'Kuře', 'p'), DF('🥛', 'Greek yogurt', 'Řecký jogurt', 'p'),
      DF('🫘', 'Chickpeas', 'Cizrna', 'c'), DF('🫘', 'Lentils', 'Čočka', 'c'), DF('🍝', 'Wholegrain pasta', 'Celozrnné těstoviny', 'c'), DF('🍅', 'Tomatoes', 'Rajčata', 'c'),
      DF('🫒', 'Olive oil', 'Olivový olej', 'f'), DF('🥜', 'Almonds', 'Mandle', 'f'), DF('🫒', 'Olives', 'Olivy', 'f'), DF('🧀', 'Feta', 'Feta', 'f')],
    limit: [['Red and processed meat', 'Červené maso a uzeniny'], ['Sugar and sweets', 'Cukr a sladkosti'], ['White bread', 'Bílé pečivo']] },

  { id: 'vegetarian', e: '🧀', name: ['Vegetarian', 'Vegetariánská'],
    tag: ['No meat or fish; eggs and dairy OK', 'Bez masa a ryb; vejce a mléčné OK'],
    rule: { protein: 1.7, lose: 1.9, fatPct: 0.3 },
    about: ['No meat or fish. Protein comes from eggs, dairy, legumes, tofu and tempeh — plan it into every meal.',
      'Bez masa a ryb. Bílkoviny z vajec, mléčných výrobků, luštěnin, tofu a tempehu — plánuj je do každého jídla.'],
    good: ['Ethical or health reasons, lots of fibre', 'Etické či zdravotní důvody, hodně vlákniny'],
    watch: ['Hitting protein takes planning. Watch iron and vitamin B12.', 'Dosáhnout bílkovin chce plánování. Hlídej železo a vitamín B12.'],
    eat: [DF('🥚', 'Eggs', 'Vejce', 'p'), DF('🥛', 'Greek yogurt', 'Řecký jogurt', 'p'), DF('🥛', 'Cottage cheese', 'Tvaroh', 'p'), DF('🧀', 'Cheese', 'Sýr', 'f'),
      DF('🟫', 'Tofu', 'Tofu', 'p'), DF('🫘', 'Lentils', 'Čočka', 'c'), DF('🫘', 'Beans', 'Fazole', 'c'), DF('🥣', 'Oats', 'Ovesné vločky', 'c'),
      DF('🍚', 'Rice', 'Rýže', 'c'), DF('🥜', 'Peanut butter', 'Arašídové máslo', 'f'), DF('🥑', 'Avocado', 'Avokádo', 'f'), DF('🥦', 'Vegetables', 'Zelenina', 'c')],
    limit: [['Cheese-only meals (too much fat)', 'Jídla jen ze sýra (moc tuku)'], ['Sweets', 'Sladkosti'], ['Refined carbs without protein', 'Bílé přílohy bez bílkovin']] },

  { id: 'vegan', e: '🌱', name: ['Vegan', 'Veganská'],
    tag: ['Plants only', 'Jen rostliny'],
    rule: { protein: 1.8, lose: 2.0, fatPct: 0.3 },
    about: ['Only plant foods. Protein from tofu, tempeh, seitan, legumes and soy milk; combine sources through the day.',
      'Jen rostlinné potraviny. Bílkoviny z tofu, tempehu, seitanu, luštěnin a sójového mléka; zdroje během dne kombinuj.'],
    good: ['Ethical and environmental reasons, high fibre', 'Etické a ekologické důvody, hodně vlákniny'],
    watch: ['Take vitamin B12. Watch iron, omega-3, calcium and vitamin D.', 'Ber vitamín B12. Hlídej železo, omega-3, vápník a vitamín D.'],
    eat: [DF('🟫', 'Tofu', 'Tofu', 'p'), DF('🟫', 'Tempeh', 'Tempeh', 'p'), DF('🌾', 'Seitan', 'Seitan', 'p'), DF('🥤', 'Pea protein', 'Hrachový protein', 'p'),
      DF('🫘', 'Lentils', 'Čočka', 'c'), DF('🫘', 'Chickpeas', 'Cizrna', 'c'), DF('🥛', 'Soy milk', 'Sójové mléko', 'p'), DF('🍚', 'Rice', 'Rýže', 'c'),
      DF('🥣', 'Oats', 'Ovesné vločky', 'c'), DF('🥜', 'Peanut butter', 'Arašídové máslo', 'f'), DF('🥑', 'Avocado', 'Avokádo', 'f'), DF('🌰', 'Seeds', 'Semínka', 'f')],
    limit: [['Vegan junk food', 'Veganský junk food'], ['Sweets', 'Sladkosti'], ['Low-protein meals', 'Jídla bez bílkovin']] },

  { id: 'paleo', e: '🍠', name: ['Paleo', 'Paleo'],
    tag: ['Whole foods: meat, fish, veg, fruit', 'Nezpracované: maso, ryby, zelenina, ovoce'],
    rule: { protein: 2.0, lose: 2.2, carbsPct: 0.25 },
    about: ['Unprocessed foods: meat, fish, eggs, vegetables, fruit, nuts and potatoes. No grains, legumes, dairy, sugar or processed food.',
      'Nezpracované potraviny: maso, ryby, vejce, zelenina, ovoce, ořechy a brambory. Bez obilovin, luštěnin, mléčných výrobků, cukru a průmyslových jídel.'],
    good: ['Cutting processed food, simple “real food” rules', 'Omezení průmyslového jídla, jednoduchá pravidla „skutečného jídla“'],
    watch: ['No dairy: get calcium from greens, fish with bones and nuts.', 'Bez mléčných výrobků: vápník z listové zeleniny, ryb s kostmi a ořechů.'],
    eat: [DF('🥩', 'Beef', 'Hovězí', 'p'), DF('🍗', 'Chicken', 'Kuře', 'p'), DF('🐟', 'Salmon', 'Losos', 'p'), DF('🥚', 'Eggs', 'Vejce', 'p'),
      DF('🍠', 'Sweet potato', 'Batáty', 'c'), DF('🥔', 'Potatoes', 'Brambory', 'c'), DF('🍎', 'Apple', 'Jablko', 'c'), DF('🫐', 'Berries', 'Lesní ovoce', 'c'),
      DF('🥑', 'Avocado', 'Avokádo', 'f'), DF('🥜', 'Almonds', 'Mandle', 'f'), DF('🥥', 'Coconut', 'Kokos', 'f'), DF('🥦', 'Vegetables', 'Zelenina', 'c')],
    limit: [['Grains and bread', 'Obiloviny a pečivo'], ['Dairy and legumes', 'Mléčné výrobky a luštěniny'], ['Sugar and processed food', 'Cukr a průmyslová jídla']] },
];
const dietById = id => DIETS.find(d => d.id === id) || DIETS[0];
const currentDiet = () => dietById(nut().diet);
const dName = d => L2(d.name[0], d.name[1]);

// Split a calorie target into protein / carbs / fat for a diet.
function dietMacros(diet, kcal, weight, goal) {
  const r = diet.rule;
  const w = weight || 75;
  let protein = Math.round(w * (goal === 'lose' ? r.lose : r.protein));
  protein = Math.min(protein, Math.round(kcal * 0.4 / 4)); // never more than 40 % of calories
  let carbs, fat;
  if (r.fatPct != null) {
    fat = Math.round(kcal * r.fatPct / 9);
    carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  } else {
    carbs = r.carbsG != null ? r.carbsG : Math.round(kcal * r.carbsPct / 4);
    fat = Math.max(0, Math.round((kcal - protein * 4 - carbs * 4) / 9));
  }
  return { protein, carbs, fat };
}
// Re-split today's calorie target for the chosen diet (calories stay the same).
function applyDiet(id) {
  const n = nut();
  n.diet = id;
  if (n.targets?.kcal) {
    const m = dietMacros(dietById(id), n.targets.kcal, latestWeight() ?? n.profile?.weight, n.profile?.goal);
    n.targets = { ...n.targets, ...m };
  }
}

/* ---------- Diet picker (pop-up) ---------- */
let dietView = null; // null = list, otherwise the id being looked at
function openDiets(id = null) {
  dietView = id;
  const d = $('#modal');
  addCtx = null; sheetDate = null;
  d.innerHTML = dietSheetHtml();
  d.dataset.diet = '1';
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
const macroPreview = (m, kcal) => {
  const tot = m.protein * 4 + m.carbs * 4 + m.fat * 9 || 1;
  return `<div class="dt-macros">
    <div class="mm-bar"><span class="mm-p" style="flex:${m.protein * 4}"></span><span class="mm-c" style="flex:${m.carbs * 4}"></span><span class="mm-f" style="flex:${m.fat * 9}"></span></div>
    <div class="mm-legend small muted num"><span><i class="mm-dot p"></i>${L2('Protein', 'Bílkoviny')} ${m.protein} g · ${Math.round(m.protein * 400 / tot)}%</span>
      <span><i class="mm-dot c"></i>${L2('Carbs', 'Sacharidy')} ${m.carbs} g · ${Math.round(m.carbs * 400 / tot)}%</span>
      <span><i class="mm-dot f"></i>${L2('Fat', 'Tuky')} ${m.fat} g · ${Math.round(m.fat * 900 / tot)}%</span></div>
  </div>`;
};
function dietSheetHtml() {
  const n = nut(), cur = n.diet || 'balanced', kcal = n.targets?.kcal || 2000, w = latestWeight() ?? n.profile?.weight, goal = n.profile?.goal;
  const head = (title, back) => `<div class="sheet-grip" aria-hidden="true"></div>
    <div class="row" style="flex-wrap:nowrap">${back ? `<button type="button" class="icon-btn" data-diet="back" aria-label="${L2('Back', 'Zpět')}">${icon('left')}</button>` : ''}<h2>${title}</h2><span class="spacer"></span>
      <button type="button" class="icon-btn" data-diet="close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>`;
  if (!dietView) {
    return `<div class="form diet-sheet no-tr">${head(L2('Choose your diet', 'Vyber si stravování'))}
      <p class="small muted" style="margin:0">${L2(`Your calories stay at ${fmtKcal(kcal)} kcal; the diet changes how they split into protein, carbs and fat.`, `Kalorie zůstávají ${fmtKcal(kcal)} kcal; dieta mění, jak se rozdělí na bílkoviny, sacharidy a tuky.`)}</p>
      <div class="diet-list">${DIETS.map(d => {
        const m = dietMacros(d, kcal, w, goal);
        return `<button type="button" class="diet-card ${d.id === cur ? 'on' : ''}" data-diet="view" data-id="${d.id}">
          <span class="dc-e">${d.e}</span>
          <span class="dc-t"><b>${dName(d)}${d.id === cur ? ` <span class="dc-cur">${L2('current', 'aktuální')}</span>` : ''}</b><span class="small muted">${L2(d.tag[0], d.tag[1])}</span>
            <span class="dc-mini num">${L2('P', 'B')} ${m.protein} · ${L2('C', 'S')} ${m.carbs} · ${L2('F', 'T')} ${m.fat} g</span></span>${icon('right', 'chev')}</button>`;
      }).join('')}</div>
      <p class="small muted" style="margin:0">${L2('General guidance, not medical advice. With a health condition, check with your doctor before big diet changes.', 'Obecné rady, ne lékařské doporučení. Máš-li zdravotní potíže, poraď se před velkou změnou stravy s lékařem.')}</p>
    </div>`;
  }
  const d = dietById(dietView), m = dietMacros(d, kcal, w, goal), isCur = d.id === cur;
  const chip = f => `<button type="button" class="food-idea" data-diet="find" data-q="${esc(L2(f.en, f.cs))}"><span>${f.e}</span>${esc(L2(f.en, f.cs))}</button>`;
  return `<div class="form diet-sheet no-tr">${head(`${d.e} ${dName(d)}`, true)}
    <p style="margin:0">${L2(d.about[0], d.about[1])}</p>
    <div class="card dt-box"><div class="small muted">${L2(`Your day on ${dName(d)} · ${fmtKcal(kcal)} kcal`, `Tvůj den — ${dName(d)} · ${fmtKcal(kcal)} kcal`)}</div>${macroPreview(m, kcal)}</div>
    <div class="dt-two">
      <div class="dt-note good"><b>👍 ${L2('Good for', 'Hodí se pro')}</b><span class="small">${L2(d.good[0], d.good[1])}</span></div>
      <div class="dt-note warn"><b>⚠️ ${L2('Watch out', 'Pozor na')}</b><span class="small">${L2(d.watch[0], d.watch[1])}</span></div>
    </div>
    <div><div class="fr-group">${L2('Eat more of · tap to log', 'Jez víc · klepnutím zapíšeš')}</div><div class="food-ideas">${d.eat.map(chip).join('')}</div></div>
    <div><div class="fr-group">${L2('Limit', 'Omez')}</div><div class="food-ideas limit">${d.limit.map(([en, cs]) => `<span class="food-idea off">🚫 ${esc(L2(en, cs))}</span>`).join('')}</div></div>
    <div class="row dt-actions">
      ${isCur ? `<span class="chip">✓ ${L2('Your current diet', 'Tvoje aktuální strava')}</span>` : `<button type="button" class="btn primary" data-diet="use" data-id="${d.id}">${L2(`Use ${dName(d)}`, `Zvolit: ${dName(d)}`)}</button>`}
      <button type="button" class="btn" data-diet="coach" data-id="${d.id}">✦ ${L2('Meal ideas from the coach', 'Nápady na jídla od kouče')}</button>
    </div>
    ${!nut().targets ? `<button type="button" class="link-tip small" data-diet="targets">${L2('Tip: set your daily calorie target first, then the diet fills in exact grams for you.', 'Tip: nejdřív si nastav denní cíl kalorií, dieta pak doplní přesné gramy.')} <b>${L2('Set it ›', 'Nastavit ›')}</b></button>` : ''}
  </div>`;
}
$('#modal').addEventListener('click', e => {
  const el = e.target.closest('[data-diet]');
  if (!el || !$('#modal').dataset.diet) return;
  const a = el.dataset.diet;
  if (a === 'close') { $('#modal').close(); return; }
  if (a === 'targets') { targetsForm(); return; }
  if (a === 'back') { openDiets(null); return; }
  if (a === 'view') { openDiets(el.dataset.id); return; }
  if (a === 'use') {
    const d = dietById(el.dataset.id);
    applyDiet(d.id);
    commit();
    navigator.vibrate?.(20);
    if (nut().targets) { const t = nut().targets; toast(L2(`${d.e} ${dName(d)}: P ${t.protein} · C ${t.carbs} · F ${t.fat} g a day`, `${d.e} ${dName(d)}: B ${t.protein} · S ${t.carbs} · T ${t.fat} g denně`)); openDiets(d.id); }
    else { $('#modal').close(); toast(L2('Diet saved — now set your calorie target', 'Strava uložena — teď si nastav cíl kalorií')); setTimeout(targetsForm, 250); }
    return;
  }
  if (a === 'find') { const q = el.dataset.q; $('#modal').close(); setTimeout(() => findFood(foodDate, q), 60); return; }
  if (a === 'coach') {
    const d = dietById(el.dataset.id);
    $('#modal').close();
    location.hash = '#coach';
    setTimeout(() => sendToCoach(L2(
      `I want to follow a ${dName(d)} diet. Based on my targets, what I've eaten today and what I still have left, give me 3 concrete meal ideas for the rest of today (with rough grams and macros), plus 3 easy go-to meals for this diet I can repeat during the week.`,
      `Chci jíst podle stravy ${dName(d)}. Podle mých cílů, toho, co jsem dnes snědl, a co mi ještě zbývá, mi dej 3 konkrétní nápady na jídla na zbytek dne (s přibližnými gramy a makry) a 3 jednoduchá jídla pro tuto stravu, která můžu během týdne opakovat.`)), 120);
  }
});
$('#modal').addEventListener('close', () => { if (!$('#modal').open) delete $('#modal').dataset.diet; });

// Open the add-food window searching for a food (used by the food idea chips).
function findFood(date, q) {
  openAddFood(date);
  addCtx.tab = 'search'; addCtx.sq = q;
  renderAdd();
  const inp = $('#fa-sq'); if (inp) inp.value = q;
  runSearch();
}

/* ---------- On the Food page: diet chip + ideas for what's left ---------- */
// "Still need … try:" foods for the macro with the biggest gap today ('' when nothing is missing).
function dietIdeas(k) {
  const n = nut(), d = currentDiet(), t = dayTargets(k);
  let ideas = '';
  if (t && k === dkey()) {
    const tot = dayTotals(k);
    const left = { p: t.protein - tot.protein, c: t.carbs - tot.carbs, f: t.fat - tot.fat };
    // the macro with the biggest gap (in calories) decides what to suggest
    const gap = Object.entries({ p: left.p * 4, c: left.c * 4, f: left.f * 9 }).sort((a, b) => b[1] - a[1])[0];
    if (gap[1] > 60) {
      const what = { p: L2('protein', 'bílkovin'), c: L2('carbs', 'sacharidů'), f: L2('fat', 'tuků') }[gap[0]];
      const foods = d.eat.filter(f => f.m === gap[0]).slice(0, 4);
      if (foods.length) ideas = `<div class="diet-ideas no-tr"><span class="small muted">${L2(`Still need ${Math.round(left[gap[0]])} g ${what} — try:`, `Ještě ti chybí ${Math.round(left[gap[0]])} g ${what} — zkus:`)}</span>
        <div class="food-ideas">${foods.map(f => `<button type="button" class="food-idea" data-action="diet-find" data-q="${esc(L2(f.en, f.cs))}"><span>${f.e}</span>${esc(L2(f.en, f.cs))}</button>`).join('')}</div></div>`;
    }
  }
  return ideas;
}
function dietBar(k, withIdeas = true) {
  const d = currentDiet(), ideas = withIdeas ? dietIdeas(k) : '';
  return `<div class="diet-bar no-tr">
    <button type="button" class="diet-chip" data-action="diet-open">${d.e} <b>${dName(d)}</b><span class="small muted">· ${L2('change diet', 'změnit stravu')}</span></button>
    ${ideas}</div>`;
}

Object.assign(actions, {
  'diet-open': () => openDiets(null),
  'diet-view': d => openDiets(d.id || nut().diet || 'balanced'),
  'diet-find': d => findFood(foodDate, d.q),
});

// Calculated targets follow the chosen diet too.
const calcTargetsBase = calcTargets;
calcTargets = p => { // eslint-disable-line no-func-assign
  const base = calcTargetsBase(p);
  return { ...base, ...dietMacros(currentDiet(), base.kcal, p.weight, p.goal) };
};
