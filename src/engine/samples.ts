export interface Sample { id: string; name: string; text: string }
export const SAMPLES: Sample[] = [
  { id: 'vague', name: 'One vague line', text: 'Build a modern website quickly.' },
  { id: 'bakery', name: 'Bakery website', text: 'Hi! We run a small bakery and need a modern website soon. It should show our menu and photos, and customers should be able to order cakes online. No online payment please, people pay when they pick up. Maybe a blog too, not sure yet. Something simple but eye-catching. Can you send me a price?' },
  { id: 'clash', name: 'Contradicting request', text: 'We need an online store ASAP with login, search, reviews, booking, live chat and a blog. Keep it simple and cheap. We want 5 pages: Home, Shop, About, Blog, Contact and FAQ pages. Please launch by 10 June. The site must be live by 24 May. Users should log in to order. No login please, it scares people away.' },
  { id: 'clear', name: 'Clear request', text: 'We need a 5-page website for our dental clinic: Home, About, Services, Team and Contact pages.\nIt must have a contact form and work on phones.\nWe will provide all text and photos by 10 January.\nUse our brand colours, navy and white.\nThe budget is ₹45,000.\nPlease launch by 15 February 2027.\nWe already have a domain and hosting. Priya will approve the final version.\nThe project is done when a patient can send the contact form from a phone.' },
  { id: 'logo', name: 'Logo and cards', text: 'I need a logo and business cards for my coffee cart. Black and gold, elegant, nothing too fancy. Please send the files as PNG and SVG. Budget is around $200. I need it by Friday.' },
];
export const BAKERY = {
  request: 'Hi! I own a small bakery. We need a modern website soon with our menu, some photos and a contact form.',
  replies: [
    { label: 'Scope is answered', from: 'Reply 1', text: 'We need 4 pages: Home, Menu, Gallery and Contact pages. We will send all the text and photos.' },
    { label: 'A new feature appears', from: 'Reply 2', text: 'Customers should also be able to order cakes online. No online payment, they pay at pickup.' },
    { label: 'A date, a budget and colours', from: 'Reply 3', text: 'It needs to be live by 20 March. Our budget is ₹35,000. Colours are cream and brown.' },
    { label: 'The client moves the date', from: 'Reply 4', text: 'Sorry, we must launch by 1 March instead. I will approve the final site. The project is done when a customer can send a cake order from a phone.' },
  ],
};
