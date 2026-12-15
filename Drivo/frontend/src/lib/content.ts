export interface LandingSampleCar {
  id: string;
  name: string;
  category: 'All' | 'Hatchback' | 'Sedan' | 'SUV' | 'EV';
  city: string;
  seats: number;
  transmission: string;
  fuel: string;
  dailyPriceInr: number;
  isSample: true;
  accentColor: string;
}

export const LANDING_CONTENT = {
  skipToContent: 'Skip to content',
  hero: {
    subCopy:
      'Rent self-drive cars from verified local owners. Pick a city and your dates, see the full price, then book.',
    searchCta: 'Search cars',
    cityLabel: 'City',
    cityPlaceholder: 'e.g. Ahmedabad, Mumbai, Bengaluru',
    pickupLabel: 'Pick-up',
    returnLabel: 'Return',
    trustPoints: [
      'Owners checked by an admin',
      'No double bookings',
      'Full price before you pay',
    ],
  },
  numbers: {
    title: 'Drivo, by the numbers',
    badge: 'Live',
    items: [
      {
        key: 'vehicles',
        label: 'Cars on Drivo',
        note: 'Ready to book right now.',
      },
      {
        key: 'owners',
        label: 'Verified owners',
        note: 'Each one approved by an admin.',
      },
      {
        key: 'cities',
        label: 'Cities',
        note: 'Where you can pick up a car.',
      },
      {
        key: 'completedTrips',
        label: 'Trips completed',
        note: 'Finished and returned.',
      },
    ] as const,
  },
  popularCars: {
    title: 'Popular cars from verified owners',
    subtitle: 'Pick a body style to explore transparent daily rates and verified owner vehicles.',
    emptyTitle: 'No cars listed yet',
    emptyDescription:
      'Verified owners are onboarding their vehicles right now. Check back shortly or become the first owner in your city.',
    browseCta: 'Browse all cars',
    categories: ['All', 'Hatchback', 'Sedan', 'SUV', 'EV'] as const,
    sampleCars: [
      {
        id: 'sample-hatch-1',
        name: 'Swift ZXi+',
        category: 'Hatchback',
        city: 'Ahmedabad',
        seats: 5,
        transmission: 'Manual',
        fuel: 'Petrol',
        dailyPriceInr: 1850,
        isSample: true,
        accentColor: '#00C2B8',
      },
      {
        id: 'sample-sedan-1',
        name: 'City e:HEV Hybrid',
        category: 'Sedan',
        city: 'Bengaluru',
        seats: 5,
        transmission: 'Automatic',
        fuel: 'Hybrid',
        dailyPriceInr: 2950,
        isSample: true,
        accentColor: '#101D35',
      },
      {
        id: 'sample-suv-1',
        name: 'XUV700 AX7',
        category: 'SUV',
        city: 'Mumbai',
        seats: 7,
        transmission: 'Automatic',
        fuel: 'Diesel',
        dailyPriceInr: 4200,
        isSample: true,
        accentColor: '#007A74',
      },
      {
        id: 'sample-ev-1',
        name: 'Nexon EV Max',
        category: 'EV',
        city: 'Pune',
        seats: 5,
        transmission: 'Automatic',
        fuel: 'Electric',
        dailyPriceInr: 2650,
        isSample: true,
        accentColor: '#00C2B8',
      },
    ] satisfies LandingSampleCar[],
  },
  whyDrivo: {
    title: 'What you can count on',
    subtitle: 'Built so customers know the exact rules, checks, and costs before paying.',
    rows: [
      {
        id: 'owners-checked',
        title: 'Owners are checked first',
        description:
          "A Drivo admin reviews every owner's business documents before their cars appear in search.",
        requiresPrahari: false,
      },
      {
        id: 'dates-hold',
        title: 'Dates that hold',
        description:
          "Every booking is checked on the server, so two people can't get the same car for the same days.",
        requiresPrahari: false,
      },
      {
        id: 'full-price',
        title: 'The full price up front',
        description:
          'Rent, add-ons, taxes and the refundable deposit are shown before you confirm.',
        requiresPrahari: false,
      },
      {
        id: 'prahari',
        title: 'Answers that are checked (Prahari)',
        description:
          "When the assistant answers a question about a car or a trip, the answer is compared with live booking data first. Anything it can't verify is flagged.",
        requiresPrahari: true,
      },
    ],
  },
  howItWorks: {
    title: 'From search to keys in five steps',
    steps: [
      {
        step: 1,
        title: 'Search',
        description: 'Pick your city and dates',
      },
      {
        step: 2,
        title: 'Compare',
        description: 'Price, owner and car details',
      },
      {
        step: 3,
        title: 'Book',
        description: 'Confirm and pay, the dates are held for you',
      },
      {
        step: 4,
        title: 'Pick up',
        description: 'Show your licence, check the car, get the keys',
      },
      {
        step: 5,
        title: 'Drive and return',
        description: 'Return on time, get your deposit back',
      },
    ],
  },
  ownerCta: {
    title: 'Got a car that sits idle? List it on Drivo.',
    body: 'Register as an owner, send your business documents, and publish your cars once an admin approves them.',
    primaryCta: 'Become an owner',
    primaryHref: '/register/owner',
    secondaryCta: 'How approval works',
    secondaryHref: '#how-it-works',
    flow: [
      { title: 'Register as an owner', tag: null },
      { title: 'Add your business documents', tag: 'In review' },
      { title: 'A Drivo admin reviews them', tag: null },
      { title: 'Your cars go live', tag: 'Live' },
    ],
  },
  footer: {
    description:
      'Self-drive car rentals from admin-verified local owners, with transparent itemized pricing and concurrency-safe booking locks.',
    columns: [
      {
        heading: 'Platform',
        links: [
          { label: 'Search cars', href: '/cars' },
          { label: 'Become an owner', href: '/register/owner' },
          { label: 'How it works', href: '#how-it-works' },
          { label: 'Sign in', href: '/login' },
        ],
      },
      {
        heading: 'Trust & Legal',
        links: [
          { label: 'What you can count on', href: '#why-drivo' },
          { label: 'Terms of service', href: '/terms' },
          { label: 'Privacy policy', href: '/privacy' },
        ],
      },
    ],
  },
} as const;
