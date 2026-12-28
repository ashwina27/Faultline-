/** The decisions every project needs, with the rules used for risk, questions and the Assumption Tree. */
import type { Category, CheckerName, Option } from './types';

export type OptionDef = Omit<Option, 'letter'>;
export interface Decision {
  key: string;
  label: string;
  category: Category;
  checker: CheckerName;
  core: boolean;
  /** Risk inputs. */
  blocks: boolean;
  cost: boolean;
  cross: boolean;
  why: string;
  friendly: string;
  formal: string;
  options: OptionDef[];
  impacts: { area: string; effect: string; then?: string }[];
  /** A free-text answer must contain this kind of value to count as Confirmed. */
  needs?: 'date' | 'money' | 'count';
}

const later: OptionDef = { text: 'Not decided yet', label: 'Client has not decided yet', status: 'Unclear' };

export const DECISIONS: Decision[] = [
  {
    key: 'scope.deliverable', label: 'What is being built', category: 'Scope', checker: 'Scope', core: true, blocks: true, cost: true, cross: true,
    why: 'Nothing else can be planned or priced until the thing being built is named.',
    friendly: 'What would you like us to make for you?', formal: 'Please confirm the main deliverable for this project.',
    options: [{ text: 'A website', label: 'Website' }, { text: 'A mobile app', label: 'Mobile app' }, { text: 'A design item such as a logo or brochure', label: 'A design item, type to be named', status: 'Unclear' }],
    impacts: [{ area: 'Everything', effect: 'The wrong kind of thing could be built', then: 'Finished work could be thrown away' }],
  },
  {
    key: 'scope.size', label: 'How much is included', category: 'Scope', checker: 'Scope', core: true, blocks: true, cost: true, cross: true,
    why: 'The amount of work sets both the price and the date.',
    friendly: 'Roughly how many pages, screens or versions do you need?', formal: 'Please confirm the quantity of pages, screens or versions required.',
    options: [
      { text: 'One', label: '1 page or item', value: { type: 'count', n: 1, unit: 'item', text: '1' } },
      { text: 'Two to five', label: '2 to 5 pages or items' }, { text: 'Six to ten', label: '6 to 10 pages or items' }, later],
    impacts: [
      { area: 'Price', effect: 'The quote could be too low or too high', then: 'Extra pages could turn into unpaid work' },
      { area: 'Deadline', effect: 'The work could take longer than planned', then: 'The launch could slip' },
      { area: 'Content', effect: 'More pages would need more text and photos' }],
    needs: 'count',
  },
  {
    key: 'functionality.features', label: 'What it must do', category: 'Functionality', checker: 'Scope', core: true, blocks: true, cost: true, cross: false,
    why: 'Features decide which tools are used, so a late addition can mean starting again.',
    friendly: 'What should people be able to do with it? For example: send a message, book or pay.', formal: 'Please list the functions the finished work must support.',
    options: [
      { text: 'Information only, no interactive features', label: 'Information only, no interactive features' },
      { text: 'Contact form', label: 'Contact form' }, { text: 'Online ordering or booking, details to follow', label: 'Online ordering or booking, details to follow', status: 'Unclear' }, later],
    impacts: [
      { area: 'Tools', effect: 'The chosen platform might not support a feature named later', then: 'The build could need to restart' },
      { area: 'Price', effect: 'Features such as payment or accounts could add cost' },
      { area: 'Testing', effect: 'Nobody could say what to test' }],
  },
  {
    key: 'timeline.deadline', label: 'Deadline', category: 'Timeline', checker: 'Time', core: true, blocks: true, cost: true, cross: true,
    why: 'Without a date, nobody can say whether the scope fits.',
    friendly: 'What date do you need this by?', formal: 'Please confirm the required completion date.',
    options: [
      { text: 'Within 2 weeks', label: 'Within 2 weeks', value: { type: 'duration', days: 14, text: 'within 2 weeks' } },
      { text: 'Within 1 month', label: 'Within 1 month', value: { type: 'duration', days: 30, text: 'within 1 month' } },
      { text: 'No fixed date', label: 'No fixed deadline' }],
    impacts: [
      { area: 'Scope', effect: 'Some features might not fit before the real date', then: 'Work could be cut at the last minute' },
      { area: 'Price', effect: 'A rush could cost more' },
      { area: 'Client tasks', effect: 'The client would not know when to send content' }],
    needs: 'date',
  },
  {
    key: 'responsibility.content', label: 'Who supplies text and images', category: 'Responsibility', checker: 'Owner', core: true, blocks: true, cost: true, cross: true,
    why: 'Each side often assumes the other will do this.',
    friendly: 'Who will provide the text and photos?', formal: 'Please confirm which party will supply the written content and images.',
    options: [
      { text: 'We (the client) will provide both', label: 'Client provides text and images', owner: 'Client', covers: ['text', 'images'] },
      { text: 'You (the builder) should create both', label: 'Builder creates text and images', owner: 'Builder', covers: ['text', 'images'] },
      { text: 'We provide photos, you write the text', label: 'Client provides images, builder writes text', parts: [{ label: 'Client: provides images', owner: 'Client', covers: ['images'] }, { label: 'Builder: writes text', owner: 'Builder', covers: ['text'] }] }],
    impacts: [
      { area: 'Deadline', effect: 'Pages could sit empty while each side waits', then: 'The launch could slip' },
      { area: 'Price', effect: 'Writing or photography could become unpaid extra work' }],
  },
  {
    key: 'content.materials', label: 'What content exists', category: 'Content', checker: 'Content', core: true, blocks: false, cost: true, cross: true,
    why: 'Missing text and photos are a common reason for waiting.',
    friendly: 'Do you already have the text and photos, or do they still need to be made?', formal: 'Please confirm whether the text and images already exist.',
    options: [
      { text: 'Everything is ready', label: 'Text and images are ready' }, { text: 'Some of it is ready', label: 'Some content is ready, list to follow', status: 'Unclear' },
      { text: 'It all needs to be created', label: 'Text and images need to be created' }],
    impacts: [
      { area: 'Layout', effect: 'The design could be made for content that never arrives', then: 'Pages could need redesign' },
      { area: 'Deadline', effect: 'Photography or writing could take extra time' }],
  },
  {
    key: 'design.direction', label: 'Look and style', category: 'Design', checker: 'Scope', core: true, blocks: false, cost: false, cross: true,
    why: 'Style words mean different things to different people, and taste drives revisions.',
    friendly: 'How should it look? Brand colours, or a link to something you like, would help.', formal: 'Please provide brand colours, guidelines or a reference for the visual style.',
    options: [
      { text: 'Follow our existing brand colours and logo, which we will send', label: 'Follow the client’s existing brand colours and logo' },
      { text: 'Match a reference we will name', label: 'Match a reference, still to be named', status: 'Unclear' },
      { text: 'You suggest two directions and we choose one', label: 'Builder proposes two directions and the client chooses one' }],
    impacts: [
      { area: 'Revisions', effect: 'The first design could miss what the client pictured', then: 'Extra rounds of changes could follow' },
      { area: 'Every page', effect: 'A late style change could touch all pages' }],
  },
  {
    key: 'budget.amount', label: 'Budget', category: 'Budget', checker: 'Scope', core: true, blocks: false, cost: true, cross: true,
    why: 'A budget shows which parts of the request are realistic.',
    friendly: 'Do you have a budget in mind?', formal: 'Please confirm the approved budget or budget range.',
    options: [
      { text: 'Yes, a fixed amount we will share', label: 'A fixed budget exists, amount to be shared', status: 'Unclear' },
      { text: 'Please send a quote first', label: 'Client asked for a quote before setting a budget' }, later],
    impacts: [
      { area: 'Scope', effect: 'Features could be planned that the budget does not cover', then: 'Scope could be cut after work begins' },
      { area: 'Payment', effect: 'The final invoice could be disputed' }],
    needs: 'money',
  },
  {
    key: 'done.definition', label: 'What counts as finished', category: 'Scope', checker: 'Done', core: false, blocks: true, cost: true, cross: true,
    why: 'Without a finish line, small changes can continue without end.',
    friendly: 'How will we know it is finished?', formal: 'Please confirm the conditions for accepting the work as complete.',
    options: [
      { text: 'When it is live and every item in the checklist works', label: 'Finished when live and every checklist item works' },
      { text: 'When we approve it in writing after two rounds of changes', label: 'Finished when approved in writing, after up to two rounds of changes' },
      later],
    impacts: [
      { area: 'Revisions', effect: 'Changes could continue without a limit', then: 'Final payment could be delayed' },
      { area: 'Testing', effect: 'Each side could test for different things' }],
  },
  {
    key: 'responsibility.approver', label: 'Who approves the work', category: 'Responsibility', checker: 'Owner', core: false, blocks: false, cost: true, cross: true,
    why: 'Feedback from several people can conflict.',
    friendly: 'Who gives the final go-ahead on your side?', formal: 'Please name the person authorised to approve the work.',
    options: [
      { text: 'I will approve it', label: 'The person who sent the request approves the work', owner: 'Client', covers: ['approval'] },
      { text: 'Someone else, name to follow', label: 'Another person approves, name to follow', status: 'Unclear' }],
    impacts: [{ area: 'Deadline', effect: 'Sign-off could wait on an unknown person', then: 'Work already approved could be reopened' }],
  },
  {
    key: 'responsibility.hosting', label: 'Who arranges domain and hosting', category: 'Responsibility', checker: 'Owner', core: false, blocks: false, cost: true, cross: false,
    why: 'The site cannot go live without it, and it has a yearly cost.',
    friendly: 'Do you already have a web address and hosting?', formal: 'Please confirm who will arrange the domain and hosting.',
    options: [
      { text: 'We have both already', label: 'Client already has domain and hosting', owner: 'Client', covers: ['hosting'] },
      { text: 'Please arrange both for us', label: 'Builder arranges domain and hosting', owner: 'Builder', covers: ['hosting'] }],
    impacts: [{ area: 'Launch', effect: 'A finished site could have nowhere to go live' }, { area: 'Running costs', effect: 'Yearly fees could surprise either side' }],
  },
];

/** Follow-up decisions that only matter when a feature was requested. */
export const DETAILS: (Decision & { when: string[] })[] = [
  {
    key: 'detail:payment', when: ['feature:online-payment', 'feature:cart'], label: 'Payment provider and methods', category: 'Functionality', checker: 'Scope', core: false,
    blocks: false, cost: true, cross: false, why: 'Providers differ in fees and sign-up time.',
    friendly: 'How should customers be able to pay?', formal: 'Please confirm the payment methods and provider.',
    options: [{ text: 'Cards and UPI', label: 'Payment by card and UPI' }, { text: 'We already have a provider, name to follow', label: 'Existing payment provider, name to follow', status: 'Unclear' }],
    impacts: [{ area: 'Launch', effect: 'Provider approval could take longer than the build', then: 'The site could launch without payment' }],
  },
  {
    key: 'detail:ordering', when: ['feature:ordering', 'deliverable:online-store'], label: 'Pickup or delivery', category: 'Functionality', checker: 'Scope', core: false,
    blocks: false, cost: true, cross: false, why: 'Delivery needs addresses, areas and fees; pickup does not.',
    friendly: 'Will customers pick up their orders, or do you deliver?', formal: 'Please confirm whether orders are for pickup, delivery or both.',
    options: [{ text: 'Pickup only', label: 'Orders are for pickup only' }, { text: 'Delivery only', label: 'Orders are for delivery only' }, { text: 'Both', label: 'Orders can be picked up or delivered' }],
    impacts: [{ area: 'Order steps', effect: 'Address, area and fee steps could be missing', then: 'The order form could need rebuilding' }],
  },
  {
    key: 'detail:login', when: ['feature:login'], label: 'Who needs an account', category: 'Functionality', checker: 'Scope', core: false,
    blocks: false, cost: true, cross: true, why: 'Each kind of user adds screens and permissions.',
    friendly: 'Who needs to log in: your customers, your staff or both?', formal: 'Please confirm which user groups require accounts.',
    options: [{ text: 'Customers', label: 'Customers have accounts' }, { text: 'Staff only', label: 'Only staff have accounts' }, { text: 'Both', label: 'Customers and staff have accounts' }],
    impacts: [{ area: 'Privacy', effect: 'Personal data could be stored without a plan for it' }, { area: 'Screens', effect: 'Extra account pages could be needed' }],
  },
  {
    key: 'detail:booking', when: ['feature:booking'], label: 'How bookings are confirmed', category: 'Functionality', checker: 'Scope', core: false,
    blocks: false, cost: true, cross: false, why: 'Automatic confirmation needs a live calendar; manual does not.',
    friendly: 'Should bookings confirm automatically, or will you confirm each one?', formal: 'Please confirm whether bookings are approved automatically or manually.',
    options: [{ text: 'Automatically', label: 'Bookings confirm automatically' }, { text: 'We confirm each one', label: 'Client confirms each booking by hand' }],
    impacts: [{ area: 'Double bookings', effect: 'Two people could book the same slot' }],
  },
  {
    key: 'detail:languages', when: ['feature:languages'], label: 'Who translates', category: 'Content', checker: 'Content', core: false,
    blocks: false, cost: true, cross: true, why: 'Translation is paid work that is easy to overlook.',
    friendly: 'Who will provide the translations?', formal: 'Please confirm which party will supply translations.',
    options: [{ text: 'We will', label: 'Client provides translations', owner: 'Client' }, { text: 'Please arrange them', label: 'Builder arranges translations', owner: 'Builder' }],
    impacts: [{ area: 'Content', effect: 'Every page could need its text twice' }],
  },
  {
    key: 'detail:contact-form', when: ['feature:contact-form'], label: 'Where form messages go', category: 'Functionality', checker: 'Done', core: false,
    blocks: false, cost: false, cross: false, why: 'The form cannot be tested without an address to receive messages.',
    friendly: 'Which email address should form messages go to?', formal: 'Please provide the address that will receive form submissions.',
    options: [{ text: 'The address we are writing from', label: 'Form messages go to the address the client writes from' }, { text: 'Another address, to follow', label: 'Another address, to follow', status: 'Unclear' }],
    impacts: [{ area: 'Enquiries', effect: 'Messages could go to an inbox nobody reads' }],
  },
];

export const findDecision = (key: string) => DECISIONS.find((d) => d.key === key) ?? DETAILS.find((d) => d.key === key);

export const WEB = ['deliverable:website', 'deliverable:online-store', 'deliverable:landing-page', 'deliverable:web-app'];
