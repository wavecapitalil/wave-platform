/* Wave Capital — shared EN/HE toggle.
 * Usage:
 *   - Static text: <span data-i18n="nav.home">Home</span>
 *   - Placeholder/title attrs: <input data-i18n-placeholder="search.ph" placeholder="Search...">
 *   - Dynamic JS strings: t('nav.home') -> returns the string in the current
 *     language, falling back to the English default (2nd arg) if the key
 *     isn't in the dictionary yet, so untranslated areas degrade gracefully
 *     to English instead of breaking.
 *   - RTL: applyLang() sets <html lang dir> automatically for 'he'.
 *
 * The dictionary is intentionally partial and grows over time — call
 * t(key, fallbackEnglishText) everywhere so missing keys never show
 * "undefined" or blank text.
 */
(function(global){
  var DICT = {
    'nav.home':        {en:'Home',            he:'בית'},
    'nav.menu':        {en:'Terminal menu',   he:'תפריט הטרמינל'},
    'nav.terminal':    {en:'Terminal',        he:'טרמינל'},
    'nav.blog':        {en:'Research',        he:'מחקרים'},
    'nav.products':    {en:'Products',        he:'מוצרים'},
    'nav.enter':       {en:'Enter Terminal',  he:'כניסה לטרמינל'},

    'home.tag':        {en:'Follow the Next Wave', he:'עקבו אחרי הגל הבא'},
    'home.cta':        {en:'Enter Terminal',  he:'כניסה לטרמינל'},

    'blog.tag':        {en:'Research & Insights', he:'מחקר ותובנות'},
    'blog.archive': {en:'Market articles and analysis',he:'מאמרים וניתוחי שוק'},
    'blog.title':      {en:'Research',        he:'מחקרים'},
    'blog.sub':        {en:'Investment research, allocation studies and transparent methodology.', he:'מחקרי השקעות, השוואות הקצאה ומתודולוגיה שקופה.'},
    'blog.empty':      {en:'No articles yet — check back soon.', he:'עדיין אין כתבות — נסו שוב בקרוב.'},
    'blog.loading':    {en:'Loading articles…', he:'טוען כתבות…'},
    'blog.back':       {en:'Back to Research', he:'חזרה למחקרים'},
    'blog.aiNotice':   {en:'AI-generated — verify against the original source before acting.', he:'נכתב על ידי AI — יש לאמת מול המקור המקורי לפני קבלת החלטות.'},
    'blog.readMore':   {en:'Read more',        he:'קרא עוד'},
    'blog.source':     {en:'Source',           he:'מקור'},

    'products.tag':    {en:'Tools & Systems', he:'כלים ומערכות'},
    'products.title':  {en:'Products',         he:'מוצרים'},
    'products.sub':    {en:'Quantitative tools built for serious traders.', he:'כלים כמותיים שנבנו עבור סוחרים רציניים.'},
    'products.soon':   {en:'Coming Soon',      he:'בקרוב'},
    'products.soonSub':{en:'Backtest Suite, Strategy Analyzer, and more — in development.', he:'חבילת בקטסט, מנתח אסטרטגיות ועוד — בפיתוח.'},

    'footer.copy':     {en:'© 2026 Wave Capital', he:'© 2026 Wave Capital'},

    'sidebar.valuation': {en:'Equity Valuation', he:'הערכת שווי מניות'},
    'sidebar.overview':   {en:'Overview',        he:'סקירה'},
    'sidebar.home':       {en:'Home',            he:'בית'},
    'sidebar.brief':      {en:'Morning Brief',   he:'תדריך בוקר'},
    'sidebar.macro':      {en:'Macro',           he:'מאקרו'},
    'macro.unit.million': {en:'million',         he:'מיליון'},
    'sidebar.riskMeter':  {en:'Risk Meter',      he:'מד סיכון'},
    'sidebar.macroScanner': {en:'Macro', he:'מקרו'},
    'sidebar.fx':         {en:'FX Monitor',      he:'מוניטור מט"ח'},
    'sidebar.rates':      {en:'Rates & Yields',  he:'ריביות ותשואות'},
    'sidebar.commodities':{en:'Commodities',     he:'סחורות'},
    'sidebar.hormuz':     {en:'Hormuz Risk', he:'סיכון הורמוז'},
    'sidebar.btcgold':    {en:'BTC / Gold Ratio',he:'יחס ביטקוין/זהב'},
    'sidebar.pcr':        {en:'Put/Call Ratio',  he:'יחס Put/Call'},
    'sidebar.housing':    {en:'Housing Risk Gauge', he:'מד סיכון דיור'},
    'sidebar.seasonality':{en:'Seasonality Scanner', he:'סורק עונתיות'},
    'sidebar.equities':   {en:'Equities',        he:'מניות'},
    'sidebar.sectorStrength': {en:'Sector Strength', he:'עוצמת סקטורים'},
    'sidebar.marketBreadth':  {en:'Market Breadth', he:'רוחב שוק'},
    'sidebar.companyResearch':{en:'Equity Research', he:'מחקר חברות'},
    'sidebar.sectorResearch': {en:'Sector Research', he:'מחקר סקטורים'},
    'sidebar.btcBbResearch': {en:'BTC Bollinger Research', he:'מחקר Bollinger · BTC'},
    'sector.show':        {en:'Show',            he:'הצג'},
    'sector.placeholder': {en:'Ticker',          he:'סימול'},
    'sector.holdings':    {en:'Holdings',        he:'אחזקות'},
    'sector.other':       {en:'Other',           he:'אחר'},
    'sector.aum':         {en:'AUM',             he:'שווי נכסים'},
    'sector.pe':          {en:'Avg P/E',         he:'מכפיל רווח'},
    'sector.pe5y':        {en:'5Y avg P/E',      he:'מכפיל 5 שנים'},
    'sector.m1':          {en:'1M',              he:'1ח'},
    'sector.m3':          {en:'3M',              he:'3ח'},
    'sector.m6':          {en:'6M',              he:'6ח'},
    'sector.m12':         {en:'12M',             he:'12ח'},
    'sector.vs50':        {en:'vs 50DMA',        he:'מול ממוצע 50'},
    'sector.vs200':       {en:'vs 200DMA',       he:'מול ממוצע 200'},
    'sector.yield':       {en:'Div. yield',      he:'תשואת דיבידנד'},
    'sector.expense':     {en:'Expense ratio',   he:'דמי ניהול'},
    'sector.count':       {en:'Holdings',        he:'מספר אחזקות'},
    'sector.top10':       {en:'Top 10',          he:'10 המובילות'},
    'sector.beta':        {en:'Beta',            he:'בטא'},
    'sector.vol':         {en:'Volatility',      he:'תנודתיות'},
    'sector.range':       {en:'52W',             he:'52 שב'},
    'sector.loading':     {en:'Loading',         he:'טוען'},
    'sector.na':          {en:'n/a',             he:'n/a'},
    'sidebar.catalysts': {en:'Catalyst Calendar', he:'לוח קטליזטורים'},
    'catalysts.tag':     {en:'Equities', he:'מניות'},
    'catalysts.show':    {en:'Show', he:'הצג'},
    'catalysts.tickerPlaceholder': {en:'Ticker', he:'טיקר'},
    'catalysts.loading': {en:'Loading', he:'טוען'},
    'catalysts.unavailable': {en:'Catalysts unavailable', he:'הקטליזטורים אינם זמינים'},
    'catalysts.empty':   {en:'No catalysts', he:'אין קטליזטורים'},
    'catalysts.retry':   {en:'Retry', he:'ניסיון נוסף'},
    'catalysts.date':    {en:'Date', he:'תאריך'},
    'catalysts.type':    {en:'Type', he:'סוג'},
    'catalysts.symbol':  {en:'Ticker', he:'טיקר'},
    'catalysts.outcome': {en:'Outcome', he:'תוצאה'},
    'catalysts.all':     {en:'All', he:'הכל'},
    'catalysts.upcoming':{en:'Upcoming', he:'קרוב'},
    'catalysts.pending': {en:'Pending', he:'בהמתנה'},
    'catalysts.rally':   {en:'Rally', he:'עלייה'},
    'catalysts.drop':    {en:'Drop', he:'ירידה'},
    'catalysts.open':    {en:'Open', he:'פתוח'},
    'sidebar.whatsMoving':{en:"What's Moving",  he:'מה זז'},
    'sidebar.institutions':{en:'Institutional Holdings', he:'אחזקות מוסדיות'},
    'sidebar.fundChart':  {en:'Fundamental Chart', he:'גרף פונדמנטלי'},
    'sidebar.insider':    {en:'Confluence', he:'קונפלואנס'},
    'sidebar.earnings':   {en:'Earnings',       he:'דוחות'},
    'sidebar.correlation':{en:'Correlation',    he:'מתאם'},
    'sidebar.industries': {en:'Industries',     he:'ענפים'},
    'sidebar.commFlows':  {en:'Cross-Asset Flows', he:'זרימות בין נכסים'},
    'sidebar.ev':         {en:'EV Industry',    he:'תעשיית רכב חשמלי'},
    'sidebar.crypto':     {en:'Crypto',         he:'קריפטו'},
    'sidebar.cryptoDash': {en:'Crypto Dashboard', he:'לוח בקרה קריפטו'},
    'sidebar.cryptoScanner': {en:'Crypto Scanner', he:'סורק קריפטו'},
    'sidebar.tools':      {en:'Tools',          he:'כלים'},
    'sidebar.backtest':   {en:'Backtest Suite', he:'חבילת בקטסט'},
    'sidebar.tradeIdeas': {en:'Trade Ideas',    he:'רעיונות מסחר'},
    'sidebar.soon':       {en:'Soon',           he:'בקרוב'},
    'sidebar.live':       {en:'Live',           he:'חי'},
    'sidebar.ai':         {en:'AI',             he:'AI'},
    'sidebar.secOverview':{en:'OVERVIEW',       he:'סקירה'},
    'sidebar.secMacro':   {en:'MACRO',          he:'מאקרו'},
    'sidebar.secEquities':{en:'EQUITIES',       he:'מניות'},
    'sidebar.secCrypto':  {en:'CRYPTO',         he:'קריפטו'},
    'sidebar.secTools':   {en:'TOOLS',          he:'כלים'},
    'sidebar.secResearchDesk': {en:'RESEARCH', he:'מחקרים'},
    'sidebar.uberTracker': {en:'UBER TRACKER', he:'UBER TRACKER'},

    'home.greetingMorning': {en:'Good morning',   he:'בוקר טוב'},
    'home.greetingAfternoon': {en:'Good afternoon', he:'צהריים טובים'},
    'home.greetingEvening': {en:'Good evening',   he:'ערב טוב'},
    'home.marketsIntel':  {en:'Markets Intelligence', he:'מודיעין שוקים'},
    'home.fullBrief':     {en:'Full Brief →',    he:'תדריך מלא ←'},
    'home.newsEmpty':     {en:'No fresh headlines', he:'אין כותרות עדכניות'},
    'home.catalyst.ai':   {en:'AI tape', he:'מסחר AI'},
    'home.catalyst.index':{en:'Index', he:'מדדים'},
    'home.catalyst.gold': {en:'Gold', he:'זהב'},
    'home.catalyst.fed':  {en:'Fed', he:'הפד'},
    'home.catalyst.macro':{en:'Macro', he:'מאקרו'},
    'home.catalyst.oil':  {en:'Oil', he:'נפט'},
    'home.catalyst.geo':  {en:'Geopolitics', he:'גיאופוליטיקה'},
    'home.catalyst.earnings':{en:'Earnings', he:'דוחות'},
    'home.catalyst.markets':{en:'Markets', he:'שווקים'},
    'home.calendar':      {en:"📅 Today's Calendar", he:'📅 לוח שנה להיום'},
    'home.sectorPulse':   {en:'📊 Sector Pulse', he:'📊 דופק סקטורים'},
    'home.sectorUnavailable': {en:'Unavailable', he:'לא זמין'},
    'home.seeAll':        {en:'See all →',       he:'הצג הכל ←'},
    'home.timezone':      {en:'Timezone',        he:'אזור זמן'},

    'hero.title':      {en:'Wave Capital',    he:'Wave Capital'},
    'hero.subtitle':   {en:'Follow the Next Wave', he:'עקבו אחרי הגל הבא'},
    'hero.enter':      {en:'Enter Terminal',  he:'כניסה לטרמינל'},
    'hero.viewProducts':{en:'View Products',  he:'צפו במוצרים'},
    'hero.scroll':     {en:'Scroll',          he:'גלול'},

    'stats.brief':     {en:'Daily Brief — Israel Time', he:'תדריך יומי — שעון ישראל'},
    'stats.assets':    {en:'Asset Classes Tracked', he:'סוגי נכסים במעקב'},
    'stats.ai':        {en:'AI-Powered Analysis', he:'ניתוח מבוסס AI'},
    'stats.monte':     {en:'Monte Carlo Simulations', he:'סימולציות מונטה קרלו'},

    'features.tag':    {en:'Platform',        he:'הפלטפורמה'},
    'features.title':  {en:'Everything a trader needs. In one place.', he:'כל מה שסוחר צריך. במקום אחד.'},
    'features.sub':    {en:"Wave Capital combines real-time market intelligence, AI-powered analysis, and quantitative backtesting into a unified system.", he:'Wave Capital משלבת מודיעין שוק בזמן אמת, ניתוח מבוסס AI ובקטסטינג כמותי למערכת אחת.'},
    'features.live':   {en:'Live',            he:'חי'},
    'features.new':    {en:'New',             he:'חדש'},
    'features.soon':   {en:'Coming Soon',     he:'בקרוב'},
    'features.terminalTitle': {en:'Morning Terminal', he:'טרמינל הבוקר'},
    'features.terminalDesc':  {en:'Daily AI-generated market briefing. Regime detection, top drivers, options flow, economic calendar, and trading bias — delivered every morning at 08:00.', he:'תדריך שוק יומי שנכתב על ידי AI. זיהוי משטר שוק, גורמים מובילים, תזרים אופציות, לוח שנה כלכלי והטיית מסחר — כל בוקר ב-08:00.'},
    'features.terminalLink':  {en:'Enter Terminal', he:'כניסה לטרמינל'},
    'features.blogTitle':     {en:'Research & Blog', he:'מחקר ובלוג'},
    'features.blogDesc':      {en:"Deep-dive market analysis, strategy breakdowns, and trade recaps. Macro themes explained with a trader's perspective.", he:'ניתוח שוק מעמיק, פירוק אסטרטגיות וסיכומי מסחר. נושאי מאקרו מוסברים מנקודת מבטו של סוחר.'},
    'features.blogLink':      {en:'Read Blog',  he:'קריאת הבלוג'},
    'features.backtestTitle': {en:'Backtest Suite', he:'חבילת בקטסט'},
    'features.backtestDesc':  {en:'Upload your 4H strategy data and get instant performance analytics — win rate, drawdown, Monte Carlo simulation, and S/D zone breakdown.', he:'העלו נתוני אסטרטגיה ל-4 שעות וקבלו ניתוח ביצועים מיידי — אחוז הצלחה, ירידה מקסימלית, סימולציית מונטה קרלו ופילוח אזורי היצע/ביקוש.'},
    'features.backtestLink':  {en:'View Products', he:'צפו במוצרים'},

    'tp.tag':          {en:'Morning Terminal', he:'טרמינל הבוקר'},
    'tp.title':        {en:'Know your regime before the market opens.', he:'הכירו את משטר השוק לפני הפתיחה.'},
    'tp.sub':          {en:'Every morning at 08:00 Israel time, the system fetches live market data, runs it through a multi-factor risk engine, and turns it into structured analysis.', he:'כל בוקר ב-08:00 שעון ישראל, המערכת שואבת נתוני שוק חיים, מריצה אותם דרך מנוע סיכון רב-גורמי והופכת אותם לניתוח מובנה.'},
    'tp.openBrief':    {en:"Open Today's Brief →", he:'פתחו את התדריך של היום ←'},
    'tp.barTitle':     {en:'Morning Intelligence — Wave Capital', he:'מודיעין בוקר — Wave Capital'},
    'tp.regime':       {en:'Market Regime',   he:'משטר שוק'},
    'tp.pcr':          {en:'Put/Call Ratio',  he:'יחס Put/Call'},

    'manifesto.quote': {en:'"Markets don\'t reward the busiest trader.<br>They reward the one who understands <strong>what matters today</strong>,<br>ignores the noise, and acts with conviction."',
                         he:'"השוק לא מתגמל את הסוחר העסוק ביותר.<br>הוא מתגמל את מי שמבין <strong>מה חשוב היום</strong>,<br>מתעלם מהרעש ופועל בביטחון."'},
    'manifesto.author':{en:'— Wave Capital Philosophy', he:'— הפילוסופיה של Wave Capital'},

    'datalog.tag':     {en:'Reference', he:'עיון'},
    'datalog.title':   {en:'Data Log', he:'יומן נתונים'},
    'datalog.subtitle':{en:'Source, last pull, sample coverage and methodology for each metric.', he:'מקור, מועד משיכה, כיסוי מדגם ומתודולוגיה לכל מדד.'},
    'datalog.link':    {en:'Data log', he:'יומן נתונים'},
    'datalog.empty':   {en:'No provenance recorded yet. Open a market or research screen to pull data.', he:'עדיין אין רישומי מקור. פתחו מסך שוק או מחקר כדי למשוך נתונים.'},
    'datalog.col.section': {en:'Section', he:'מדור'},
    'datalog.col.metric':  {en:'Metric', he:'מדד'},
    'datalog.col.source':  {en:'Source', he:'מקור'},
    'datalog.col.pulled':  {en:'Last pull', he:'משיכה אחרונה'},
    'datalog.col.coverage':{en:'Coverage', he:'כיסוי'},
    'datalog.col.notes':   {en:'Notes', he:'הערות'},

    'macro.avgWindowY': {en:'{n}Y avg', he:'ממוצע {n} שנ׳'},
    'macro.avgWindowM': {en:'{n}M avg', he:'ממוצע {n} ח׳'},
    'macro.avgBadge':   {en:'{delta} vs {window}', he:'{delta} מול {window}'},
    'macro.avgTip':     {en:'Arithmetic mean of {n} observations from {from} to {to}. The latest observation is included.', he:'ממוצע חשבוני של {n} תצפיות מ-{from} עד {to}. הנתון האחרון כלול.'},
    'macro.avgTipShort':{en:'Fewer than 3 years of history are available. Arithmetic mean of {n} observations from {from} to {to}.', he:'זמינות פחות מ-3 שנות היסטוריה. ממוצע חשבוני של {n} תצפיות מ-{from} עד {to}.'},
    'cmdty.cot.title': {en:'Gold COMEX positioning', he:'פוזיציות COMEX בזהב'},
    'cmdty.oi': {en:'Open interest', he:'חוזים פתוחים'},
    'cmdty.mm': {en:'Managed money net', he:'נטו כסף מנוהל'},
    'cmdty.p5': {en:'5Y percentile', he:'אחוזון 5 שנים'},
    'cmdty.peak': {en:'All-time peak', he:'שיא כל הזמנים'},
    'cmdty.above': {en:'Contracts above price', he:'חוזים מעל המחיר'},
    'cmdty.below': {en:'Contracts below price', he:'חוזים מתחת למחיר'},
    'cmdty.clusters': {en:'Price clusters', he:'אשכולות מחיר'},
    'cmdty.unavailable': {en:'Unavailable', he:'לא זמין'},
    'cmdty.legendOi': {en:'Open interest', he:'חוזים פתוחים'},
    'cmdty.legendMm': {en:'Managed money net', he:'נטו כסף מנוהל'},
    'cmdty.perps.title': {en:'Gold perps', he:'פרפטואל זהב'},
    'cmdty.perpsOi': {en:'Aggregate open interest', he:'חוזים פתוחים מצטברים'},
    'cmdty.d1': {en:'24h open interest', he:'חוזים פתוחים 24 שעות'},
    'cmdty.d7': {en:'7-day open interest', he:'חוזים פתוחים 7 ימים'},
    'cmdty.levLong': {en:'Long leverage', he:'מינוף לונג'},
    'cmdty.levShort': {en:'Short leverage', he:'מינוף שורט'},
    'cmdty.levShare': {en:'Liquidation share by leverage', he:'נתח חיסול לפי מינוף'},
    'cmdty.margin.title': {en:'FINRA margin debt', he:'חוב מרג׳ין FINRA'},
    'cmdty.mom': {en:'Month', he:'חודש'},
    'cmdty.yoy': {en:'Year', he:'שנה'},
    'cmdty.marginPeak': {en:'Peak', he:'שיא'},
    'cmdty.table.metric': {en:'Metric', he:'מדד'},
    'cmdty.table.current': {en:'Current', he:'נוכחי'},
    'cmdty.table.peak': {en:'Peak', he:'שיא'},
    'cmdty.table.date': {en:'Peak date', he:'תאריך השיא'},
    'cmdty.table.of': {en:'% of peak', he:'מהשיא'},
    'cmdty.table.pct': {en:'Percentile', he:'אחוזון'},
    'cmdty.table.mm': {en:'COMEX managed money net', he:'נטו כסף מנוהל COMEX'},
    'cmdty.table.perps': {en:'Gold perps', he:'פרפטואל זהב'},
    'cmdty.table.margin': {en:'Margin debt', he:'חוב מרג׳ין'},
    'cmdty.index.title': {en:'Commodities Sentiment', he:'סנטימנט סחורות'},
    'cmdty.index.experimental': {en:'Experimental default', he:'ברירת מחדל ניסיונית'},
    'cmdty.index.accumulate': {en:'Accumulate', he:'צבירה'},
    'cmdty.index.caution': {en:'Caution', he:'זהירות'},
    'cmdty.tip': {en:'Details', he:'פירוט'},
    'cmdty.src.cot': {en:'CFTC COT', he:'CFTC COT'},
    'cmdty.src.finra': {en:'FINRA', he:'FINRA'},
    'cmdty.src.perps': {en:'CoinGlass / OptimistFi', he:'CoinGlass / OptimistFi'},
    'cmdty.name.mm': {en:'managed-money net', he:'נטו כסף מנוהל'},
    'cmdty.name.perps': {en:'gold perps 7-day open interest', he:'חוזים פתוחים 7 ימים בפרפטואל'},
    'cmdty.name.margin': {en:'margin debt', he:'חוב מרג׳ין'},
    'cmdty.tip.p5': {en:'Latest {n5} weekly reports: {p5}. Latest {n3} reports: {p3}.', he:'{n5} הדוחות השבועיים האחרונים: {p5}. {n3} הדוחות האחרונים: {p3}.'},
    'cmdty.tip.peak': {en:'Highest managed-money net in the full series, {date}.', he:'נטו כסף מנוהל הגבוה בסדרה המלאה, {date}.'},
    'cmdty.tip.liq': {en:'Estimated liquidation contracts and price clusters were not supplied. No public feed is wired.', he:'מספר חוזי החיסול המשוערים ורמות האשכולות לא סופקו. אין הזנה ציבורית מחוברת.'},
    'cmdty.tip.nov': {en:'Open interest {fromOi} on {from} to {toOi} on {to}.', he:'חוזים פתוחים {fromOi} ב־{from} עד {toOi} ב־{to}.'},
    'cmdty.tip.d7': {en:'7-day open interest change is not in the snapshot, and there is no history to calculate it.', he:'שינוי החוזים הפתוחים ל־7 ימים אינו בתצלום, ואין היסטוריה לחישוב.'},
    'cmdty.tip.perpsHist': {en:'No historical series, so peak, share of peak and percentile are omitted.', he:'אין סדרה היסטורית, לכן השיא, החלק מהשיא והאחוזון לא מוצגים.'},
    'cmdty.tip.short': {en:'History in this window starts {from}, short of 20 years.', he:'ההיסטוריה בחלון זה מתחילה ב־{from}, פחות מ־20 שנה.'},
    'cmdty.tip.share': {en:'Published shares sum to {sum}%. They are shown as supplied.', he:'הנתחים שסופקו מסתכמים ב־{sum}%. הם מוצגים כפי שסופקו.'},
    'cmdty.tip.marginLatest': {en:'{raw} million dollars in the FINRA table.', he:'{raw} מיליון דולר בטבלת FINRA.'},
    'cmdty.tip.marginPeak': {en:'{raw} million dollars, {date}.', he:'{raw} מיליון דולר, {date}.'},
    'cmdty.tip.fullweights': {en:'All three inputs are in this reading.', he:'שלושת הקלטים נכללים בקריאה זו.'},
    'cmdty.tip.reweight': {en:'Missing: {names}. Remaining weights were scaled to {shares}.', he:'חסר: {names}. המשקלות הנותרים הותאמו ל־{shares}.'},
    'cmdty.tip.index': {en:'Working hypothesis, not a published index. Weights: managed-money net {w1}%, gold-perps 7-day open interest {w2}%, margin debt {w3}%. Accumulate below {lo}. Caution above {hi}. Each input is its percentile over the last 20 years. {reweight}', he:'השערת עבודה, לא מדד מפורסם. משקלות: נטו כסף מנוהל {w1}%, חוזים פתוחים 7 ימים בפרפטואל {w2}%, חוב מרג׳ין {w3}%. צבירה מתחת ל־{lo}. זהירות מעל {hi}. כל קלט הוא האחוזון שלו ב־20 השנים האחרונות. {reweight}'},
    'cmdty.log.cot': {en:'Disaggregated Futures Only, COMEX Gold, code 088691. Open interest is open_interest_all. Managed-money net is longs minus shorts. Percentile is the nearest integer of 100 times the count of reports in the window at or below the latest value, divided by the count of reports. The 5-year window is the latest 260 reports. The 20-year window starts 20 years before the latest report. The November marker compares 2026-11-17 with 2026-12-01. Liquidation contract counts and price clusters are not in this feed.', he:'Futures Only מפורק, זהב COMEX, קוד 088691. החוזים הפתוחים הם open_interest_all. נטו כסף מנוהל הוא לונג פחות שורט. האחוזון הוא המספר השלם הקרוב של 100 כפול מספר הדוחות בחלון שערכם קטן או שווה לערך האחרון, חלקי מספר הדוחות. חלון 5 השנים הוא 260 הדוחות האחרונים. חלון 20 השנים מתחיל 20 שנה לפני הדוח האחרון. סימון נובמבר משווה את 2026-11-17 ל־2026-12-01. מספר חוזי החיסול ואשכולות המחיר אינם בהזנה זו.'},
    'cmdty.log.perpsCoverage': {en:'Snapshot. No 7-day history.', he:'תצלום. אין היסטוריית 7 ימים.'},
    'cmdty.log.perps': {en:'Static snapshot supplied for CoinGlass / OptimistFi. No keyless public endpoint returned this series. Snapshot date was not supplied. 7-day open interest history was not supplied. Leverage shares are shown as supplied.', he:'תצלום סטטי שסופק עבור CoinGlass / OptimistFi. אין נקודת קצה ציבורית בלי מפתח שהחזירה את הסדרה. תאריך התצלום לא סופק. היסטוריית 7 ימים לא סופקה. נתחי המינוף מוצגים כפי שסופקו.'},
    'cmdty.log.margin': {en:'Debit balances in customers securities margin accounts, from the FINRA margin statistics workbook. Figures are millions of dollars. Month and year changes use the prior month and the same month a year earlier. Peak, share of peak and percentile use the last 20 years.', he:'יתרות חובה בחשבונות מרג׳ין של לקוחות, מקובץ סטטיסטיקת המרג׳ין של FINRA. הסכומים במיליוני דולרים. השינוי החודשי והשנתי מול החודש הקודם ומול אותו חודש שנה קודם. השיא, החלק מהשיא והאחוזון הם על 20 השנים האחרונות.'},
    'cmdty.log.index': {en:'Experimental default. Inputs are 20-year percentiles. Weights and thresholds live in one config and are a working hypothesis. A missing input is dropped and the remaining weights are divided by their sum. This is not a forecast.', he:'ברירת מחדל ניסיונית. הקלטים הם אחוזונים של 20 שנה. המשקלות והספים יושבים באובייקט הגדרה אחד והם השערת עבודה. קלט חסר מושמט והמשקלות הנותרים מחולקים בסכומם. זו אינה תחזית.'},
  };

  function getLang(){
    try { return localStorage.getItem('wc_lang') || 'he'; } catch(e){ return 'he'; }   // Hebrew by default; EN when the visitor picks it
  }

  function t(key, fallback){
    var lang = getLang();
    var entry = DICT[key];
    if(!entry) return fallback !== undefined ? fallback : key;
    return entry[lang] || entry.en || fallback || key;
  }

  function applyLang(){
    var lang = getLang();
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(function(el){
      el.textContent = t(el.getAttribute('data-i18n'), el.textContent);
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function(el){
      el.innerHTML = t(el.getAttribute('data-i18n-html'), el.innerHTML);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function(el){
      el.placeholder = t(el.getAttribute('data-i18n-placeholder'), el.placeholder);
    });
    document.querySelectorAll('.nav-lang').forEach(function(el){
      el.textContent = lang === 'he' ? '🌐 עב' : '🌐 EN';
    });
    if(typeof global.onLangChange === 'function'){
      try { global.onLangChange(lang); } catch(e){}
    }
  }

  function setLang(lang){
    try { localStorage.setItem('wc_lang', lang); } catch(e){}
    applyLang();
  }

  function cycleLang(){
    setLang(getLang() === 'he' ? 'en' : 'he');
  }

  global.t = t;
  global.getLang = getLang;
  global.setLang = setLang;
  global.applyLang = applyLang;
  global.cycleLang = cycleLang;

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', applyLang);
  } else {
    applyLang();
  }
})(window);