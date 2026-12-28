import type { Category, Kind } from './types';

export interface Term { key: string; label: string; re: RegExp; kind: Kind; category: Category }
const t = (key: string, label: string, src: string, kind: Kind, category: Category): Term =>
  ({ key, label, re: new RegExp(`\\b(?:${src})\\b`, 'gi'), kind, category });
const feat = (id: string, label: string, src: string) => t(`feature:${id}`, label, src, 'feature', 'Functionality');
const deliv = (id: string, label: string, src: string) => t(`deliverable:${id}`, label, src, 'deliverable', 'Scope');

/** Order matters: the first rule to claim a stretch of text keeps it. */
export const FEATURES: Term[] = [
  feat('contact-form', 'Contact form', '(?:contact|enquiry|inquiry|feedback)[ -]forms?'),
  feat('gallery', 'Photo gallery', '(?:(?:photo|image|picture)[ -])?galler(?:y|ies)|slideshow|carousel'),
  feat('online-payment', 'Online payment', "(?:online |card |upi )payments?|payment (?:gateway|page|option|system)s?|pay online|(?:accept|take|collect|process) (?:\\w+ )?payments?|payments?(?! (?:terms|schedule|plan|date|to you))"),
  feat('cart', 'Shopping cart and checkout', '(?:shopping )?(?:cart|basket)|check-?out'),
  feat('ordering', 'Online ordering', "online order(?:s|ing)?|order(?:ing)? online|(?:place|take|submit|send|make) (?:an? |their |cake |food )?orders?|order(?:ing)? (?:form|system|page|cakes?|food)|pre-?orders?"),
  feat('booking', 'Booking', '(?:online )?(?:booking|appointment|reservation)s?(?: (?:system|form|page|calendar))?|book (?:a |an |online|appointments?|tables?|slots?|sessions?|classes)+|scheduling system'),
  feat('login', 'User login and accounts', "log-?ins?|log in|sign[- ]?(?:in|up)(?! (?:for|to) (?:the |our |a )?newsletter)|user accounts?|customer accounts?|member(?:s|ship)? (?:area|accounts?)|registration"),
  feat('newsletter', 'Newsletter sign-up', '(?:newsletter|mailing list|email list)(?: (?:sign-?up|subscription|form))?|sign up (?:for|to) (?:the |our |a )?newsletter'),
  feat('blog', 'Blog', 'blogs?(?: section| page)?|news section'),
  feat('search', 'Search', 'search(?: (?:bar|box|function|feature))?'),
  feat('filter', 'Filters', '(?:product )?filters?|filtering'),
  feat('map', 'Location map', '(?:google |location )?maps?(?: (?:embed|section))?'),
  feat('whatsapp', 'WhatsApp link', 'whats ?app(?: (?:button|link|chat|integration))?'),
  feat('chat', 'Live chat', 'live ?chat|chat (?:widget|support|box)'),
  feat('reviews', 'Reviews and testimonials', '(?:customer )?(?:reviews?|ratings|testimonials?)(?! (?:the|it|each|and approve|and sign))'),
  feat('admin', 'Admin panel', 'admin (?:panel|dashboard|area|page)|back-?office|cms|content management(?: system)?|(?:update|edit|change|manage) (?:the |our |my )?(?:content|menu|products?|prices?|pages?|site|website)(?: ourselves| myself| by ourselves)?'),
  feat('notifications', 'Notifications', '(?:push|email|sms|order) (?:notifications?|alerts?|confirmations?)|notifications?|reminders?'),
  feat('delivery', 'Delivery tracking', '(?:delivery|order) tracking|track (?:their |an |the )?(?:orders?|deliver(?:y|ies))'),
  feat('languages', 'More than one language', 'multi-?lingual|(?:two|three|several|multiple|\\d) languages|bilingual|(?:in )?(?:english|hindi|tamil|spanish|french)(?: and| &|,) (?:english|hindi|tamil|spanish|french)'),
  feat('social', 'Social media links', '(?:social media|instagram|facebook|linkedin) (?:links?|icons?|feeds?|buttons?|integration)'),
  feat('responsive', 'Works on phones', "mobile[- ](?:friendly|responsive|ready)|responsive|(?:works?|working|look good|usable) on (?:mobiles?|phones?|all devices|tablets?)(?: (?:and|&) (?:desktop|tablets?|phones?))?"),
  feat('analytics', 'Visitor analytics', '(?:google )?analytics|visitor (?:stats|statistics|tracking)'),
  feat('seo', 'Search engine optimisation', 'seo|search engine optimi[sz]ation'),
  feat('faq', 'FAQ section', "faqs?(?: (?:page|section))?|frequently asked questions"),
  feat('calendar', 'Events calendar', "(?:events? )?calendars?"),
  feat('coupons', 'Discount codes', '(?:discount|coupon|promo)(?: codes?|s)'),
  feat('upload', 'File upload', '(?:file|document|photo|image) uploads?|upload (?:files?|documents?|photos?|images?)(?= )'),
  feat('reports', 'Reports and exports', '(?:sales |monthly |weekly )reports?|export (?:to|as) (?:csv|excel|pdf)'),
  feat('dark-mode', 'Dark mode', 'dark[- ]mode'),
  feat('offline', 'Offline use', '(?:works? |use )?offline(?: (?:mode|use|access))?'),
  feat('formats', 'File formats', '(?:(?:png|svg|jpe?g|eps|pdf|mp4|ai|psd)(?:,? (?:and |& |or )?)?)+(?: (?:files?|formats?|versions?))?|print-?ready(?: files?)?|source files?'),
];

export const CONSTRAINTS: Term[] = [
  t('constraint:platform', 'Platform', 'wordpress|shopify|wix|squarespace|webflow|react(?: native)?|flutter|next\\.?js|django|laravel|magento|woocommerce', 'constraint', 'Functionality'),
  t('constraint:accessibility', 'Accessibility standard', 'wcag(?: ?\\d(?:\\.\\d)?)?(?: ?a{1,3})?|screen readers?', 'constraint', 'Functionality'),
  t('constraint:speed', 'Loading speed', 'load(?:s|ing)? (?:in |within |under |in under )+(?:\\d+(?:\\.\\d+)?|one|two|three|four|five) seconds?', 'constraint', 'Functionality'),
  t('constraint:privacy', 'Data protection', 'gdpr|dpdp(?: act)?|hipaa|data protection|cookie (?:banner|consent)', 'constraint', 'Functionality'),
];

export const DELIVERABLES: Term[] = [
  deliv('online-store', 'Online store', '(?:online|web|e-?commerce)[ -]?(?:stores?|shops?)|e-?commerce(?: (?:web)?site| platform)?|webshop'),
  deliv('landing-page', 'Landing page', '(?:landing|one|single|1)[ -]page(?:r)?(?: (?:web)?site)?|one-pager'),
  deliv('web-app', 'Web app', 'web[ -]?app(?:lication)?s?|(?:customer |client )?portal|dashboard'),
  deliv('mobile-app', 'Mobile app', '(?:(?:mobile|android|ios|iphone|phone) )+apps?|apps?|(?:mobile )application'),
  deliv('chatbot', 'Chatbot', 'chat ?bots?'),
  deliv('website', 'Website', 'web ?sites?|web ?pages?|sites?'),
  deliv('logo', 'Logo', 'logos?(?: design)?'),
  deliv('business-cards', 'Business cards', '(?:business|visiting) cards?'),
  deliv('brochure', 'Brochure', 'brochures?|catalogues?|catalogs?'),
  deliv('flyer', 'Flyer or poster', 'flyers?|posters?|leaflets?|pamphlets?'),
  deliv('social-posts', 'Social media posts', '(?:social media|instagram|facebook|linkedin) (?:posts?|graphics|content|creatives|templates)'),
  deliv('video', 'Video', '(?:promo(?:tional)? |explainer |product |short |intro )?videos?|reels?'),
  deliv('slides', 'Presentation', '(?:pitch |slide )decks?|presentations?|slides'),
  deliv('banner', 'Banner', 'banners?'),
  deliv('packaging', 'Packaging design', 'packaging(?: design)?|label design'),
  deliv('articles', 'Written articles', '(?:blog )?articles?|blog posts?'),
  deliv('branding', 'Brand identity', 'brand(?:ing)? identity|branding|rebrand(?:ing)?'),
];

/** Words that name material the client or builder has to supply. */
export const CONTENT: { id: string; label: string; re: RegExp; covers: string[] }[] = [
  { id: 'all', label: 'All content', re: /\b(?:(?:all|the|our|website|site|web|any) )?content(?:s)?\b(?! (?:management|calendar))/gi, covers: ['text', 'images'] },
  { id: 'images', label: 'Photos and images', re: /\b(?:photos?|photographs?|images?|pictures?|photography)\b/gi, covers: ['images'] },
  { id: 'text', label: 'Text', re: /\b(?:text|copy|copywriting|wording|write-?ups?|(?:product )?descriptions?|bios?)\b/gi, covers: ['text'] },
  { id: 'menu', label: 'Menu or price list', re: /\b(?:menus?|price ?lists?|product lists?)\b/gi, covers: ['text'] },
];

export const COLOURS = 'black|white|gold(?:en)?|silver|red|blue|navy|teal|green|emerald|yellow|orange|pink|purple|violet|brown|beige|cream|grey|gray|maroon|turquoise|coral|mint|lavender|ivory|charcoal';

export interface VagueTerm { term: string; re: RegExp; key: string; category: Category; readings: [string, string] }
const v = (term: string, src: string, key: string, category: Category, a: string, b: string): VagueTerm =>
  ({ term, re: new RegExp(`\\b(?:${src})(?!\\w)`, 'gi'), key, category, readings: [a, b] });

export const VAGUE: VagueTerm[] = [
  v('some features', '(?:(?:some|a few|various|several|different|basic|cool|extra|nice) )+(?:features?|functions?|functionality|options)', 'functionality.features', 'Functionality', 'The features common to this kind of project', 'Specific features the client has in mind but did not list'),
  v('loads fast', '(?:loads?|loading) (?:fast|quickly)|fast[- ](?:loading|website|site|pages?)|quick[- ]loading', 'vague:speed', 'Functionality', 'The main page appears in under 3 seconds on a phone', 'It feels no slower than the current site'),
  v('modern', 'modern(?:[- ]looking)?|contemporary|up[- ]to[- ]date look|trendy|fresh(?:[- ]looking| look| design| feel)', 'design.direction', 'Design', 'Plain layout, lots of space, few colours', 'Motion, large visuals and interactive effects'),
  v('simple', 'simple|basic|minimal(?:ist(?:ic)?)?|straightforward|nothing fancy|clean', 'design.direction', 'Design', 'Few pages and few features', 'Many features, but an uncluttered look'),
  v('professional', 'professional(?:[- ]looking)?|polished|high[- ]quality|top[- ]notch|premium|elegant|classy|sleek|stylish', 'design.direction', 'Design', 'Formal look with restrained colours', 'Custom artwork and finish on every screen'),
  v('attractive', 'attractive|beautiful|nice(?:[- ]looking)?|good[- ]looking|eye[- ]catching|cool|catchy|pretty|amazing|stunning|awesome|wow', 'design.direction', 'Design', 'Good photos in a tidy layout', 'Bold colours, illustration or animation'),
  v('similar to', '(?:similar to|just like|inspired by|same as|looks? like|style of)(?= (?!https?|www|\\S+\\.(?:com|in|org|net|co|io)\\b)\\S)', 'design.direction', 'Design', 'Copy the general mood only', 'Match the layout and features closely'),
  v('quickly', "asap|a\\.s\\.a\\.p\\.?|as soon as possible|quick(?:ly)?|fast|urgent(?:ly)?|immediately|right away|soon|shortly|in a hurry|short notice|rush(?:ed)?", 'timeline.deadline', 'Timeline', 'Within a few days, ahead of other work', 'Sooner than usual, with no fixed date'),
  v('loose date', "(?:by |before |around |in |at )?(?:the )?(?:early |mid[- ]?|late )?(?:next|this|end of(?: the| this| next)?) (?:week|month|year|quarter|summer|spring|winter|autumn)|(?:by|before|this|next|on) (?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:by|before|in time for|for) (?:christmas|diwali|new year(?:'s)?|pongal|eid|easter|holi|onam|the holidays|the festival|valentine'?s(?: day)?)", 'timeline.deadline', 'Timeline', 'Finished and live at the start of that period', 'Ready for review by the end of that period'),
  v('low budget', "low[- ]budget|tight budget|small budget|limited budget|cheap(?:ly|est)?|affordable|inexpensive|reasonabl[ey](?: price[ds]?| cost| rate)?|not too expensive|cost[- ]effective|competitive price", 'budget.amount', 'Budget', 'There is a fixed amount that has not been shared', 'The client wants to compare quotes first'),
  v('a few pages', '(?:a few|some|several|a couple of|multiple|many) (?:web ?)?(?:pages|screens|sections|slides|posts|designs|concepts|versions)', 'scope.size', 'Scope', 'Three to five', 'As many as the content needs'),
  v('easy to use', "easy[- ]to[- ]use|user[- ]friendly|intuitive|easy to navigate|seamless|smooth|hassle[- ]free", 'vague:easy', 'Functionality', 'A first-time visitor can finish the main task without help', 'It follows the layout people know from similar sites'),
  v('flexible', 'flexible|scalable|future[- ]proof|robust|advanced|powerful|smart|state[- ]of[- ]the[- ]art|cutting[- ]edge', 'vague:advanced', 'Functionality', 'It must handle a named amount of growth', 'It should be possible to add features later'),
  v('and so on', "etc\\.?|and so on|and stuff|and more|things like that|the usual(?: stuff| pages| features)?|all the basics|standard features|whatever (?:you think|works)|you know what i mean", 'vague:list', 'Functionality', 'The list is complete and this is a figure of speech', 'More items are expected but were not named'),
  v('appropriate', '(?:appropriate|suitable|relevant|proper|good|enough|necessary) (?:content|text|photos|images|pictures|copy)', 'content.materials', 'Content', 'Use material the client already has', 'Find or create new material'),
];
